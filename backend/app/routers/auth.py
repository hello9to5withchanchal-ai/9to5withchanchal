from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import settings
from app.database import get_db
from app.models import AdminUser
from app.schemas import (
    AdminUserOut,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
)
from app.security import (
    clear_auth_cookie,
    create_access_token,
    generate_reset_token,
    get_current_admin,
    hash_password,
    hash_reset_token,
    set_auth_cookie,
    verify_password,
)
from app.services.notification_service import send_email

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login")
async def login(payload: LoginRequest, response: Response, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(AdminUser).where(AdminUser.email == payload.email.strip().lower()))
    admin = result.scalar_one_or_none()
    if not admin or not verify_password(payload.password, admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin ID or password",
        )

    token = create_access_token(admin.id, admin.email)
    set_auth_cookie(response, token)
    return {
        "admin": AdminUserOut.model_validate(admin),
        "access_token": token,
    }


@router.post("/logout")
async def logout(response: Response):
    clear_auth_cookie(response)
    return {"message": "Logged out"}


@router.get("/me", response_model=AdminUserOut)
async def me(admin: AdminUser = Depends(get_current_admin)):
    return admin


@router.post("/forgot-password")
async def forgot_password(payload: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(AdminUser).where(AdminUser.email == payload.email.strip().lower()))
    admin = result.scalar_one_or_none()
    # Always respond cleanly to avoid leaking admin email existence
    if not admin:
        return {"message": "If an account exists for that email, a reset link has been sent."}

    raw_token = generate_reset_token()
    admin.reset_token_hash = hash_reset_token(raw_token)
    admin.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(minutes=30)
    await db.commit()

    reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/admin/reset-password?token={raw_token}"
    email_status = await send_email(
        admin.email,
        "9to5withChanchal Admin Password Reset",
        f"Use this link within 30 minutes to reset your admin password:\n\n{reset_url}\n",
    )

    resp = {"message": "If an account exists for that email, a reset link has been sent."}
    # In local development when email isn't configured, expose reset hint only in dev mode
    if settings.ENVIRONMENT == "development" and email_status != "sent":
        resp["dev_reset_token"] = raw_token
    return resp


@router.post("/reset-password")
async def reset_password(payload: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    token_hash = hash_reset_token(payload.token)
    result = await db.execute(select(AdminUser).where(AdminUser.reset_token_hash == token_hash))
    admin = result.scalar_one_or_none()
    if (
        not admin
        or not admin.reset_token_expires_at
        or admin.reset_token_expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc)
    ):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token")

    admin.password_hash = hash_password(payload.new_password)
    admin.reset_token_hash = None
    admin.reset_token_expires_at = None
    await db.commit()
    return {"message": "Password updated successfully. You can now log in."}


@router.post("/change-password")
async def change_password(
    payload: ChangePasswordRequest,
    admin: AdminUser = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    if not verify_password(payload.current_password, admin.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")

    admin.password_hash = hash_password(payload.new_password)
    await db.commit()
    return {"message": "Password changed successfully"}
