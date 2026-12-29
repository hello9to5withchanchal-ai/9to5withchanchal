import secrets
import time
import httpx
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.config import settings
from app.database import get_db
from app.models import Booking, Candidate, Payment, UserAccount
from app.schemas import (
    GoogleAuthRequest,
    UserAccountOut,
    UserDashboardOut,
    UserLoginRequest,
    UserMeetingOut,
    UserPaymentOut,
    UserRegisterRequest,
)
from app.security import (
    clear_user_auth_cookie,
    create_user_access_token,
    get_current_user,
    get_user_restriction_error,
    hash_password,
    set_user_auth_cookie,
    verify_password,
)
from app.services.slot_buffer import booking_duration_minutes, effective_end_time

router = APIRouter(prefix="/api/user", tags=["user-portal"])


@router.post("/auth/register", status_code=status.HTTP_201_CREATED)
async def register_user(
    payload: UserRegisterRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    clean_email = payload.email.strip().lower()
    clean_name = payload.full_name.strip()
    clean_phone = payload.phone.strip()

    existing_user = (
        await db.execute(select(UserAccount).where(UserAccount.email == clean_email))
    ).scalar_one_or_none()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Please sign in instead.",
        )

    # Link to an existing Candidate record matching email so prior bookings & payments appear
    candidate = (
        await db.execute(select(Candidate).where(Candidate.email == clean_email))
    ).scalar_one_or_none()

    if not candidate:
        candidate = Candidate(
            full_name=clean_name,
            phone=clean_phone,
            email=clean_email,
            education="",
            career_problem="",
            status="New",
        )
        db.add(candidate)
        await db.flush()
    elif clean_phone and not candidate.phone:
        candidate.phone = clean_phone

    user = UserAccount(
        email=clean_email,
        full_name=clean_name,
        phone=clean_phone or candidate.phone,
        password_hash=hash_password(payload.password),
        candidate_id=candidate.id,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = create_user_access_token(user.id, user.email)
    set_user_auth_cookie(response, token)
    return {
        "user": UserAccountOut.model_validate(user),
        "access_token": token,
    }


@router.post("/auth/login")
async def login_user(
    payload: UserLoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    clean_email = payload.email.strip().lower()
    user = (
        await db.execute(select(UserAccount).where(UserAccount.email == clean_email))
    ).scalar_one_or_none()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    restriction_error = get_user_restriction_error(user)
    if restriction_error:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=restriction_error,
        )

    token = create_user_access_token(user.id, user.email)
    set_user_auth_cookie(response, token)
    return {
        "user": UserAccountOut.model_validate(user),
        "access_token": token,
    }


async def verify_google_id_token(credential: str) -> dict:
    expected_aud = settings.GOOGLE_CLIENT_ID.strip()
    if not expected_aud:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google Sign-In is not configured yet. Please set GOOGLE_CLIENT_ID on the server.",
        )

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                "https://oauth2.googleapis.com/tokeninfo",
                params={"id_token": credential},
            )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to reach Google to verify sign-in. Please try again.",
        )

    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Google sign-in token.",
        )

    data = resp.json()
    aud = str(data.get("aud") or "").strip()
    iss = str(data.get("iss") or "").strip()
    email = str(data.get("email") or "").strip().lower()
    email_verified = str(data.get("email_verified") or "").strip().lower() == "true"
    exp_raw = data.get("exp")

    try:
        exp_ts = int(exp_raw)
    except (TypeError, ValueError):
        exp_ts = 0

    if (
        aud != expected_aud
        or iss not in ("https://accounts.google.com", "accounts.google.com")
        or not email
        or not email_verified
        or exp_ts <= int(time.time())
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google account verification failed. Please use a verified Google email.",
        )

    return data


@router.post("/auth/google")
async def google_sign_in(
    payload: GoogleAuthRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    claims = await verify_google_id_token(payload.credential)
    clean_email = str(claims["email"]).strip().lower()
    display_name = str(claims.get("name") or "").strip() or clean_email.split("@", 1)[0]

    user = (
        await db.execute(select(UserAccount).where(UserAccount.email == clean_email))
    ).scalar_one_or_none()

    candidate = (
        await db.execute(select(Candidate).where(Candidate.email == clean_email))
    ).scalar_one_or_none()

    if not candidate:
        candidate = Candidate(
            full_name=display_name,
            phone="",
            email=clean_email,
            education="",
            career_problem="",
            status="New",
        )
        db.add(candidate)
        await db.flush()

    if not user:
        user = UserAccount(
            email=clean_email,
            full_name=display_name,
            phone=candidate.phone or "",
            password_hash=hash_password(secrets.token_urlsafe(32)),
            auth_provider="google",
            candidate_id=candidate.id,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
    else:
        restriction_error = get_user_restriction_error(user)
        if restriction_error:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=restriction_error,
            )
        updated = False
        if not user.candidate_id:
            user.candidate_id = candidate.id
            updated = True
        if not user.full_name and display_name:
            user.full_name = display_name
            updated = True
        if user.auth_provider != "google":
            user.auth_provider = "google"
            updated = True
        if updated:
            await db.commit()
            await db.refresh(user)

    token = create_user_access_token(user.id, user.email)
    set_user_auth_cookie(response, token)
    return {
        "user": UserAccountOut.model_validate(user),
        "access_token": token,
    }


@router.post("/auth/logout")
async def logout_user(response: Response):
    clear_user_auth_cookie(response)
    return {"message": "Logged out"}


@router.get("/auth/me", response_model=UserAccountOut)
async def get_user_me(user: UserAccount = Depends(get_current_user)):
    return user


@router.get("/dashboard", response_model=UserDashboardOut)
async def get_user_dashboard(
    user: UserAccount = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Gather all Candidate IDs associated with this user (linked candidate_id or matching email)
    candidate_rows = (
        await db.execute(
            select(Candidate.id).where(
                or_(
                    Candidate.id == user.candidate_id,
                    Candidate.email == user.email.lower(),
                )
            )
        )
    ).scalars().all()

    candidate_ids = list(dict.fromkeys(candidate_rows))
    if not candidate_ids:
        return UserDashboardOut(
            user=UserAccountOut.model_validate(user),
            meetings=[],
            payments=[],
        )

    bookings = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot))
            .where(Booking.candidate_id.in_(candidate_ids))
            .order_by(Booking.created_at.desc())
        )
    ).scalars().all()

    meetings: list[UserMeetingOut] = []
    for b in bookings:
        slot = b.slot
        duration = booking_duration_minutes(b, slot) if slot else 30
        end_time = effective_end_time(slot.start_time, duration) if slot else ""
        meetings.append(
            UserMeetingOut(
                id=b.id,
                service_name=b.service_name,
                amount_inr=b.amount_inr,
                status=b.status,
                meet_room_code=b.meet_room_code,
                meet_link=b.meet_link,
                slot_date=slot.slot_date if slot else None,
                start_time=slot.start_time if slot else "",
                end_time=end_time,
                duration_minutes=duration,
                created_at=b.created_at,
            )
        )

    payment_rows = (
        await db.execute(
            select(Payment)
            .options(selectinload(Payment.booking).selectinload(Booking.slot))
            .where(Payment.candidate_id.in_(candidate_ids))
            .order_by(Payment.created_at.desc())
        )
    ).scalars().all()

    payments: list[UserPaymentOut] = []
    for p in payment_rows:
        b = p.booking
        slot = b.slot if b else None
        payments.append(
            UserPaymentOut(
                id=p.id,
                booking_id=p.booking_id,
                service_name=b.service_name if b else "",
                slot_date=slot.slot_date if slot else None,
                start_time=slot.start_time if slot else "",
                gateway=p.gateway,
                razorpay_order_id=p.razorpay_order_id,
                razorpay_payment_id=p.razorpay_payment_id,
                amount_inr=p.amount_inr,
                currency=p.currency,
                status=p.status,
                failure_reason=p.failure_reason,
                refund_id=p.refund_id,
                paid_at=p.paid_at,
                created_at=p.created_at,
            )
        )

    return UserDashboardOut(
        user=UserAccountOut.model_validate(user),
        meetings=meetings,
        payments=payments,
    )
