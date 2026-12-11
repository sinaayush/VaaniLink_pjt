"""
Modular AI provider layer.

A single provider handles BOTH speech-to-text AND LLM task-parsing, so the
rest of the app talks to one interface and never to a specific vendor.

To add a new provider in the future:
  1. Create app/services/ai/<name>.py implementing AIProvider.
  2. Register it in app/services/ai/__init__.py.
  3. Set AI_PROVIDER=<name> in the environment.
"""

from abc import ABC, abstractmethod
from typing import Optional

from app.schemas.task import ExtractedTask


class AIProvider(ABC):
    """Abstract base class for AI providers (STT + LLM parsing)."""

    name: str = ""

    @abstractmethod
    async def transcribe(
        self,
        file_bytes: bytes,
        filename: str,
        language: Optional[str] = None,
    ) -> str:
        """Transcribe audio bytes to text."""
        ...

    @abstractmethod
    async def parse_task(
        self,
        transcript: str,
        timezone_name: str = "Asia/Kolkata",
    ) -> ExtractedTask:
        """Parse a transcript into a structured task."""
        ...
