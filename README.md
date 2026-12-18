# 9to5withChanchal — Career Guidance Web App & Admin CRM

Full-stack web application built with **React (Vite + TypeScript + Tailwind CSS)** and **FastAPI (Python + SQLAlchemy Async + SQLite/PostgreSQL)**.

---

## Project Structure

```text
9to5/
├── backend/                # FastAPI REST API, Razorpay verification, notifications, DB
│   ├── app/
│   │   ├── main.py         # App entrypoint & DB auto-init/seeding
│   │   ├── config.py       # Environment configuration
│   │   ├── models.py       # SQLAlchemy ORM tables
│   │   ├── schemas.py      # Pydantic v2 validation schemas
│   │   ├── seed.py         # Initial admin, CMS defaults (from index.html), slots
│   │   ├── routers/        # public, bookings, auth, admin
│   │   └── services/       # razorpay_service, notification_service
│   ├── tests/test_api.py   # Pytest API integration tests
│   └── .env.example
├── frontend/               # Vite + React + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── pages/          # PublicHomePage, AdminDashboardPage, AdminLoginPage
│   │   └── components/     # public/* and admin/*
│   └── .env.example
├── index.html              # Original design reference
└── text.txt                # Project requirements
```

---

## 1. Local Setup & Running

### Backend (FastAPI)

```bash
cd backend
cp .env.example .env
# Edit .env to add Razorpay keys, Email/SMTP or Resend, and strong JWT_SECRET_KEY

.venv/bin/uvicorn app.main:app --reload --port 8000
```

- API docs (Swagger): `http://localhost:8000/docs`
- Default seeded Admin credentials (change immediately after first login):
  - **Email:** `admin@9to5withchanchal.in`
  - **Password:** `Admin@9to5Chanchal`

### Frontend (React + Vite)

```bash
cd frontend
npm run dev
```

- Public website: `http://localhost:5173/`
- Admin Dashboard: `http://localhost:5173/admin` (redirects to `/admin/login`)

---

## 2. PhonePe, Razorpay, Email & WhatsApp Configuration

1. **PhonePe PG v2 Standard Checkout (`backend/.env`):**
   - Get your `Client ID`, `Client Secret`, and `Client Version` from the PhonePe Business Dashboard (Developer Settings) and set:
     - `PHONEPE_CLIENT_ID=...`
     - `PHONEPE_CLIENT_SECRET=...`
     - `PHONEPE_CLIENT_VERSION=1`
     - `PHONEPE_ENV=sandbox` (switch to `production` when live)
     - `PHONEPE_WEBHOOK_USERNAME=...` & `PHONEPE_WEBHOOK_PASSWORD=...` (webhook URL: `POST /api/payments/phonepe/webhook`)

2. **Razorpay Payments (`backend/.env`, Optional / Alternative Gateway):**
   - Create an account at [Razorpay Dashboard](https://dashboard.razorpay.com/), copy your **Test** or **Live** `Key ID` and `Key Secret`, and set:
     - `RAZORPAY_KEY_ID=...`
     - `RAZORPAY_KEY_SECRET=...`
     - `RAZORPAY_WEBHOOK_SECRET=...` (optional webhook endpoint: `POST /api/payments/razorpay/webhook`)
   - Dummy payment confirmations are disabled by design; bookings confirm only after verified gateway responses.

3. **Email Notifications (`backend/.env`):**
   - Option A (**Resend**, free tier): set `RESEND_API_KEY` and `EMAIL_FROM`.
   - Option B (**SMTP** — Zoho / Brevo / Gmail App Password): set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`.

4. **WhatsApp Notifications:**
   - For the public **Floating WhatsApp button** and **CRM click-to-chat**, simply set Chanchal's WhatsApp number (e.g. `9198XXXXXXXX`) inside **Admin Dashboard → Website CMS**.
   - For **automated WhatsApp API messages** on booking confirmation/rescheduling, configure Meta WhatsApp Cloud API credentials (`WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `ADMIN_WHATSAPP_NUMBER`) in `backend/.env`.

---

## 3. Admin Usage Guide

1. **Log in at `/admin/login`** and immediately update your password under **Admin Settings**.
2. **Website CMS:** Upload Chanchal's profile photo (`Upload Photo`), configure WhatsApp number, Instagram URL, session duration, and session fee (`₹99`), and edit services or FAQs without touching code.
3. **Bookings & Calendar:** Use **Bulk Generate Slots** to open slots across multiple days, block unavailable slots, join live in-app video calls (`Join Meet`), copy candidate room links, or reschedule/cancel sessions.
4. **Candidate CRM:** Search candidates, update lead statuses (`New → Contacted → Interested → Booked`), add private session notes, set follow-up reminders, or message leads on WhatsApp in one click.
5. **Job Vacancies & Testimonials:** Publish job vacancies with Instagram Reel links & expiry dates, and approve/reject candidate reviews before they appear publicly.
6. **Payments & Revenue:** View verified Razorpay transactions and click **Export CSV** for accounting reports.

---

## 4. Affordable Production Deployment Guide

- **Database & Media Storage (Free Tier):** Use **Supabase** (PostgreSQL) — copy its `postgresql://...` connection string into `DATABASE_URL` in `backend/.env`. *(For production containers with ephemeral disks, store uploaded photos on Supabase Storage or Cloudinary or attach a persistent volume to `/app/uploads`.)*
- **Backend Hosting:** Deploy `backend/` to **Railway** (~$5/mo always-on, no cold starts), **Render**, or any **$4–5/mo VPS** using:
  ```bash
  uvicorn app.main:app --host 0.0.0.0 --port $PORT
  ```
  Set `ENVIRONMENT=production`, `COOKIE_SECURE=true`, `FRONTEND_URL=https://yourdomain.com`, and `ALLOWED_ORIGINS=https://yourdomain.com`.
- **Frontend Hosting (₹0 / Free):** Build `frontend/` (`npm run build`) and deploy `frontend/dist` to **Cloudflare Pages** or **Netlify** with `VITE_API_BASE_URL=https://api.yourdomain.com`.
