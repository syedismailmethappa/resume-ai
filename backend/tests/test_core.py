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
