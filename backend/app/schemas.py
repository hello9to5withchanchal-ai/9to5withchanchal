from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ---------- Auth ----------
class LoginRequest(BaseModel):
    email: str = Field(min_length=2, max_length=255)
    password: str = Field(min_length=4)


class AdminUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    full_name: str


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=2, max_length=255)


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=5)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=5)


# ---------- User Accounts & Portal ----------
class UserRegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    phone: str = Field(default="", max_length=30)
    password: str = Field(min_length=6, max_length=128)


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class GoogleAuthRequest(BaseModel):
    credential: str = Field(min_length=20, max_length=4096)


class UserAccountOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    full_name: str
    phone: str
    auth_provider: str = "email"
    candidate_id: int | None = None
    created_at: datetime


class AdminUserAccountOut(BaseModel):
    id: int
    email: str
    full_name: str
    phone: str
    auth_provider: str = "email"
    candidate_id: int | None = None
    is_blocked: bool = False
    suspended_until: datetime | None = None
    restriction_reason: str = ""
    effective_status: Literal["Active", "Suspended", "Blocked"] = "Active"
    bookings_count: int = 0
    payments_count: int = 0
    total_paid_inr: int = 0
    created_at: datetime


class UserAccessUpdate(BaseModel):
    action: Literal["activate", "suspend", "block"]
    duration_hours: int | None = Field(default=None, ge=1, le=8760)
    suspended_until: datetime | None = None
    reason: str = Field(default="", max_length=500)


class UserMeetingOut(BaseModel):
    id: int
    service_name: str
    amount_inr: int
    status: str
    meet_room_code: str
    meet_link: str
    slot_date: date | None = None
    start_time: str = ""
    end_time: str = ""
    duration_minutes: int = 30
    created_at: datetime


class UserPaymentOut(BaseModel):
    id: int
    booking_id: int
    service_name: str = ""
    slot_date: date | None = None
    start_time: str = ""
    gateway: str
    razorpay_order_id: str
    razorpay_payment_id: str | None = None
    amount_inr: int
    currency: str
    status: str
    failure_reason: str = ""
    refund_id: str = ""
    paid_at: datetime | None = None
    created_at: datetime


class UserDashboardOut(BaseModel):
    user: UserAccountOut
    meetings: list[UserMeetingOut]
    payments: list[UserPaymentOut]


# ---------- CMS / Site Settings ----------
class SiteSettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    brand_name: str
    hero_tag: str
    hero_heading: str
    hero_description: str
    hero_note: str
    hero_floating_text: str
    profile_photo_url: str
    logo_url: str
    motivation_label: str
    motivation_heading: str
    motivation_text: str
    session_title: str
    session_duration_minutes: int
    session_charge_inr: int
    default_meet_instructions: str
    whatsapp_number: str
    contact_email: str
    instagram_url: str
    upi_id: str = ""
    upi_payee_name: str = "9to5withChanchal"
    cancellation_policy: str
    privacy_policy: str
    terms_of_service: str


class SiteSettingsUpdate(BaseModel):
    brand_name: str | None = None
    hero_tag: str | None = None
    hero_heading: str | None = None
    hero_description: str | None = None
    hero_note: str | None = None
    hero_floating_text: str | None = None
    profile_photo_url: str | None = None
    logo_url: str | None = None
    motivation_label: str | None = None
    motivation_heading: str | None = None
    motivation_text: str | None = None
    session_title: str | None = None
    session_duration_minutes: int | None = Field(default=None, ge=15, le=180)
    session_charge_inr: int | None = Field(default=None, ge=1, le=50000)
    default_meet_instructions: str | None = None
    whatsapp_number: str | None = None
    contact_email: str | None = None
    instagram_url: str | None = None
    upi_id: str | None = None
    upi_payee_name: str | None = None
    cancellation_policy: str | None = None
    privacy_policy: str | None = None
    terms_of_service: str | None = None


class ServiceItemBase(BaseModel):
    icon: str = "🎯"
    title: str = Field(min_length=2, max_length=200)
    description: str = Field(min_length=5)
    sort_order: int = 0
    is_active: bool = True


class ServiceItemOut(ServiceItemBase):
    model_config = ConfigDict(from_attributes=True)
    id: int


class FaqItemBase(BaseModel):
    question: str = Field(min_length=4, max_length=400)
    answer: str = Field(min_length=4)
    sort_order: int = 0
    is_active: bool = True


class FaqItemOut(FaqItemBase):
    model_config = ConfigDict(from_attributes=True)
    id: int


# ---------- Public Enquiry & Candidate ----------
class EnquiryCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    phone: str = Field(min_length=8, max_length=30)
    email: EmailStr
    education: str = Field(min_length=2, max_length=120)
    career_problem: str = Field(min_length=10, max_length=3000)
    service_interest: str = "One-to-One Live Career Guidance"
    source: str = "enquiry_form"


class EnquiryCreatedOut(BaseModel):
    enquiry_id: int
    candidate_id: int
    message: str


class CandidateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    phone: str
    email: str
    education: str
    career_problem: str
    status: str
    session_notes: str
    follow_up_at: datetime | None
    follow_up_done: bool
    created_at: datetime
    updated_at: datetime


class CandidateCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    phone: str = Field(min_length=8, max_length=30)
    email: EmailStr
    education: str = Field(min_length=2, max_length=120)
    career_problem: str = Field(min_length=10, max_length=3000)
    service_interest: str = Field(default="One-to-One Live Career Guidance", max_length=200)
    source: str = Field(default="admin_manual", max_length=50)
    status: str = "New"
    session_notes: str = Field(default="", max_length=5000)
    follow_up_at: datetime | None = None
    follow_up_done: bool = False


class CandidateUpdate(BaseModel):
    status: str | None = None
    session_notes: str | None = None
    follow_up_at: datetime | None = None
    follow_up_done: bool | None = None


# ---------- Slots & Bookings ----------
class TimeSlotCreate(BaseModel):
    slot_date: date
    start_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    end_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    duration_minutes: int = Field(default=45, ge=15, le=180)
    is_available: bool = True


class BulkSlotsCreate(BaseModel):
    start_date: date
    end_date: date
    times: list[str]  # ["10:00", "12:00", "17:00", "19:00"]
    duration_minutes: int = Field(default=45, ge=15, le=180)


class TimeSlotOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    slot_date: date
    start_time: str
    end_time: str
    duration_minutes: int
    is_available: bool
    is_booked: bool
    can_book_30: bool = True
    can_book_60: bool = True
    end_time_30: str = ""
    end_time_60: str = ""
    buffer_gap_minutes: int = 30


class BookingCreate(BaseModel):
    slot_id: int
    candidate_id: int | None = None
    enquiry_id: int | None = None
    plan_id: Literal["standard", "premium"] | None = None
    service_name: str = "One-to-One Live Career Guidance"
    # Allow direct slot-first booking by passing candidate info
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    phone: str | None = Field(default=None, min_length=8, max_length=30)
    email: EmailStr | None = None
    education: str | None = Field(default=None, min_length=2, max_length=120)
    career_problem: str | None = Field(default=None, min_length=10, max_length=3000)


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    candidate_id: int
    enquiry_id: int | None
    slot_id: int
    service_name: str
    amount_inr: int
    status: str
    meet_room_code: str = ""
    meet_link: str
    notes: str
    created_at: datetime
    slot: TimeSlotOut | None = None
    candidate: CandidateOut | None = None


class BookingAdminUpdate(BaseModel):
    status: str | None = None
    meet_link: str | None = None
    notes: str | None = None
    slot_id: int | None = None


# ---------- Payments (Razorpay) ----------
class RazorpayOrderOut(BaseModel):
    booking_id: int
    order_id: str
    key_id: str
    amount: int
    amount_inr: int
    currency: str = "INR"
    name: str
    description: str
    prefill_name: str = ""
    prefill_email: str = ""
    prefill_contact: str = ""


class RazorpayVerifyRequest(BaseModel):
    booking_id: int
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class RazorpayVerifyOut(BaseModel):
    status: str  # Confirmed, Failed
    transaction_id: str = ""
    message: str
    booking: BookingOut | None = None


# ---------- Payments (UPI QR) ----------
class UpiOrderOut(BaseModel):
    booking_id: int
    order_id: str
    upi_id: str
    payee_name: str
    amount_inr: int
    currency: str = "INR"
    upi_uri: str
    qr_data_url: str


class UpiSubmitRequest(BaseModel):
    booking_id: int
    order_id: str
    utr_number: str = Field(min_length=6, max_length=64)


class UpiSubmitOut(BaseModel):
    status: str  # PendingVerification
    order_id: str
    utr_number: str
    message: str
    booking: BookingOut | None = None


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    booking_id: int
    candidate_id: int
    gateway: str
    razorpay_order_id: str
    razorpay_payment_id: str | None
    amount_inr: int
    currency: str
    status: str
    failure_reason: str
    refund_id: str
    paid_at: datetime | None
    created_at: datetime
    candidate: CandidateOut | None = None
    message: str = ""


class RefundRequest(BaseModel):
    refund_id: str = ""
    reason: str = ""


# ---------- Job Vacancies ----------
class JobVacancyCreate(BaseModel):
    company_name: str = Field(min_length=2, max_length=200)
    job_title: str = Field(min_length=2, max_length=200)
    job_location: str = Field(min_length=2, max_length=200)
    eligibility: str = Field(min_length=2, max_length=300)
    experience_required: str = "Fresher / Any"
    salary: str = ""
    job_description: str = ""
    application_link: str = ""
    instagram_reel_link: str = ""
    expiry_date: date | None = None
    status: str = "published"


class JobVacancyUpdate(BaseModel):
    company_name: str | None = None
    job_title: str | None = None
    job_location: str | None = None
    eligibility: str | None = None
    experience_required: str | None = None
    salary: str | None = None
    job_description: str | None = None
    application_link: str | None = None
    instagram_reel_link: str | None = None
    expiry_date: date | None = None
    status: str | None = None


class JobVacancyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    company_name: str
    job_title: str
    job_location: str
    eligibility: str
    experience_required: str
    salary: str
    job_description: str
    application_link: str
    instagram_reel_link: str
    expiry_date: date | None
    status: str
    created_at: datetime


# ---------- Testimonials ----------
class TestimonialCreate(BaseModel):
    candidate_name: str = Field(min_length=2, max_length=150)
    role_or_education: str = ""
    rating: int = Field(ge=1, le=5)
    review_text: str = Field(min_length=10, max_length=1500)
    permission_granted: bool = True


class TestimonialOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    candidate_name: str
    role_or_education: str
    rating: int
    review_text: str
    permission_granted: bool
    status: str
    created_at: datetime


class TestimonialStatusUpdate(BaseModel):
    status: str = Field(pattern="^(pending|approved|rejected)$")


# ---------- Notifications ----------
class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    event_type: str
    recipient_type: str
    channel: str
    recipient: str
    subject: str
    message: str
    delivery_status: str
    is_read: bool
    created_at: datetime
