export interface SiteSettings {
  brand_name: string;
  hero_tag: string;
  hero_heading: string;
  hero_description: string;
  hero_note: string;
  hero_floating_text: string;
  profile_photo_url: string;
  logo_url: string;
  motivation_label: string;
  motivation_heading: string;
  motivation_text: string;
  session_title: string;
  session_duration_minutes: number;
  session_charge_inr: number;
  default_meet_instructions: string;
  whatsapp_number: string;
  contact_email: string;
  instagram_url: string;
  upi_id: string;
  upi_payee_name: string;
  cancellation_policy: string;
  privacy_policy: string;
  terms_of_service: string;
}

export interface ServiceItem {
  id: number;
  icon: string;
  title: string;
  description: string;
  sort_order: number;
  is_active: boolean;
}

export interface FaqItem {
  id: number;
  question: string;
  answer: string;
  sort_order: number;
  is_active: boolean;
}

export interface SiteBundle {
  settings: SiteSettings;
  services: ServiceItem[];
  faqs: FaqItem[];
  razorpay_configured: boolean;
  upi_configured: boolean;
  google_client_id?: string;
  google_auth_configured?: boolean;
}

export interface TimeSlot {
  id: number;
  slot_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  is_available: boolean;
  is_booked: boolean;
  can_book_30?: boolean;
  can_book_60?: boolean;
  end_time_30?: string;
  end_time_60?: string;
  buffer_gap_minutes?: number;
}

export interface Candidate {
  id: number;
  full_name: string;
  phone: string;
  email: string;
  education: string;
  career_problem: string;
  status: 'New' | 'Contacted' | 'Interested' | 'Booked' | 'Not Interested' | string;
  session_notes: string;
  follow_up_at: string | null;
  follow_up_done: boolean;
  created_at: string;
  updated_at: string;
}

export interface Booking {
  id: number;
  candidate_id: number;
  enquiry_id: number | null;
  slot_id: number;
  service_name: string;
  amount_inr: number;
  status: 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled' | string;
  meet_room_code: string;
  meet_link: string;
  notes: string;
  created_at: string;
  slot?: TimeSlot | null;
  candidate?: Candidate | null;
}

export interface Payment {
  id: number;
  booking_id: number;
  candidate_id: number;
  gateway: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  amount_inr: number;
  currency: string;
  status: 'Pending' | 'Success' | 'Failed' | 'Refunded' | string;
  failure_reason: string;
  refund_id: string;
  paid_at: string | null;
  created_at: string;
  candidate?: Candidate | null;
}

export interface JobVacancy {
  id: number;
  company_name: string;
  job_title: string;
  job_location: string;
  eligibility: string;
  experience_required: string;
  salary: string;
  job_description: string;
  application_link: string;
  instagram_reel_link: string;
  expiry_date: string | null;
  status: 'published' | 'unpublished' | 'expired' | string;
  created_at: string;
}

export interface Testimonial {
  id: number;
  candidate_name: string;
  role_or_education: string;
  rating: number;
  review_text: string;
  permission_granted: boolean;
  status: 'pending' | 'approved' | 'rejected' | string;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  event_type: string;
  recipient_type: string;
  channel: string;
  recipient: string;
  subject: string;
  message: string;
  delivery_status: string;
  is_read: boolean;
  created_at: string;
}

export interface AnalyticsData {
  cards: {
    total_enquiries: number;
    total_bookings: number;
    today_sessions: number;
    upcoming_sessions: number;
    pending_followups: number;
    total_revenue: number;
  };
  weekly_revenue: { label: string; revenue: number }[];
  monthly_revenue: { label: string; revenue: number }[];
  recent_enquiries: {
    id: number;
    candidate_id: number;
    candidate_name: string;
    phone: string;
    education: string;
    service_interest: string;
    status: string;
    created_at: string;
  }[];
  todays_schedule: Booking[];
  upcoming_sessions: Booking[];
  followups_required: Candidate[];
}

export type PlanId = 'standard' | 'premium';

export interface CareerGuidancePlan {
  id: PlanId;
  name: string;
  shortName: string;
  priceInr: number;
  durationMinutes: number;
  format: string;
  badgeLabel?: string;
  recommended?: boolean;
  summary: string;
  qaNote: string;
  features: string[];
  ctaLabel: string;
  instantCheckout: boolean;
}

export interface UserAccount {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  auth_provider?: 'email' | 'google' | string;
  candidate_id: number | null;
  created_at: string;
}

export interface AdminUserAccount {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  auth_provider: 'email' | 'google' | string;
  candidate_id: number | null;
  is_blocked: boolean;
  suspended_until: string | null;
  restriction_reason: string;
  effective_status: 'Active' | 'Suspended' | 'Blocked';
  bookings_count: number;
  payments_count: number;
  total_paid_inr: number;
  created_at: string;
}

export interface UserMeeting {
  id: number;
  service_name: string;
  amount_inr: number;
  status: 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled' | string;
  meet_room_code: string;
  meet_link: string;
  slot_date: string | null;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  created_at: string;
}

export interface UserPayment {
  id: number;
  booking_id: number;
  service_name: string;
  slot_date: string | null;
  start_time: string;
  gateway: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  amount_inr: number;
  currency: string;
  status: 'Pending' | 'Success' | 'Failed' | 'Refunded' | string;
  failure_reason: string;
  refund_id: string;
  paid_at: string | null;
  created_at: string;
}

export interface UserDashboard {
  user: UserAccount;
  meetings: UserMeeting[];
  payments: UserPayment[];
}
