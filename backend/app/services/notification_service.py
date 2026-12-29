import asyncio
from email.message import EmailMessage
from email.utils import parseaddr, formataddr
import logging
import smtplib
import httpx
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import settings
from app.models import NotificationLog

logger = logging.getLogger(__name__)


def _resolve_smtp_from_header() -> str:
    display_name, from_addr = parseaddr(settings.EMAIL_FROM or "")
    smtp_user = (settings.SMTP_USER or "").strip()
    # Avoid Gmail/SMTP rejecting Resend's onboarding@resend.dev sender address
    if smtp_user and (not from_addr or from_addr.lower() == "onboarding@resend.dev"):
        return formataddr((display_name or "9to5withChanchal", smtp_user))
    return settings.EMAIL_FROM or smtp_user


def _send_smtp_sync(to_email: str, subject: str, body: str) -> None:
    msg = EmailMessage()
    msg["From"] = _resolve_smtp_from_header()
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(body)

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
        server.starttls()
        if settings.SMTP_USER and settings.SMTP_PASSWORD:
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(msg)


def _resolve_sender_name() -> str:
    display_name, _ = parseaddr(settings.EMAIL_FROM or "")
    return (display_name or "9to5withChanchal").strip()


async def send_email(to_email: str, subject: str, body: str) -> str:
    if not to_email:
        return "skipped_no_recipient"
    if "@" not in to_email:
        logger.warning("Skipping email notification: invalid recipient '%s'", to_email)
        return "skipped_invalid_recipient"

    last_error: str | None = None

    # 1. Google Apps Script HTTPS relay (works on Render Free, sends from your Gmail)
    if settings.APPS_SCRIPT_EMAIL_URL.strip():
        try:
            async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
                resp = await client.post(
                    settings.APPS_SCRIPT_EMAIL_URL.strip(),
                    json={
                        "secret": settings.APPS_SCRIPT_EMAIL_SECRET.strip(),
                        "to": to_email,
                        "subject": subject,
                        "body": body,
                        "senderName": _resolve_sender_name(),
                    },
                )
            if resp.status_code == 200:
                try:
                    data = resp.json()
                except ValueError:
                    data = None
                if isinstance(data, dict) and data.get("ok") is True:
                    return "sent"
                last_error = "failed:apps_script"
                logger.error(
                    "Apps Script email rejected for %s: %s",
                    to_email,
                    resp.text[:300],
                )
            else:
                last_error = f"failed:{resp.status_code}"
                logger.error(
                    "Apps Script email failed (%s) for %s: %s",
                    resp.status_code,
                    to_email,
                    resp.text[:300],
                )
        except Exception:
            last_error = "failed"
            logger.exception("Apps Script email exception for %s", to_email)

        if settings.RESEND_API_KEY or settings.SMTP_HOST:
            logger.warning(
                "Falling back from Apps Script for %s after result: %s",
                to_email,
                last_error,
            )

    # 2. Resend HTTPS API
    if settings.RESEND_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    "https://api.resend.com/emails",
                    headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
                    json={
                        "from": settings.EMAIL_FROM,
                        "to": [to_email],
                        "subject": subject,
                        "text": body,
                    },
                )
            if resp.status_code in (200, 201):
                return "sent"
            last_error = f"failed:{resp.status_code}"
            logger.error(
                "Resend email failed (%s) for %s: %s",
                resp.status_code,
                to_email,
                resp.text[:300],
            )
        except Exception:
            last_error = "failed"
            logger.exception("Resend email exception for %s", to_email)

        if settings.SMTP_HOST:
            logger.warning(
                "Falling back to SMTP (%s:%s) for %s after Resend result: %s",
                settings.SMTP_HOST,
                settings.SMTP_PORT,
                to_email,
                last_error,
            )

    # 3. Direct SMTP fallback
    if settings.SMTP_HOST:
        try:
            await asyncio.to_thread(_send_smtp_sync, to_email, subject, body)
            return "sent"
        except Exception:
            logger.exception(
                "SMTP email failed for %s via %s:%s",
                to_email,
                settings.SMTP_HOST,
                settings.SMTP_PORT,
            )
            return "failed"

    return last_error or "skipped_unconfigured"


async def send_whatsapp_message(to_phone: str, message_text: str) -> str:
    digits = "".join(ch for ch in (to_phone or "") if ch.isdigit())
    if not digits:
        return "skipped_no_recipient"
    if len(digits) == 10:
        digits = "91" + digits

    if not settings.WHATSAPP_CLOUD_TOKEN or not settings.WHATSAPP_PHONE_NUMBER_ID:
        return "skipped_unconfigured"

    url = f"https://graph.facebook.com/v21.0/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
    payload = {
        "messaging_product": "whatsapp",
        "to": digits,
        "type": "text",
        "text": {"body": message_text},
    }
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                url,
                headers={"Authorization": f"Bearer {settings.WHATSAPP_CLOUD_TOKEN}"},
                json=payload,
            )
        if resp.status_code in (200, 201):
            return "sent"
        logger.error(
            "WhatsApp message failed (%s) for %s: %s",
            resp.status_code,
            digits,
            resp.text[:300],
        )
        return f"failed:{resp.status_code}"
    except Exception:
        logger.exception("WhatsApp message exception for %s", digits)
        return "failed"


async def log_and_notify(
    db: AsyncSession,
    *,
    event_type: str,
    admin_subject: str,
    admin_message: str,
    candidate_email: str = "",
    candidate_phone: str = "",
    candidate_subject: str = "",
    candidate_message: str = "",
    admin_email: str = "",
    admin_phone: str = "",
) -> None:
    # 1. Always create in-app admin notification
    db.add(
        NotificationLog(
            event_type=event_type,
            recipient_type="admin",
            channel="in_app",
            recipient="admin_dashboard",
            subject=admin_subject,
            message=admin_message,
            delivery_status="unread",
            is_read=False,
        )
    )

    target_admin_email = admin_email or settings.ADMIN_NOTIFICATION_EMAIL or settings.DEFAULT_ADMIN_EMAIL
    if target_admin_email:
        email_status = await send_email(target_admin_email, admin_subject, admin_message)
        db.add(
            NotificationLog(
                event_type=event_type,
                recipient_type="admin",
                channel="email",
                recipient=target_admin_email,
                subject=admin_subject,
                message=admin_message,
                delivery_status=email_status,
                is_read=True,
            )
        )

    target_admin_phone = admin_phone or settings.ADMIN_WHATSAPP_NUMBER
    if target_admin_phone:
        wa_status = await send_whatsapp_message(target_admin_phone, admin_message)
        db.add(
            NotificationLog(
                event_type=event_type,
                recipient_type="admin",
                channel="whatsapp",
                recipient=target_admin_phone,
                subject=admin_subject,
                message=admin_message,
                delivery_status=wa_status,
                is_read=True,
            )
        )

    if candidate_email and candidate_message:
        c_email_status = await send_email(candidate_email, candidate_subject or admin_subject, candidate_message)
        db.add(
            NotificationLog(
                event_type=event_type,
                recipient_type="candidate",
                channel="email",
                recipient=candidate_email,
                subject=candidate_subject or admin_subject,
                message=candidate_message,
                delivery_status=c_email_status,
                is_read=True,
            )
        )

    if candidate_phone and candidate_message:
        c_wa_status = await send_whatsapp_message(candidate_phone, candidate_message)
        db.add(
            NotificationLog(
                event_type=event_type,
                recipient_type="candidate",
                channel="whatsapp",
                recipient=candidate_phone,
                subject=candidate_subject or admin_subject,
                message=candidate_message,
                delivery_status=c_wa_status,
                is_read=True,
            )
        )

    await db.commit()
