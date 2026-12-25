import os
from django.core.exceptions import ImproperlyConfigured
from .base import *  # noqa: F401,F403

DEBUG = False

# Explicitly disable demonstration data and preview-only authentication in production
ENABLE_DEMO_MODE = False
DEMO_AUTH_ENABLED = False

if not os.getenv("DJANGO_SECRET_KEY", "").strip():
    raise ImproperlyConfigured("DJANGO_SECRET_KEY must be set in production.")

database_url = os.getenv("DATABASE_URL", "").strip()
if not database_url:
    raise ImproperlyConfigured(
        "DATABASE_URL (external Neon PostgreSQL connection string) must be set in production."
    )
if not database_url.startswith(("postgres://", "postgresql://")):
    raise ImproperlyConfigured("DATABASE_URL must be a PostgreSQL connection string in production.")

unpooled_url = os.getenv("DATABASE_URL_UNPOOLED", "").strip()
if unpooled_url and not unpooled_url.startswith(("postgres://", "postgresql://")):
    raise ImproperlyConfigured("DATABASE_URL_UNPOOLED must be a PostgreSQL connection string when provided.")

# Keep billing disabled in free testing mode unless explicitly enabled via env
ENABLE_BILLING = os.getenv("ENABLE_BILLING", "false").lower() == "true"
ENABLE_EMAIL_DELIVERY = os.getenv("ENABLE_EMAIL_DELIVERY", "false").lower() == "true"

# HTTPS proxy handling for Render
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True
SECURE_SSL_REDIRECT = True
# Allow Render's internal HTTP health probe to return 200 directly instead of 301
SECURE_REDIRECT_EXEMPT = [r"^api/health/?$"]

# Hardened cookie and security headers
# Note: Auth uses JWT Bearer headers (immune to third-party cookie blocking between Cloudflare Pages & Render)
CORS_ALLOW_ALL_ORIGINS = False
SESSION_COOKIE_SECURE = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "None"
CSRF_COOKIE_SECURE = True
CSRF_COOKIE_SAMESITE = "None"
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = False
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
X_FRAME_OPTIONS = "DENY"

# Serve collected static files strictly via WhiteNoise manifest (no local dev finders)
WHITENOISE_USE_FINDERS = False
