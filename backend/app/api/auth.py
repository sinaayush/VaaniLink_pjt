import logging
import os
import secrets
from typing import Optional

from fastapi import APIRouter, Header, HTTPException

from app.schemas.member import LoginRequest, LoginResponse, AuthUser, Member

logger = logging.getLogger("auth_api")
router = APIRouter(prefix="/auth", tags=["Auth"])

# Session store: DynamoDB for Lambda, in-memory for local dev
IS_LAMBDA = os.environ.get("AWS_EXECUTION_ENV") is not None
_sessions: dict[str, str] = {}  # Local fallback

def _get_sessions_table():
    import boto3
    dynamodb = boto3.resource("dynamodb")
    return dynamodb.Table("vaanilink-sessions")

def _session_save(token: str, member_id: str) -> None:
    _sessions[token] = member_id
    if IS_LAMBDA:
        try:
            _get_sessions_table().put_item(Item={"token": token, "member_id": member_id})
        except Exception:
            pass

def _session_load(token: str) -> str | None:
    if token in _sessions:
        return _sessions[token]
    if IS_LAMBDA:
        try:
            resp = _get_sessions_table().get_item(Key={"token": token})
            item = resp.get("Item")
            if item:
                _sessions[token] = item["member_id"]
                return item["member_id"]
        except Exception:
            pass
    return None

def _session_delete(token: str) -> None:
    _sessions.pop(token, None)
    if IS_LAMBDA:
        try:
            _get_sessions_table().delete_item(Key={"token": token})
        except Exception:
            pass


def _get_members_table():
    import boto3
    dynamodb = boto3.resource("dynamodb")
    table_name = os.environ.get("DYNAMODB_MEMBERS_TABLE", "vaanilink-members")
    return dynamodb.Table(table_name)


def _get_member_by_id(member_id: str) -> Optional[dict]:
    if IS_LAMBDA:
        table = _get_members_table()
        resp = table.get_item(Key={"id": member_id})
        return resp.get("Item")
    else:
        import sqlite3
        from app.core.config import settings
        db_path = settings.DATABASE_PATH.replace("tasks.db", "members.db")
        conn = sqlite3.connect(db_path)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM members WHERE id = ?", (member_id,))
        row = cursor.fetchone()
        conn.close()
        if row:
            return dict(row)
        return None


def _init_members_db():
    """Initialize the members database for local development."""
    if IS_LAMBDA:
        return
    import sqlite3
    from app.core.config import settings
    db_path = settings.DATABASE_PATH.replace("tasks.db", "members.db")
    conn = sqlite3.connect(db_path)
    with conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS members (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                color TEXT DEFAULT '#6366f1',
                role TEXT DEFAULT 'member',
                pin TEXT NOT NULL
            )
        """)
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM members")
        count = cursor.fetchone()[0]
        if count == 0:
            import uuid
            conn.execute("""
                INSERT INTO members (id, name, color, role, pin)
                VALUES (?, ?, ?, ?, ?)
            """, (str(uuid.uuid4()), "Admin", "#f59e0b", "admin", "1234"))
    conn.close()


_init_members_db()


def get_current_user(authorization: Optional[str] = Header(None)) -> AuthUser:
    """Validate the session token and return the current user."""
    if not authorization:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    token = authorization.replace("Bearer ", "").strip()
    member_id = _session_load(token)
    if not member_id:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    
    member_data = _get_member_by_id(member_id)
    if not member_data:
        raise HTTPException(status_code=401, detail="Member not found")
    
    return AuthUser(
        id=member_data["id"],
        name=member_data["name"],
        color=member_data.get("color", "#6366f1"),
        role=member_data.get("role", "member"),
    )


def require_admin(authorization: Optional[str] = Header(None)) -> AuthUser:
    """Validate that the current user is an admin."""
    user = get_current_user(authorization)
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


@router.post("/login", response_model=LoginResponse)
async def login(request: LoginRequest):
    """Authenticate a member with their ID and PIN."""
    member_data = _get_member_by_id(request.member_id)
    if not member_data:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if member_data["pin"] != request.pin:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = secrets.token_urlsafe(32)
    _session_save(token, request.member_id)
    
    member = Member(
        id=member_data["id"],
        name=member_data["name"],
        color=member_data.get("color", "#6366f1"),
        role=member_data.get("role", "member"),
        pin="",  # Don't return the PIN
    )
    
    return LoginResponse(token=token, member=member)


@router.post("/logout")
async def logout(authorization: Optional[str] = Header(None)):
    """Log out the current member by invalidating their token."""
    if authorization:
        token = authorization.replace("Bearer ", "").strip()
        _session_delete(token)
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=AuthUser)
async def get_me(authorization: Optional[str] = Header(None)):
    """Get the currently authenticated member's info."""
    return get_current_user(authorization)
