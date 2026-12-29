from datetime import datetime, timedelta, timezone
import hashlib
import secrets
from zoneinfo import ZoneInfo
import bcrypt
import jwt
from fastapi import Cookie, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import settings
from app.database import get_db
from app.models import AdminUser, UserAccount

COOKIE_NAME = "chanchal_admin_token"
USER_COOKIE_NAME = "chanchal_user_token"
IST_TZ = ZoneInfo("Asia/Kolkata")


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def get_user_effective_status(user: UserAccount, *, now: datetime | None = None) -> str:
    if user.is_blocked:
        return "Blocked"
    current = now or datetime.now(timezone.utc)
    susp_until = _as_utc(user.suspended_until)
    if susp_until and susp_until > current:
        return "Suspended"
    return "Active"


def get_user_restriction_error(user: UserAccount, *, now: datetime | None = None) -> str | None:
    reason_suffix = f" Reason: {user.restriction_reason.strip()}" if (user.restriction_reason or "").strip() else ""
    if user.is_blocked:
        return f"Your account has been blocked by the administrator.{reason_suffix}"
    current = now or datetime.now(timezone.utc)
    susp_until = _as_utc(user.suspended_until)
    if susp_until and susp_until > current:
        until_ist = susp_until.astimezone(IST_TZ).strftime("%d %b %Y, %I:%M %p IST")
        return f"Your account is temporarily suspended until {until_ist}.{reason_suffix}"
    return None


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def hash_reset_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def generate_reset_token() -> str:
    return secrets.token_urlsafe(32)


def create_access_token(admin_id: int, email: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(admin_id),
        "email": email,
        "role": "admin",
        "iat": now,
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_user_access_token(user_id: int, email: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "email": email,
        "role": "user",
        "iat": now,
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def _cookie_samesite() -> str:
    val = settings.COOKIE_SAMESITE.strip().lower()
    if val in ("lax", "strict", "none"):
        return val
    # Cross-origin deployments (e.g. Firebase Hosting -> Cloud Run) require SameSite=None + Secure
    return "none" if settings.COOKIE_SECURE else "lax"


def set_auth_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        samesite=_cookie_samesite(),
        secure=settings.COOKIE_SECURE,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )


def clear_auth_cookie(response: Response) -> None:
    response.delete_cookie(
        key=COOKIE_NAME,
        path="/",
        samesite=_cookie_samesite(),
        secure=settings.COOKIE_SECURE,
    )


def set_user_auth_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=USER_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite=_cookie_samesite(),
        secure=settings.COOKIE_SECURE,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )


def clear_user_auth_cookie(response: Response) -> None:
    response.delete_cookie(
        key=USER_COOKIE_NAME,
        path="/",
        samesite=_cookie_samesite(),
        secure=settings.COOKIE_SECURE,
    )


async def get_current_admin(
    request: Request,
    db: AsyncSession = Depends(get_db),
    chanchal_admin_token: str | None = Cookie(default=None),
) -> AdminUser:
    token = chanchal_admin_token
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header.split(" ", 1)[1].strip()

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin authentication required",
        )

    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
        if payload.get("role") == "user":
            raise ValueError("User token cannot access admin routes")
        admin_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session",
        )

    result = await db.execute(select(AdminUser).where(AdminUser.id == admin_id))
    admin = result.scalar_one_or_none()
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin account not found",
        )
    return admin


async def get_current_user(
    request: Request,
    db: AsyncSession = Depends(get_db),
    chanchal_user_token: str | None = Cookie(default=None),
) -> UserAccount:
    token = chanchal_user_token
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header.split(" ", 1)[1].strip()

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User authentication required",
        )

    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
        if payload.get("role") != "user":
            raise ValueError("Invalid user token role")
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired user session",
        )

    result = await db.execute(select(UserAccount).where(UserAccount.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found",
        )
    restriction_error = get_user_restriction_error(user)
    if restriction_error:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=restriction_error,
        )
    return user


async def get_authenticated_actor(
    request: Request,
    db: AsyncSession = Depends(get_db),
    chanchal_admin_token: str | None = Cookie(default=None),
    chanchal_user_token: str | None = Cookie(default=None),
) -> tuple[str, AdminUser | UserAccount]:
    auth_header = request.headers.get("Authorization", "")
    bearer_token = auth_header.split(" ", 1)[1].strip() if auth_header.startswith("Bearer ") else None

    for token in (chanchal_admin_token, chanchal_user_token, bearer_token):
        if not token:
            continue
        try:
            payload = jwt.decode(
                token,
                settings.JWT_SECRET_KEY,
                algorithms=[settings.JWT_ALGORITHM],
            )
            actor_id = int(payload["sub"])
            role = payload.get("role")
        except (jwt.PyJWTError, KeyError, ValueError):
            continue

        if role == "user":
            user = (
                await db.execute(select(UserAccount).where(UserAccount.id == actor_id))
            ).scalar_one_or_none()
            if user:
                restriction_error = get_user_restriction_error(user)
                if restriction_error:
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail=restriction_error,
                    )
                return "user", user
        else:
            admin = (
                await db.execute(select(AdminUser).where(AdminUser.id == actor_id))
            ).scalar_one_or_none()
            if admin:
                return "admin", admin

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required",
    )
