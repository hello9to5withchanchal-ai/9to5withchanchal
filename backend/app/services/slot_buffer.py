from collections.abc import Sequence
from datetime import date, datetime
from zoneinfo import ZoneInfo
from app.models import Booking, TimeSlot

IST_TZ = ZoneInfo("Asia/Kolkata")
MIN_SESSION_GAP_MINUTES = 30


def today_ist() -> date:
    return datetime.now(IST_TZ).date()


def time_to_minutes(hhmm: str) -> int:
    h_str, m_str = hhmm.strip().split(":")
    return int(h_str) * 60 + int(m_str)


def effective_end_time(start_time: str, duration_minutes: int) -> str:
    total = time_to_minutes(start_time) + duration_minutes
    return f"{(total // 60) % 24:02d}:{total % 60:02d}"


def booking_duration_minutes(booking: Booking, slot: TimeSlot) -> int:
    if booking.amount_inr >= 249 or "premium" in (booking.service_name or "").lower():
        return max(slot.duration_minutes, 60)
    return slot.duration_minutes


def intervals_violate_gap(
    start_a: int,
    end_a: int,
    start_b: int,
    end_b: int,
    gap_minutes: int = MIN_SESSION_GAP_MINUTES,
) -> bool:
    """Return True if two sessions overlap or have less than `gap_minutes` between them."""
    return start_a < end_b + gap_minutes and start_b < end_a + gap_minutes


def slot_conflicts_with_bookings(
    slot: TimeSlot,
    requested_duration: int,
    active_bookings: Sequence[Booking],
    exclude_booking_id: int | None = None,
    gap_minutes: int = MIN_SESSION_GAP_MINUTES,
) -> bool:
    cand_start = time_to_minutes(slot.start_time)
    cand_end = cand_start + requested_duration

    for b in active_bookings:
        if exclude_booking_id is not None and b.id == exclude_booking_id:
            continue
        if not b.slot or b.slot.slot_date != slot.slot_date:
            continue
        b_start = time_to_minutes(b.slot.start_time)
        b_end = b_start + booking_duration_minutes(b, b.slot)
        if intervals_violate_gap(cand_start, cand_end, b_start, b_end, gap_minutes):
            return True
    return False


def slot_conflicts_with_existing_slots(
    start_minutes: int,
    end_minutes: int,
    existing_slots: Sequence[TimeSlot],
    gap_minutes: int = MIN_SESSION_GAP_MINUTES,
) -> bool:
    for s in existing_slots:
        s_start = time_to_minutes(s.start_time)
        s_end = time_to_minutes(s.end_time)
        if intervals_violate_gap(start_minutes, end_minutes, s_start, s_end, gap_minutes):
            return True
    return False
