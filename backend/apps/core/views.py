from django.conf import settings
from django.db import connection
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView


class HealthView(APIView):
    """Readiness probe reporting app status, database connectivity, and Gemini config status.

    Never returns API keys, connection strings, or internal environment values.
    """

    permission_classes = [AllowAny]
    throttle_classes = []

    def get(self, request):
        db_ok = True
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception:
            db_ok = False

        gemini_configured = bool(getattr(settings, "GEMINI_API_KEY", "").strip())
        gemini_model = getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash")
        db_pooled = bool(getattr(settings, "DB_IS_POOLED", False))
        unpooled_configured = bool(getattr(settings, "DATABASE_URL_UNPOOLED", "").strip())

        return Response(
            {
                "status": "ok" if db_ok else "degraded",
                "database": "connected" if db_ok else "unavailable",
                "db_pooled": db_pooled,
                "unpooled_migrations_configured": unpooled_configured,
                "gemini_configured": gemini_configured,
                "gemini_model": gemini_model,
                "email_delivery_enabled": bool(getattr(settings, "ENABLE_EMAIL_DELIVERY", False)),
                "billing_enabled": bool(getattr(settings, "ENABLE_BILLING", False)),
                "demo_mode_enabled": bool(getattr(settings, "ENABLE_DEMO_MODE", False)),
                "service": "careerpilot-api",
                "version": "2.0.0",
            },
            status=200 if db_ok else 503,
        )
