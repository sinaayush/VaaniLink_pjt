import logging
import os
import uuid
from typing import List, Optional

from fastapi import APIRouter, Header, HTTPException

from app.schemas.member import Member, MemberCreate, MemberUpdate

logger = logging.getLogger("team_api")
router = APIRouter(prefix="/team", tags=["Team"])

IS_LAMBDA = os.environ.get("AWS_EXECUTION_ENV") is not None


def _get_members_table():
    import boto3
    dynamodb = boto3.resource("dynamodb")
    table_name = os.environ.get("DYNAMODB_MEMBERS_TABLE", "vaanilink-members")
    return dynamodb.Table(table_name)


def _get_all_members() -> List[dict]:
    if IS_LAMBDA:
        table = _get_members_table()
        resp = table.scan()
        items = resp.get("Items", [])
        while "LastEvaluatedKey" in resp:
            resp = table.scan(ExclusiveStartKey=resp["LastEvaluatedKey"])
            items.extend(resp.get("Items", []))
        return items
    else:
        import sqlite3
        from app.core.config import settings
        db_path = settings.DATABASE_PATH.replace("tasks.db", "members.db")
        conn = sqlite3.connect(db_path)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM members ORDER BY name")
        rows = cursor.fetchall()
        conn.close()
        return [dict(row) for row in rows]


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
        return dict(row) if row else None


def _member_to_schema(m: dict) -> Member:
    return Member(
        id=m["id"],
        name=m["name"],
        color=m.get("color", "#6366f1"),
        role=m.get("role", "member"),
        pin=m.get("pin", ""),
    )


@router.get("/members/public")
async def list_members_public():
    """Public endpoint to list members for the login screen (no auth required)."""
    members = _get_all_members()
    # Return members without PINs for security
    return [
        {"id": m["id"], "name": m["name"], "color": m.get("color", "#6366f1"), "role": m.get("role", "member")}
        for m in members
    ]


@router.get("/members", response_model=List[Member])
async def list_members(authorization: Optional[str] = Header(None)):
    """List all team members (auth required)."""
    from app.api.auth import get_current_user
    get_current_user(authorization)
    members = _get_all_members()
    return [_member_to_schema(m) for m in members]


@router.post("/members", response_model=Member, status_code=201)
async def create_member(
    data: MemberCreate,
    authorization: Optional[str] = Header(None),
):
    """Create a new team member (admin only)."""
    from app.api.auth import require_admin
    require_admin(authorization)
    
    # Check for duplicate name
    existing = _get_all_members()
    if any(m["name"].lower() == data.name.lower() for m in existing):
        raise HTTPException(status_code=409, detail=f"Member '{data.name}' already exists")
    
    member_id = str(uuid.uuid4())
    
    if IS_LAMBDA:
        table = _get_members_table()
        item = {
            "id": member_id,
            "name": data.name,
            "color": data.color,
            "role": data.role,
            "pin": data.pin,
        }
        table.put_item(Item=item)
    else:
        import sqlite3
        from app.core.config import settings
        db_path = settings.DATABASE_PATH.replace("tasks.db", "members.db")
        conn = sqlite3.connect(db_path)
        with conn:
            conn.execute("""
                INSERT INTO members (id, name, color, role, pin)
                VALUES (?, ?, ?, ?, ?)
            """, (member_id, data.name, data.color, data.role, data.pin))
        conn.close()
    
    return Member(
        id=member_id,
        name=data.name,
        color=data.color,
        role=data.role,
        pin=data.pin,
    )


@router.patch("/members/{member_id}", response_model=Member)
async def update_member(
    member_id: str,
    data: MemberUpdate,
    authorization: Optional[str] = Header(None),
):
    """Update a team member (admin only)."""
    from app.api.auth import require_admin
    require_admin(authorization)
    
    existing = _get_member_by_id(member_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Member not found")
    
    updates = {}
    if data.name is not None:
        updates["name"] = data.name
    if data.color is not None:
        updates["color"] = data.color
    if data.role is not None:
        updates["role"] = data.role
    if data.pin is not None:
        updates["pin"] = data.pin
    
    if IS_LAMBDA:
        table = _get_members_table()
        if updates:
            set_clauses = [f"#k{i} = :v{i}" for i in range(len(updates))]
            expr_names = {f"#k{i}": k for i, k in enumerate(updates.keys())}
            expr_values = {f":v{i}": v for i, v in enumerate(updates.values())}
            table.update_item(
                Key={"id": member_id},
                UpdateExpression=f"SET {', '.join(set_clauses)}",
                ExpressionAttributeNames=expr_names,
                ExpressionAttributeValues=expr_values,
            )
    else:
        import sqlite3
        from app.core.config import settings
        db_path = settings.DATABASE_PATH.replace("tasks.db", "members.db")
        if updates:
            set_clauses = [f"{k} = ?" for k in updates.keys()]
            values = list(updates.values()) + [member_id]
            sql = f"UPDATE members SET {', '.join(set_clauses)} WHERE id = ?"
            conn = sqlite3.connect(db_path)
            with conn:
                conn.execute(sql, values)
            conn.close()
    
    updated = _get_member_by_id(member_id)
    return _member_to_schema(updated)


@router.delete("/members/{member_id}")
async def delete_member(
    member_id: str,
    authorization: Optional[str] = Header(None),
):
    """Delete a team member (admin only)."""
    from app.api.auth import require_admin
    require_admin(authorization)
    
    existing = _get_member_by_id(member_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Member not found")
    
    if IS_LAMBDA:
        table = _get_members_table()
        table.delete_item(Key={"id": member_id})
    else:
        import sqlite3
        from app.core.config import settings
        db_path = settings.DATABASE_PATH.replace("tasks.db", "members.db")
        conn = sqlite3.connect(db_path)
        with conn:
            conn.execute("DELETE FROM members WHERE id = ?", (member_id,))
        conn.close()
    
    # Also unassign all tasks from this member
    from app.services import task_store
    tasks = task_store.get_tasks()
    for task in tasks:
        if task.assigned_to == member_id:
            task_store.update_task(task.id, {"assigned_to": None})
    
    return {"message": "Member deleted", "id": member_id}
