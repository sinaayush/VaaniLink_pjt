
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any


class WhiteboardState(BaseModel):
    """The full whiteboard scene state stored as JSON."""
    elements: List[Dict[str, Any]] = Field(default_factory=list)
    appState: Dict[str, Any] = Field(default_factory=dict)
    files: Dict[str, Any] = Field(default_factory=dict)


class WhiteboardResponse(BaseModel):
    """Response model for GET /api/whiteboard."""
    elements: List[Dict[str, Any]] = Field(default_factory=list)
    appState: Dict[str, Any] = Field(default_factory=dict)
    files: Dict[str, Any] = Field(default_factory=dict)
    last_modified: str = ""
    modified_by: str = ""


class WhiteboardSaveRequest(BaseModel):
    """Request model for POST /api/whiteboard."""
    elements: List[Dict[str, Any]] = Field(default_factory=list)
    appState: Dict[str, Any] = Field(default_factory=dict)
    files: Dict[str, Any] = Field(default_factory=dict)


class WhiteboardClearResponse(BaseModel):
    """Response model for DELETE /api/whiteboard."""
    message: str = "Board cleared"
