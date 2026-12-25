"""Centralized server-side Google Gemini integration service.

Never expose GEMINI_API_KEY to browser clients and never execute arbitrary
submitted code on the Django server.
"""
import base64
import io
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


def _truncate(text: str, limit: int = 18000) -> str:
    return (text or "").strip()[:limit]


def _extract_json(text: str, fallback: Any = None) -> Any:
    raw = (text or "").strip()
    if not raw:
        return fallback
    if raw.startswith("```"):
        raw = raw.strip("`").lstrip("json").lstrip("JSON").strip()
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return fallback


def _map_exception(exc: Exception) -> AIServiceError:
    raw = str(exc)
    if any(token in raw for token in ("API_KEY_INVALID", "PERMISSION_DENIED", "401", "403")):
        return AIServiceError("Unable to authenticate with Gemini API. Check GEMINI_API_KEY.", status_code=403)
    if any(token in raw for token in ("RESOURCE_EXHAUSTED", "429")):
        return AIServiceError("Gemini API rate limit reached. Please wait a moment and retry.", status_code=429)
    return AIServiceError("AI service temporarily unavailable. Please retry.", status_code=502)


def generate_text(
    *,
    user: Any,
    feature: str,
    system_instruction: str,
    prompt: str,
    expect_json: bool = False,
    response_schema: Optional[dict[str, Any]] = None,
    max_retries: int = 2,
    fallback: Any = None,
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
        if response_schema:
            config_kwargs["response_schema"] = response_schema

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
                parsed = _extract_json(text, fallback=fallback)
                if parsed is None:
                    raise AIServiceError("Gemini returned malformed JSON.", status_code=502)
                return parsed
            return text
        except AIServiceError:
            raise
        except Exception as exc:
            last_error = exc
            if attempt < max_retries:
                time.sleep(0.5 * (2**attempt))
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
    raise _map_exception(last_error) if last_error else AIServiceError("AI request failed.", status_code=502)


def extract_pdf_text_in_memory(*, user: Any, base64_data: str, file_name: str = "resume.pdf") -> str:
    """Extract PDF text strictly in RAM: try PyMuPDF first, then Gemini multimodal fallback."""
    max_bytes = getattr(settings, "MAX_UPLOAD_SIZE_MB", 5) * 1024 * 1024
    try:
        raw_bytes = base64.b64decode(base64_data, validate=True)
    except Exception as exc:
        raise AIServiceError("Invalid base64 PDF payload.", status_code=400) from exc

    if len(raw_bytes) > max_bytes:
        raise AIServiceError("Uploaded PDF exceeds the 5 MB size limit.", status_code=413)

    # Fast local in-memory text extraction via PyMuPDF (zero AI quota consumed)
    try:
        import fitz

        parts: list[str] = []
        with fitz.open(stream=io.BytesIO(raw_bytes), filetype="pdf") as pdf:
            for page in pdf:
                t = page.get_text("text")
                if t:
                    parts.append(t)
        extracted = "\n".join(parts).strip()
        if len(extracted) >= 40:
            return extracted[:20000]
    except Exception:
        pass

    # Multimodal fallback for scanned/image-based PDFs
    api_key = getattr(settings, "GEMINI_API_KEY", "").strip()
    model_name = getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash")
    if not api_key:
        raise AIServiceError("GEMINI_API_KEY is not configured for scanned PDF extraction.", status_code=503)

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model_name,
            contents=[
                types.Part.from_bytes(data=raw_bytes, mime_type="application/pdf"),
                f"Extract all readable plain text from {file_name} verbatim. Preserve headings and bullets with newlines.",
            ],
            config=types.GenerateContentConfig(
                system_instruction="Extract plain text verbatim from the attached PDF. Do not summarize or invent text."
            ),
        )
        text = (getattr(response, "text", None) or "").strip()
        AIUsageLog.objects.create(
            user=user if getattr(user, "is_authenticated", False) else None,
            feature="ats.extract_pdf_gemini",
            model_name=model_name,
            input_chars=len(raw_bytes),
            output_chars=len(text),
            succeeded=True,
        )
        return text[:20000]
    except Exception as exc:
        raise _map_exception(exc) from exc
