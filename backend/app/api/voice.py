import logging
import os
from typing import Optional

from fastapi import APIRouter, Header, HTTPException, UploadFile, File, Form

from app.schemas.task import ExtractedTask, TextProcessRequest
from app.services.ai import get_ai_provider
from app.core.config import settings

logger = logging.getLogger("voice_api")
router = APIRouter(prefix="/voice", tags=["Voice & AI"])


@router.post("/process-text", response_model=ExtractedTask)
async def process_text_task(
    request: TextProcessRequest,
    x_groq_key: Optional[str] = Header(default=None, alias="X-Groq-Key"),
    authorization: Optional[str] = Header(default=None),
):
    """
    Accepts speech-transcribed text and extracts structured task details.
    If the user is authenticated, passes their role and team member list for assignment parsing.
    """
    if not request.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")

    tz = request.user_timezone or settings.DEFAULT_TIMEZONE
    provider = get_ai_provider(settings.AI_PROVIDER, x_groq_key)
    
    # Get user context for assignment parsing
    user_context = ""
    if authorization:
        try:
            from app.api.auth import get_current_user
            current_user = get_current_user(authorization)
            from app.api.team import _get_all_members
            members = _get_all_members()
            member_names = [m["name"] for m in members]
            user_context = f"\nCurrent user: {current_user.name} (role: {current_user.role})\nValid team members: {', '.join(member_names)}"
        except Exception:
            pass
    
    return await provider.parse_task(
        transcript=request.text.strip() + user_context,
        timezone_name=tz,
    )


@router.post("/process-audio", response_model=ExtractedTask)
async def process_audio_task(
    file: UploadFile = File(...),
    user_timezone: Optional[str] = Form(default=None),
    language: Optional[str] = Form(default=None),
    x_groq_key: Optional[str] = Header(default=None, alias="X-Groq-Key"),
    authorization: Optional[str] = Header(default=None),
):
    """
    Accepts an uploaded audio blob/file, transcribes it with the configured AI
    provider, then extracts structured task details.
    """
    try:
        content = await file.read()
        if not content:
            raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")

        provider = get_ai_provider(settings.AI_PROVIDER, x_groq_key)
        transcript = await provider.transcribe(
            file_bytes=content,
            filename=file.filename or "audio.webm",
            language=language,
        )

        # Get user context for assignment parsing (same as process-text)
        user_context = ""
        if authorization:
            try:
                from app.api.auth import get_current_user
                current_user = get_current_user(authorization)
                from app.api.team import _get_all_members
                members = _get_all_members()
                member_names = [m["name"] for m in members]
                user_context = f"\nCurrent user: {current_user.name} (role: {current_user.role})\nValid team members: {', '.join(member_names)}"
            except Exception:
                pass

        tz = user_timezone or settings.DEFAULT_TIMEZONE
        return await provider.parse_task(
            transcript=transcript + user_context,
            timezone_name=tz,
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error processing audio task: {e}")
        raise HTTPException(status_code=500, detail=str(e))
