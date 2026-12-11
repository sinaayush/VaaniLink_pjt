"""
AI provider registry.

Add a provider:
  1. Implement app/services/ai/base.AIProvider in a new file.
  2. Import + register it below.
  3. Set AI_PROVIDER=<name> in the environment.
"""

import logging
from typing import Optional

from app.services.ai.base import AIProvider
from app.services.ai.groq import GroqAIProvider

logger = logging.getLogger("ai")

_PROVIDERS = {
    "groq": GroqAIProvider,
}


def get_ai_provider(
    provider_name: Optional[str] = None,
    api_key: Optional[str] = None,
    model: Optional[str] = None,
) -> AIProvider:
    """Factory: build the configured AI provider."""
    from app.core.config import settings

    name = (provider_name or settings.AI_PROVIDER or "groq").lower().strip()
    if name not in _PROVIDERS:
        raise ValueError(
            f"Unsupported AI provider: '{name}'. "
            f"Available: {', '.join(_PROVIDERS.keys())}"
        )

    key = api_key or settings.GROQ_API_KEY or ""
    if not key or len(key) < 10:
        raise ValueError(
            f"API key is required for the '{name}' AI provider. "
            "Set GROQ-API_KEY (or the provider's key env var)."
        )

    return _PROVIDERS[name](api_key=key, model=model)


def list_providers() -> list[str]:
    """Return the registered provider names."""
    return list(_PROVIDERS.keys())
