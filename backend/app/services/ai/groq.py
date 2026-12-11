"""
Groq AI provider — the single provider for both speech-to-text and LLM parsing.

Uses:
  - Groq Whisper (whisper-large-v3-turbo) for transcription
  - Groq LLM (configurable, default openai/gpt-oss-20b) for parsing

To swap providers later, implement app/services/ai/base.AIProvider in a new
file and register it in app/services/ai/__init__.py — no other code changes.
"""

import json
import logging
import os
import re
from datetime import datetime
from typing import Optional
from zoneinfo import ZoneInfo

from app.core.config import settings
from app.schemas.task import ExtractedTask
from app.services.ai.base import AIProvider

logger = logging.getLogger("ai.groq")

SYSTEM_PROMPT = """You are a multilingual task extraction AI. Parse the user's voice transcript and return a structured JSON task object.

Rules:
- Translate Hinglish/Hindi/Punjabi to English in the title.
- Title: short, title-cased verb phrase (e.g., "Submit Assignment", "Call Mom"). No date/time words.
- Dates: "today"=reference date, "tomorrow"=+1 day, "day after tomorrow"=+2 days. Use YYYY-MM-DD.
- Times: "morning/am"=09:00, "afternoon"=14:00, "evening/pm"=18:00, "night"=21:00. Use HH:MM 24h format.
- Priority: urgent/important/zaroori = high, else low.
- Category: study(exam,assignment,dbms), work(meeting,project,office), health(gym,doctor), finance(bill,payment), personal(family,friends), general(default).

ASSIGNMENT (must always include):
- Look for: "assign to <name>", "assign this to <name>", "<name> ko assign karo", "give this to <name>", "<name> ke liye", "for <name>"
- If user says "assign to me" or "mujhe assign karo" -> assigned_to = "self"
- If no assignment mentioned -> assigned_to = null
- Use the EXACT name from the "Valid team members" list in the user prompt

Return ONLY this JSON (no markdown, no extra text):
{"title": "...", "description": "...", "scheduled_date": "YYYY-MM-DD or null", "scheduled_time": "HH:MM or null", "priority": "low or high", "category": "work/study/personal/health/finance/general", "reminder_required": true, "language": "en/hi/pa/hinglish", "assigned_to": "name/self/null"}"""

FALLBACK_PROMPT = """Extract a task from this text. Return ONLY valid JSON with keys: title, description, scheduled_date, scheduled_time, priority, category, reminder_required, language, assigned_to. No markdown."""


class GroqAIProvider(AIProvider):
    """Groq provider — Whisper for STT, configurable LLM for parsing."""

    name = "groq"

    def __init__(self, api_key: str, model: Optional[str] = None):
        self.api_key = api_key
        self.model = model or settings.GROQ_MODEL

    async def transcribe(
        self,
        file_bytes: bytes,
        filename: str,
        language: Optional[str] = None,
    ) -> str:
        if not file_bytes:
            raise ValueError("Empty audio payload received.")
        try:
            from groq import Groq

            client = Groq(api_key=self.api_key)
            kwargs = {
                "file": (filename or "audio.webm", file_bytes),
                "model": "whisper-large-v3-turbo",
                "response_format": "json",
                "temperature": 0.0,
            }
            if language and language not in ("auto", "hinglish"):
                kwargs["language"] = language.split("-")[0]

            transcription = client.audio.transcriptions.create(**kwargs)
            text = getattr(transcription, "text", str(transcription)).strip()
            if text:
                logger.info("Transcribed audio using Groq Whisper.")
                return text
            raise RuntimeError("Groq Whisper returned an empty transcription.")
        except Exception as e:
            logger.error(f"Groq Whisper transcription failed: {e}")
            raise RuntimeError(f"Speech-to-text failed: {e}")

    async def parse_task(
        self,
        transcript: str,
        timezone_name: str = "Asia/Kolkata",
    ) -> ExtractedTask:
        try:
            tz = ZoneInfo(timezone_name)
        except Exception:
            try:
                tz = ZoneInfo("Asia/Kolkata")
            except Exception:
                tz = datetime.now().astimezone().tzinfo

        now_user = datetime.now(tz)
        ref_info = (
            f"Current timestamp: {now_user.strftime('%Y-%m-%d %H:%M:%S')}, "
            f"Day: {now_user.strftime('%A')}, Timezone: {timezone_name}"
        )
        groq_key = self.api_key or settings.GROQ_API_KEY or os.environ.get("GROQ_API_KEY")
        if not groq_key or len(groq_key) < 10:
            raise RuntimeError(
                "Groq API key is required for task extraction. "
                "Set GROQ-API_KEY or pass it via the X-Groq-Key header."
            )

        from groq import Groq
        client = Groq(api_key=groq_key)
        prompt = f"{ref_info}\nUser Voice Transcript: \"{transcript}\""

        # Attempt 1: full system prompt
        # Attempt 2: fallback simpler prompt (if JSON parsing fails)
        for attempt, system_prompt in enumerate([SYSTEM_PROMPT, FALLBACK_PROMPT], 1):
            try:
                response = client.chat.completions.create(
                    model=self.model,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": prompt},
                    ],
                    response_format={"type": "json_object"},
                    temperature=0.0,
                    max_tokens=2048,
                )
                content = response.choices[0].message.content
                if content:
                    parsed = json.loads(content)
                    # Post-processing: if AI missed assigned_to, try regex fallback
                    if "assigned_to" not in parsed or parsed.get("assigned_to") is None:
                        fallback_assign = self._extract_assignment_from_transcript(transcript)
                        if fallback_assign:
                            parsed["assigned_to"] = fallback_assign
                            logger.info(f"Regex fallback found assignment: {fallback_assign}")
                    logger.info(f"Parsed task using Groq LLM (attempt {attempt}).")
                    return ExtractedTask(**parsed)
                raise RuntimeError("Groq LLM returned an empty response.")
            except (json.JSONDecodeError, KeyError, TypeError) as e:
                logger.warning(f"Attempt {attempt} JSON parse failed: {e}")
                if attempt == 2:
                    raise RuntimeError(f"Task extraction failed after 2 attempts: {e}")
            except Exception as e:
                logger.error(f"Groq LLM parsing failed (attempt {attempt}): {e}")
                if attempt == 2:
                    raise RuntimeError(f"Task extraction failed: {e}")

    @staticmethod
    def _extract_assignment_from_transcript(transcript: str) -> Optional[str]:
        """Regex fallback to extract assignment from transcript when AI misses it."""
        text = transcript.lower()

        # Self-assignment patterns
        if re.search(r'\b(assign\s+(to\s+)?me|mujhe\s+assign\s+karo|my\s+task)\b', text):
            return "self"

        # "assign to <name>" or "assign this to <name>"
        m = re.search(r'assign\s+(?:this\s+|it\s+)?to\s+([a-zA-Z]+)', text)
        if m:
            return m.group(1)

        # "<name> ko assign karo"
        m = re.search(r'([a-zA-Z]+)\s+ko\s+assign\s+karo', text)
        if m:
            return m.group(1)

        # "<name> ke liye" or "for <name>"
        m = re.search(r'(?:for|ke\s+liye)\s+([a-zA-Z]+)', text)
        if m:
            return m.group(1)

        return None
