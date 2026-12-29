import asyncio
from contextlib import asynccontextmanager
import logging
from pathlib import Path
import secrets
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select, text
from app.config import settings
from app.database import AsyncSessionLocal, Base, engine
from app.models import Booking
from app.routers import admin, auth, bookings, meet, public, user_portal
from app.seed import seed_initial_data
from app.services.reminder_service import run_unpaid_reminder_loop

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

_DEFAULT_JWT_SECRET = "change-this-in-production-use-a-long-random-secret"


def _validate_production_config() -> None:
    if settings.ENVIRONMENT.strip().lower() != "production":
        return
    if not settings.JWT_SECRET_KEY or settings.JWT_SECRET_KEY == _DEFAULT_JWT_SECRET:
        raise RuntimeError(
            "JWT_SECRET_KEY must be set to a strong random value when ENVIRONMENT=production."
        )
    if len(settings.DEFAULT_ADMIN_PASSWORD) < 10 or settings.DEFAULT_ADMIN_PASSWORD in ("admin", "adminadmin"):
        logger.warning(
            "DEFAULT_ADMIN_PASSWORD is weak; rotate the admin password in production."
        )
    if "@" not in settings.DEFAULT_ADMIN_EMAIL:
        logger.warning(
            "DEFAULT_ADMIN_EMAIL ('%s') is not an email address; admin password reset emails will not deliver.",
            settings.DEFAULT_ADMIN_EMAIL,
        )
    if not settings.RESEND_API_KEY and settings.SMTP_HOST:
        logger.warning(
            "RESEND_API_KEY is empty; falling back to SMTP (%s:%s), which may be blocked on some cloud hosts.",
            settings.SMTP_HOST,
            settings.SMTP_PORT,
        )


async def _ensure_meet_columns_and_codes() -> None:
    async with engine.begin() as conn:
        if conn.dialect.name == "sqlite":
            cols = (await conn.execute(text("PRAGMA table_info(bookings)"))).fetchall()
            col_names = {row[1] for row in cols}
            if "meet_room_code" not in col_names:
                await conn.execute(
                    text("ALTER TABLE bookings ADD COLUMN meet_room_code VARCHAR(80) DEFAULT ''")
                )
            site_cols = (await conn.execute(text("PRAGMA table_info(site_settings)"))).fetchall()
            site_col_names = {row[1] for row in site_cols}
            if "upi_id" not in site_col_names:
                await conn.execute(
                    text("ALTER TABLE site_settings ADD COLUMN upi_id VARCHAR(120) DEFAULT ''")
                )
            if "upi_payee_name" not in site_col_names:
                await conn.execute(
                    text(
                        "ALTER TABLE site_settings ADD COLUMN upi_payee_name VARCHAR(120) DEFAULT '9to5withChanchal'"
                    )
                )
            user_cols = (await conn.execute(text("PRAGMA table_info(user_accounts)"))).fetchall()
            user_col_names = {row[1] for row in user_cols}
            if "auth_provider" not in user_col_names:
                await conn.execute(
                    text("ALTER TABLE user_accounts ADD COLUMN auth_provider VARCHAR(20) DEFAULT 'email'")
                )
            if "is_blocked" not in user_col_names:
                await conn.execute(
                    text("ALTER TABLE user_accounts ADD COLUMN is_blocked BOOLEAN DEFAULT 0")
                )
            if "suspended_until" not in user_col_names:
                await conn.execute(
                    text("ALTER TABLE user_accounts ADD COLUMN suspended_until DATETIME NULL")
                )
            if "restriction_reason" not in user_col_names:
                await conn.execute(
                    text("ALTER TABLE user_accounts ADD COLUMN restriction_reason TEXT DEFAULT ''")
                )
        else:
            await conn.execute(
                text(
                    "ALTER TABLE bookings ADD COLUMN IF NOT EXISTS meet_room_code VARCHAR(80) DEFAULT ''"
                )
            )
            await conn.execute(
                text("ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS upi_id VARCHAR(120) DEFAULT ''")
            )
            await conn.execute(
                text(
                    "ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS upi_payee_name VARCHAR(120) DEFAULT '9to5withChanchal'"
                )
            )
            await conn.execute(
                text(
                    "ALTER TABLE user_accounts ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(20) DEFAULT 'email'"
                )
            )
            await conn.execute(
                text(
                    "ALTER TABLE user_accounts ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN DEFAULT FALSE"
                )
            )
            await conn.execute(
                text(
                    "ALTER TABLE user_accounts ADD COLUMN IF NOT EXISTS suspended_until TIMESTAMPTZ NULL"
                )
            )
            await conn.execute(
                text(
                    "ALTER TABLE user_accounts ADD COLUMN IF NOT EXISTS restriction_reason TEXT DEFAULT ''"
                )
            )

    async with AsyncSessionLocal() as db:
        rows = (
            await db.execute(
                select(Booking).where(
                    (Booking.meet_room_code == "") | (Booking.meet_room_code.is_(None))
                )
            )
        ).scalars().all()
        for b in rows:
            b.meet_room_code = f"9to5-{secrets.token_hex(5)}"
        if rows:
            await db.commit()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _validate_production_config()
    Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    await _ensure_meet_columns_and_codes()
    async with AsyncSessionLocal() as db:
        await seed_initial_data(db)
    reminder_task = asyncio.create_task(run_unpaid_reminder_loop())
    try:
        yield
    finally:
        reminder_task.cancel()
        try:
            await reminder_task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    lifespan=lifespan,
)

origins = [o.strip() for o in settings.ALLOWED_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

upload_path = Path(settings.UPLOAD_DIR)
upload_path.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(upload_path)), name="uploads")

app.include_router(public.router)
app.include_router(bookings.router)
app.include_router(meet.router)
app.include_router(auth.router)
app.include_router(user_portal.router)
app.include_router(admin.router)


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "service": settings.APP_NAME}
