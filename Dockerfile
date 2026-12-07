# Production image (Sprint 8, RNF-14): multi-stage.
# Stage 1 builds the SPA with Node 26; stage 2 is the slim Python runtime
# served by Gunicorn as a non-root user. Secrets never enter the image
# (RNF-13): .env is excluded via .dockerignore and the runtime env comes
# from the Swarm/compose environment.
FROM node:26-alpine AS frontend-build

WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
# Vite build reads VITE_* at build time; production uses the Django shell
# manifest mode (VITE_DEV_MODE only affects the Django templates, not Vite).
RUN npm run build

FROM python:3.15-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
COPY --from=frontend-build /app/frontend/dist /app/frontend/dist

# Non-root user (RNF-05): owns only the writable runtime dirs.
RUN addgroup --system engendrar \
    && adduser --system --ingroup engendrar engendrar \
    && mkdir -p /app/media /app/staticfiles \
    && chown -R engendrar:engendrar /app/media /app/staticfiles \
    && chmod +x /app/entrypoint.sh

USER engendrar

EXPOSE 8000

# /health/ (RNF-14) without curl: stdlib HTTP check via Python, sending the
# first ALLOWED_HOSTS entry as Host (health probe with Host 127.0.0.1 would
# be rejected by the strict ALLOWED_HOSTS — SCSI lesson).
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD ["python", "-c", "import urllib.request,sys,os; host=os.environ.get('ALLOWED_HOSTS','localhost').split(',')[0]; req=urllib.request.Request('http://127.0.0.1:8000/health/', headers={'Host': host}); sys.exit(0 if urllib.request.urlopen(req, timeout=4).status == 200 else 1)"]

ENTRYPOINT ["/app/entrypoint.sh"]
# Gunicorn (12.2): 2 workers x 2 threads, bounded requests to recycle.
CMD ["gunicorn", "core.wsgi:application", "--bind", "0.0.0.0:8000", \
     "--workers", "2", "--threads", "2", "--worker-class", "gthread", \
     "--max-requests", "1000", "--max-requests-jitter", "100", \
     "--access-logfile", "-", "--error-logfile", "-"]
