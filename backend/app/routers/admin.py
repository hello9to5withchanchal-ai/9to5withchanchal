from collections import defaultdict
import csv
from datetime import date, datetime, timedelta, timezone
import io
from pathlib import Path
import secrets
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.config import settings
from app.database import get_db
from app.models import (
    AdminUser,
    Booking,
    Candidate,
    Enquiry,
    FaqItem,
    JobVacancy,
    NotificationLog,
    Payment,
    ServiceItem,
    SiteSettings,
    Testimonial,
    TimeSlot,
    UserAccount,
)
from app.schemas import (
    AdminUserAccountOut,
    BookingAdminUpdate,
    BookingOut,
    BulkSlotsCreate,
    CandidateCreate,
    CandidateOut,
    CandidateUpdate,
    FaqItemBase,
    FaqItemOut,
    JobVacancyCreate,
    JobVacancyOut,
    JobVacancyUpdate,
    NotificationOut,
    PaymentOut,
    RefundRequest,
    ServiceItemBase,
    ServiceItemOut,
    SiteSettingsOut,
    SiteSettingsUpdate,
    TestimonialOut,
    TestimonialStatusUpdate,
    TimeSlotCreate,
    TimeSlotOut,
    UserAccessUpdate,
)
from app.security import get_current_admin, get_user_effective_status
from app.services.notification_service import log_and_notify
from app.routers.bookings import _confirm_booking_payment
from app.services.slot_buffer import (
    booking_duration_minutes,
    effective_end_time,
    slot_conflicts_with_bookings,
    slot_conflicts_with_existing_slots,
    time_to_minutes,
    today_ist,
)

router = APIRouter(
    prefix="/api/admin",
    tags=["admin"],
    dependencies=[Depends(get_current_admin)],
)


# ---------- 1. Dashboard Overview Analytics ----------
@router.get("/analytics")
async def get_analytics(db: AsyncSession = Depends(get_db)):
    today = today_ist()

    total_enquiries = (await db.execute(select(func.count(Enquiry.id)))).scalar() or 0
    total_bookings = (
        await db.execute(
            select(func.count(Booking.id)).where(Booking.status.in_(["Confirmed", "Completed"]))
        )
    ).scalar() or 0

    today_sessions = (
        await db.execute(
            select(func.count(Booking.id))
            .join(TimeSlot, Booking.slot_id == TimeSlot.id)
            .where(
                and_(
                    TimeSlot.slot_date == today,
                    Booking.status.in_(["Confirmed", "Completed"]),
                )
            )
        )
    ).scalar() or 0

    upcoming_sessions_count = (
        await db.execute(
            select(func.count(Booking.id))
            .join(TimeSlot, Booking.slot_id == TimeSlot.id)
            .where(
                and_(
                    TimeSlot.slot_date >= today,
                    Booking.status == "Confirmed",
                )
            )
        )
    ).scalar() or 0

    pending_followups_count = (
        await db.execute(
            select(func.count(Candidate.id)).where(
                and_(
                    Candidate.follow_up_done.is_(False),
                    Candidate.status.in_(["New", "Contacted", "Interested"]),
                )
            )
        )
    ).scalar() or 0

    total_revenue = (
        await db.execute(
            select(func.coalesce(func.sum(Payment.amount_inr), 0)).where(Payment.status == "Success")
        )
    ).scalar() or 0

    # Weekly chart (last 7 days)
    successful_payments = (
        await db.execute(select(Payment).where(Payment.status == "Success"))
    ).scalars().all()

    weekly_map: dict[date, int] = defaultdict(int)
    monthly_map: dict[str, int] = defaultdict(int)
    for p in successful_payments:
        dt = p.paid_at or p.created_at
        if dt:
            d = dt.date()
            weekly_map[d] += p.amount_inr
            monthly_map[d.strftime("%Y-%m")] += p.amount_inr

    weekly_chart = []
    for offset in range(6, -1, -1):
        d = today - timedelta(days=offset)
        weekly_chart.append({"label": d.strftime("%d %b"), "revenue": weekly_map.get(d, 0)})

    # Last 6 months
    monthly_chart = []
    cur_year, cur_month = today.year, today.month
    months_list = []
    for _ in range(6):
        months_list.append((cur_year, cur_month))
        cur_month -= 1
        if cur_month == 0:
            cur_month = 12
            cur_year -= 1
    for y, m in reversed(months_list):
        key = f"{y:04d}-{m:02d}"
        label = date(y, m, 1).strftime("%b %Y")
        monthly_chart.append({"label": label, "revenue": monthly_map.get(key, 0)})

    recent_enquiries_rows = (
        await db.execute(
            select(Enquiry)
            .options(selectinload(Enquiry.candidate))
            .order_by(Enquiry.created_at.desc())
            .limit(6)
        )
    ).scalars().all()
    recent_enquiries = [
        {
            "id": e.id,
            "candidate_id": e.candidate_id,
            "candidate_name": e.candidate.full_name,
            "phone": e.candidate.phone,
            "education": e.education,
            "service_interest": e.service_interest,
            "status": e.candidate.status,
            "created_at": e.created_at,
        }
        for e in recent_enquiries_rows
    ]

    todays_schedule_rows = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot), selectinload(Booking.candidate))
            .join(TimeSlot, Booking.slot_id == TimeSlot.id)
            .where(and_(TimeSlot.slot_date == today, Booking.status.in_(["Confirmed", "Completed"])))
            .order_by(TimeSlot.start_time)
        )
    ).scalars().all()

    upcoming_rows = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot), selectinload(Booking.candidate))
            .join(TimeSlot, Booking.slot_id == TimeSlot.id)
            .where(and_(TimeSlot.slot_date >= today, Booking.status == "Confirmed"))
            .order_by(TimeSlot.slot_date, TimeSlot.start_time)
            .limit(8)
        )
    ).scalars().all()

    followups_rows = (
        await db.execute(
            select(Candidate)
            .where(
                and_(
                    Candidate.follow_up_done.is_(False),
                    Candidate.status.in_(["New", "Contacted", "Interested"]),
                )
            )
            .order_by(Candidate.follow_up_at.asc().nullslast(), Candidate.created_at.desc())
            .limit(8)
        )
    ).scalars().all()

    return {
        "cards": {
            "total_enquiries": total_enquiries,
            "total_bookings": total_bookings,
            "today_sessions": today_sessions,
            "upcoming_sessions": upcoming_sessions_count,
            "pending_followups": pending_followups_count,
            "total_revenue": total_revenue,
        },
        "weekly_revenue": weekly_chart,
        "monthly_revenue": monthly_chart,
        "recent_enquiries": recent_enquiries,
        "todays_schedule": [BookingOut.model_validate(b) for b in todays_schedule_rows],
        "upcoming_sessions": [BookingOut.model_validate(b) for b in upcoming_rows],
        "followups_required": [CandidateOut.model_validate(c) for c in followups_rows],
    }


# ---------- 2. Candidate CRM ----------
VALID_CANDIDATE_STATUSES = {"New", "Contacted", "Interested", "Booked", "Not Interested"}


def _phone_match_key(phone: str) -> str:
    digits = "".join(ch for ch in phone if ch.isdigit())
    if len(digits) >= 10:
        return digits[-10:]
    return digits


@router.get("/candidates", response_model=list[CandidateOut])
async def list_candidates(
    q: str = "",
    status_filter: str = Query(default="", alias="status"),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Candidate).order_by(Candidate.created_at.desc())
    if status_filter:
        stmt = stmt.where(Candidate.status == status_filter)
    if q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Candidate.full_name.ilike(like),
                Candidate.email.ilike(like),
                Candidate.phone.ilike(like),
                Candidate.education.ilike(like),
                Candidate.career_problem.ilike(like),
            )
        )
    return (await db.execute(stmt)).scalars().all()


@router.post("/candidates", response_model=CandidateOut, status_code=status.HTTP_201_CREATED)
async def create_candidate(payload: CandidateCreate, db: AsyncSession = Depends(get_db)):
    clean_name = payload.full_name.strip()
    clean_phone = payload.phone.strip()
    clean_email = str(payload.email).lower().strip()
    clean_education = payload.education.strip()
    clean_problem = payload.career_problem.strip()
    clean_service = payload.service_interest.strip() or "One-to-One Live Career Guidance"
    clean_source = payload.source.strip() or "admin_manual"

    if len(clean_name) < 2:
        raise HTTPException(status_code=400, detail="Full name must be at least 2 characters.")
    if len(clean_phone) < 8:
        raise HTTPException(status_code=400, detail="Phone number must be at least 8 characters.")
    if len(clean_education) < 2:
        raise HTTPException(status_code=400, detail="Qualification must be at least 2 characters.")
    if len(clean_problem) < 10:
        raise HTTPException(status_code=400, detail="Career concern must be at least 10 characters.")
    if payload.status not in VALID_CANDIDATE_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid candidate status")

    existing_email = (
        await db.execute(
            select(Candidate).where(func.lower(Candidate.email) == clean_email).limit(1)
        )
    ).scalar_one_or_none()
    if existing_email:
        raise HTTPException(
            status_code=409,
            detail=f"A lead with email '{clean_email}' already exists ({existing_email.full_name}).",
        )

    target_phone_key = _phone_match_key(clean_phone)
    existing_phone_rows = (
        await db.execute(select(Candidate.id, Candidate.full_name, Candidate.phone))
    ).all()
    for _, existing_name, existing_phone in existing_phone_rows:
        if existing_phone.strip() == clean_phone or (
            len(target_phone_key) >= 8 and _phone_match_key(existing_phone) == target_phone_key
        ):
            raise HTTPException(
                status_code=409,
                detail=f"A lead with phone '{clean_phone}' already exists ({existing_name}).",
            )

    candidate = Candidate(
        full_name=clean_name,
        phone=clean_phone,
        email=clean_email,
        education=clean_education,
        career_problem=clean_problem,
        status=payload.status,
        session_notes=payload.session_notes.strip(),
        follow_up_at=payload.follow_up_at,
        follow_up_done=payload.follow_up_done,
    )
    db.add(candidate)
    await db.flush()

    enquiry = Enquiry(
        candidate_id=candidate.id,
        service_interest=clean_service,
        education=clean_education,
        career_problem=clean_problem,
        source=clean_source,
    )
    db.add(enquiry)
    await db.commit()
    await db.refresh(candidate)
    return candidate


@router.get("/candidates/{candidate_id}")
async def get_candidate_detail(candidate_id: int, db: AsyncSession = Depends(get_db)):
    candidate = (
        await db.execute(
            select(Candidate)
            .options(
                selectinload(Candidate.enquiries),
                selectinload(Candidate.bookings).selectinload(Booking.slot),
                selectinload(Candidate.payments),
            )
            .where(Candidate.id == candidate_id)
        )
    ).scalar_one_or_none()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    return {
        "candidate": CandidateOut.model_validate(candidate),
        "enquiries": [
            {
                "id": e.id,
                "service_interest": e.service_interest,
                "education": e.education,
                "career_problem": e.career_problem,
                "source": e.source,
                "created_at": e.created_at,
            }
            for e in candidate.enquiries
        ],
        "bookings": [BookingOut.model_validate(b) for b in candidate.bookings],
        "payments": [PaymentOut.model_validate(p) for p in candidate.payments],
    }


@router.patch("/candidates/{candidate_id}", response_model=CandidateOut)
async def update_candidate(
    candidate_id: int, payload: CandidateUpdate, db: AsyncSession = Depends(get_db)
):
    candidate = (
        await db.execute(select(Candidate).where(Candidate.id == candidate_id))
    ).scalar_one_or_none()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    if payload.status is not None:
        if payload.status not in VALID_CANDIDATE_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid candidate status")
        candidate.status = payload.status
    if payload.session_notes is not None:
        candidate.session_notes = payload.session_notes
    if payload.follow_up_at is not None:
        candidate.follow_up_at = payload.follow_up_at
    if payload.follow_up_done is not None:
        candidate.follow_up_done = payload.follow_up_done

    await db.commit()
    await db.refresh(candidate)
    return candidate


@router.delete("/candidates/{candidate_id}")
async def delete_candidate(candidate_id: int, db: AsyncSession = Depends(get_db)):
    candidate = (
        await db.execute(
            select(Candidate)
            .options(selectinload(Candidate.bookings))
            .where(Candidate.id == candidate_id)
        )
    ).scalar_one_or_none()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    affected_slot_ids = {b.slot_id for b in candidate.bookings}

    # Explicitly detach linked user accounts so SQLite (without FK pragma) stays consistent
    await db.execute(
        update(UserAccount)
        .where(UserAccount.candidate_id == candidate_id)
        .values(candidate_id=None)
    )

    await db.delete(candidate)
    await db.flush()

    if affected_slot_ids:
        remaining_confirmed_slot_ids = set(
            (
                await db.execute(
                    select(Booking.slot_id).where(
                        and_(
                            Booking.slot_id.in_(affected_slot_ids),
                            Booking.status == "Confirmed",
                        )
                    )
                )
            )
            .scalars()
            .all()
        )
        slots_to_free = affected_slot_ids - remaining_confirmed_slot_ids
        if slots_to_free:
            await db.execute(
                update(TimeSlot)
                .where(TimeSlot.id.in_(slots_to_free))
                .values(is_booked=False)
            )

    await db.commit()
    return {"deleted": True, "id": candidate_id}


# ---------- 3. Booking & Calendar Management ----------
@router.get("/slots", response_model=list[TimeSlotOut])
async def list_all_slots(db: AsyncSession = Depends(get_db)):
    return (
        await db.execute(select(TimeSlot).order_by(TimeSlot.slot_date.asc(), TimeSlot.start_time.asc()))
    ).scalars().all()


@router.post("/slots", response_model=TimeSlotOut, status_code=status.HTTP_201_CREATED)
async def create_slot(payload: TimeSlotCreate, db: AsyncSession = Depends(get_db)):
    day_slots = (
        await db.execute(select(TimeSlot).where(TimeSlot.slot_date == payload.slot_date))
    ).scalars().all()
    if any(s.start_time == payload.start_time for s in day_slots):
        raise HTTPException(status_code=409, detail="A slot already exists for that date and start time.")

    start_min = time_to_minutes(payload.start_time)
    end_min = time_to_minutes(payload.end_time)
    if slot_conflicts_with_existing_slots(start_min, end_min, day_slots):
        raise HTTPException(
            status_code=409,
            detail="Slots must have at least a 30-minute gap between sessions to avoid overrun conflicts.",
        )

    slot = TimeSlot(
        slot_date=payload.slot_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        duration_minutes=payload.duration_minutes,
        is_available=payload.is_available,
        is_booked=False,
    )
    db.add(slot)
    await db.commit()
    await db.refresh(slot)
    return slot


@router.post("/slots/bulk")
async def create_bulk_slots(payload: BulkSlotsCreate, db: AsyncSession = Depends(get_db)):
    if payload.end_date < payload.start_date:
        raise HTTPException(status_code=400, detail="end_date must be on or after start_date")
    if (payload.end_date - payload.start_date).days > 60:
        raise HTTPException(status_code=400, detail="Bulk creation limited to 60 days at a time")

    created_count = 0
    skipped_count = 0
    cur = payload.start_date
    while cur <= payload.end_date:
        day_slots = list(
            (await db.execute(select(TimeSlot).where(TimeSlot.slot_date == cur))).scalars().all()
        )
        for t in payload.times:
            t_clean = t.strip()
            if any(s.start_time == t_clean for s in day_slots):
                skipped_count += 1
                continue
            start_dt = datetime.combine(cur, datetime.strptime(t_clean, "%H:%M").time())
            end_dt = start_dt + timedelta(minutes=payload.duration_minutes)
            start_min = time_to_minutes(t_clean)
            end_min = start_min + payload.duration_minutes
            if slot_conflicts_with_existing_slots(start_min, end_min, day_slots):
                skipped_count += 1
                continue
            new_slot = TimeSlot(
                slot_date=cur,
                start_time=t_clean,
                end_time=end_dt.strftime("%H:%M"),
                duration_minutes=payload.duration_minutes,
                is_available=True,
                is_booked=False,
            )
            db.add(new_slot)
            day_slots.append(new_slot)
            created_count += 1
        cur += timedelta(days=1)

    await db.commit()
    return {"created": created_count, "skipped": skipped_count}


@router.patch("/slots/{slot_id}", response_model=TimeSlotOut)
async def toggle_slot_availability(
    slot_id: int, is_available: bool, db: AsyncSession = Depends(get_db)
):
    slot = (await db.execute(select(TimeSlot).where(TimeSlot.id == slot_id))).scalar_one_or_none()
    if not slot:
        raise HTTPException(status_code=404, detail="Slot not found")
    slot.is_available = is_available
    await db.commit()
    await db.refresh(slot)
    return slot


@router.delete("/slots/{slot_id}")
async def delete_slot(slot_id: int, db: AsyncSession = Depends(get_db)):
    slot = (await db.execute(select(TimeSlot).where(TimeSlot.id == slot_id))).scalar_one_or_none()
    if not slot:
        raise HTTPException(status_code=404, detail="Slot not found")
    has_booking = (
        await db.execute(select(Booking).where(Booking.slot_id == slot_id).limit(1))
    ).scalar_one_or_none()
    if has_booking:
        raise HTTPException(
            status_code=400,
            detail="Slot has booking history and cannot be deleted; mark it unavailable instead.",
        )
    await db.delete(slot)
    await db.commit()
    return {"deleted": True}


@router.get("/bookings", response_model=list[BookingOut])
async def list_bookings(status_filter: str = Query(default="", alias="status"), db: AsyncSession = Depends(get_db)):
    stmt = (
        select(Booking)
        .options(selectinload(Booking.slot), selectinload(Booking.candidate))
        .order_by(Booking.created_at.desc())
    )
    if status_filter:
        stmt = stmt.where(Booking.status == status_filter)
    return (await db.execute(stmt)).scalars().all()


@router.patch("/bookings/{booking_id}", response_model=BookingOut)
async def update_booking(
    booking_id: int, payload: BookingAdminUpdate, db: AsyncSession = Depends(get_db)
):
    booking = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot), selectinload(Booking.candidate))
            .where(Booking.id == booking_id)
        )
    ).scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    site = (await db.execute(select(SiteSettings).where(SiteSettings.id == 1))).scalar_one_or_none()
    rescheduled = False
    cancelled = False

    if payload.slot_id is not None and payload.slot_id != booking.slot_id:
        new_slot = (
            await db.execute(select(TimeSlot).where(TimeSlot.id == payload.slot_id))
        ).scalar_one_or_none()
        if not new_slot or not new_slot.is_available or new_slot.is_booked:
            raise HTTPException(status_code=409, detail="Target reschedule slot is not available")
        now = datetime.now(timezone.utc)
        active_on_day = (
            await db.execute(
                select(Booking)
                .options(selectinload(Booking.slot))
                .join(TimeSlot, Booking.slot_id == TimeSlot.id)
                .where(
                    and_(
                        TimeSlot.slot_date == new_slot.slot_date,
                        Booking.id != booking.id,
                        or_(
                            Booking.status == "Confirmed",
                            and_(
                                Booking.status == "Pending",
                                Booking.hold_expires_at.is_not(None),
                                Booking.hold_expires_at > now,
                            ),
                        ),
                    )
                )
            )
        ).scalars().all()
        if slot_conflicts_with_bookings(
            new_slot,
            booking_duration_minutes(booking, new_slot),
            active_on_day,
            exclude_booking_id=booking.id,
        ):
            raise HTTPException(
                status_code=409,
                detail="Target reschedule slot conflicts with an adjacent session's 30-minute buffer gap.",
            )
        old_slot = booking.slot
        old_slot.is_booked = False
        new_slot.is_booked = booking.status == "Confirmed"
        booking.slot_id = new_slot.id
        rescheduled = True

    if payload.meet_link is not None:
        booking.meet_link = payload.meet_link.strip()
    if payload.notes is not None:
        booking.notes = payload.notes

    if payload.status is not None:
        valid_statuses = {"Pending", "Confirmed", "Completed", "Cancelled"}
        if payload.status not in valid_statuses:
            raise HTTPException(status_code=400, detail="Invalid booking status")
        if payload.status == "Cancelled" and booking.status != "Cancelled":
            booking.slot.is_booked = False
            cancelled = True
        elif payload.status == "Confirmed" and booking.status != "Confirmed":
            # Only allow admin manual confirmation if a payment succeeded, or enforce transparency
            paid = (
                await db.execute(
                    select(Payment).where(
                        and_(Payment.booking_id == booking.id, Payment.status == "Success")
                    )
                )
            ).scalar_one_or_none()
            if not paid:
                raise HTTPException(
                    status_code=400,
                    detail="Bookings can only be confirmed after verified payment success.",
                )
            booking.slot.is_booked = True
        booking.status = payload.status

    await db.commit()
    refreshed = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot), selectinload(Booking.candidate))
            .where(Booking.id == booking.id)
        )
    ).scalar_one()

    actual_duration = booking_duration_minutes(refreshed, refreshed.slot)
    actual_end = effective_end_time(refreshed.slot.start_time, actual_duration)
    slot_label = (
        f"{refreshed.slot.slot_date.strftime('%d %b %Y')} at "
        f"{refreshed.slot.start_time}–{actual_end} ({actual_duration} mins)"
    )
    in_app_meet_url = (
        f"{settings.FRONTEND_URL.rstrip('/')}/meet/{refreshed.meet_room_code}"
        if refreshed.meet_room_code
        else ""
    )
    resolved_meet_link = refreshed.meet_link or in_app_meet_url or "Will be shared shortly."
    if rescheduled:
        await log_and_notify(
            db,
            event_type="session_rescheduled",
            admin_subject=f"Session Rescheduled: {refreshed.candidate.full_name}",
            admin_message=f"Booking #{refreshed.id} moved to {slot_label}.",
            candidate_email=refreshed.candidate.email,
            candidate_phone=refreshed.candidate.phone,
            candidate_subject="Your 9to5withChanchal Session Has Been Rescheduled",
            candidate_message=(
                f"Hi {refreshed.candidate.full_name},\n\n"
                f"Your career guidance session has been rescheduled to {slot_label}.\n"
                f"Meet link: {resolved_meet_link}"
            ),
            admin_email=site.contact_email if site else "",
        )
    elif cancelled:
        await log_and_notify(
            db,
            event_type="session_cancelled",
            admin_subject=f"Session Cancelled: {refreshed.candidate.full_name}",
            admin_message=f"Booking #{refreshed.id} ({slot_label}) was cancelled.",
            candidate_email=refreshed.candidate.email,
            candidate_phone=refreshed.candidate.phone,
            candidate_subject="Your 9to5withChanchal Session Was Cancelled",
            candidate_message=(
                f"Hi {refreshed.candidate.full_name},\n\n"
                f"Your session scheduled for {slot_label} has been cancelled. "
                f"Please contact us if you would like to reschedule."
            ),
            admin_email=site.contact_email if site else "",
        )

    return (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot), selectinload(Booking.candidate))
            .where(Booking.id == booking.id)
        )
    ).scalar_one()


# ---------- 4. Payment & Revenue Management ----------
@router.get("/payments")
async def list_payments(status_filter: str = Query(default="", alias="status"), db: AsyncSession = Depends(get_db)):
    stmt = (
        select(Payment)
        .options(selectinload(Payment.candidate), selectinload(Payment.booking))
        .order_by(Payment.created_at.desc())
    )
    if status_filter:
        stmt = stmt.where(Payment.status == status_filter)
    payments = (await db.execute(stmt)).scalars().all()

    all_payments = (
        await db.execute(select(Payment).options(selectinload(Payment.booking)))
    ).scalars().all()

    summary = {
        "successful_count": sum(1 for p in all_payments if p.status == "Success"),
        "pending_count": sum(1 for p in all_payments if p.status == "Pending"),
        "failed_count": sum(1 for p in all_payments if p.status == "Failed"),
        "refunded_count": sum(1 for p in all_payments if p.status == "Refunded"),
        "total_revenue": sum(p.amount_inr for p in all_payments if p.status == "Success"),
        "refunded_amount": sum(p.amount_inr for p in all_payments if p.status == "Refunded"),
    }

    session_revenue: dict[str, int] = defaultdict(int)
    for p in all_payments:
        if p.status == "Success" and p.booking:
            session_revenue[p.booking.service_name] += p.amount_inr

    return {
        "summary": summary,
        "session_revenue": [
            {"service_name": k, "revenue": v} for k, v in session_revenue.items()
        ],
        "payments": [PaymentOut.model_validate(p) for p in payments],
    }


@router.get("/payments/export")
async def export_payments_csv(db: AsyncSession = Depends(get_db)):
    payments = (
        await db.execute(
            select(Payment)
            .options(selectinload(Payment.candidate), selectinload(Payment.booking))
            .order_by(Payment.created_at.desc())
        )
    ).scalars().all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Payment ID",
            "Candidate",
            "Email",
            "Phone",
            "Service",
            "Gateway",
            "Order ID",
            "UTR / Transaction ID",
            "Amount (INR)",
            "Status",
            "Paid At",
            "Created At",
        ]
    )
    for p in payments:
        writer.writerow(
            [
                p.id,
                p.candidate.full_name if p.candidate else "",
                p.candidate.email if p.candidate else "",
                p.candidate.phone if p.candidate else "",
                p.booking.service_name if p.booking else "",
                p.gateway,
                p.razorpay_order_id,
                p.razorpay_payment_id or "",
                p.amount_inr,
                p.status,
                p.paid_at.isoformat() if p.paid_at else "",
                p.created_at.isoformat() if p.created_at else "",
            ]
        )

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="9to5withchanchal-payments.csv"'},
    )


@router.post("/payments/{payment_id}/approve", response_model=PaymentOut)
async def approve_pending_payment(payment_id: int, db: AsyncSession = Depends(get_db)):
    stmt = (
        select(Payment).options(selectinload(Payment.candidate)).where(Payment.id == payment_id)
    )
    if db.bind and db.bind.dialect.name != "sqlite":
        stmt = stmt.with_for_update()
    payment = (await db.execute(stmt)).scalar_one_or_none()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.status == "Success":
        out = PaymentOut.model_validate(payment)
        out.message = "Already approved"
        return out
    if payment.status != "Pending":
        raise HTTPException(status_code=400, detail="Only pending payments can be approved")

    txn_id = payment.razorpay_payment_id or f"UPI_VERIFIED_{payment.id}"
    await _confirm_booking_payment(db, payment, razorpay_payment_id=txn_id)
    refreshed = (
        await db.execute(
            select(Payment).options(selectinload(Payment.candidate)).where(Payment.id == payment.id)
        )
    ).scalar_one()
    out = PaymentOut.model_validate(refreshed)
    out.message = "Payment approved and confirmation email sent."
    return out


@router.post("/payments/{payment_id}/reject", response_model=PaymentOut)
async def reject_pending_payment(
    payment_id: int,
    payload: RefundRequest,
    db: AsyncSession = Depends(get_db),
):
    payment = (
        await db.execute(
            select(Payment)
            .options(
                selectinload(Payment.candidate),
                selectinload(Payment.booking).selectinload(Booking.slot),
            )
            .where(Payment.id == payment_id)
        )
    ).scalar_one_or_none()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.status != "Pending":
        raise HTTPException(status_code=400, detail="Only pending payments can be rejected")

    reason = payload.reason.strip() or "UPI payment could not be verified."
    payment.status = "Failed"
    payment.failure_reason = reason

    booking = payment.booking
    if booking and booking.status == "Pending":
        booking.status = "Cancelled"
        booking.hold_expires_at = None
        if booking.slot:
            booking.slot.is_booked = False

    await db.commit()

    if payment.candidate and payment.candidate.email:
        await log_and_notify(
            db,
            event_type="upi_payment_rejected",
            admin_subject=f"UPI Payment Rejected: {payment.candidate.full_name}",
            admin_message=f"Rejected payment #{payment.id} (UTR: {payment.razorpay_payment_id or 'N/A'}): {reason}",
            candidate_email=payment.candidate.email,
            candidate_subject="Action Needed: Your 9to5withChanchal Payment Could Not Be Verified",
            candidate_message=(
                f"Hi {payment.candidate.full_name},\n\n"
                f"We could not verify your UPI payment (Reference: {payment.razorpay_payment_id or 'N/A'}) "
                f"for ₹{payment.amount_inr}.\n"
                f"Reason: {reason}\n\n"
                f"If the amount was debited, please reply to this email or message us on WhatsApp with a screenshot.\n\n"
                f"Warm regards,\n9to5withChanchal"
            ),
        )

    return (
        await db.execute(
            select(Payment).options(selectinload(Payment.candidate)).where(Payment.id == payment.id)
        )
    ).scalar_one()


@router.post("/payments/{payment_id}/refund", response_model=PaymentOut)
async def mark_payment_refunded(
    payment_id: int, payload: RefundRequest, db: AsyncSession = Depends(get_db)
):
    payment = (
        await db.execute(
            select(Payment).options(selectinload(Payment.candidate)).where(Payment.id == payment_id)
        )
    ).scalar_one_or_none()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.status != "Success":
        raise HTTPException(status_code=400, detail="Only successful payments can be marked refunded")

    payment.status = "Refunded"
    payment.refund_id = payload.refund_id.strip() or f"manual_refund_{payment.id}"
    if payload.reason:
        payment.failure_reason = payload.reason
    await db.commit()
    return (
        await db.execute(
            select(Payment).options(selectinload(Payment.candidate)).where(Payment.id == payment.id)
        )
    ).scalar_one()


# ---------- 5. Job Vacancy Management ----------
@router.get("/jobs", response_model=list[JobVacancyOut])
async def list_all_jobs(db: AsyncSession = Depends(get_db)):
    return (await db.execute(select(JobVacancy).order_by(JobVacancy.created_at.desc()))).scalars().all()


@router.post("/jobs", response_model=JobVacancyOut, status_code=status.HTTP_201_CREATED)
async def create_job(payload: JobVacancyCreate, db: AsyncSession = Depends(get_db)):
    job = JobVacancy(**payload.model_dump())
    db.add(job)
    await db.commit()
    await db.refresh(job)
    return job


@router.patch("/jobs/{job_id}", response_model=JobVacancyOut)
async def update_job(job_id: int, payload: JobVacancyUpdate, db: AsyncSession = Depends(get_db)):
    job = (await db.execute(select(JobVacancy).where(JobVacancy.id == job_id))).scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job vacancy not found")
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(job, field, val)
    await db.commit()
    await db.refresh(job)
    return job


@router.delete("/jobs/{job_id}")
async def delete_job(job_id: int, db: AsyncSession = Depends(get_db)):
    job = (await db.execute(select(JobVacancy).where(JobVacancy.id == job_id))).scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job vacancy not found")
    await db.delete(job)
    await db.commit()
    return {"deleted": True}


# ---------- 6. Testimonials Management ----------
@router.get("/testimonials", response_model=list[TestimonialOut])
async def list_all_testimonials(db: AsyncSession = Depends(get_db)):
    return (
        await db.execute(select(Testimonial).order_by(Testimonial.created_at.desc()))
    ).scalars().all()


@router.patch("/testimonials/{testimonial_id}", response_model=TestimonialOut)
async def update_testimonial_status(
    testimonial_id: int, payload: TestimonialStatusUpdate, db: AsyncSession = Depends(get_db)
):
    review = (
        await db.execute(select(Testimonial).where(Testimonial.id == testimonial_id))
    ).scalar_one_or_none()
    if not review:
        raise HTTPException(status_code=404, detail="Testimonial not found")
    review.status = payload.status
    await db.commit()
    await db.refresh(review)
    return review


@router.delete("/testimonials/{testimonial_id}")
async def delete_testimonial(testimonial_id: int, db: AsyncSession = Depends(get_db)):
    review = (
        await db.execute(select(Testimonial).where(Testimonial.id == testimonial_id))
    ).scalar_one_or_none()
    if not review:
        raise HTTPException(status_code=404, detail="Testimonial not found")
    await db.delete(review)
    await db.commit()
    return {"deleted": True}


# ---------- 7. Website CMS ----------
@router.get("/cms")
async def get_cms_bundle(db: AsyncSession = Depends(get_db)):
    site = (await db.execute(select(SiteSettings).where(SiteSettings.id == 1))).scalar_one_or_none()
    services = (
        await db.execute(select(ServiceItem).order_by(ServiceItem.sort_order, ServiceItem.id))
    ).scalars().all()
    faqs = (
        await db.execute(select(FaqItem).order_by(FaqItem.sort_order, FaqItem.id))
    ).scalars().all()
    return {
        "settings": SiteSettingsOut.model_validate(site) if site else None,
        "services": [ServiceItemOut.model_validate(s) for s in services],
        "faqs": [FaqItemOut.model_validate(f) for f in faqs],
    }


@router.patch("/cms/settings", response_model=SiteSettingsOut)
async def update_site_settings(payload: SiteSettingsUpdate, db: AsyncSession = Depends(get_db)):
    site = (await db.execute(select(SiteSettings).where(SiteSettings.id == 1))).scalar_one_or_none()
    if not site:
        raise HTTPException(status_code=404, detail="Site settings not initialized")
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(site, field, val)
    await db.commit()
    await db.refresh(site)
    return site


@router.post("/cms/upload")
async def upload_cms_image(file: UploadFile = File(...)):
    allowed = {".png", ".jpg", ".jpeg", ".webp"}
    ext = Path(file.filename or "").suffix.lower()
    if ext not in allowed:
        raise HTTPException(status_code=400, detail="Only PNG, JPG, JPEG, and WEBP images are allowed.")

    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image size must be under 5 MB.")

    upload_dir = Path(settings.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{secrets.token_hex(12)}{ext}"
    (upload_dir / filename).write_bytes(content)
    return {"url": f"/uploads/{filename}"}


@router.post("/cms/services", response_model=ServiceItemOut, status_code=status.HTTP_201_CREATED)
async def create_service(payload: ServiceItemBase, db: AsyncSession = Depends(get_db)):
    svc = ServiceItem(**payload.model_dump())
    db.add(svc)
    await db.commit()
    await db.refresh(svc)
    return svc


@router.patch("/cms/services/{service_id}", response_model=ServiceItemOut)
async def update_service(
    service_id: int, payload: ServiceItemBase, db: AsyncSession = Depends(get_db)
):
    svc = (await db.execute(select(ServiceItem).where(ServiceItem.id == service_id))).scalar_one_or_none()
    if not svc:
        raise HTTPException(status_code=404, detail="Service not found")
    for field, val in payload.model_dump().items():
        setattr(svc, field, val)
    await db.commit()
    await db.refresh(svc)
    return svc


@router.delete("/cms/services/{service_id}")
async def delete_service(service_id: int, db: AsyncSession = Depends(get_db)):
    svc = (await db.execute(select(ServiceItem).where(ServiceItem.id == service_id))).scalar_one_or_none()
    if not svc:
        raise HTTPException(status_code=404, detail="Service not found")
    await db.delete(svc)
    await db.commit()
    return {"deleted": True}


@router.post("/cms/faqs", response_model=FaqItemOut, status_code=status.HTTP_201_CREATED)
async def create_faq(payload: FaqItemBase, db: AsyncSession = Depends(get_db)):
    faq = FaqItem(**payload.model_dump())
    db.add(faq)
    await db.commit()
    await db.refresh(faq)
    return faq


@router.patch("/cms/faqs/{faq_id}", response_model=FaqItemOut)
async def update_faq(faq_id: int, payload: FaqItemBase, db: AsyncSession = Depends(get_db)):
    faq = (await db.execute(select(FaqItem).where(FaqItem.id == faq_id))).scalar_one_or_none()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ not found")
    for field, val in payload.model_dump().items():
        setattr(faq, field, val)
    await db.commit()
    await db.refresh(faq)
    return faq


@router.delete("/cms/faqs/{faq_id}")
async def delete_faq(faq_id: int, db: AsyncSession = Depends(get_db)):
    faq = (await db.execute(select(FaqItem).where(FaqItem.id == faq_id))).scalar_one_or_none()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ not found")
    await db.delete(faq)
    await db.commit()
    return {"deleted": True}


# ---------- 8. Notifications ----------
@router.get("/notifications")
async def list_notifications(db: AsyncSession = Depends(get_db)):
    items = (
        await db.execute(select(NotificationLog).order_by(NotificationLog.created_at.desc()).limit(60))
    ).scalars().all()
    unread_count = sum(1 for n in items if n.channel == "in_app" and not n.is_read)
    return {
        "unread_count": unread_count,
        "notifications": [NotificationOut.model_validate(n) for n in items],
    }


@router.post("/notifications/mark-read")
async def mark_notifications_read(db: AsyncSession = Depends(get_db)):
    items = (
        await db.execute(
            select(NotificationLog).where(
                and_(NotificationLog.channel == "in_app", NotificationLog.is_read.is_(False))
            )
        )
    ).scalars().all()
    for item in items:
        item.is_read = True
        item.delivery_status = "read"
    await db.commit()
    return {"marked": len(items)}


@router.delete("/notifications/{notification_id}")
async def delete_notification(notification_id: int, db: AsyncSession = Depends(get_db)):
    item = (
        await db.execute(select(NotificationLog).where(NotificationLog.id == notification_id))
    ).scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Notification not found")
    await db.delete(item)
    await db.commit()
    return {"deleted": True, "id": notification_id}


@router.delete("/notifications")
async def clear_all_notifications(db: AsyncSession = Depends(get_db)):
    items = (await db.execute(select(NotificationLog))).scalars().all()
    count = len(items)
    for item in items:
        await db.delete(item)
    await db.commit()
    return {"deleted": count}


# ---------- 9. User Accounts (List, Suspend, Block, Unblock) ----------
def _serialize_admin_user(
    user: UserAccount,
    *,
    now: datetime,
    bookings_by_cid: dict[int, int],
    payments_by_cid: dict[int, int],
    paid_total_by_cid: dict[int, int],
) -> AdminUserAccountOut:
    cid = user.candidate_id
    eff_status = get_user_effective_status(user, now=now)
    susp_until = (
        user.suspended_until
        if user.suspended_until is None or user.suspended_until.tzinfo is not None
        else user.suspended_until.replace(tzinfo=timezone.utc)
    )
    return AdminUserAccountOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone or "",
        auth_provider=user.auth_provider or "email",
        candidate_id=cid,
        is_blocked=bool(user.is_blocked),
        suspended_until=susp_until,
        restriction_reason=user.restriction_reason or "",
        effective_status=eff_status,  # type: ignore[arg-type]
        bookings_count=bookings_by_cid.get(cid, 0) if cid else 0,
        payments_count=payments_by_cid.get(cid, 0) if cid else 0,
        total_paid_inr=paid_total_by_cid.get(cid, 0) if cid else 0,
        created_at=user.created_at,
    )


@router.get("/users")
async def list_user_accounts(
    q: str = Query(default="", max_length=120),
    status_filter: str = Query(default="", alias="status"),
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    stmt = select(UserAccount).order_by(UserAccount.created_at.desc())
    clean_q = q.strip().lower()
    if clean_q:
        pattern = f"%{clean_q}%"
        stmt = stmt.where(
            or_(
                func.lower(UserAccount.full_name).like(pattern),
                func.lower(UserAccount.email).like(pattern),
                func.lower(UserAccount.phone).like(pattern),
            )
        )
    users = (await db.execute(stmt)).scalars().all()

    all_users = (await db.execute(select(UserAccount))).scalars().all()
    counts = {"total": len(all_users), "active": 0, "suspended": 0, "blocked": 0}
    for u in all_users:
        st = get_user_effective_status(u, now=now).lower()
        if st in counts:
            counts[st] += 1

    cids = [u.candidate_id for u in users if u.candidate_id]
    bookings_by_cid: dict[int, int] = defaultdict(int)
    payments_by_cid: dict[int, int] = defaultdict(int)
    paid_total_by_cid: dict[int, int] = defaultdict(int)

    if cids:
        booking_counts = (
            await db.execute(
                select(Booking.candidate_id, func.count(Booking.id))
                .where(Booking.candidate_id.in_(cids))
                .group_by(Booking.candidate_id)
            )
        ).all()
        for cid, cnt in booking_counts:
            bookings_by_cid[cid] = int(cnt)

        payment_rows = (
            await db.execute(
                select(Payment.candidate_id, Payment.status, Payment.amount_inr).where(
                    Payment.candidate_id.in_(cids)
                )
            )
        ).all()
        for cid, p_status, amt in payment_rows:
            payments_by_cid[cid] += 1
            if p_status == "Success":
                paid_total_by_cid[cid] += int(amt or 0)

    filter_key = status_filter.strip().lower()
    result: list[AdminUserAccountOut] = []
    for u in users:
        item = _serialize_admin_user(
            u,
            now=now,
            bookings_by_cid=bookings_by_cid,
            payments_by_cid=payments_by_cid,
            paid_total_by_cid=paid_total_by_cid,
        )
        if filter_key and filter_key != "all" and item.effective_status.lower() != filter_key:
            continue
        result.append(item)

    return {"counts": counts, "users": result}


@router.patch("/users/{user_id}/access", response_model=AdminUserAccountOut)
async def update_user_access(
    user_id: int,
    payload: UserAccessUpdate,
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    user = (
        await db.execute(select(UserAccount).where(UserAccount.id == user_id))
    ).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User account not found")

    clean_reason = payload.reason.strip()
    if payload.action == "activate":
        user.is_blocked = False
        user.suspended_until = None
        user.restriction_reason = ""
    elif payload.action == "block":
        user.is_blocked = True
        user.suspended_until = None
        user.restriction_reason = clean_reason
    elif payload.action == "suspend":
        if payload.suspended_until is not None:
            until = (
                payload.suspended_until
                if payload.suspended_until.tzinfo is not None
                else payload.suspended_until.replace(tzinfo=timezone.utc)
            )
            until = until.astimezone(timezone.utc)
        elif payload.duration_hours is not None:
            until = now + timedelta(hours=payload.duration_hours)
        else:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please provide duration_hours or suspended_until to suspend a user.",
            )
        if until <= now:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Suspension end time must be in the future.",
            )
        user.is_blocked = False
        user.suspended_until = until
        user.restriction_reason = clean_reason

    await db.commit()
    await db.refresh(user)

    bookings_by_cid: dict[int, int] = defaultdict(int)
    payments_by_cid: dict[int, int] = defaultdict(int)
    paid_total_by_cid: dict[int, int] = defaultdict(int)
    if user.candidate_id:
        bookings_by_cid[user.candidate_id] = (
            await db.execute(
                select(func.count(Booking.id)).where(Booking.candidate_id == user.candidate_id)
            )
        ).scalar() or 0
        payment_rows = (
            await db.execute(
                select(Payment.status, Payment.amount_inr).where(
                    Payment.candidate_id == user.candidate_id
                )
            )
        ).all()
        payments_by_cid[user.candidate_id] = len(payment_rows)
        paid_total_by_cid[user.candidate_id] = sum(
            int(amt or 0) for p_status, amt in payment_rows if p_status == "Success"
        )

    return _serialize_admin_user(
        user,
        now=now,
        bookings_by_cid=bookings_by_cid,
        payments_by_cid=payments_by_cid,
        paid_total_by_cid=paid_total_by_cid,
    )


@router.delete("/users/{user_id}")
async def delete_user_account(user_id: int, db: AsyncSession = Depends(get_db)):
    user = (
        await db.execute(select(UserAccount).where(UserAccount.id == user_id))
    ).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User account not found")

    await db.delete(user)
    await db.commit()
    return {"deleted": True, "id": user_id}
