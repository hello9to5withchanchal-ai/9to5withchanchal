# 9to5withChanchal — Career Guidance Web App & Admin CRM

Full-stack web application built with **React (Vite + TypeScript + Tailwind CSS v4)** and **FastAPI (Python + SQLAlchemy Async + SQLite/PostgreSQL)**.

---

## Project Structure

```text
9to5/
├── backend/                # FastAPI REST API, payments, WebRTC signaling, DB
│   ├── app/
│   │   ├── main.py         # App entrypoint, prod config checks, DB init/seed, reminder loop
│   │   ├── config.py       # Environment configuration
│   │   ├── database.py     # Async SQLAlchemy engine & session setup
│   │   ├── models.py       # SQLAlchemy ORM tables
│   │   ├── schemas.py      # Pydantic v2 validation schemas
│   │   ├── security.py     # JWT cookie + Bearer token auth & password hashing
│   │   ├── seed.py         # Initial admin, CMS defaults, IST slots
│   │   ├── routers/        # public, bookings, auth, user_portal, meet, admin
│   │   └── services/       # razorpay_service, slot_buffer, notification_service, reminder_service
│   ├── tests/test_api.py   # Pytest API & WebSocket integration tests
│   ├── Dockerfile          # Container image for Cloud Run / container hosting
│   └── .env.example
├── frontend/               # Vite + React + TypeScript + Tailwind CSS v4
│   ├── public/CNAME        # Custom domain for GitHub Pages (9to5withchanchal.site)
│   ├── src/
│   │   ├── api/client.ts   # API helper with Cookie + Bearer token auth & CSV downloads
│   │   ├── data/plans.ts   # Standard (₹149 / 30m) & Premium (₹249 / 60m) plans
│   │   ├── pages/          # PublicHome, UserLogin, UserAccount, MeetRoom, Admin*
│   │   └── components/     # public/* and admin/*
│   └── .env.example
├── firebase.json           # Alternate Firebase Hosting SPA configuration
├── cloud.txt               # Deployment notes (GitHub Pages + Render & GCP free-tier option)
├── flow.txt                # End-to-end user & admin workflow guide
└── text.txt                # Current project status snapshot
```

---

## 1. Local Setup & Running

### Backend (FastAPI)

```bash
cd backend
cp .env.example .env
# Edit .env: set a strong JWT_SECRET_KEY, admin credentials, Email (Resend/SMTP),
# and optional Razorpay / WhatsApp credentials.

.venv/bin/uvicorn app.main:app --reload --port 8000
```

- API docs (Swagger): `http://localhost:8000/docs`
- Local seeded Admin defaults come from `backend/app/config.py` / `backend/.env`
  (`DEFAULT_ADMIN_EMAIL` / `DEFAULT_ADMIN_PASSWORD`; in `.env.example`:
  `admin@9to5withchanchal.in` / `adminadmin`). **Always override with a strong
  password in production and change it after first login.**

### Frontend (React + Vite)

```bash
cd frontend
npm run dev
```

- Public website: `http://localhost:5173/`
- Candidate Portal: `http://localhost:5173/login` & `/account`
- Admin Dashboard: `http://localhost:5173/admin` (redirects to `/admin/login`)

### Verification

```bash
cd backend && .venv/bin/pytest -q
cd frontend && npm run lint
```

---

## 2. Payments, Email & WhatsApp Configuration

1. **UPI QR + Admin Verification (Active Frontend Checkout):**
   - No payment gateway keys are required in `backend/.env`.
   - Open **Admin Dashboard → Website CMS** and configure **UPI ID** and **UPI
     Payee Display Name**. Once saved, `GET /api/public/site` returns
     `upi_configured: true` and UPI QR checkout activates on `/`.
   - Users scan the amount-locked QR code (`₹149` Standard / `₹249` Premium)
     and submit their 12–22 char UTR/reference. Admin approves/rejects/refunds
     in **Admin Dashboard → Payments & Revenue**.

2. **Razorpay Payments (Optional / Alternative Backend Gateway):**
   - Implemented in `backend/app/services/razorpay_service.py` and
     `backend/app/routers/bookings.py` (`/api/payments/razorpay/create-order`,
     `/verify`, `/webhook`), though the current UI uses UPI QR.
   - To enable backend Razorpay endpoints, set `RAZORPAY_KEY_ID`,
     `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in `backend/.env`.

3. **Email Notifications (`backend/.env`):**
   - Option A (**Resend**, recommended for cloud hosts): set `RESEND_API_KEY`
     and `EMAIL_FROM`.
   - Option B (**SMTP** — Zoho / Brevo / Gmail App Password): set `SMTP_HOST`,
     `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`.

4. **WhatsApp Notifications:**
   - For the public **Floating WhatsApp button** and **CRM click-to-chat**, set
     the WhatsApp number (e.g. `9198XXXXXXXX`) inside **Admin Dashboard →
     Website CMS**.
   - For **automated WhatsApp Cloud API messages**, configure
     `WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and
     `ADMIN_WHATSAPP_NUMBER` in `backend/.env`.

5. **Unpaid Follow-Up Reminders:**
   - `UNPAID_REMINDER_DELAY_SECONDS` controls how long after an unpaid enquiry
     or abandoned booking the one-time reminder email is sent (default `10` for
     testing — raise to e.g. `1800` in production).

---

## 3. Admin & Candidate Highlights

- **Candidate Portal (`/login`, `/account`):** Sign up/sign in (auto-links
  existing `Candidate` records by email), view confirmed/pending meetings,
  join live video sessions (`/meet/:roomCode`), and track payment history.
- **Built-in Live Video Room (`/meet/:roomCode`):** WebRTC 1-on-1 call with
  screen sharing and chat; restricted to the matching candidate or admin on
  `Confirmed` bookings within `[start - 15m, end + 30m]` IST. Supports both
  cookies and Bearer tokens (`Authorization: Bearer` for HTTP, `?token=` for
  WebSocket fallback on cross-origin hosting).
- **Admin Dashboard (`/admin`):** Overview KPIs & charts, Candidate CRM,
  Bookings & Calendar (30-min buffer gap enforcement + reschedule emails),
  Payments & Revenue (UPI Approve/Reject/Refund + authenticated CSV export),
  Job Vacancies / Reels, Testimonials moderation, Website CMS, Notifications
  logs, and Admin Settings.

---

## 4. Production Deployment

- **Current Frontend Config (`frontend/package.json` + `frontend/public/CNAME`):**
  Configured for **GitHub Pages** at `https://9to5withchanchal.site` using
  `npm run deploy` (`gh-pages -d dist`), pointing `VITE_API_BASE_URL` at the
  hosted backend (see `frontend/.env.example`:
  `https://nineto5withchanchal.onrender.com`).
- **Database:** Use **Supabase PostgreSQL** (Session Pooler IPv4 URI) in
  `DATABASE_URL`. For ephemeral disks on Render/Cloud Run, store CMS photos on
  Supabase Storage / Cloudinary or paste external image URLs.
- **Backend Environment (Production):** Set `ENVIRONMENT=production`, a strong
  random `JWT_SECRET_KEY`, `COOKIE_SECURE=true`, strong `DEFAULT_ADMIN_EMAIL`
  (valid email for password reset) & `DEFAULT_ADMIN_PASSWORD`, `FRONTEND_URL`,
  and `ALLOWED_ORIGINS`.
- **Alternate Free-Tier GCP Setup:** See [cloud.txt](cloud.txt) for deploying
  with **Cloud Run + Firebase Hosting + Supabase**.
