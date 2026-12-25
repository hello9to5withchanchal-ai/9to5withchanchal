import asyncio
from datetime import date, datetime, timedelta, timezone
import hashlib
import hmac
import os
from pathlib import Path
import sys
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

# Configure isolated test DB before importing app
TEST_DB = Path("/tmp/test_9to5_api.db")
if TEST_DB.exists():
    TEST_DB.unlink()

os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB}"
os.environ["RAZORPAY_KEY_ID"] = "rzp_test_9to5_001"
os.environ["RAZORPAY_KEY_SECRET"] = "test_rzp_secret_key"
os.environ["RAZORPAY_WEBHOOK_SECRET"] = "test_rzp_webhook_secret"

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c
    if TEST_DB.exists():
        TEST_DB.unlink()


def test_health_and_public_bundle(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    site_res = client.get("/api/public/site")
    assert site_res.status_code == 200
    data = site_res.json()
    assert data["settings"]["brand_name"] == "9to5withChanchal"
    assert data["settings"]["session_charge_inr"] == 149
    assert len(data["services"]) == 2
    assert len(data["faqs"]) == 8


def test_enquiry_booking_double_booking_and_razorpay_verification(client: TestClient):
    # 1. Submit enquiry
    enq_res = client.post(
        "/api/public/enquiries",
        json={
            "full_name": "Aarav Patil",
            "phone": "9876543210",
            "email": "aarav@example.com",
            "education": "Graduate",
            "career_problem": "Need help preparing resume and switching to software QA.",
            "service_interest": "One-to-One Live Career Guidance",
        },
    )
    assert enq_res.status_code == 201
    enq_data = enq_res.json()

    # 2. Fetch available slots
    slots_res = client.get("/api/public/slots")
    assert slots_res.status_code == 200
    slots = slots_res.json()
    assert len(slots) > 0
    chosen_slot_id = slots[0]["id"]

    # 3. Create pending booking
    book_res = client.post(
        "/api/bookings",
        json={
            "slot_id": chosen_slot_id,
            "candidate_id": enq_data["candidate_id"],
            "enquiry_id": enq_data["enquiry_id"],
            "service_name": "One-to-One Live Career Guidance",
        },
    )
    assert book_res.status_code == 201
    booking_id = book_res.json()["id"]
    assert book_res.json()["status"] == "Pending"

    # 4. Attempt concurrent double-booking on same slot while held -> 409
    conflict_res = client.post(
        "/api/bookings",
        json={
            "slot_id": chosen_slot_id,
            "full_name": "Priya Kulkarni",
            "phone": "9988776655",
            "email": "priya@example.com",
            "education": "Postgraduate",
            "career_problem": "Looking for interview preparation tips for HR roles.",
        },
    )
    assert conflict_res.status_code == 409

    # 5. Create Razorpay order (mocking external HTTP call to Razorpay /v1/orders)
    mock_rzp_order = {"id": "order_RzpTest001", "amount": 14900, "currency": "INR"}
    with patch("app.routers.bookings.create_razorpay_order", new=AsyncMock(return_value=mock_rzp_order)):
        order_res = client.post(f"/api/payments/razorpay/create-order?booking_id={booking_id}")
    assert order_res.status_code == 200
    order_data = order_res.json()
    assert order_data["order_id"] == "order_RzpTest001"
    assert order_data["key_id"] == "rzp_test_9to5_001"
    assert order_data["amount"] == 14900
    assert order_data["amount_inr"] == 149
    rzp_order_id = order_data["order_id"]

    # 6. Invalid Razorpay signature must be rejected (400) and not confirm booking
    bad_verify = client.post(
        "/api/payments/razorpay/verify",
        json={
            "booking_id": booking_id,
            "razorpay_order_id": rzp_order_id,
            "razorpay_payment_id": "pay_RzpTest001",
            "razorpay_signature": "invalid_signature",
        },
    )
    assert bad_verify.status_code == 400

    # 7. Valid HMAC-SHA256 Razorpay signature confirms booking and marks slot booked
    valid_sig = hmac.new(
        b"test_rzp_secret_key",
        f"{rzp_order_id}|pay_RzpTest001".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    good_verify = client.post(
        "/api/payments/razorpay/verify",
        json={
            "booking_id": booking_id,
            "razorpay_order_id": rzp_order_id,
            "razorpay_payment_id": "pay_RzpTest001",
            "razorpay_signature": valid_sig,
        },
    )
    assert good_verify.status_code == 200
    assert good_verify.json()["status"] == "Confirmed"
    assert good_verify.json()["transaction_id"] == "pay_RzpTest001"

    # Slot should no longer be listed as available
    remaining_ids = [s["id"] for s in client.get("/api/public/slots").json()]
    assert chosen_slot_id not in remaining_ids


def test_testimonials_moderation_and_admin_flows(client: TestClient):
    # Submit testimonial -> must remain hidden until admin approves
    t_res = client.post(
        "/api/public/testimonials",
        json={
            "candidate_name": "Sneha Joshi",
            "role_or_education": "B.Tech Graduate",
            "rating": 5,
            "review_text": "Super clear roadmap for my resume and interviews!",
            "permission_granted": True,
        },
    )
    assert t_res.status_code == 201
    t_id = t_res.json()["id"]
    assert len(client.get("/api/public/testimonials").json()) == 0

    # Unauthenticated admin route blocked
    assert client.get("/api/admin/analytics").status_code == 401

    # Login as seeded admin
    login_res = client.post(
        "/api/auth/login",
        json={"email": "chanchal", "password": "admin"},
    )
    assert login_res.status_code == 200

    # Approve testimonial -> now visible publicly
    approve_res = client.patch(f"/api/admin/testimonials/{t_id}", json={"status": "approved"})
    assert approve_res.status_code == 200
    public_reviews = client.get("/api/public/testimonials").json()
    assert len(public_reviews) == 1
    assert public_reviews[0]["candidate_name"] == "Sneha Joshi"

    # Create job vacancy -> visible publicly
    job_res = client.post(
        "/api/admin/jobs",
        json={
            "company_name": "Acme Tech",
            "job_title": "Junior QA Analyst",
            "job_location": "Pune / Hybrid",
            "eligibility": "Any Graduate 2025/2026",
            "experience_required": "Fresher",
            "salary": "4.2 LPA",
            "job_description": "Manual and API testing role.",
            "application_link": "https://example.com/apply",
            "instagram_reel_link": "https://www.instagram.com/9to5withchanchal/",
            "expiry_date": (date.today() + timedelta(days=10)).isoformat(),
            "status": "published",
        },
    )
    assert job_res.status_code == 201
    assert len(client.get("/api/public/jobs").json()) == 1

    # Analytics reflects real DB state
    analytics = client.get("/api/admin/analytics").json()
    assert analytics["cards"]["total_enquiries"] >= 1
    assert analytics["cards"]["total_bookings"] == 1
    assert analytics["cards"]["total_revenue"] == 149

    # CSV export works with clear UTR / Transaction ID label
    csv_res = client.get("/api/admin/payments/export")
    assert csv_res.status_code == 200
    assert "UTR / Transaction ID" in csv_res.text
    assert "pay_RzpTest001" in csv_res.text


def test_razorpay_webhook_and_meet_room(client: TestClient):
    import json as py_json

    site = client.get("/api/public/site").json()
    assert site["razorpay_configured"] is True

    slots = client.get("/api/public/slots").json()
    slot_id = slots[0]["id"]

    booking = client.post(
        "/api/bookings",
        json={
            "slot_id": slot_id,
            "full_name": "Rohan Kulkarni",
            "phone": "9123456789",
            "email": "rohan@example.com",
            "education": "Graduate",
            "career_problem": "Looking for career switch guidance into product analytics.",
            "service_name": "Career Direction & Job Switch",
        },
    ).json()
    booking_id = booking["id"]

    mock_rzp_order = {"id": "order_RzpTest002", "amount": 14900, "currency": "INR"}
    with patch("app.routers.bookings.create_razorpay_order", new=AsyncMock(return_value=mock_rzp_order)):
        order_res = client.post(f"/api/payments/razorpay/create-order?booking_id={booking_id}")
    assert order_res.status_code == 200
    order_id = order_res.json()["order_id"]

    # Bad webhook signature must be rejected
    bad_wh = client.post(
        "/api/payments/razorpay/webhook",
        json={
            "event": "payment.captured",
            "payload": {"payment": {"entity": {"id": "pay_RzpWh999", "order_id": order_id}}},
        },
        headers={"X-Razorpay-Signature": "invalid_signature"},
    )
    assert bad_wh.status_code == 400

    # Valid webhook signature confirms booking idempotently
    wh_payload = py_json.dumps(
        {
            "event": "payment.captured",
            "payload": {"payment": {"entity": {"id": "pay_RzpWh999", "order_id": order_id}}},
        }
    ).encode("utf-8")
    wh_sig = hmac.new(b"test_rzp_webhook_secret", wh_payload, hashlib.sha256).hexdigest()
    good_wh = client.post(
        "/api/payments/razorpay/webhook",
        content=wh_payload,
        headers={
            "Content-Type": "application/json",
            "X-Razorpay-Signature": wh_sig,
        },
    )
    assert good_wh.status_code == 200

    # Verify endpoint now returns Confirmed idempotently
    verify_res = client.post(
        "/api/payments/razorpay/verify",
        json={
            "booking_id": booking_id,
            "razorpay_order_id": order_id,
            "razorpay_payment_id": "pay_RzpWh999",
            "razorpay_signature": "already_confirmed_via_webhook",
        },
    )
    assert verify_res.status_code == 200
    assert verify_res.json()["status"] == "Confirmed"
    assert verify_res.json()["transaction_id"] == "pay_RzpWh999"

    # Built-in Meet room security & WebSocket signaling
    room_code = verify_res.json()["booking"]["meet_room_code"]
    assert room_code.startswith("9to5-")

    # 1. Logout admin -> unauthenticated access to /api/meet and /ws/meet must be blocked
    client.post("/api/auth/logout")
    assert client.get(f"/api/meet/{room_code}").status_code == 401
    with pytest.raises(Exception):
        with client.websocket_connect(f"/ws/meet/{room_code}?client_id=anon&name=Anon&role=candidate"):
            pass

    # 2. Register & sign in as a different user -> 403 forbidden
    client.post(
        "/api/user/auth/register",
        json={
            "full_name": "Intruder User",
            "email": "intruder@example.com",
            "phone": "9000011111",
            "password": "password123",
        },
    )
    assert client.get(f"/api/meet/{room_code}").status_code == 403
    client.post("/api/user/auth/logout")

    # 3. Register & sign in as Rohan -> allowed to view room info, but tomorrow's slot is outside session window
    client.post(
        "/api/user/auth/register",
        json={
            "full_name": "Rohan Kulkarni",
            "email": "rohan@example.com",
            "phone": "9123456789",
            "password": "rohanpass123",
        },
    )
    room_info = client.get(f"/api/meet/{room_code}")
    assert room_info.status_code == 200
    assert room_info.json()["candidate_name"] == "Rohan Kulkarni"
    assert room_info.json()["within_window"] is False
    with pytest.raises(Exception):
        with client.websocket_connect(f"/ws/meet/{room_code}?client_id=c1&name=Rohan&role=candidate"):
            pass

    # 4. Move slot into the active IST session window (now) and verify candidate + admin WebSocket works
    from zoneinfo import ZoneInfo
    from app.database import AsyncSessionLocal
    from app.models import TimeSlot

    async def _set_slot_to_now():
        now_ist = datetime.now(ZoneInfo("Asia/Kolkata"))
        async with AsyncSessionLocal() as db:
            s = (await db.execute(select_slot := __import__("sqlalchemy").select(TimeSlot).where(TimeSlot.id == slot_id))).scalar_one()
            s.slot_date = now_ist.date()
            s.start_time = now_ist.strftime("%H:%M")
            s.end_time = (now_ist + timedelta(minutes=30)).strftime("%H:%M")
            await db.commit()

    asyncio.run(_set_slot_to_now())
    assert client.get(f"/api/meet/{room_code}").json()["within_window"] is True

    with client.websocket_connect(f"/ws/meet/{room_code}?client_id=c1&name=Rohan&role=candidate") as ws1:
        init1 = ws1.receive_json()
        assert init1["type"] == "room-state"
        assert init1["peers"] == []

        # Log in as admin too (both user and admin cookies present; admin token resolves as host)
        client.post("/api/auth/login", json={"email": "chanchal", "password": "admin"})
        with client.websocket_connect(f"/ws/meet/{room_code}?client_id=h1&name=Chanchal&role=host") as ws2:
            init2 = ws2.receive_json()
            assert init2["type"] == "room-state"
            assert len(init2["peers"]) == 1

            joined_msg = ws1.receive_json()
            assert joined_msg["type"] == "peer-joined"
            assert joined_msg["client_id"] == "h1"

            ws1.send_json({"type": "chat", "text": "Hello Chanchal!"})
            chat1 = ws1.receive_json()
            chat2 = ws2.receive_json()
            assert chat1["text"] == "Hello Chanchal!"
            assert chat2["text"] == "Hello Chanchal!"
    client.post("/api/user/auth/logout")
    client.post("/api/auth/logout")

    # 5. Cross-origin fallback: Bearer header for GET /api/meet and ?token= for WS /ws/meet (no cookies)
    admin_login = client.post("/api/auth/login", json={"email": "chanchal", "password": "admin"})
    admin_token = admin_login.json()["access_token"]
    client.cookies.clear()
    bearer_info = client.get(
        f"/api/meet/{room_code}",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert bearer_info.status_code == 200
    assert bearer_info.json()["is_admin"] is True
    with client.websocket_connect(
        f"/ws/meet/{room_code}?client_id=hb&name=Chanchal&role=host&token={admin_token}"
    ) as ws_bearer:
        init_b = ws_bearer.receive_json()
        assert init_b["type"] == "room-state"


def test_booking_plan_packs_149_and_249(client: TestClient):
    slots = client.get("/api/public/slots").json()
    assert len(slots) >= 2

    std_res = client.post(
        "/api/bookings",
        json={
            "slot_id": slots[0]["id"],
            "plan_id": "standard",
            "service_name": "Standard Pack · Career Guidance",
            "full_name": "Neha Joshi",
            "phone": "9822110099",
            "email": "neha.pack@example.com",
            "education": "Graduate",
            "career_problem": "Need clarity on fresher IT roles and resume improvements.",
        },
    )
    assert std_res.status_code == 201
    assert std_res.json()["amount_inr"] == 149

    prem_res = client.post(
        "/api/bookings",
        json={
            "slot_id": slots[1]["id"],
            "plan_id": "premium",
            "service_name": "Premium Pack · Career Mentorship",
            "full_name": "Siddharth More",
            "phone": "9822110088",
            "email": "siddharth.pack@example.com",
            "education": "Working Professional",
            "career_problem": "Want a mock interview and 15-day roadmap for switching jobs.",
        },
    )
    assert prem_res.status_code == 201
    assert prem_res.json()["amount_inr"] == 249


def test_thirty_minute_buffer_gap_enforced(client: TestClient):
    # Admin cannot create a slot within 30 minutes of an existing slot
    login_res = client.post(
        "/api/auth/login",
        json={"email": "chanchal", "password": "admin"},
    )
    assert login_res.status_code == 200

    target_day = (date.today() + timedelta(days=3)).isoformat()
    conflict_slot = client.post(
        "/api/admin/slots",
        json={
            "slot_date": target_day,
            "start_time": "12:45",
            "end_time": "13:15",
            "duration_minutes": 30,
            "is_available": True,
        },
    )
    assert conflict_slot.status_code == 409

    # Find an open day with consecutive hourly slots (12:00, 13:00, 14:00)
    all_slots = client.get("/api/admin/slots").json()
    day_slots = [s for s in all_slots if s["slot_date"] == target_day]
    slot_1200 = next(s for s in day_slots if s["start_time"] == "12:00")
    slot_1300 = next(s for s in day_slots if s["start_time"] == "13:00")
    slot_1400 = next(s for s in day_slots if s["start_time"] == "14:00")

    # Book 12:00 as 60-min Premium (12:00-13:00) -> 13:00 violates the 30-min gap!
    book_prem = client.post(
        "/api/bookings",
        json={
            "slot_id": slot_1200["id"],
            "plan_id": "premium",
            "service_name": "Premium Career Mentorship",
            "full_name": "Kiran Deshmukh",
            "phone": "9811223344",
            "email": "kiran@example.com",
            "education": "Graduate",
            "career_problem": "Need 60-min mock interview and career switch plan.",
        },
    )
    assert book_prem.status_code == 201

    # Public slots must hide 13:00 (0-min gap) and keep 14:00 (60-min gap)
    public_ids = {s["id"] for s in client.get("/api/public/slots?plan_id=standard").json()}
    assert slot_1300["id"] not in public_ids
    assert slot_1400["id"] in public_ids

    # Direct booking on 13:00 must be rejected with 409
    blocked_res = client.post(
        "/api/bookings",
        json={
            "slot_id": slot_1300["id"],
            "plan_id": "standard",
            "service_name": "Standard Career Pack",
            "full_name": "Pooja Nair",
            "phone": "9811223355",
            "email": "pooja@example.com",
            "education": "Fresher",
            "career_problem": "Looking for resume review and job search strategy.",
        },
    )
    assert blocked_res.status_code == 409

    # Meet room is blocked (403) while booking is still Pending; after confirmation it shows 60 mins & 13:00 end_time
    prem_room_code = book_prem.json()["meet_room_code"]
    assert client.get(f"/api/meet/{prem_room_code}").status_code == 403

    client.patch("/api/admin/cms/settings", json={"upi_id": "chanchal@okicici"})
    prem_order = client.post(f"/api/payments/upi/create-order?booking_id={book_prem.json()['id']}").json()
    client.post(
        "/api/payments/upi/submit",
        json={
            "booking_id": book_prem.json()["id"],
            "order_id": prem_order["order_id"],
            "utr_number": "998877665544",
        },
    )
    prem_p = next(
        p
        for p in client.get("/api/admin/payments?status=Pending").json()["payments"]
        if p["razorpay_order_id"] == prem_order["order_id"]
    )
    assert client.post(f"/api/admin/payments/{prem_p['id']}/approve").status_code == 200

    prem_room = client.get(f"/api/meet/{prem_room_code}").json()
    assert prem_room["duration_minutes"] == 60
    assert prem_room["end_time"] == "13:00"

    # Booking 14:00 (60-min gap >= 30 mins) succeeds
    ok_res = client.post(
        "/api/bookings",
        json={
            "slot_id": slot_1400["id"],
            "plan_id": "standard",
            "service_name": "Standard Career Pack",
            "full_name": "Pooja Nair",
            "phone": "9811223355",
            "email": "pooja@example.com",
            "education": "Fresher",
            "career_problem": "Looking for resume review and job search strategy.",
        },
    )
    assert ok_res.status_code == 201

    # Book 17:00 (30m), then check 16:00 dynamic flags: 30m OK, 60m buffer conflict!
    slot_1600 = next(s for s in day_slots if s["start_time"] == "16:00")
    slot_1700 = next(s for s in day_slots if s["start_time"] == "17:00")
    res_1700 = client.post(
        "/api/bookings",
        json={
            "slot_id": slot_1700["id"],
            "plan_id": "standard",
            "service_name": "Standard Career Pack",
            "full_name": "Ritu Verma",
            "phone": "9811223366",
            "email": "ritu@example.com",
            "education": "Graduate",
            "career_problem": "Need help preparing resume for campus interviews.",
        },
    )
    assert res_1700.status_code == 201

    dynamic_slots = client.get("/api/public/slots").json()
    dyn_1600 = next(s for s in dynamic_slots if s["id"] == slot_1600["id"])
    assert dyn_1600["can_book_30"] is True
    assert dyn_1600["can_book_60"] is False
    assert dyn_1600["end_time_30"] == "16:30"
    assert dyn_1600["end_time_60"] == "17:00"
    assert dyn_1600["buffer_gap_minutes"] == 30


def test_unpaid_enquiry_reminder_sent_after_delay_once(client: TestClient):
    from app.database import AsyncSessionLocal
    from app.services.reminder_service import process_unpaid_reminders

    res = client.post(
        "/api/public/enquiries",
        json={
            "full_name": "Kiran Deshmukh",
            "phone": "9822334455",
            "email": "kiran.unpaid@example.com",
            "education": "Graduate",
            "career_problem": "Need guidance on transitioning into product analytics roles.",
            "service_interest": "Standard Career Pack",
        },
    )
    assert res.status_code == 201

    now = datetime.now(timezone.utc)
    mock_send = AsyncMock(return_value="sent")

    async def _run_checks():
        with patch("app.services.reminder_service.send_email", new=mock_send):
            async with AsyncSessionLocal() as db:
                # Too early (5s < 10s delay)
                early_count = await process_unpaid_reminders(db, now=now + timedelta(seconds=5))
                assert early_count == 0
                assert mock_send.await_count == 0

                # Past 10s delay -> sends to unpaid enquiry/pending candidates (and never to paid Aarav)
                sent_count = await process_unpaid_reminders(db, now=now + timedelta(seconds=15))
                assert sent_count >= 1
                recipients = [call.args[0] for call in mock_send.await_args_list]
                assert "kiran.unpaid@example.com" in recipients
                assert "aarav@example.com" not in recipients
                kiran_call = next(c for c in mock_send.await_args_list if c.args[0] == "kiran.unpaid@example.com")
                assert "Why wait?" in kiran_call.args[1]
                assert "dreams come true" in kiran_call.args[2]

                # Second pass must not duplicate reminders
                before_calls = mock_send.await_count
                dup_count = await process_unpaid_reminders(db, now=now + timedelta(seconds=30))
                assert dup_count == 0
                assert mock_send.await_count == before_calls

    asyncio.run(_run_checks())


def test_reschedule_meet_link_and_cms_standard_price_sync(client: TestClient):
    login_res = client.post(
        "/api/auth/login",
        json={"email": "chanchal", "password": "admin"},
    )
    assert login_res.status_code == 200

    # Update CMS standard pack charge and policies
    cms_patch = client.patch(
        "/api/admin/cms/settings",
        json={
            "session_charge_inr": 179,
            "privacy_policy": "Updated privacy policy text.",
            "terms_of_service": "Updated terms of service text.",
        },
    )
    assert cms_patch.status_code == 200
    assert cms_patch.json()["session_charge_inr"] == 179
    assert cms_patch.json()["privacy_policy"] == "Updated privacy policy text."

    slots = client.get("/api/public/slots?plan_id=standard").json()
    assert len(slots) >= 2

    # Booking with standard plan uses CMS session_charge_inr (179)
    book_res = client.post(
        "/api/bookings",
        json={
            "slot_id": slots[0]["id"],
            "plan_id": "standard",
            "service_name": "Standard Career Pack",
            "full_name": "Meera Joshi",
            "phone": "9844556677",
            "email": "meera.resched@example.com",
            "education": "Graduate",
            "career_problem": "Need help preparing for product support interviews.",
        },
    )
    assert book_res.status_code == 201
    booking = book_res.json()
    assert booking["amount_inr"] == 179

    # Reschedule booking with empty meet_link -> notification falls back to /meet/<room_code>
    resched = client.patch(
        f"/api/admin/bookings/{booking['id']}",
        json={
            "slot_id": slots[1]["id"],
            "notes": "Candidate requested evening slot.",
        },
    )
    assert resched.status_code == 200
    assert resched.json()["notes"] == "Candidate requested evening slot."

    notifs = client.get("/api/admin/notifications").json()["notifications"]
    resched_notif = next(
        n
        for n in notifs
        if n["event_type"] == "session_rescheduled"
        and n["recipient"] == "meera.resched@example.com"
    )
    assert f"/meet/{booking['meet_room_code']}" in resched_notif["message"]

    # Restore default charge
    client.patch("/api/admin/cms/settings", json={"session_charge_inr": 149})


def test_user_account_register_login_meetings_and_payments(client: TestClient):
    # Ensure no admin session cookie from prior tests is active
    client.post("/api/auth/logout")

    # Unauthenticated access is blocked
    assert client.get("/api/user/auth/me").status_code == 401
    assert client.get("/api/user/dashboard").status_code == 401

    # Register with Aarav's email (who already has a confirmed booking + payment from earlier test)
    reg_res = client.post(
        "/api/user/auth/register",
        json={
            "full_name": "Aarav Patil",
            "email": "aarav@example.com",
            "phone": "9876543210",
            "password": "userpass123",
        },
    )
    assert reg_res.status_code == 201
    assert reg_res.json()["user"]["email"] == "aarav@example.com"
    user_token = reg_res.json()["access_token"]

    # Duplicate registration is rejected
    dup_res = client.post(
        "/api/user/auth/register",
        json={
            "full_name": "Aarav Patil",
            "email": "aarav@example.com",
            "phone": "9876543210",
            "password": "userpass123",
        },
    )
    assert dup_res.status_code == 409

    # User token must NOT grant admin access (both via cookie and Bearer header)
    assert client.get("/api/admin/analytics").status_code == 401
    assert (
        client.get("/api/admin/analytics", headers={"Authorization": f"Bearer {user_token}"}).status_code
        == 401
    )

    # Logout and sign back in
    assert client.post("/api/user/auth/logout").status_code == 200
    assert client.get("/api/user/auth/me").status_code == 401

    bad_login = client.post(
        "/api/user/auth/login",
        json={"email": "aarav@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    login_res = client.post(
        "/api/user/auth/login",
        json={"email": "aarav@example.com", "password": "userpass123"},
    )
    assert login_res.status_code == 200

    # Dashboard returns Aarav's meetings and Razorpay payment history
    dash_res = client.get("/api/user/dashboard")
    assert dash_res.status_code == 200
    dash = dash_res.json()
    assert dash["user"]["email"] == "aarav@example.com"
    assert len(dash["meetings"]) >= 1
    assert dash["meetings"][0]["status"] == "Confirmed"
    assert dash["meetings"][0]["meet_room_code"].startswith("9to5-")
    assert len(dash["payments"]) >= 1
    assert dash["payments"][0]["razorpay_payment_id"] == "pay_RzpTest001"
    assert dash["payments"][0]["status"] == "Success"


def test_upi_qr_order_submit_and_admin_approve_reject(client: TestClient):
    # Admin configures UPI ID in Website CMS
    login_res = client.post(
        "/api/auth/login",
        json={"email": "chanchal", "password": "admin"},
    )
    assert login_res.status_code == 200

    cms_res = client.patch(
        "/api/admin/cms/settings",
        json={"upi_id": "chanchal@okicici", "upi_payee_name": "Chanchal Career"},
    )
    assert cms_res.status_code == 200
    assert cms_res.json()["upi_id"] == "chanchal@okicici"

    site = client.get("/api/public/site").json()
    assert site["upi_configured"] is True

    slots = client.get("/api/public/slots?plan_id=standard").json()
    assert len(slots) >= 2

    # 1. Create booking & UPI QR order -> submit UTR -> Admin approves & emails candidate
    b1 = client.post(
        "/api/bookings",
        json={
            "slot_id": slots[0]["id"],
            "plan_id": "standard",
            "service_name": "Standard Career Pack",
            "full_name": "Vikram Desai",
            "phone": "9811002233",
            "email": "vikram.upi@example.com",
            "education": "Graduate",
            "career_problem": "Looking for career switch advice and resume review.",
        },
    ).json()

    order1 = client.post(f"/api/payments/upi/create-order?booking_id={b1['id']}")
    assert order1.status_code == 200
    odata1 = order1.json()
    assert odata1["upi_id"] == "chanchal@okicici"
    assert "am=149.00" in odata1["upi_uri"]
    assert odata1["qr_data_url"].startswith("data:image/svg+xml;base64,")

    # Invalid short UTR rejected with 422
    bad_utr = client.post(
        "/api/payments/upi/submit",
        json={
            "booking_id": b1["id"],
            "order_id": odata1["order_id"],
            "utr_number": "123",
        },
    )
    assert bad_utr.status_code == 422

    # Spaces are stripped and uppercased; double-click with same UTR is idempotent (200 OK)
    submit1 = client.post(
        "/api/payments/upi/submit",
        json={
            "booking_id": b1["id"],
            "order_id": odata1["order_id"],
            "utr_number": " 4352 1894 0123 ",
        },
    )
    assert submit1.status_code == 200
    assert submit1.json()["status"] == "PendingVerification"
    assert submit1.json()["utr_number"] == "435218940123"

    submit1_dup = client.post(
        "/api/payments/upi/submit",
        json={
            "booking_id": b1["id"],
            "order_id": odata1["order_id"],
            "utr_number": "435218940123",
        },
    )
    assert submit1_dup.status_code == 200

    # Pending UTR submission must be excluded from unpaid reminder emails
    from app.database import AsyncSessionLocal
    from app.services.reminder_service import cleanup_expired_pending_bookings, process_unpaid_reminders

    async def _check_no_reminder_for_pending_utr():
        mock_send = AsyncMock(return_value="sent")
        with patch("app.services.reminder_service.send_email", new=mock_send):
            async with AsyncSessionLocal() as db:
                await process_unpaid_reminders(db, now=datetime.now(timezone.utc) + timedelta(minutes=5))
                recipients = [c.args[0] for c in mock_send.await_args_list]
                assert "vikram.upi@example.com" not in recipients

    asyncio.run(_check_no_reminder_for_pending_utr())

    pending_payments = client.get("/api/admin/payments?status=Pending").json()["payments"]
    p1 = next(p for p in pending_payments if p["razorpay_order_id"] == odata1["order_id"])
    assert p1["razorpay_payment_id"] == "435218940123"

    approve_res = client.post(f"/api/admin/payments/{p1['id']}/approve")
    assert approve_res.status_code == 200
    assert approve_res.json()["status"] == "Success"

    # Double-clicking approve is idempotent and does not send a second email
    approve_dup = client.post(f"/api/admin/payments/{p1['id']}/approve")
    assert approve_dup.status_code == 200
    assert approve_dup.json()["message"] == "Already approved"

    b1_after = client.get(f"/api/bookings/{b1['id']}").json()
    assert b1_after["status"] == "Confirmed"

    # Confirmation email logged once for candidate
    notifs = client.get("/api/admin/notifications").json()["notifications"]
    vikram_confirm_notifs = [
        n
        for n in notifs
        if n["event_type"] == "booking_confirmed" and n["recipient"] == "vikram.upi@example.com"
    ]
    assert len(vikram_confirm_notifs) == 1

    # 2. Second booking -> duplicate UTR from booking 1 is rejected (409) -> new UTR -> Admin rejects
    b2 = client.post(
        "/api/bookings",
        json={
            "slot_id": slots[1]["id"],
            "plan_id": "premium",
            "service_name": "Premium Career Mentorship",
            "full_name": "Ananya Rao",
            "phone": "9811002244",
            "email": "ananya.upi@example.com",
            "education": "Postgraduate",
            "career_problem": "Need 60-minute mock interview preparation session.",
        },
    ).json()
    order2 = client.post(f"/api/payments/upi/create-order?booking_id={b2['id']}").json()
    dup_utr_other = client.post(
        "/api/payments/upi/submit",
        json={
            "booking_id": b2["id"],
            "order_id": order2["order_id"],
            "utr_number": "435218940123",
        },
    )
    assert dup_utr_other.status_code == 409

    client.post(
        "/api/payments/upi/submit",
        json={
            "booking_id": b2["id"],
            "order_id": order2["order_id"],
            "utr_number": "435218940999",
        },
    )
    pending2 = client.get("/api/admin/payments?status=Pending").json()["payments"]
    p2 = next(p for p in pending2 if p["razorpay_order_id"] == order2["order_id"])

    reject_res = client.post(
        f"/api/admin/payments/{p2['id']}/reject",
        json={"reason": "No matching credit in bank statement"},
    )
    assert reject_res.status_code == 200
    assert reject_res.json()["status"] == "Failed"
    assert client.get(f"/api/bookings/{b2['id']}").json()["status"] == "Cancelled"

    # 3. Abandoned Pending hold without UTR is cleaned up after 15-min expiry
    b3 = client.post(
        "/api/bookings",
        json={
            "slot_id": slots[1]["id"],
            "plan_id": "standard",
            "service_name": "Standard Career Pack",
            "full_name": "Abhishek Nair",
            "phone": "9811002255",
            "email": "abhishek.abandoned@example.com",
            "education": "Graduate",
            "career_problem": "Testing abandoned UPI hold expiry cleanup.",
        },
    ).json()
    client.post(f"/api/payments/upi/create-order?booking_id={b3['id']}")

    async def _run_cleanup():
        async with AsyncSessionLocal() as db:
            cleaned = await cleanup_expired_pending_bookings(
                db, now=datetime.now(timezone.utc) + timedelta(minutes=20)
            )
            assert cleaned >= 1

    asyncio.run(_run_cleanup())
    assert client.get(f"/api/bookings/{b3['id']}").json()["status"] == "Cancelled"

    # 4. Other signed-in user gets 403; unauthenticated access gets 401
    client.post("/api/auth/logout")
    assert client.get(f"/api/bookings/{b1['id']}").status_code == 403
    client.post("/api/user/auth/logout")
    assert client.get(f"/api/bookings/{b1['id']}").status_code == 401


def test_admin_delete_candidate_cascades_and_frees_slot(client: TestClient):
    from sqlalchemy import select
    from app.database import AsyncSessionLocal
    from app.models import Candidate, TimeSlot, UserAccount

    # Unauthenticated delete must fail
    assert client.delete("/api/admin/candidates/999999").status_code == 401

    # Create a lead, slot, confirmed booking, and linked user account
    admin_login = client.post("/api/auth/login", json={"email": "chanchal", "password": "admin"})
    assert admin_login.status_code == 200

    assert client.delete("/api/admin/candidates/999999").status_code == 404

    slot_res = client.post(
        "/api/admin/slots",
        json={"slot_date": (date.today() + timedelta(days=35)).isoformat(), "start_time": "11:00", "end_time": "11:30", "duration_minutes": 30},
    )
    assert slot_res.status_code == 201
    slot_id = slot_res.json()["id"]

    lead_email = "delete.lead@example.com"
    book_res = client.post(
        "/api/bookings",
        json={
            "slot_id": slot_id,
            "full_name": "Delete Me Lead",
            "phone": "9000099999",
            "email": lead_email,
            "education": "Graduate",
            "career_problem": "Testing CRM lead deletion and slot release.",
            "plan_id": "standard",
            "service_name": "Standard Career Pack",
        },
    )
    assert book_res.status_code == 201
    candidate_id = book_res.json()["candidate_id"]
    booking_id = book_res.json()["id"]

    # Register user account linked to this candidate & mark booking confirmed/slot booked
    reg_res = client.post(
        "/api/user/auth/register",
        json={
            "full_name": "Delete Me Lead",
            "email": lead_email,
            "phone": "9000099999",
            "password": "password123",
        },
    )
    assert reg_res.status_code == 201
    user_id = reg_res.json()["user"]["id"]

    async def _confirm_slot():
        from app.models import Booking
        async with AsyncSessionLocal() as db:
            b = (await db.execute(select(Booking).where(Booking.id == booking_id))).scalar_one()
            s = (await db.execute(select(TimeSlot).where(TimeSlot.id == slot_id))).scalar_one()
            b.status = "Confirmed"
            s.is_booked = True
            await db.commit()

    asyncio.run(_confirm_slot())

    # Delete lead via admin CRM endpoint
    del_res = client.delete(f"/api/admin/candidates/{candidate_id}")
    assert del_res.status_code == 200
    assert del_res.json() == {"deleted": True, "id": candidate_id}

    async def _verify_cleanup():
        async with AsyncSessionLocal() as db:
            assert (await db.execute(select(Candidate).where(Candidate.id == candidate_id))).scalar_one_or_none() is None
            slot = (await db.execute(select(TimeSlot).where(TimeSlot.id == slot_id))).scalar_one()
            assert slot.is_booked is False
            user = (await db.execute(select(UserAccount).where(UserAccount.id == user_id))).scalar_one()
            assert user.candidate_id is None

    asyncio.run(_verify_cleanup())
