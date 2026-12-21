from datetime import date, datetime, timedelta
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import settings
from app.models import AdminUser, FaqItem, ServiceItem, SiteSettings, TimeSlot
from app.security import hash_password
from app.services.slot_buffer import today_ist


DEFAULT_SERVICES = [
    (
        "🎯",
        "One-to-One Live Career Guidance",
        "Get personalised career guidance based on your education, interests, skills and goals.",
    ),
    (
        "🎤",
        "Communication & Interview Confidence",
        "Improve your communication skills and prepare confidently for interviews.",
    ),
]

DEFAULT_FAQS = [
    (
        "What is a career guidance session?",
        "It is a personalised 1-on-1 online session where you can discuss your career goals, resume, job search, interview preparation and professional challenges.",
    ),
    (
        "Who can book a session?",
        "College students, freshers, graduates, job seekers and working professionals planning a job switch can book a session.",
    ),
    (
        "What is the session duration?",
        "Standard Career Pack is 30 minutes (₹149) and Premium Career Mentorship is 60 minutes (₹249), with a 30-minute buffer gap kept between consecutive sessions.",
    ),
    (
        "What are the session charges?",
        "The 30-minute Standard Pack is ₹149 and the 60-minute Premium Mentorship is ₹249. The exact fee is always clearly disclosed before payment.",
    ),
    (
        "Is the session online?",
        "Yes, sessions are conducted live online directly on the 9to5withChanchal web app. Your personal video call link is shared immediately after confirmed booking.",
    ),
    (
        "How does booking confirmation work?",
        "A booking is confirmed once your UPI payment is verified (usually within 5 minutes). You receive confirmation details and your session link by email.",
    ),
    (
        "Can a session be rescheduled?",
        "Yes, sessions can be rescheduled at least 12 hours before the scheduled time, subject to slot availability and our cancellation & rescheduling policy.",
    ),
    (
        "Is job placement guaranteed?",
        "No. Career guidance provides honest advice, resume support, interview preparation and job search strategy, but employment or job placement is never guaranteed.",
    ),
]


async def seed_initial_data(db: AsyncSession) -> None:
    # 1. Default Admin
    admin_res = await db.execute(select(AdminUser).limit(1))
    if not admin_res.scalar_one_or_none():
        db.add(
            AdminUser(
                email=settings.DEFAULT_ADMIN_EMAIL,
                full_name=settings.DEFAULT_ADMIN_NAME,
                password_hash=hash_password(settings.DEFAULT_ADMIN_PASSWORD),
            )
        )

    # 2. Site Settings
    settings_res = await db.execute(select(SiteSettings).where(SiteSettings.id == 1))
    if not settings_res.scalar_one_or_none():
        db.add(
            SiteSettings(
                id=1,
                brand_name="9to5withChanchal",
                hero_tag="✦ 1-ON-1 CAREER GUIDANCE",
                hero_heading="Get Clear Career Direction. Build Your Confidence.",
                hero_description=(
                    "Confused about your career? Not sure where to start? "
                    "Get the right guidance, build your confidence and take "
                    "the next step towards your dream career with Chanchal."
                ),
                hero_note="✦ Personalised guidance   ✦ Online sessions",
                hero_floating_text="✨ Let's build your career together!",
                profile_photo_url="",
                logo_url="",
                motivation_label="YOUR NEXT CHAPTER STARTS HERE",
                motivation_heading="Degree Zali Ahe, Ata Career Ghadvuya!",
                motivation_text=(
                    "Confusion madhun confidence kade. Job search madhun career growth kade. "
                    "Let's take your next step together."
                ),
                session_title="One-to-One Live Career Guidance",
                session_duration_minutes=30,
                session_charge_inr=149,
                default_meet_instructions=(
                    "Your session will be conducted live directly inside the 9to5withChanchal video room. "
                    "Please join 5 minutes early from a quiet place with your resume ready."
                ),
                whatsapp_number="",
                contact_email="hello@9to5withchanchal.in",
                instagram_url="https://www.instagram.com/9to5withchanchal/",
                cancellation_policy=(
                    "Sessions may be rescheduled once if requested at least 12 hours prior to the booked slot. "
                    "No-shows or last-minute cancellations within 12 hours are non-refundable. "
                    "If a session is cancelled from our side, a full refund or priority reschedule is provided."
                ),
                privacy_policy=(
                    "We collect your name, phone number, email address, educational background and career concerns "
                    "solely to schedule your career guidance session, deliver booking notifications, and assist with your enquiry. "
                    "Payments are processed securely via UPI; we never store bank or UPI credentials."
                ),
                terms_of_service=(
                    "9to5withChanchal provides career guidance, resume feedback, interview preparation, and job search support. "
                    "Session charges are clearly displayed before checkout. Career guidance does not guarantee employment or job placement."
                ),
            )
        )

    # 3. Services
    svc_res = await db.execute(select(ServiceItem).limit(1))
    if not svc_res.scalar_one_or_none():
        for idx, (icon, title, desc) in enumerate(DEFAULT_SERVICES):
            db.add(
                ServiceItem(
                    icon=icon,
                    title=title,
                    description=desc,
                    sort_order=idx,
                    is_active=True,
                )
            )

    # 4. FAQs
    faq_res = await db.execute(select(FaqItem).limit(1))
    if not faq_res.scalar_one_or_none():
        for idx, (q, a) in enumerate(DEFAULT_FAQS):
            db.add(
                FaqItem(
                    question=q,
                    answer=a,
                    sort_order=idx,
                    is_active=True,
                )
            )

    # 5. Seed initial upcoming booking slots for the next 7 days (12:00 PM – 9:30 PM, 30-min slots with 30-min gap)
    slot_res = await db.execute(select(TimeSlot).limit(1))
    if not slot_res.scalar_one_or_none():
        today = today_ist()
        default_times = [
            "12:00", "13:00", "14:00", "15:00", "16:00",
            "17:00", "18:00", "19:00", "20:00", "21:00",
        ]
        for day_offset in range(1, 8):
            slot_day = today + timedelta(days=day_offset)
            for t in default_times:
                start_dt = datetime.combine(slot_day, datetime.strptime(t, "%H:%M").time())
                end_dt = start_dt + timedelta(minutes=30)
                db.add(
                    TimeSlot(
                        slot_date=slot_day,
                        start_time=t,
                        end_time=end_dt.strftime("%H:%M"),
                        duration_minutes=30,
                        is_available=True,
                        is_booked=False,
                    )
                )

    await db.commit()
