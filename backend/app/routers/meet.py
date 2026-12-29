from collections import defaultdict
from datetime import datetime, timedelta, timezone
import json
from zoneinfo import ZoneInfo
from fastapi import APIRouter, Depends, HTTPException, Request, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
import jwt
from app.config import settings
from app.database import AsyncSessionLocal, get_db
from app.models import AdminUser, Booking, SiteSettings, UserAccount
from app.security import COOKIE_NAME, USER_COOKIE_NAME, get_user_restriction_error
from app.services.slot_buffer import booking_duration_minutes, effective_end_time

router = APIRouter(tags=["meet"])
IST_TZ = ZoneInfo("Asia/Kolkata")


class MeetRoomManager:
    def __init__(self) -> None:
        # room_code -> dict[client_id, {"ws": WebSocket, "name": str, "role": str}]
        self.rooms: dict[str, dict[str, dict]] = defaultdict(dict)

    async def connect(self, room_code: str, client_id: str, ws: WebSocket, name: str, role: str) -> None:
        await ws.accept()
        existing = [
            {"client_id": cid, "name": info["name"], "role": info["role"]}
            for cid, info in self.rooms[room_code].items()
        ]
        self.rooms[room_code][client_id] = {"ws": ws, "name": name, "role": role}

        # Tell the new joiner who is already in the room
        await ws.send_text(json.dumps({"type": "room-state", "peers": existing}))

        # Notify existing peers that a new participant joined
        await self.broadcast(
            room_code,
            {"type": "peer-joined", "client_id": client_id, "name": name, "role": role},
            exclude_client_id=client_id,
        )

    def disconnect(self, room_code: str, client_id: str) -> None:
        if room_code in self.rooms:
            self.rooms[room_code].pop(client_id, None)
            if not self.rooms[room_code]:
                self.rooms.pop(room_code, None)

    async def broadcast(self, room_code: str, message: dict, exclude_client_id: str | None = None) -> None:
        peers = list(self.rooms.get(room_code, {}).items())
        encoded = json.dumps(message)
        for cid, info in peers:
            if cid == exclude_client_id:
                continue
            try:
                await info["ws"].send_text(encoded)
            except Exception:
                pass

    async def send_to_peer(self, room_code: str, target_client_id: str, message: dict) -> None:
        info = self.rooms.get(room_code, {}).get(target_client_id)
        if not info:
            return
        try:
            await info["ws"].send_text(json.dumps(message))
        except Exception:
            pass


manager = MeetRoomManager()


async def _resolve_meet_actor(
    cookies: dict[str, str],
    db: AsyncSession,
    bearer_token: str | None = None,
) -> tuple[str, AdminUser | UserAccount | None]:
    candidates = [
        (cookies.get(COOKIE_NAME), "admin"),
        (cookies.get(USER_COOKIE_NAME), "user"),
    ]
    if bearer_token:
        candidates.append((bearer_token, "any"))

    for token, expected_role in candidates:
        if not token:
            continue
        try:
            payload = jwt.decode(
                token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM]
            )
            token_role = payload.get("role")
            actor_id = int(payload["sub"])
        except (jwt.PyJWTError, KeyError, ValueError):
            continue

        if expected_role in ("admin", "any") and token_role != "user":
            admin = (
                await db.execute(select(AdminUser).where(AdminUser.id == actor_id))
            ).scalar_one_or_none()
            if admin:
                return "admin", admin
        if expected_role in ("user", "any") and token_role == "user":
            user = (
                await db.execute(select(UserAccount).where(UserAccount.id == actor_id))
            ).scalar_one_or_none()
            if user:
                return "user", user

    return "anonymous", None


def _is_user_authorized_for_booking(user: UserAccount, booking: Booking) -> bool:
    if user.candidate_id and user.candidate_id == booking.candidate_id:
        return True
    if booking.candidate and booking.candidate.email.strip().lower() == user.email.strip().lower():
        return True
    return False


def _check_session_window(booking: Booking, *, now: datetime | None = None) -> tuple[bool, str]:
    if not booking.slot:
        return False, "Session slot details are missing."
    start_dt = datetime.combine(
        booking.slot.slot_date,
        datetime.strptime(booking.slot.start_time, "%H:%M").time(),
        tzinfo=IST_TZ,
    )
    duration = booking_duration_minutes(booking, booking.slot)
    end_dt = start_dt + timedelta(minutes=duration)
    window_start = start_dt - timedelta(minutes=15)
    window_end = end_dt + timedelta(minutes=30)
    current = (now or datetime.now(timezone.utc)).astimezone(IST_TZ)
    if current < window_start:
        return (
            False,
            f"Session room opens 15 minutes before start time ({booking.slot.start_time} IST on {booking.slot.slot_date.isoformat()}).",
        )
    if current > window_end:
        return (
            False,
            "This session window has ended (more than 30 minutes past session end time).",
        )
    return True, ""


@router.get("/api/meet/{room_code}")
async def get_meet_room_info(
    room_code: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    booking = (
        await db.execute(
            select(Booking)
            .options(selectinload(Booking.slot), selectinload(Booking.candidate))
            .where(Booking.meet_room_code == room_code)
        )
    ).scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Meeting room not found")

    auth_header = request.headers.get("Authorization", "")
    bearer_token = (
        auth_header.split(" ", 1)[1].strip() if auth_header.startswith("Bearer ") else None
    )
    actor_type, actor = await _resolve_meet_actor(
        request.cookies, db, bearer_token=bearer_token
    )
    if actor_type == "anonymous" or actor is None:
        raise HTTPException(
            status_code=401,
            detail="Please sign in to your account to join this video session.",
        )
    if actor_type == "user":
        restriction_error = get_user_restriction_error(actor)  # type: ignore[arg-type]
        if restriction_error:
            raise HTTPException(status_code=403, detail=restriction_error)
        if not _is_user_authorized_for_booking(actor, booking):  # type: ignore[arg-type]
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to access this meeting room.",
            )
    if booking.status != "Confirmed":
        raise HTTPException(
            status_code=403,
            detail="This meeting room is only open for confirmed bookings.",
        )

    within_window, window_message = _check_session_window(booking)
    site = (await db.execute(select(SiteSettings).where(SiteSettings.id == 1))).scalar_one_or_none()
    is_admin = actor_type == "admin"

    actual_duration = (
        booking_duration_minutes(booking, booking.slot) if booking.slot else 30
    )
    actual_end = (
        effective_end_time(booking.slot.start_time, actual_duration)
        if booking.slot
        else ""
    )

    return {
        "room_code": booking.meet_room_code,
        "booking_id": booking.id,
        "service_name": booking.service_name,
        "status": booking.status,
        "slot_date": booking.slot.slot_date.isoformat() if booking.slot else "",
        "start_time": booking.slot.start_time if booking.slot else "",
        "end_time": actual_end,
        "duration_minutes": actual_duration,
        "candidate_name": booking.candidate.full_name if booking.candidate else "Candidate",
        "host_name": "Chanchal",
        "brand_name": site.brand_name if site else "9to5withChanchal",
        "is_admin": is_admin,
        "within_window": within_window,
        "window_message": window_message,
    }


@router.websocket("/ws/meet/{room_code}")
async def meet_websocket(websocket: WebSocket, room_code: str):
    async with AsyncSessionLocal() as db:
        booking = (
            await db.execute(
                select(Booking)
                .options(selectinload(Booking.slot), selectinload(Booking.candidate))
                .where(Booking.meet_room_code == room_code)
            )
        ).scalar_one_or_none()
        if not booking:
            await websocket.close(code=4004)
            return

        ws_token = websocket.query_params.get("token", "").strip() or None
        actor_type, actor = await _resolve_meet_actor(
            websocket.cookies, db, bearer_token=ws_token
        )
        if actor_type == "anonymous" or actor is None:
            await websocket.close(code=4401)
            return
        if actor_type == "user":
            if get_user_restriction_error(actor) or not _is_user_authorized_for_booking(actor, booking):  # type: ignore[arg-type]
                await websocket.close(code=4403)
                return
        if booking.status != "Confirmed":
            await websocket.close(code=4403)
            return
        within_window, _ = _check_session_window(booking)
        if not within_window:
            await websocket.close(code=4403)
            return

    client_id = websocket.query_params.get("client_id", "")[:64]
    name = (websocket.query_params.get("name", "") or "Participant")[:80]
    role = "host" if actor_type == "admin" else "candidate"

    if not client_id:
        await websocket.close(code=4001)
        return

    await manager.connect(room_code, client_id, websocket, name, role)
    try:
        while True:
            raw = await websocket.receive_text()
            data = json.loads(raw)
            msg_type = data.get("type")

            if msg_type in ("offer", "answer", "ice-candidate") and data.get("target"):
                await manager.send_to_peer(
                    room_code,
                    str(data["target"]),
                    {
                        "type": msg_type,
                        "from": client_id,
                        "name": name,
                        "role": role,
                        "payload": data.get("payload"),
                    },
                )
            elif msg_type == "chat":
                text = str(data.get("text", "")).strip()[:2000]
                if text:
                    await manager.broadcast(
                        room_code,
                        {
                            "type": "chat",
                            "from": client_id,
                            "name": name,
                            "role": role,
                            "text": text,
                        },
                    )
            elif msg_type == "media-state":
                await manager.broadcast(
                    room_code,
                    {
                        "type": "media-state",
                        "from": client_id,
                        "mic": bool(data.get("mic", True)),
                        "cam": bool(data.get("cam", True)),
                        "screen": bool(data.get("screen", False)),
                    },
                    exclude_client_id=client_id,
                )
    except WebSocketDisconnect:
        manager.disconnect(room_code, client_id)
        await manager.broadcast(
            room_code,
            {"type": "peer-left", "client_id": client_id, "name": name},
        )
    except Exception:
        manager.disconnect(room_code, client_id)
        await manager.broadcast(
            room_code,
            {"type": "peer-left", "client_id": client_id, "name": name},
        )
