
import os
import json
import logging
from datetime import datetime
from typing import Optional

from app.schemas.whiteboard import WhiteboardState, WhiteboardResponse, WhiteboardSaveRequest

logger = logging.getLogger("whiteboard_store")

IS_LAMBDA = os.environ.get("AWS_EXECUTION_ENV") is not None

TABLE_NAME = os.environ.get("DYNAMODB_WHITEBOARD_TABLE", "vaanilink-whiteboard")
BOARD_ID = "team-shared-board"  # Single shared board for the whole team


def _get_table():
    import boto3
    dynamodb = boto3.resource("dynamodb")
    return dynamodb.Table(TABLE_NAME)


def get_board() -> WhiteboardResponse:
    """Retrieve the shared team whiteboard state."""
    if IS_LAMBDA:
        try:
            table = _get_table()
            resp = table.get_item(Key={"board_id": BOARD_ID})
            item = resp.get("Item")
            if item:
                return WhiteboardResponse(
                    elements=json.loads(item.get("elements", "[]")),
                    appState=json.loads(item.get("appState", "{}")),
                    files=json.loads(item.get("files", "{}")),
                    last_modified=item.get("last_modified", ""),
                    modified_by=item.get("modified_by", ""),
                )
        except Exception as e:
            logger.error(f"Error loading whiteboard: {e}")
    return WhiteboardResponse()


def save_board(data: WhiteboardSaveRequest, user_name: str) -> WhiteboardResponse:
    """Save the shared team whiteboard state."""
    now = datetime.utcnow().isoformat()
    if IS_LAMBDA:
        try:
            table = _get_table()
            table.put_item(Item={
                "board_id": BOARD_ID,
                "elements": json.dumps(data.elements),
                "appState": json.dumps(data.appState),
                "files": json.dumps(data.files),
                "last_modified": now,
                "modified_by": user_name,
            })
            logger.info(f"Whiteboard saved by {user_name}")
        except Exception as e:
            logger.error(f"Error saving whiteboard: {e}")
            raise
    return get_board()


def clear_board() -> None:
    """Clear the shared team whiteboard (admin only)."""
    if IS_LAMBDA:
        try:
            table = _get_table()
            table.delete_item(Key={"board_id": BOARD_ID})
            logger.info("Whiteboard cleared")
        except Exception as e:
            logger.error(f"Error clearing whiteboard: {e}")
            raise
