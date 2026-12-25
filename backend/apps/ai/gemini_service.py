"""Centralized server-side Google Gemini integration service.

Never expose GEMINI_API_KEY to browser clients and never execute arbitrary
submitted code on the Django server.
"""
import json
import logging
import time
from typing import Any, Optional
from django.conf import settings
from .models import AIUsageLog

logger = logging.getLogger(__name__)


class AIServiceError(Exception):
    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _truncate(text: str, limit: int = 12000) -> str:
    return (text or "").strip()[:limit]


def _extract_json(text: str, fallback: Any = None) -> Any:
    raw = (text or "").strip()
    if not raw:
        return fallback
    if raw.startswith("```"):
        raw = raw.strip("`").lstrip("json").strip()
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return fallback


def generate_text(
    *,
    user: Any,
    feature: str,
    system_instruction: str,
    prompt: str,
    expect_json: bool = False,
    max_retries: int = 2,
) -> Any:
    api_key = getattr(settings, "GEMINI_API_KEY", "").strip()
    model_name = getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash")
    if not api_key:
        raise AIServiceError("GEMINI_API_KEY is not configured on the server.", status_code=503)

    safe_prompt = _truncate(prompt)

    try:
        from google import genai
        from google.genai import types
    except ImportError as exc:
        raise AIServiceError("google-genai SDK is not installed.", status_code=500) from exc

    client = genai.Client(api_key=api_key)
    config_kwargs: dict[str, Any] = {
        "system_instruction": system_instruction,
    }
    if expect_json:
        config_kwargs["response_mime_type"] = "application/json"

    last_error: Optional[Exception] = None
    for attempt in range(max_retries + 1):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=safe_prompt,
                config=types.GenerateContentConfig(**config_kwargs),
            )
            text = (getattr(response, "text", None) or "").strip()
            AIUsageLog.objects.create(
                user=user if getattr(user, "is_authenticated", False) else None,
                feature=feature,
                model_name=model_name,
                input_chars=len(safe_prompt),
                output_chars=len(text),
                succeeded=True,
            )
            if expect_json:
                parsed = _extract_json(text)
                if parsed is None:
                    raise AIServiceError("Gemini returned malformed JSON.", status_code=502)
                return parsed
            return text
        except AIServiceError:
            raise
        except Exception as exc:
            last_error = exc
            if attempt < max_retries:
                time.sleep(0.6 * (2**attempt))
            else:
                logger.warning("Gemini call failed for %s: %s", feature, type(exc).__name__)

    AIUsageLog.objects.create(
        user=user if getattr(user, "is_authenticated", False) else None,
        feature=feature,
        model_name=model_name,
        input_chars=len(safe_prompt),
        output_chars=0,
        succeeded=False,
        error_code=type(last_error).__name__ if last_error else "unknown",
    )
    raise AIServiceError("AI service temporarily unavailable. Please retry.", status_code=502)
