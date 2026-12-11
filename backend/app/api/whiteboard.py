
import logging
from typing import Optional

from fastapi import APIRouter, Header, HTTPException

from app.schemas.whiteboard import WhiteboardResponse, WhiteboardSaveRequest, WhiteboardClearResponse
from app.services import whiteboard_store

logger = logging.getLogger("whiteboard_api")
router = APIRouter(prefix="/whiteboard", tags=["Whiteboard"])


@router.get("", response_model=WhiteboardResponse)
async def get_whiteboard(authorization: Optional[str] = Header(default=None)):
    """Get the shared team whiteboard. Any authenticated member can read."""
    from app.api.auth import get_current_user
    get_current_user(authorization)
    return whiteboard_store.get_board()


@router.post("", response_model=WhiteboardResponse)
async def save_whiteboard(
    data: WhiteboardSaveRequest,
    authorization: Optional[str] = Header(default=None),
):
    """Save the shared team whiteboard. Any authenticated member can edit."""
    from app.api.auth import get_current_user
    user = get_current_user(authorization)
    return whiteboard_store.save_board(data, user.name)


@router.delete("", response_model=WhiteboardClearResponse)
async def clear_whiteboard(authorization: Optional[str] = Header(default=None)):
    """Clear the entire whiteboard. Admin only."""
    from app.api.auth import require_admin
    require_admin(authorization)
    whiteboard_store.clear_board()
    return WhiteboardClearResponse(message="Board cleared successfully")
