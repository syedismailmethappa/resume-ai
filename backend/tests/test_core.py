"""CareerPilot AI Django backend test suite (mocked Gemini — no live calls).

Run locally on Windows PowerShell via scripts/test-backend.ps1 after installing requirements.
"""
from unittest.mock import patch
import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_health_endpoint_reports_status_without_secrets():
    client = APIClient()
    resp = client.get("/api/health/")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert isinstance(body["gemini_configured"], bool)
    assert body["demo_mode_enabled"] is False
    # Ensure no sensitive keys or values leak in payload
    assert "api_key" not in str(body).lower()
    assert "test-placeholder-not-real" not in str(body)


@pytest.mark.django_db
def test_register_and_ownership_isolation():
    c1 = APIClient()
    r1 = c1.post("/api/v1/auth/register/", {"email": "a@example.com", "password": "StrongPassword123!"})
    assert r1.status_code == 201
    t1 = c1.post("/api/v1/auth/token/", {"email": "a@example.com", "password": "StrongPassword123!"}).json()["access"]
    c1.credentials(HTTP_AUTHORIZATION=f"Bearer {t1}")

    created = c1.post(
        "/api/v1/applications/",
        {"company": "Acme", "role": "Engineer", "stage": "Applied"},
        format="json",
    )
    assert created.status_code == 201
    app_id = created.json()["id"]

    # Second user cannot read first user's record
    c2 = APIClient()
    c2.post("/api/v1/auth/register/", {"email": "b@example.com", "password": "StrongPassword123!"})
    t2 = c2.post("/api/v1/auth/token/", {"email": "b@example.com", "password": "StrongPassword123!"}).json()["access"]
    c2.credentials(HTTP_AUTHORIZATION=f"Bearer {t2}")
    assert c2.get(f"/api/v1/applications/{app_id}/").status_code == 404


@pytest.mark.django_db
def test_upload_validation_and_in_memory_extraction():
    client = APIClient()
    client.post("/api/v1/auth/register/", {"email": "u@example.com", "password": "StrongPassword123!"})
    tok = client.post("/api/v1/auth/token/", {"email": "u@example.com", "password": "StrongPassword123!"}).json()["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok}")

    bad = SimpleUploadedFile("payload.exe", b"MZ", content_type="application/octet-stream")
    assert client.post("/api/v1/resumes/validate-upload/", {"file": bad}).status_code == 400

    good_txt = SimpleUploadedFile(
        "resume.txt",
        b"Ananya Krishnan\nSenior Software Engineer\nPython Django PostgreSQL",
        content_type="text/plain",
    )
    resp = client.post("/api/v1/resumes/extract-text/", {"file": good_txt})
    assert resp.status_code == 200
    assert resp.json()["storage"] == "in-memory"
    assert "Ananya Krishnan" in resp.json()["text"]


@pytest.mark.django_db
def test_billing_disabled_by_default():
    client = APIClient()
    plans = client.get("/api/v1/subscriptions/plans/")
    assert plans.status_code == 200
    assert plans.json()["billing_enabled"] is False
    prices = [p["price_inr_monthly"] for p in plans.json()["plans"]]
    assert prices == [0, 299, 599]


@pytest.mark.django_db
@patch("apps.ai.urls.generate_text")
def test_code_review_is_static_ai_only(mock_gen):
    mock_gen.return_value = {
        "verdict": "Solid approach",
        "timeComplexity": "O(n)",
        "spaceComplexity": "O(1)",
        "strengths": ["Clear loop"],
        "issues": [],
        "improvedHint": "Add empty-array guard.",
    }
    client = APIClient()
    client.post("/api/v1/auth/register/", {"email": "dev@example.com", "password": "StrongPassword123!"})
    tok = client.post("/api/v1/auth/token/", {"email": "dev@example.com", "password": "StrongPassword123!"}).json()["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok}")

    resp = client.post(
        "/api/v1/ai/code-review/",
        {"problemTitle": "Max Subarray", "language": "python", "code": "def f(x): return x"},
        format="json",
    )
    assert resp.status_code == 200
    assert resp.json()["reviewType"] == "ai-static-review"


@pytest.mark.django_db
def test_unauthenticated_requests_return_401():
    client = APIClient()
    for path in [
        "/api/v1/resumes/",
        "/api/v1/ats/",
        "/api/v1/cover-letters/",
        "/api/v1/applications/",
        "/api/v1/roadmap/",
        "/api/v1/portfolios/me/",
        "/api/v1/coding-progress/me/",
        "/api/v1/analytics/summary/",
        "/api/v1/ai/conversations/",
        "/api/v1/auth/export/",
    ]:
        assert client.get(path).status_code == 401, f"Expected 401 for {path}"


@pytest.mark.django_db
def test_change_password_and_data_export_and_analytics():
    client = APIClient()
    client.post("/api/v1/auth/register/", {"email": "exp@example.com", "password": "OldPassword123!"})
    tok = client.post("/api/v1/auth/token/", {"email": "exp@example.com", "password": "OldPassword123!"}).json()["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok}")

    bad = client.post(
        "/api/v1/auth/change-password/",
        {"current_password": "WrongPassword!", "new_password": "NewPassword456!"},
        format="json",
    )
    assert bad.status_code == 400

    ok = client.post(
        "/api/v1/auth/change-password/",
        {"current_password": "OldPassword123!", "new_password": "NewPassword456!"},
        format="json",
    )
    assert ok.status_code == 200

    cp = client.patch(
        "/api/v1/coding-progress/me/",
        {"solved_slugs": ["two-sum"], "bookmarked_slugs": ["two-sum"], "practice_streak": 2, "last_practice_date": "2026-12-24"},
        format="json",
    )
    assert cp.status_code == 200
    assert cp.json()["solved_slugs"] == ["two-sum"]

    summary = client.get("/api/v1/analytics/summary/")
    assert summary.status_code == 200
    assert summary.json()["coding_solved_count"] == 1

    exported = client.get("/api/v1/auth/export/")
    assert exported.status_code == 200
    assert exported.json()["coding_progress"]["solved_slugs"] == ["two-sum"]


@pytest.mark.django_db
@patch("apps.ai.urls.generate_text")
def test_resume_assist_mocked_and_cors_restricted(mock_gen):
    from django.conf import settings

    assert settings.CORS_ALLOW_ALL_ORIGINS is False
    mock_gen.return_value = {"suggestion": "Built reliable APIs.", "rationale": "Stronger verb.", "caution": ""}
    client = APIClient()
    client.post("/api/v1/auth/register/", {"email": "ai@example.com", "password": "StrongPassword123!"})
    tok = client.post("/api/v1/auth/token/", {"email": "ai@example.com", "password": "StrongPassword123!"}).json()["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok}")
    resp = client.post(
        "/api/v1/ai/resume-assist/",
        {"action": "improve", "content": "Worked on APIs."},
        format="json",
    )
    assert resp.status_code == 200
    assert resp.json()["suggestion"] == "Built reliable APIs."


@pytest.mark.django_db
def test_gemini_diagnostics_and_health_expose_no_secrets():
    client = APIClient()
    # Diagnostics require authentication
    assert client.get("/api/v1/ai/diagnostics/").status_code == 401

    health = client.get("/api/health/")
    assert health.status_code == 200
    hb = health.json()
    assert "gemini_model" in hb
    assert isinstance(hb["db_pooled"], bool)
    assert isinstance(hb["unpooled_migrations_configured"], bool)

    client.post("/api/v1/auth/register/", {"email": "diag@example.com", "password": "StrongPassword123!"})
    tok = client.post("/api/v1/auth/token/", {"email": "diag@example.com", "password": "StrongPassword123!"}).json()["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok}")
    diag = client.get("/api/v1/ai/diagnostics/")
    assert diag.status_code == 200
    body = diag.json()
    assert "key_length" in body
    assert "api_key" not in str(body).lower()
    assert "test-placeholder-not-real" not in str(body)


def test_neon_pooler_url_detection():
    from config.settings.base import _is_pooled_postgres_url

    assert _is_pooled_postgres_url("postgresql://u:p@ep-abc-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require") is True
    assert _is_pooled_postgres_url("postgresql://u:p@ep-abc.us-east-2.aws.neon.tech/neondb?sslmode=require&pgbouncer=true") is True
    assert _is_pooled_postgres_url("postgresql://u:p@ep-abc.us-east-2.aws.neon.tech/neondb?sslmode=require") is False


@pytest.mark.django_db
def test_fake_pdf_header_rejected():
    client = APIClient()
    client.post("/api/v1/auth/register/", {"email": "pdf@example.com", "password": "StrongPassword123!"})
    tok = client.post("/api/v1/auth/token/", {"email": "pdf@example.com", "password": "StrongPassword123!"}).json()["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok}")
    fake = SimpleUploadedFile("fake.pdf", b"NOT-A-PDF-PAYLOAD", content_type="application/pdf")
    resp = client.post("/api/v1/resumes/validate-upload/", {"file": fake})
    assert resp.status_code == 400


