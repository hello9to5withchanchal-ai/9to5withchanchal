import base64
from datetime import date, datetime, timedelta, timezone
import io
import json
import re
import secrets
from urllib.parse import quote
from fastapi import APIRouter, Depends, HTTPException, Request, status
import qrcode
import qrcode.image.svg
from sqlalchemy import and_, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.config import settings
from app.database import get_db
from app.models import Booking, Candidate, Enquiry, Payment, SiteSettings, TimeSlot, UserAccount
from app.schemas import (
    BookingCreate,
    BookingOut,
    RazorpayOrderOut,
    RazorpayVerifyOut,
    RazorpayVerifyRequest,
    UpiOrderOut,
    UpiSubmitOut,
    UpiSubmitRequest,
)
from app.security import get_authenticated_actor, get_current_user
from app.services.notification_service import log_and_notify
from app.services.razorpay_service import (
    create_razorpay_order,
    verify_razorpay_payment_signature,
    verify_razorpay_webhook_signature,
)
from app.services.slot_buffer import (
    booking_duration_minutes,
    effective_end_time,
    slot_conflicts_with_bookings,
    today_ist,
)

router = APIRouter(prefix="/api", tags=["bookings-payments"])

PLAN_CHARGES_INR = {
    "standard": 149,
    "premium": 249,
}


async def _confirm_booking_payment(
    db: AsyncSession,
    payment: Payment,
    razorpay_payment_id: str,
    razorpay_signature: str | None = None,
) -> Booking:
    if payment.status == "Success":
        booking_res = await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot), selectinload(Booking.candidate))
            .where(Booking.id == payment.booking_id)
        )
        return booking_res.scalar_one()

    booking_res = await db.execute(
        select(Booking)
        .options(selectinload(Booking.slot), selectinload(Booking.candidate))
        .where(Booking.id == payment.booking_id)
    )
    booking = booking_res.scalar_one()
    slot_stmt = select(TimeSlot).where(TimeSlot.id == booking.slot_id)
    if db.bind and db.bind.dialect.name != "sqlite":
        slot_stmt = slot_stmt.with_for_update()
    slot = (await db.execute(slot_stmt)).scalar_one()
    candidate = booking.candidate

    # Double-booking & 30-min buffer safety check at confirmation time
    confirmed_on_day = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot))
            .join(TimeSlot, Booking.slot_id == TimeSlot.id)
            .where(
                and_(
                    TimeSlot.slot_date == slot.slot_date,
                    Booking.status == "Confirmed",
                    Booking.id != booking.id,
                )
            )
        )
    ).scalars().all()
    if any(b.slot_id == slot.id for b in confirmed_on_day) or slot_conflicts_with_bookings(
        slot,
        booking_duration_minutes(booking, slot),
        confirmed_on_day,
        exclude_booking_id=booking.id,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Slot was already confirmed or conflicts with an adjacent session's 30-minute gap.",
        )

    now = datetime.now(timezone.utc)
    payment.razorpay_payment_id = razorpay_payment_id
    if razorpay_signature:
        payment.razorpay_signature = razorpay_signature
    payment.status = "Success"
    payment.paid_at = now

    booking.status = "Confirmed"
    booking.hold_expires_at = None
    slot.is_booked = True

    candidate.status = "Booked"
    candidate.follow_up_done = True

    await db.commit()
    await db.refresh(booking)

    site = (await db.execute(select(SiteSettings).where(SiteSettings.id == 1))).scalar_one_or_none()
    in_app_meet_url = f"{settings.FRONTEND_URL.rstrip('/')}/meet/{booking.meet_room_code}"
    meet_text = (
        f"Join live directly on our web app: {in_app_meet_url}\n"
        + (site.default_meet_instructions if site else "")
    )
    actual_duration = booking_duration_minutes(booking, slot)
    actual_end = effective_end_time(slot.start_time, actual_duration)
    slot_info = (
        f"{slot.slot_date.strftime('%d %b %Y')} at {slot.start_time}–{actual_end} "
        f"({actual_duration} mins)"
    )

    await log_and_notify(
        db,
        event_type="booking_confirmed",
        admin_subject=f"Booking Confirmed: {candidate.full_name} ({slot_info})",
        admin_message=(
            f"Payment received (₹{payment.amount_inr}, Payment ID: {razorpay_payment_id}).\n"
            f"Candidate: {candidate.full_name} ({candidate.phone}, {candidate.email})\n"
            f"Service: {booking.service_name}\n"
            f"Slot: {slot_info}\n"
            f"Problem: {candidate.career_problem}"
        ),
        candidate_email=candidate.email,
        candidate_phone=candidate.phone,
        candidate_subject="Your 9to5withChanchal Career Guidance Session is Confirmed!",
        candidate_message=(
            f"Hi {candidate.full_name},\n\n"
            f"Your {booking.service_name} session is confirmed!\n"
            f"Date & Time: {slot_info}\n"
            f"Amount Paid: ₹{payment.amount_inr} (Transaction ID: {razorpay_payment_id})\n\n"
            f"Live Video Session Joining Instructions:\n{meet_text}\n\n"
            f"Warm regards,\n9to5withChanchal"
        ),
        admin_email=site.contact_email if site else "",
        admin_phone=site.whatsapp_number if site else "",
    )

    refreshed = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot), selectinload(Booking.candidate))
            .where(Booking.id == booking.id)
        )
    ).scalar_one()
    return refreshed


def _is_user_owner_of_booking(user: UserAccount, booking: Booking) -> bool:
    if user.candidate_id and user.candidate_id == booking.candidate_id:
        return True
    if (
        booking.candidate
        and booking.candidate.email.strip().lower() == user.email.strip().lower()
    ):
        return True
    return False


def _assert_user_owns_booking(user: UserAccount, booking: Booking) -> None:
    if not _is_user_owner_of_booking(user, booking):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this booking.",
        )


@router.post("/bookings", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
async def create_booking(
    payload: BookingCreate,
    user: UserAccount = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    clean_email = user.email.lower().strip()

    # Resolve or create the authenticated user's own candidate profile
    candidate: Candidate | None = None
    if user.candidate_id:
        candidate = (
            await db.execute(select(Candidate).where(Candidate.id == user.candidate_id))
        ).scalar_one_or_none()
    if not candidate:
        candidate = (
            await db.execute(select(Candidate).where(Candidate.email == clean_email))
        ).scalar_one_or_none()

    if payload.candidate_id:
        if not candidate or payload.candidate_id != candidate.id:
            target = (
                await db.execute(select(Candidate).where(Candidate.id == payload.candidate_id))
            ).scalar_one_or_none()
            if not target:
                raise HTTPException(status_code=404, detail="Candidate not found")
            if target.email.strip().lower() != clean_email:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You can only create bookings for your own account.",
                )
            candidate = target
        if not user.candidate_id:
            user.candidate_id = candidate.id
    else:
        clean_name = (payload.full_name or user.full_name or "").strip()
        clean_phone = (payload.phone or user.phone or "").strip()
        clean_edu = (payload.education or "").strip()
        clean_problem = (payload.career_problem or "").strip()
        if not (clean_name and clean_phone and clean_edu and clean_problem):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please complete all candidate details or submit the enquiry form first.",
            )
        if not candidate:
            candidate = Candidate(
                full_name=clean_name,
                phone=clean_phone,
                email=clean_email,
                education=clean_edu,
                career_problem=clean_problem,
                status="Interested",
            )
            db.add(candidate)
            await db.flush()
        else:
            candidate.full_name = clean_name
            if clean_phone:
                candidate.phone = clean_phone
            candidate.education = clean_edu
            candidate.career_problem = clean_problem
            if candidate.status == "New":
                candidate.status = "Interested"

        if not user.candidate_id:
            user.candidate_id = candidate.id
        if not user.phone and clean_phone:
            user.phone = clean_phone

        enquiry = Enquiry(
            candidate_id=candidate.id,
            service_interest=payload.service_name,
            education=clean_edu,
            career_problem=clean_problem,
            source="booking_flow",
        )
        db.add(enquiry)
        await db.flush()
        payload.enquiry_id = enquiry.id

    # Lock slot row when supported (Postgres) and check availability
    slot_stmt = select(TimeSlot).where(TimeSlot.id == payload.slot_id)
    if db.bind and db.bind.dialect.name != "sqlite":
        slot_stmt = slot_stmt.with_for_update()
    slot = (await db.execute(slot_stmt)).scalar_one_or_none()

    if not slot:
        raise HTTPException(status_code=404, detail="Selected time slot does not exist.")
    if slot.slot_date < today_ist():
        raise HTTPException(status_code=400, detail="Cannot book a past time slot.")
    if not slot.is_available or slot.is_booked:
        raise HTTPException(status_code=409, detail="This slot is no longer available.")

    # Check if another candidate has a confirmed booking, non-expired hold, or < 30-min gap conflict
    active_on_day = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot))
            .join(TimeSlot, Booking.slot_id == TimeSlot.id)
            .where(
                and_(
                    TimeSlot.slot_date == slot.slot_date,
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
    requested_duration = 60 if payload.plan_id == "premium" else slot.duration_minutes
    if any(b.slot_id == slot.id for b in active_on_day):
        raise HTTPException(
            status_code=409,
            detail="This slot is currently reserved or booked. Please choose another slot.",
        )
    if slot_conflicts_with_bookings(slot, requested_duration, active_on_day):
        raise HTTPException(
            status_code=409,
            detail="At least a 30-minute gap is required between two sessions. Please pick another slot.",
        )

    site = (await db.execute(select(SiteSettings).where(SiteSettings.id == 1))).scalar_one_or_none()
    if payload.plan_id == "premium":
        charge_inr = PLAN_CHARGES_INR["premium"]
    elif payload.plan_id == "standard":
        charge_inr = site.session_charge_inr if site else PLAN_CHARGES_INR["standard"]
    else:
        charge_inr = site.session_charge_inr if site else PLAN_CHARGES_INR["standard"]

    booking = Booking(
        candidate_id=candidate.id,
        enquiry_id=payload.enquiry_id,
        slot_id=slot.id,
        service_name=payload.service_name,
        amount_inr=charge_inr,
        status="Pending",
        meet_room_code=f"9to5-{secrets.token_hex(5)}",
        hold_expires_at=now + timedelta(minutes=15),
    )
    db.add(booking)
    if candidate.status == "New":
        candidate.status = "Interested"
    await db.commit()

    created = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot), selectinload(Booking.candidate))
            .where(Booking.id == booking.id)
        )
    ).scalar_one()
    return created


@router.post("/payments/razorpay/create-order", response_model=RazorpayOrderOut)
async def create_razorpay_order_for_booking(
    booking_id: int,
    user: UserAccount = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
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
    _assert_user_owns_booking(user, booking)
    if booking.status == "Confirmed":
        raise HTTPException(status_code=400, detail="Booking is already confirmed")
    if booking.status == "Cancelled":
        raise HTTPException(status_code=400, detail="Booking was cancelled")
    if booking.slot.is_booked:
        raise HTTPException(status_code=409, detail="Slot has already been booked")

    receipt = f"booking_{booking.id}_{secrets.token_hex(4)}"
    rzp_order = await create_razorpay_order(
        amount_inr=booking.amount_inr,
        receipt=receipt,
        notes={
            "booking_id": str(booking.id),
            "candidate_id": str(booking.candidate_id),
            "service_name": booking.service_name,
        },
    )
    order_id = str(rzp_order["id"])

    payment = Payment(
        booking_id=booking.id,
        candidate_id=booking.candidate_id,
        gateway="razorpay",
        razorpay_order_id=order_id,
        amount_inr=booking.amount_inr,
        currency="INR",
        status="Pending",
    )
    db.add(payment)
    await db.commit()

    site = (await db.execute(select(SiteSettings).where(SiteSettings.id == 1))).scalar_one_or_none()
    return RazorpayOrderOut(
        booking_id=booking.id,
        order_id=order_id,
        key_id=settings.RAZORPAY_KEY_ID.strip(),
        amount=int(rzp_order.get("amount") or booking.amount_inr * 100),
        amount_inr=booking.amount_inr,
        currency="INR",
        name=site.brand_name if site else "9to5withChanchal",
        description=booking.service_name,
        prefill_name=booking.candidate.full_name if booking.candidate else "",
        prefill_email=booking.candidate.email if booking.candidate else "",
        prefill_contact=booking.candidate.phone if booking.candidate else "",
    )


@router.post("/payments/razorpay/verify", response_model=RazorpayVerifyOut)
async def verify_razorpay_payment(
    payload: RazorpayVerifyRequest,
    user: UserAccount = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    payment = (
        await db.execute(
            select(Payment).where(
                and_(
                    Payment.booking_id == payload.booking_id,
                    Payment.razorpay_order_id == payload.razorpay_order_id,
                    Payment.gateway == "razorpay",
                )
            )
        )
    ).scalar_one_or_none()
    if not payment:
        raise HTTPException(status_code=404, detail="Razorpay payment order record not found")

    owner_booking = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot), selectinload(Booking.candidate))
            .where(Booking.id == payment.booking_id)
        )
    ).scalar_one()
    _assert_user_owns_booking(user, owner_booking)

    if payment.status == "Success":
        booking = (
            await db.execute(
                select(Booking)
                .options(selectinload(Booking.slot), selectinload(Booking.candidate))
                .where(Booking.id == payment.booking_id)
            )
        ).scalar_one()
        return RazorpayVerifyOut(
            status="Confirmed",
            transaction_id=payment.razorpay_payment_id or payload.razorpay_payment_id,
            message="Payment verified and booking confirmed.",
            booking=BookingOut.model_validate(booking),
        )

    is_valid = verify_razorpay_payment_signature(
        order_id=payload.razorpay_order_id,
        payment_id=payload.razorpay_payment_id,
        signature=payload.razorpay_signature,
    )
    if not is_valid:
        payment.status = "Failed"
        payment.failure_reason = "Invalid Razorpay payment signature"
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Razorpay payment signature",
        )

    booking = await _confirm_booking_payment(
        db,
        payment,
        razorpay_payment_id=payload.razorpay_payment_id,
        razorpay_signature=payload.razorpay_signature,
    )
    return RazorpayVerifyOut(
        status="Confirmed",
        transaction_id=payload.razorpay_payment_id,
        message="Razorpay payment verified and booking confirmed.",
        booking=BookingOut.model_validate(booking),
    )


@router.post("/payments/razorpay/webhook")
async def razorpay_webhook(request: Request, db: AsyncSession = Depends(get_db)):
    raw_body = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")
    if not verify_razorpay_webhook_signature(raw_body=raw_body, signature=signature):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Razorpay webhook signature",
        )

    try:
        data = json.loads(raw_body.decode("utf-8")) if raw_body else {}
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid JSON payload")

    event = str(data.get("event") or "")
    payment_entity = ((data.get("payload") or {}).get("payment") or {}).get("entity") or {}
    order_id = str(payment_entity.get("order_id") or "")
    payment_id = str(payment_entity.get("id") or "")

    if not order_id:
        return {"status": "ignored"}

    payment = (
        await db.execute(
            select(Payment).where(
                and_(
                    Payment.razorpay_order_id == order_id,
                    Payment.gateway == "razorpay",
                )
            )
        )
    ).scalar_one_or_none()
    if not payment:
        return {"status": "order_not_found"}

    if event in ("payment.captured", "order.paid"):
        await _confirm_booking_payment(
            db,
            payment,
            razorpay_payment_id=payment_id or order_id,
            razorpay_signature=signature,
        )
    elif event == "payment.failed" and payment.status != "Success":
        payment.status = "Failed"
        payment.failure_reason = str(
            payment_entity.get("error_description")
            or payment_entity.get("error_reason")
            or "Payment failed at Razorpay"
        )
        await db.commit()

    return {"status": "ok"}


@router.get("/bookings/{booking_id}", response_model=BookingOut)
async def get_booking_status(
    booking_id: int,
    actor_info: tuple[str, object] = Depends(get_authenticated_actor),
    db: AsyncSession = Depends(get_db),
):
    actor_type, actor = actor_info
    booking = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot), selectinload(Booking.candidate))
            .where(Booking.id == booking_id)
        )
    ).scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    if actor_type == "user":
        user = actor  # type: ignore[assignment]
        assert isinstance(user, UserAccount)
        is_owner = (user.candidate_id and user.candidate_id == booking.candidate_id) or (
            booking.candidate
            and booking.candidate.email.strip().lower() == user.email.strip().lower()
        )
        if not is_owner:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to view this booking.",
            )
    return booking


def _generate_qr_data_url(upi_uri: str) -> str:
    img = qrcode.make(
        upi_uri,
        image_factory=qrcode.image.svg.SvgPathImage,
        box_size=10,
        border=2,
    )
    buf = io.BytesIO()
    img.save(buf)
    encoded = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/svg+xml;base64,{encoded}"


@router.post("/payments/upi/create-order", response_model=UpiOrderOut)
async def create_upi_order_for_booking(
    booking_id: int,
    user: UserAccount = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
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
    _assert_user_owns_booking(user, booking)
    if booking.status == "Confirmed":
        raise HTTPException(status_code=400, detail="Booking is already confirmed")
    if booking.status == "Cancelled":
        raise HTTPException(status_code=400, detail="Booking was cancelled")
    if booking.slot.is_booked:
        raise HTTPException(status_code=409, detail="Slot has already been booked")

    site = (await db.execute(select(SiteSettings).where(SiteSettings.id == 1))).scalar_one_or_none()
    upi_id = (site.upi_id if site else "").strip()
    if not upi_id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="UPI payment is not configured yet. Please set UPI ID in Admin Website CMS.",
        )
    payee_name = (site.upi_payee_name if site and site.upi_payee_name.strip() else "9to5withChanchal").strip()

    existing_pending = (
        await db.execute(
            select(Payment).where(
                and_(
                    Payment.booking_id == booking.id,
                    Payment.gateway == "upi_qr",
                    Payment.status == "Pending",
                )
            )
        )
    ).scalar_one_or_none()

    if existing_pending:
        order_id = existing_pending.razorpay_order_id
    else:
        order_id = f"UPI9TO5_{booking.id}_{secrets.token_hex(4).upper()}"
        payment = Payment(
            booking_id=booking.id,
            candidate_id=booking.candidate_id,
            gateway="upi_qr",
            razorpay_order_id=order_id,
            amount_inr=booking.amount_inr,
            currency="INR",
            status="Pending",
        )
        db.add(payment)
        await db.commit()

    note = f"9to5 Session #{booking.id}"
    upi_uri = (
        f"upi://pay?pa={quote(upi_id, safe='@._-')}"
        f"&pn={quote(payee_name)}"
        f"&am={booking.amount_inr:.2f}"
        f"&cu=INR"
        f"&tn={quote(note)}"
    )
    return UpiOrderOut(
        booking_id=booking.id,
        order_id=order_id,
        upi_id=upi_id,
        payee_name=payee_name,
        amount_inr=booking.amount_inr,
        currency="INR",
        upi_uri=upi_uri,
        qr_data_url=_generate_qr_data_url(upi_uri),
    )


@router.post("/payments/upi/submit", response_model=UpiSubmitOut)
async def submit_upi_payment(
    payload: UpiSubmitRequest,
    user: UserAccount = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    payment = (
        await db.execute(
            select(Payment).where(
                and_(
                    Payment.booking_id == payload.booking_id,
                    Payment.razorpay_order_id == payload.order_id,
                    Payment.gateway == "upi_qr",
                )
            )
        )
    ).scalar_one_or_none()
    if not payment:
        raise HTTPException(status_code=404, detail="UPI payment order not found")

    booking = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot), selectinload(Booking.candidate))
            .where(Booking.id == payment.booking_id)
        )
    ).scalar_one()
    _assert_user_owns_booking(user, booking)

    if payment.status == "Success":
        return UpiSubmitOut(
            status="Confirmed",
            order_id=payment.razorpay_order_id,
            utr_number=payment.razorpay_payment_id or payload.utr_number.strip(),
            message="Payment already verified and booking confirmed.",
            booking=BookingOut.model_validate(booking),
        )

    utr = re.sub(r"\s+", "", payload.utr_number).upper()
    if not re.fullmatch(r"[A-Z0-9]{12,22}", utr):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please enter a valid UPI Reference / UTR number (12 to 22 alphanumeric characters, no spaces).",
        )

    # Graceful double-click handling for the same booking & UTR
    if payment.razorpay_payment_id == utr:
        return UpiSubmitOut(
            status="PendingVerification",
            order_id=payment.razorpay_order_id,
            utr_number=utr,
            message=(
                "Payment reference already received! Your UPI payment is being verified and you will receive "
                "a confirmation email with your session link within 5 minutes."
            ),
            booking=BookingOut.model_validate(booking),
        )

    dup_utr = (
        await db.execute(
            select(Payment).where(
                and_(
                    Payment.razorpay_payment_id == utr,
                    Payment.id != payment.id,
                )
            )
        )
    ).scalar_one_or_none()
    if dup_utr:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This UTR / Transaction reference has already been submitted for another booking.",
        )

    payment.razorpay_payment_id = utr
    payment.failure_reason = ""
    # Extend slot hold while admin reviews & approves within 5 minutes
    booking.hold_expires_at = datetime.now(timezone.utc) + timedelta(minutes=60)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This UTR / Transaction reference has already been submitted for another booking.",
        )

    site = (await db.execute(select(SiteSettings).where(SiteSettings.id == 1))).scalar_one_or_none()
    candidate = booking.candidate
    slot = booking.slot
    slot_info = (
        f"{slot.slot_date.strftime('%d %b %Y')} at {slot.start_time}"
        if slot
        else "Selected slot"
    )

    await log_and_notify(
        db,
        event_type="upi_payment_submitted",
        admin_subject=f"Action Needed: Approve UPI ₹{payment.amount_inr} from {candidate.full_name}",
        admin_message=(
            f"Candidate submitted a UPI QR payment for verification:\n"
            f"Name: {candidate.full_name} ({candidate.phone}, {candidate.email})\n"
            f"Service: {booking.service_name}\n"
            f"Slot: {slot_info}\n"
            f"Amount: ₹{payment.amount_inr}\n"
            f"UTR / Reference: {utr}\n\n"
            f"Open Admin Dashboard -> Payments and click 'Approve & Send Email' to confirm and email the session link."
        ),
        admin_email=site.contact_email if site else "",
        admin_phone=site.whatsapp_number if site else "",
    )

    return UpiSubmitOut(
        status="PendingVerification",
        order_id=payment.razorpay_order_id,
        utr_number=utr,
        message=(
            "Payment reference submitted! Your UPI payment is being verified and you will receive "
            "a confirmation email with your session link within 5 minutes."
        ),
        booking=BookingOut.model_validate(booking),
    )
