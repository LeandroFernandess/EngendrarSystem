"""Django settings for EngendrarSystem.

Single-file settings configured through environment variables via
django-environ (PRD D-12, RNF-13). Defaults are safe for local development;
production startup fails fast when required variables are missing (RNF-13).
"""

import re
from pathlib import Path
from typing import Any

import django_stubs_ext
import environ
from django.core.exceptions import ImproperlyConfigured
from django.utils.csp import CSP

django_stubs_ext.monkeypatch()

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env(
    DEBUG=(bool, False),
    SECRET_KEY=(str, ""),
    ALLOWED_HOSTS=(list, []),
    CSRF_TRUSTED_ORIGINS=(list, []),
    SITE_URL=(str, "http://localhost:8000"),
    ADMIN_URL=(str, ""),
    TIME_ZONE=(str, "America/Sao_Paulo"),
    LANGUAGE_CODE=(str, "pt-br"),
    DATABASE_URL=(str, ""),
    EMAIL_BACKEND=(str, "django.core.mail.backends.smtp.EmailBackend"),
    EMAIL_HOST=(str, ""),
    EMAIL_PORT=(int, 587),
    EMAIL_HOST_USER=(str, ""),
    EMAIL_HOST_PASSWORD=(str, ""),
    EMAIL_USE_TLS=(bool, True),
    EMAIL_TIMEOUT=(int, 10),
    RESEND_API_KEY=(str, ""),
    DEFAULT_FROM_EMAIL=(str, "Engendrar Soluções Mecânicas <contato.engendrar@gmail.com>"),
    NOTIFICATION_RECIPIENTS=(list, []),
    WHATSAPP_NUMBER=(str, ""),
    IP_HASH_SALT=(str, ""),
    RATE_LIMIT_LEADS=(str, "5/h,20/d"),
    RATE_LIMIT_CONTACT=(str, "5/h"),
    PRIVACY_POLICY_VERSION=(str, "2026-12-v1"),
    LEAD_RETENTION_DAYS=(int, 730),
    CONTACT_RETENTION_DAYS=(int, 365),
    MEDIA_ROOT=(str, str(BASE_DIR / "media")),
    STATIC_ROOT=(str, str(BASE_DIR / "staticfiles")),
    MAX_GLB_UPLOAD_MB=(int, 30),
    VITE_DEV_MODE=(bool, False),
    VITE_DEV_SERVER_URL=(str, "http://localhost:5173"),
    SECURE_SSL_REDIRECT=(bool, False),
    SECURE_HSTS_SECONDS=(int, 0),
    SECURE_HSTS_INCLUDE_SUBDOMAINS=(bool, False),
    SECURE_HSTS_PRELOAD=(bool, False),
    SESSION_COOKIE_SECURE=(bool, False),
    CSRF_COOKIE_SECURE=(bool, False),
    USE_PROXY_SSL_HEADER=(bool, False),
    CSP_MODE=(str, "report_only"),
)
environ.Env.read_env(BASE_DIR / ".env")

DEBUG = env.bool("DEBUG")
_secret_key = env.str("SECRET_KEY")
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
    missing: list[str] = []
    if not secret_key:
        missing.append("SECRET_KEY")
    if not database_url:
        missing.append("DATABASE_URL")
    if not allowed_hosts:
        missing.append("ALLOWED_HOSTS")
    return missing


missing = validate_production_settings(
    debug=DEBUG,
    secret_key=_secret_key,
    database_url=DATABASE_URL,
    allowed_hosts=ALLOWED_HOSTS,
)
if missing:
    raise ImproperlyConfigured(
        f"Missing required environment variables in production: {', '.join(missing)} (RNF-13)"
    )

SECRET_KEY = _secret_key or "dev-insecure-key-change-me"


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
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.csp.ContentSecurityPolicyMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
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
                "django.template.context_processors.csp",
            ],
        },
    },
]

WSGI_APPLICATION = "core.wsgi.application"

# --- Database (PostgreSQL via DATABASE_URL, D-01) ----------------------------------

_default_database: dict[str, Any]
if DATABASE_URL:
    _default_database = {**env.db_url("DATABASE_URL"), "CONN_MAX_AGE": 60}
else:
    _default_database = {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}
DATABASES = {"default": _default_database}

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
FRONTEND_DIST_DIR = BASE_DIR / "frontend" / "dist"
STATICFILES_DIRS = [FRONTEND_DIST_DIR] if FRONTEND_DIST_DIR.exists() else []

STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

VITE_DEV_MODE = env.bool("VITE_DEV_MODE")
VITE_DEV_SERVER_URL = env.str("VITE_DEV_SERVER_URL")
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

# --- E-mail (D-08, D-20) -------------------------------------------------------------------

RESEND_SMTP_HOST = "smtp.resend.com"
RESEND_SMTP_PORT = 587
RESEND_SMTP_USER = "resend"


def build_email_settings(
    resend_api_key: str,
    *,
    host: str,
    port: int,
    user: str,
    password: str,
    use_tls: bool,
) -> dict[str, Any]:
    """Pick the SMTP settings: the Resend's with a key, the environment's without (D-20).

    Args:
        resend_api_key: ``RESEND_API_KEY``; blank (or only spaces) means no Resend.
        host: ``EMAIL_HOST`` from the environment.
        port: ``EMAIL_PORT`` from the environment.
        user: ``EMAIL_HOST_USER`` from the environment.
        password: ``EMAIL_HOST_PASSWORD`` from the environment.
        use_tls: ``EMAIL_USE_TLS`` from the environment.

    Returns:
        The five ``EMAIL_*`` settings (host, port, TLS, user and password).
    """
    key = resend_api_key.strip()
    if key:
        return {
            "EMAIL_HOST": RESEND_SMTP_HOST,
            "EMAIL_PORT": RESEND_SMTP_PORT,
            "EMAIL_USE_TLS": True,
            "EMAIL_HOST_USER": RESEND_SMTP_USER,
            "EMAIL_HOST_PASSWORD": key,
        }
    return {
        "EMAIL_HOST": host,
        "EMAIL_PORT": port,
        "EMAIL_USE_TLS": use_tls,
        "EMAIL_HOST_USER": user,
        "EMAIL_HOST_PASSWORD": password,
    }


RESEND_API_KEY = env.str("RESEND_API_KEY").strip()
EMAIL_BACKEND = env.str("EMAIL_BACKEND")
_email = build_email_settings(
    RESEND_API_KEY,
    host=env.str("EMAIL_HOST"),
    port=env.int("EMAIL_PORT"),
    user=env.str("EMAIL_HOST_USER"),
    password=env.str("EMAIL_HOST_PASSWORD"),
    use_tls=env.bool("EMAIL_USE_TLS"),
)
EMAIL_HOST = _email["EMAIL_HOST"]
EMAIL_PORT = _email["EMAIL_PORT"]
EMAIL_HOST_USER = _email["EMAIL_HOST_USER"]
EMAIL_HOST_PASSWORD = _email["EMAIL_HOST_PASSWORD"]
EMAIL_USE_TLS = _email["EMAIL_USE_TLS"]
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
SESSION_COOKIE_SECURE = env.bool("SESSION_COOKIE_SECURE")
CSRF_COOKIE_SECURE = env.bool("CSRF_COOKIE_SECURE")
if env.bool("USE_PROXY_SSL_HEADER"):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_REDIRECT_EXEMPT = [r"^health/$"]
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"  # RNF-05
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"


def build_csp_policy(vite_dev_origin: str | None) -> dict[str, list[str]]:
    """Build the Content-Security-Policy directives (RNF-05, D-18).

    The production policy is strict: same-origin only, no inline script or
    style. With the Vite dev server (``DEBUG`` and ``VITE_DEV_MODE``) it also
    allows the dev server origin and its websocket, plus the per-request nonce
    that signs the React Refresh preamble and the ``<style>`` tags Vite
    injects. ``'unsafe-inline'`` is never added.

    Args:
        vite_dev_origin: Vite dev server URL, or None outside development.

    Returns:
        The directives, each with its list of sources.
    """
    policy: dict[str, list[str]] = {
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
    if vite_dev_origin is None:
        return policy
    origin = vite_dev_origin.rstrip("/")
    socket = re.sub(r"^http", "ws", origin)
    policy["script-src"] += [origin, CSP.NONCE]
    policy["style-src"] += [origin, CSP.NONCE]
    policy["img-src"].append(origin)
    policy["font-src"].append(origin)
    policy["connect-src"] += [origin, socket]
    return policy


CSP_POLICY = build_csp_policy(VITE_DEV_SERVER_URL if DEBUG and VITE_DEV_MODE else None)
CSP_POLICY_ENFORCED = {**CSP_POLICY, "upgrade-insecure-requests": True}
CSP_MODE = env.str("CSP_MODE")
if CSP_MODE == "report_only":
    SECURE_CSP_REPORT_ONLY = CSP_POLICY
elif CSP_MODE == "enforce":
    SECURE_CSP = CSP_POLICY_ENFORCED

CSRF_COOKIE_HTTPONLY = False
SESSION_COOKIE_AGE = 8 * 60 * 60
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
