import asyncio
from datetime import datetime, timedelta, timezone
import logging

from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
from app.database import AsyncSessionLocal
from app.models import Booking, Candidate, NotificationLog, Payment
from app.services.notification_service import send_email

logger = logging.getLogger(__name__)

REMINDER_EVENT_TYPE = "unpaid_booking_reminder"
REMINDER_LOOKBACK_HOURS = 24


def _as_utc(dt: datetime) -> datetime:
    """Normalize SQLite-naive or tz-aware datetimes to UTC."""
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _latest_unpaid_activity(candidate: Candidate) -> datetime | None:
    """Return the most recent enquiry or unpaid pending booking timestamp for a candidate."""
    submitted_booking_ids = {
        p.booking_id
        for p in candidate.payments
        if p.status in ("Success", "Pending") and p.razorpay_payment_id
    }
    timestamps = [_as_utc(enq.created_at) for enq in candidate.enquiries if enq.created_at]
    timestamps.extend(
        _as_utc(booking.created_at)
        for booking in candidate.bookings
        if booking.status == "Pending"
        and booking.id not in submitted_booking_ids
        and booking.created_at
    )
    return max(timestamps) if timestamps else None


async def cleanup_expired_pending_bookings(
    db: AsyncSession, *, now: datetime | None = None
) -> int:
    """Cancel stale Pending bookings whose hold expired without a submitted payment/UTR."""
    current_now = _as_utc(now) if now else datetime.now(timezone.utc)
    expired = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.payments))
            .where(
                and_(
                    Booking.status == "Pending",
                    Booking.hold_expires_at.is_not(None),
                    Booking.hold_expires_at <= current_now,
                    ~Booking.payments.any(Payment.razorpay_payment_id.is_not(None)),
                )
            )
        )
    ).scalars().all()

    if not expired:
        return 0

    for booking in expired:
        booking.status = "Cancelled"
        booking.hold_expires_at = None
        for p in booking.payments:
            if p.status == "Pending":
                p.status = "Failed"
                p.failure_reason = "Slot hold expired before payment submission"

    await db.commit()
    return len(expired)


async def process_unpaid_reminders(db: AsyncSession, *, now: datetime | None = None) -> int:
    """Send a one-time follow-up email to candidates who submitted a form without paying."""
    if settings.UNPAID_REMINDER_DELAY_SECONDS <= 0:
        return 0

    current_now = _as_utc(now) if now else datetime.now(timezone.utc)
    send_before = current_now - timedelta(seconds=settings.UNPAID_REMINDER_DELAY_SECONDS)
    earliest_window = current_now - timedelta(hours=REMINDER_LOOKBACK_HOURS)

    candidates = (
        await db.execute(
            select(Candidate)
            .options(
                selectinload(Candidate.enquiries),
                selectinload(Candidate.bookings),
                selectinload(Candidate.payments),
            )
            .where(
                and_(
                    Candidate.email.contains("@"),
                    Candidate.status.notin_(["Booked", "Not Interested"]),
                    ~Candidate.bookings.any(Booking.status.in_(["Confirmed", "Completed"])),
                    ~Candidate.payments.any(
                        and_(
                            Payment.status.in_(["Success", "Pending"]),
                            Payment.razorpay_payment_id.is_not(None),
                        )
                    ),
                )
            )
        )
    ).scalars().all()

    if not candidates:
        return 0

    candidate_emails = [c.email.strip().lower() for c in candidates if c.email]
    existing_logs = (
        await db.execute(
            select(NotificationLog).where(
                and_(
                    NotificationLog.event_type == REMINDER_EVENT_TYPE,
                    NotificationLog.recipient_type == "candidate",
                    NotificationLog.channel == "email",
                    NotificationLog.recipient.in_(candidate_emails),
                )
            )
        )
    ).scalars().all()

    latest_log_by_email: dict[str, datetime] = {}
    for log in existing_logs:
        if not log.created_at:
            continue
        recipient_key = log.recipient.strip().lower()
        log_time = _as_utc(log.created_at)
        prev = latest_log_by_email.get(recipient_key)
        if prev is None or log_time > prev:
            latest_log_by_email[recipient_key] = log_time

    booking_url = settings.FRONTEND_URL.rstrip("/")
    sent_count = 0

    for candidate in candidates:
        latest_activity = _latest_unpaid_activity(candidate)
        if not latest_activity:
            continue
        if latest_activity > send_before or latest_activity < earliest_window:
            continue

        recipient = candidate.email.strip()
        last_sent = latest_log_by_email.get(recipient.lower())
        if last_sent and last_sent >= latest_activity - timedelta(seconds=1):
            continue

        subject = "Why wait? Book your 9to5withChanchal session & make your dreams come true"
        body = (
            f"Hi {candidate.full_name},\n\n"
            f"We noticed you filled out your career guidance details with 9to5withChanchal, "
            f"but haven't completed your session booking yet.\n\n"
            f"Why wait? Book your 1-on-1 session today and take the next step to make your dreams come true!\n\n"
            f"Complete your booking here: {booking_url}\n\n"
            f"Warm regards,\n9to5withChanchal"
        )

        email_status = await send_email(recipient, subject, body)
        db.add(
            NotificationLog(
                event_type=REMINDER_EVENT_TYPE,
                recipient_type="candidate",
                channel="email",
                recipient=recipient,
                subject=subject,
                message=body,
                delivery_status=email_status,
                is_read=True,
            )
        )
        latest_log_by_email[recipient.lower()] = current_now
        sent_count += 1

    if sent_count:
        await db.commit()

    return sent_count


async def run_unpaid_reminder_loop() -> None:
    """Background loop that periodically cleans expired holds and sends unpaid reminders."""
    poll_seconds = max(1, settings.UNPAID_REMINDER_POLL_SECONDS)
    while True:
        try:
            async with AsyncSessionLocal() as db:
                await cleanup_expired_pending_bookings(db)
                await process_unpaid_reminders(db)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Error while processing unpaid booking reminders")
        await asyncio.sleep(poll_seconds)
