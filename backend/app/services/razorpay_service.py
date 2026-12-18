import hashlib
import hmac
import httpx
from fastapi import HTTPException, status
from app.config import settings

RAZORPAY_API_BASE = "https://api.razorpay.com/v1"


def is_razorpay_configured() -> bool:
    """Return True when both Razorpay Key ID and Key Secret are configured."""
    return bool(settings.RAZORPAY_KEY_ID.strip() and settings.RAZORPAY_KEY_SECRET.strip())


def _require_razorpay_credentials() -> tuple[str, str]:
    if not is_razorpay_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Razorpay is not configured yet. Please set RAZORPAY_KEY_ID and "
                "RAZORPAY_KEY_SECRET in backend/.env to enable Razorpay checkout."
            ),
        )
    return settings.RAZORPAY_KEY_ID.strip(), settings.RAZORPAY_KEY_SECRET.strip()


async def create_razorpay_order(
    *,
    amount_inr: int,
    receipt: str,
    notes: dict[str, str] | None = None,
) -> dict:
    """Create a Razorpay Order (amount converted to paise) and return the order payload."""
    key_id, key_secret = _require_razorpay_credentials()

    payload = {
        "amount": amount_inr * 100,
        "currency": "INR",
        "receipt": receipt,
        "notes": notes or {},
    }

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            f"{RAZORPAY_API_BASE}/orders",
            auth=(key_id, key_secret),
            json=payload,
        )

    if resp.status_code not in (200, 201):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Razorpay order creation failed: {resp.text}",
        )

    data = resp.json()
    if not data.get("id"):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Razorpay did not return an order id: {resp.text}",
        )
    return data


def verify_razorpay_payment_signature(
    *,
    order_id: str,
    payment_id: str,
    signature: str,
) -> bool:
    """Verify Razorpay Checkout signature: HMAC-SHA256(order_id|payment_id, key_secret)."""
    secret = settings.RAZORPAY_KEY_SECRET.strip()
    if not secret or not order_id or not payment_id or not signature:
        return False
    message = f"{order_id}|{payment_id}".encode("utf-8")
    expected = hmac.new(secret.encode("utf-8"), message, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature.strip())


def verify_razorpay_webhook_signature(*, raw_body: bytes, signature: str) -> bool:
    """Verify X-Razorpay-Signature webhook header against raw request body."""
    secret = settings.RAZORPAY_WEBHOOK_SECRET.strip()
    if not secret or not signature:
        return False
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature.strip())
