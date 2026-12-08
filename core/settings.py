"""
Django settings for EngendrarSystem.

Single-file settings configured through environment variables via
django-environ (PRD D-12, RNF-13). Defaults are safe for local development;
production startup fails fast when required variables are missing (RNF-13).
"""

import re
from pathlib import Path

import environ
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env(
    # Core (PRD section 12.3)
    DEBUG=(bool, False),
    SECRET_KEY=(str, ""),
    ALLOWED_HOSTS=(list, []),
    CSRF_TRUSTED_ORIGINS=(list, []),
    SITE_URL=(str, "http://localhost:8000"),
    ADMIN_URL=(str, ""),
    TIME_ZONE=(str, "America/Sao_Paulo"),
    LANGUAGE_CODE=(str, "pt-br"),
    # Database
    DATABASE_URL=(str, ""),
    # E-mail (D-08)
    EMAIL_BACKEND=(str, "django.core.mail.backends.smtp.EmailBackend"),
    EMAIL_HOST=(str, ""),
    EMAIL_PORT=(int, 587),
    EMAIL_HOST_USER=(str, ""),
    EMAIL_HOST_PASSWORD=(str, ""),
    EMAIL_USE_TLS=(bool, True),
    EMAIL_TIMEOUT=(int, 10),
    DEFAULT_FROM_EMAIL=(str, "Engendrar Soluções Mecânicas <engendrarsolucoesmecanicas@gmail.com>"),
    NOTIFICATION_RECIPIENTS=(list, []),
    # WhatsApp (RF-09; number decided in DP-13)
    WHATSAPP_NUMBER=(str, ""),
    # Anti-spam / LGPD (RNF-07, RNF-08)
    IP_HASH_SALT=(str, ""),
    RATE_LIMIT_LEADS=(str, "5/h,20/d"),
    RATE_LIMIT_CONTACT=(str, "5/h"),
    PRIVACY_POLICY_VERSION=(str, "2026-12-v1"),
    LEAD_RETENTION_DAYS=(int, 730),
    CONTACT_RETENTION_DAYS=(int, 365),
    # Paths
    MEDIA_ROOT=(str, str(BASE_DIR / "media")),
    STATIC_ROOT=(str, str(BASE_DIR / "staticfiles")),
    MAX_GLB_UPLOAD_MB=(int, 30),
    # Front-end build / dev server (D-02)
    VITE_DEV_MODE=(bool, False),
    VITE_DEV_SERVER_URL=(str, "http://localhost:5173"),
    # Security / delivery (Sprint 7 hardening, RNF-05; D-10 for the CSP)
    SECURE_SSL_REDIRECT=(bool, False),
    SECURE_HSTS_SECONDS=(int, 0),
    SECURE_HSTS_INCLUDE_SUBDOMAINS=(bool, False),
    SECURE_HSTS_PRELOAD=(bool, False),
    SESSION_COOKIE_SECURE=(bool, False),
    CSRF_COOKIE_SECURE=(bool, False),
    USE_PROXY_SSL_HEADER=(bool, False),
    # CSP: "report_only" first, "enforce" after the homologation validation
    # (D-10); "off" only for local debugging.
    CSP_MODE=(str, "report_only"),
)
# Local .env file; values already present in os.environ keep precedence (docker compose).
environ.Env.read_env(BASE_DIR / ".env")

DEBUG = env.bool("DEBUG")
SECRET_KEY = env.str("SECRET_KEY")
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS")
CSRF_TRUSTED_ORIGINS = env.list("CSRF_TRUSTED_ORIGINS")
SITE_URL = env.str("SITE_URL").rstrip("/")
DATABASE_URL = env.str("DATABASE_URL")


def validate_production_settings(
    *, debug: bool, secret_key: str, database_url: str, allowed_hosts: list[str]
) -> list[str]:
    """Return the names of required variables missing in production (RNF-13)."""
    if debug:
        return []
    missing = []
    if not secret_key:
        missing.append("SECRET_KEY")
    if not database_url:
        missing.append("DATABASE_URL")
    if not allowed_hosts:
        missing.append("ALLOWED_HOSTS")
    return missing


missing = validate_production_settings(
    debug=DEBUG,
    secret_key=SECRET_KEY,
    database_url=DATABASE_URL,
    allowed_hosts=ALLOWED_HOSTS,
)
if missing:
    raise ImproperlyConfigured(
        f"Missing required environment variables in production: {', '.join(missing)} (RNF-13)"
    )

if not SECRET_KEY:
    # Deterministic insecure key for local development only.
    SECRET_KEY = "dev-insecure-key-change-me"


def validate_admin_url(url: str) -> str:
    """Require a non-default admin path ending with a slash (RNF-06)."""
    if not url or not re.fullmatch(r"[a-zA-Z0-9_-]+(?:/[a-zA-Z0-9_-]+)*/", url) or url == "admin/":
        raise ImproperlyConfigured(
            "ADMIN_URL must be a non-default admin path ending with '/', "
            "e.g. 'engendrar-admin/' (RNF-06)."
        )
    return url


ADMIN_URL = validate_admin_url(env.str("ADMIN_URL"))

# --- Basic Django configuration --------------------------------------------------

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.sitemaps",
    # Project apps
    "base",
    "pages",
    "projects",
    "leads",
    "contacts",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    # WhiteNoise serves static files directly (compressed, immutable for
    # hashed assets) — required with DEBUG=False (RNF-03).
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    # Native Django 6 CSP (D-10): report-only first, blocking on promotion.
    "django.middleware.csp.ContentSecurityPolicyMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    # Restrictive Permissions-Policy (RNF-05) — project middleware.
    "base.middleware.PermissionsPolicyMiddleware",
]

ROOT_URLCONF = "core.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
                # CSP nonce for the JSON-LD inline script (D-10; policy lands in S7)
                "django.template.context_processors.csp",
            ],
        },
    },
]

WSGI_APPLICATION = "core.wsgi.application"

# --- Database (PostgreSQL via DATABASE_URL, D-01) ----------------------------------

if DATABASE_URL:
    DATABASES = {
        "default": {
            **env.db_url("DATABASE_URL"),
            "CONN_MAX_AGE": 60,
        }
    }
else:
    # Local development fallback only; production requires DATABASE_URL (checked above).
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

# --- Localization (RNF-12) -----------------------------------------------------------

LANGUAGE_CODE = env.str("LANGUAGE_CODE")
TIME_ZONE = env.str("TIME_ZONE")
USE_I18N = True
USE_TZ = True

# --- Static and media files -----------------------------------------------------------

STATIC_URL = "static/"
STATIC_ROOT = env.str("STATIC_ROOT")
MEDIA_URL = "media/"
MEDIA_ROOT = env.str("MEDIA_ROOT")

# Vite build output (RF-01): hashed assets collected into STATIC_ROOT and
# referenced via the `vite_assets` template tag reading the Vite manifest.
FRONTEND_DIST_DIR = BASE_DIR / "frontend" / "dist"
STATICFILES_DIRS = [FRONTEND_DIST_DIR] if FRONTEND_DIST_DIR.exists() else []

STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    # Compressed + manifest: immutable cache for Vite-hashed assets (RNF-03).
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

# Front-end dev server flags (D-02): when True and DEBUG, the shell loads
# scripts from the Vite dev server (HMR) instead of the built manifest.
VITE_DEV_MODE = env.bool("VITE_DEV_MODE")
VITE_DEV_SERVER_URL = env.str("VITE_DEV_SERVER_URL")

# Vite hashes asset filenames in base62 (e.g. index-YsCoZejy.js); WhiteNoise's
# default immutable test only matches hex hashes, so provide a regex that
# recognizes Vite-style hashed names and serves them immutable (RNF-03).
WHITENOISE_IMMUTABLE_FILE_TEST = r"-[A-Za-z0-9_-]{8,}\."

# --- Cache (DatabaseCache shared by the app replicas, D-07 / RNF-07) --------------------

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache",
        "LOCATION": "django_cache_table",
        "OPTIONS": {"MAX_ENTRIES": 10000},
    }
}

# --- Rate limits (consumed by base.ratelimit in Sprints 5-6) -----------------------------

RATE_LIMIT_LEADS = env.str("RATE_LIMIT_LEADS")
RATE_LIMIT_CONTACT = env.str("RATE_LIMIT_CONTACT")

# --- E-mail (D-08) -------------------------------------------------------------------------

EMAIL_BACKEND = env.str("EMAIL_BACKEND")
EMAIL_HOST = env.str("EMAIL_HOST")
EMAIL_PORT = env.int("EMAIL_PORT")
EMAIL_HOST_USER = env.str("EMAIL_HOST_USER")
EMAIL_HOST_PASSWORD = env.str("EMAIL_HOST_PASSWORD")
EMAIL_USE_TLS = env.bool("EMAIL_USE_TLS")
EMAIL_TIMEOUT = env.int("EMAIL_TIMEOUT")
DEFAULT_FROM_EMAIL = env.str("DEFAULT_FROM_EMAIL")
NOTIFICATION_RECIPIENTS = env.list("NOTIFICATION_RECIPIENTS")

# --- WhatsApp / LGPD ------------------------------------------------------------------------

WHATSAPP_NUMBER = env.str("WHATSAPP_NUMBER")
IP_HASH_SALT = env.str("IP_HASH_SALT")
PRIVACY_POLICY_VERSION = env.str("PRIVACY_POLICY_VERSION")
LEAD_RETENTION_DAYS = env.int("LEAD_RETENTION_DAYS")
CONTACT_RETENTION_DAYS = env.int("CONTACT_RETENTION_DAYS")
MAX_GLB_UPLOAD_MB = env.int("MAX_GLB_UPLOAD_MB")

# --- Security (Sprint 7 hardening, RNF-05) ---------------------------------------------------

SECURE_SSL_REDIRECT = env.bool("SECURE_SSL_REDIRECT")
SECURE_HSTS_SECONDS = env.int("SECURE_HSTS_SECONDS")
SECURE_HSTS_INCLUDE_SUBDOMAINS = env.bool("SECURE_HSTS_INCLUDE_SUBDOMAINS")
SECURE_HSTS_PRELOAD = env.bool("SECURE_HSTS_PRELOAD")
# Cookies Secure only in the TLS environment (D-08 note: keep off while the
# site runs over plain HTTP locally, otherwise the SPA breaks).
SESSION_COOKIE_SECURE = env.bool("SESSION_COOKIE_SECURE")
CSRF_COOKIE_SECURE = env.bool("CSRF_COOKIE_SECURE")
# The public entry is the Traefik reverse proxy (D-09), which strips inbound
# X-Forwarded-* headers; enable only in the TLS environment.
if env.bool("USE_PROXY_SSL_HEADER"):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
# /health/ must never be redirected (RNF-14: unauthenticated uptime probe).
SECURE_REDIRECT_EXEMPT = [r"^health/$"]
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"  # RNF-05
SECURE_CONTENT_TYPE_NOSNIFF = True

# COOP (RNF-05): same-origin is the Django default; kept explicit.
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"

# Target CSP (D-10): 'wasm-unsafe-eval' and 'blob:' come from the Draco decoder; no
# CDNs (RNF-05). Report-Only first, blocking after validation.
# Base policy shared by both modes (D-10). `upgrade-insecure-requests`
# is blocking-only: browsers log a console error when it appears in a
# Report-Only policy (it is meaningless there anyway).
CSP_POLICY = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'wasm-unsafe-eval'"],
    "style-src": ["'self'"],
    "img-src": ["'self'", "data:", "blob:"],
    "connect-src": ["'self'", "blob:"],
    "worker-src": ["'self'", "blob:"],
    "font-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
}
CSP_POLICY_ENFORCED = {**CSP_POLICY, "upgrade-insecure-requests": True}
# D-10: report_only first (default), enforce after the homologation
# validation. Exactly one of the two is active; the other stays empty.
CSP_MODE = env.str("CSP_MODE")
if CSP_MODE == "report_only":
    SECURE_CSP_REPORT_ONLY = CSP_POLICY
elif CSP_MODE == "enforce":
    SECURE_CSP = CSP_POLICY_ENFORCED

CSRF_COOKIE_HTTPONLY = False  # SPA reads csrftoken to send X-CSRFToken (section 7.5)
SESSION_COOKIE_AGE = 8 * 60 * 60  # 8 h (RNF-06)
X_FRAME_OPTIONS = "DENY"

# --- Auth ------------------------------------------------------------------------------------

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 12},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
