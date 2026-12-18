import asyncio
from contextlib import asynccontextmanager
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
