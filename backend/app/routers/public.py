from datetime import date, datetime, timezone
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.config import settings
from app.database import get_db
from app.models import (
    Booking,
    Candidate,
    Enquiry,
    FaqItem,
    JobVacancy,
    ServiceItem,
    SiteSettings,
    Testimonial,
    TimeSlot,
    UserAccount,
)
from app.security import get_current_user
from app.schemas import (
    EnquiryCreate,
    EnquiryCreatedOut,
    FaqItemOut,
    JobVacancyOut,
    ServiceItemOut,
    SiteSettingsOut,
    TestimonialCreate,
    TestimonialOut,
    TimeSlotOut,
)
from app.services.notification_service import log_and_notify
from app.services.razorpay_service import is_razorpay_configured
from app.services.slot_buffer import (
    MIN_SESSION_GAP_MINUTES,
    effective_end_time,
    slot_conflicts_with_bookings,
    today_ist,
)

router = APIRouter(prefix="/api/public", tags=["public"])


@router.get("/site")
async def get_site_bundle(db: AsyncSession = Depends(get_db)):
    settings_row = (await db.execute(select(SiteSettings).where(SiteSettings.id == 1))).scalar_one_or_none()
    services = (
        await db.execute(
            select(ServiceItem).where(ServiceItem.is_active.is_(True)).order_by(ServiceItem.sort_order, ServiceItem.id)
        )
    ).scalars().all()
    faqs = (
        await db.execute(
            select(FaqItem).where(FaqItem.is_active.is_(True)).order_by(FaqItem.sort_order, FaqItem.id)
        )
    ).scalars().all()

    return {
        "settings": SiteSettingsOut.model_validate(settings_row) if settings_row else None,
        "services": [ServiceItemOut.model_validate(s) for s in services],
        "faqs": [FaqItemOut.model_validate(f) for f in faqs],
        "razorpay_configured": is_razorpay_configured(),
        "upi_configured": bool(settings_row and (settings_row.upi_id or "").strip()),
        "google_client_id": settings.GOOGLE_CLIENT_ID.strip(),
        "google_auth_configured": bool(settings.GOOGLE_CLIENT_ID.strip()),
    }


@router.get("/slots", response_model=list[TimeSlotOut])
async def get_available_slots(
    plan_id: Literal["standard", "premium"] | None = None,
    db: AsyncSession = Depends(get_db),
):
    today = today_ist()
    now = datetime.now(timezone.utc)

    # Active bookings (Confirmed or non-expired Pending holds) on upcoming dates
    active_bookings = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot))
            .join(TimeSlot, Booking.slot_id == TimeSlot.id)
            .where(
                and_(
                    TimeSlot.slot_date >= today,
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
    held_slot_ids = {b.slot_id for b in active_bookings}

    slots = (
        await db.execute(
            select(TimeSlot)
            .where(
                and_(
                    TimeSlot.slot_date >= today,
                    TimeSlot.is_available.is_(True),
                    TimeSlot.is_booked.is_(False),
                )
            )
            .order_by(TimeSlot.slot_date, TimeSlot.start_time)
        )
    ).scalars().all()

    available: list[TimeSlotOut] = []
    for s in slots:
        if s.id in held_slot_ids:
            continue
        can_30 = not slot_conflicts_with_bookings(s, max(s.duration_minutes, 30), active_bookings)
        can_60 = not slot_conflicts_with_bookings(s, max(s.duration_minutes, 60), active_bookings)

        if plan_id == "standard" and not can_30:
            continue
        if plan_id == "premium" and not can_60:
            continue
        if plan_id is None and not (can_30 or can_60):
            continue

        out = TimeSlotOut.model_validate(s)
        out.can_book_30 = can_30
        out.can_book_60 = can_60
        out.end_time_30 = effective_end_time(s.start_time, max(s.duration_minutes, 30))
        out.end_time_60 = effective_end_time(s.start_time, max(s.duration_minutes, 60))
        out.buffer_gap_minutes = MIN_SESSION_GAP_MINUTES
        available.append(out)

    return available


@router.get("/jobs", response_model=list[JobVacancyOut])
async def get_published_jobs(db: AsyncSession = Depends(get_db)):
    today = today_ist()
    jobs = (
        await db.execute(
            select(JobVacancy)
            .where(
                and_(
                    JobVacancy.status == "published",
                    or_(JobVacancy.expiry_date.is_(None), JobVacancy.expiry_date >= today),
                )
            )
            .order_by(JobVacancy.created_at.desc())
        )
    ).scalars().all()
    return jobs


@router.get("/testimonials", response_model=list[TestimonialOut])
async def get_approved_testimonials(db: AsyncSession = Depends(get_db)):
    reviews = (
        await db.execute(
            select(Testimonial)
            .where(Testimonial.status == "approved")
            .order_by(Testimonial.created_at.desc())
        )
    ).scalars().all()
    return reviews


@router.post("/enquiries", response_model=EnquiryCreatedOut, status_code=status.HTTP_201_CREATED)
async def create_enquiry(
    payload: EnquiryCreate,
    user: UserAccount = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    clean_email = user.email.lower().strip()
    clean_phone = payload.phone.strip()
    clean_name = payload.full_name.strip()
    clean_edu = payload.education.strip()
    clean_problem = payload.career_problem.strip()

    candidate: Candidate | None = None
    if user.candidate_id:
        candidate = (
            await db.execute(select(Candidate).where(Candidate.id == user.candidate_id))
        ).scalar_one_or_none()
    if not candidate:
        candidate = (
            await db.execute(select(Candidate).where(Candidate.email == clean_email))
        ).scalar_one_or_none()

    if candidate:
        candidate.full_name = clean_name
        candidate.phone = clean_phone or candidate.phone
        candidate.education = clean_edu
        candidate.career_problem = clean_problem
        if candidate.status == "Not Interested":
            candidate.status = "New"
    else:
        candidate = Candidate(
            full_name=clean_name,
            phone=clean_phone,
            email=clean_email,
            education=clean_edu,
            career_problem=clean_problem,
            status="New",
        )
        db.add(candidate)
        await db.flush()

    if not user.candidate_id:
        user.candidate_id = candidate.id
    if not user.phone and clean_phone:
        user.phone = clean_phone

    enquiry = Enquiry(
        candidate_id=candidate.id,
        service_interest=payload.service_interest,
        education=clean_edu,
        career_problem=clean_problem,
        source=payload.source,
    )
    db.add(enquiry)
    await db.commit()
    await db.refresh(enquiry)

    site = (await db.execute(select(SiteSettings).where(SiteSettings.id == 1))).scalar_one_or_none()
    await log_and_notify(
        db,
        event_type="new_enquiry",
        admin_subject=f"New Career Guidance Enquiry from {candidate.full_name}",
        admin_message=(
            f"Candidate: {candidate.full_name}\n"
            f"Phone: {candidate.phone}\n"
            f"Email: {candidate.email}\n"
            f"Education: {candidate.education}\n"
            f"Service: {payload.service_interest}\n"
            f"Problem: {candidate.career_problem}"
        ),
        admin_email=site.contact_email if site else "",
        admin_phone=site.whatsapp_number if site else "",
    )

    return EnquiryCreatedOut(
        enquiry_id=enquiry.id,
        candidate_id=candidate.id,
        message="Enquiry saved! Choose an available slot below to book your session.",
    )


@router.post("/testimonials", response_model=TestimonialOut, status_code=status.HTTP_201_CREATED)
async def submit_testimonial(payload: TestimonialCreate, db: AsyncSession = Depends(get_db)):
    if not payload.permission_granted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Permission to display your feedback is required before submitting.",
        )

    review = Testimonial(
        candidate_name=payload.candidate_name.strip(),
        role_or_education=payload.role_or_education.strip(),
        rating=payload.rating,
        review_text=payload.review_text.strip(),
        permission_granted=payload.permission_granted,
        status="pending",  # Always requires admin approval before appearing publicly
    )
    db.add(review)
    await db.commit()
    await db.refresh(review)

    site = (await db.execute(select(SiteSettings).where(SiteSettings.id == 1))).scalar_one_or_none()
    await log_and_notify(
        db,
        event_type="new_testimonial",
        admin_subject=f"New Testimonial Pending Approval ({review.candidate_name})",
        admin_message=(
            f"{review.candidate_name} ({review.rating}/5 stars) submitted a review:\n"
            f"\"{review.review_text}\"\n\nApprove or reject it in the Admin Dashboard."
        ),
        admin_email=site.contact_email if site else "",
    )

    return review
