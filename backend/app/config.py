from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "9to5withChanchal API"
    ENVIRONMENT: str = "development"
    DATABASE_URL: str = f"sqlite+aiosqlite:///{BASE_DIR / 'nine_to_five.db'}"

    # Security
    JWT_SECRET_KEY: str = "change-this-in-production-use-a-long-random-secret"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    COOKIE_SECURE: bool = False  # Set True in production over HTTPS
    COOKIE_SAMESITE: str = ""  # Optional: "lax", "strict", or "none" (defaults to "none" if COOKIE_SECURE else "lax")

    # Initial Admin (created on first startup if no admins exist)
    DEFAULT_ADMIN_EMAIL: str = "chanchal"
    DEFAULT_ADMIN_PASSWORD: str = "admin"
    DEFAULT_ADMIN_NAME: str = "Chanchal"

    # CORS & Frontend URL
    FRONTEND_URL: str = "http://localhost:5173"
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Uploads
    UPLOAD_DIR: str = str(BASE_DIR / "uploads")

    # Google Sign-In (OAuth 2.0 Web Client ID for verified email login)
    GOOGLE_CLIENT_ID: str = ""

    # Razorpay Payment Gateway
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""

    # Email notifications (Google Apps Script relay, Resend API, or SMTP)
    APPS_SCRIPT_EMAIL_URL: str = ""
    APPS_SCRIPT_EMAIL_SECRET: str = ""
    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = "9to5withChanchal <onboarding@resend.dev>"
    ADMIN_NOTIFICATION_EMAIL: str = ""
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""

    # Meta WhatsApp Cloud API (optional automated notifications)
    WHATSAPP_CLOUD_TOKEN: str = ""
    WHATSAPP_PHONE_NUMBER_ID: str = ""
    ADMIN_WHATSAPP_NUMBER: str = ""

    # Automated reminder for unpaid enquiries / abandoned bookings (set <= 0 to disable)
    UNPAID_REMINDER_DELAY_SECONDS: int = 10
    UNPAID_REMINDER_POLL_SECONDS: int = 5


settings = Settings()
