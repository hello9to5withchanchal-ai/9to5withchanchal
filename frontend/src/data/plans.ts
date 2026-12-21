import chanchalPortraitImg from '../assets/images/chanchal_portrait_1796218337055.webp';
import mentorshipSessionImg from '../assets/images/mentorship_session_1796218337345.webp';
import reelCoverCorporateImg from '../assets/images/reel_cover_corporate_1796218337966.webp';
import reelCoverInterviewImg from '../assets/images/reel_cover_interview_1796218338240.webp';
import type { CareerGuidancePlan, PlanId, SiteSettings } from '../types';

export const DEFAULT_CHANCHAL_PORTRAIT = chanchalPortraitImg;
export const DEFAULT_MENTORSHIP_IMAGE = mentorshipSessionImg;
export const DEFAULT_REEL_COVERS = [reelCoverCorporateImg, reelCoverInterviewImg];

export const STANDARD_PACK_PRICE = 149;
export const PREMIUM_PACK_PRICE = 249;

export const SHARED_PLAN_QA_MESSAGE =
  'Get answers to your career-related questions, clear your doubts, and receive practical guidance on the challenges you face during your job search.';

export function buildGuidancePlans(settings?: SiteSettings): CareerGuidancePlan[] {
  const standardPrice = settings?.session_charge_inr || STANDARD_PACK_PRICE;
  return [
    {
      id: 'standard',
      name: 'Standard Career Pack',
      shortName: 'Standard',
      priceInr: standardPrice,
      durationMinutes: 30,
      format: 'Live 1:1 In-App Video',
      badgeLabel: 'Starter Pack',
      summary:
        'Focused 1:1 live session for clear career direction, resume improvement, interview tips, and a structured next-step action plan.',
      qaNote:
        'Focused within your live session: ask your questions, clear doubts, and get practical solutions for your job-search challenges.',
      features: [
        'Career guidance and clear career direction',
        'Resume improvement suggestions',
        'Job application guidance',
        'Interview preparation tips',
        'Communication improvement suggestions',
        'A short action plan with recommended next steps',
        'Focused Q&A to clear doubts and solve job-search challenges',
      ],
      ctaLabel: `Book Standard · ₹${standardPrice}`,
      instantCheckout: true,
    },
    {
      id: 'premium',
      name: 'Premium Career Mentorship',
      shortName: 'Premium',
      priceInr: PREMIUM_PACK_PRICE,
      durationMinutes: 60,
      format: 'Live 1:1 + 15-Day Follow-up',
      badgeLabel: 'Recommended',
      recommended: true,
      summary:
        'Comprehensive 60-minute personalized mentorship with mock interview practice, English confidence exercises, and 15-day follow-up support.',
      qaNote:
        'Extended 60-minute discussion with personalized solutions for your job-search challenges, plus 15-day follow-up support.',
      features: [
        'Detailed, personalized 60-minute career guidance session',
        'Job application strategy and suitable job platforms guidance',
        'Full resume review and improvement suggestions',
        'Interview practice / mock interview guidance',
        'English communication and confidence-building exercises',
        'Career switch and future career planning',
      ],
      ctaLabel: `Book Premium · ₹${PREMIUM_PACK_PRICE}`,
      instantCheckout: true,
    },
  ];
}

export function getPlanById(plans: CareerGuidancePlan[], planId?: PlanId | null): CareerGuidancePlan {
  return plans.find((p) => p.id === planId) ?? plans[0];
}

export const SERVICE_OUTCOMES: Record<string, string> = {
  'One-to-One Live Career Guidance': 'Clear 90-day career roadmap',
  'Resume Preparation and Improvement': 'Recruiter-ready ATS resume',
  'Communication & Interview Confidence': 'Confident verbal delivery',
  'Job Application Guidance': 'Higher interview callback rate',
  'Career Direction & Job Switch': 'Structured role switch plan',
};

export const WHO_CAN_JOIN_ITEMS = [
  {
    title: 'College Students',
    detail: 'Final-year students planning internships, skills, and campus placement readiness.',
  },
  {
    title: 'Freshers',
    detail: 'Recent graduates struggling to land their very first interview call.',
  },
  {
    title: 'Graduates Looking for Jobs',
    detail: 'Degree holders unsure which corporate roles match their qualification.',
  },
  {
    title: 'Active Job Seekers',
    detail: 'Active applicants sending resumes daily without getting recruiter responses.',
  },
  {
    title: 'Working Professionals',
    detail: 'Early-career employees seeking growth, appraisals, or clearer direction.',
  },
  {
    title: 'Candidates Planning a Job Switch',
    detail: 'Professionals transitioning domains, functions, or targeting better organizations.',
  },
  {
    title: 'Communication & Confidence Builders',
    detail: 'Candidates who know the work technically but hesitate during HR interviews.',
  },
  {
    title: 'Confused About Career Direction',
    detail: 'Anyone overwhelmed by conflicting advice who needs an honest, practical plan.',
  },
];

export const EDUCATION_OPTIONS = [
  'College Student (Pursuing Degree)',
  'Fresher / Recent Graduate',
  'Active Job Seeker',
  'Working Professional (Planning Job Switch)',
  'Career Break / Restarting',
];
