# EngendrarSystem

**English** · [Português (Brasil)](README.pt-BR.md)

Corporate and lead-generation website of **Engendrar Soluções Mecânicas**, a
mechanical design and 3D modeling company from Minas Gerais, Brazil. A Django back
end serves the API, the Admin and the HTML shell (with per-route SEO). The
public pages are a React single-page app.

The site's content and interface are in Brazilian Portuguese. The code, comments
and commit messages are in English.

## Features

- **Home page:** an isometric 2.5D assembly hero that the visitor builds step by
  step, plus services, target audience, partnerships, differentials and calls to
  action.
- **Projects:** a portfolio grid with lazy 3D previews (Three.js and a
  self-hosted Draco decoder, at most two models loading at once) and a modal
  with the enlarged model, a technical sheet and an image gallery.
- **Become a client (`/seja-cliente`):** a lead form with server-side
  validation mirrored on the client: alphanumeric CNPJ, phone rules, and states
  and cities from the IBGE API through a same-origin proxy with a static
  fallback. It also has a honeypot, CSRF, rate limiting and LGPD consent.
- **Contact:** a WhatsApp redirect that keeps the number on the server only,
  and e-mail notifications to the team with automatic re-send.
- **Admin:** project management with gallery and 3D uploads, a lead pipeline
  with read-only submitted data, and LGPD actions (anonymization and retention
  windows).
- **Hardening:** CSP (Report-Only, then enforced), HSTS and secure cookies,
  Permissions-Policy, accessibility checks with axe-core and Lighthouse budgets.

## Tech stack

| Layer | Technology |
| --- | --- |
| Back end | Python 3.15, Django 6.1, PostgreSQL 18, Gunicorn, WhiteNoise |
| Front end | React 19, TypeScript, Vite 8, Tailwind CSS 4, Three.js |
| Tests | Django test runner + coverage, Vitest, Playwright, axe-core |
| Quality | ruff (PEP 8, PEP 257, type hints), Pyright strict, Prettier, ESLint with TSDoc rules, `tsc` |
| Infrastructure | Docker, Docker Swarm, Traefik v3, nginx (media), GitHub Actions |

## Repository layout

```text
core/          Django project: settings (django-environ), URLs, WSGI/ASGI
base/          shared infrastructure: middleware, validators, rate limiting,
               JSON body parsing, entrypoint and retention commands
pages/         SPA shell (per-route SEO), sitemap, robots.txt, /health/, Vite tag
projects/      Project and ProjectImage, upload validators, Admin, projects API,
               portfolio import command
leads/         Service and Lead, lead form, IBGE localities proxy, notifications,
               LGPD services, privacy policy API
contacts/      contact messages, WhatsApp redirect, CSRF bootstrap, notifications
templates/     SPA shell and notification e-mails (e-mail CSS in emails/css/)
frontend/      React SPA
  src/app/         routes and global layout
  src/components/  UI components (hero/ holds the isometric assembly)
  src/features/    3D viewer and the project preview loader
  src/pages/       one component per route
  src/lib/         API client, validation, localities, motion helpers
  src/styles/      every stylesheet (see "Stylesheets" below)
  e2e/             Playwright specs
docs/          deployment, backup, runbook, environment variables, reports, ADRs
infra/         Traefik static configuration and the nginx media server
scripts/       deploy, backup/restore, log rotation, Lighthouse measurement
```

## Getting started

### Requirements

- Docker with Compose v2 (`docker compose`)
- Python 3.15, to run the tests and the linters on the host
- Node.js 26, for the front end
- Git

### 1. Environment variables

```bash
cp .env.example .env
```

Fill in the values. `.env` is never committed; `.env.example` holds
placeholders only. `ADMIN_URL` must be a non-default path ending with `/`
(e.g. `engendrar-admin/`). Every variable is described in
[`docs/env-vars.md`](docs/env-vars.md).

### 2. Run the stack

```bash
docker compose up --build
# site:   http://localhost:8000
# health: http://localhost:8000/health/  ->  {"status": "ok"}
```

On start, the `app` container waits for the database, applies the migrations
under a PostgreSQL advisory lock, creates the cache table and collects the
static files (`entrypoint.sh`).

### 3. Python environment on the host

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
```

The development database is published on `127.0.0.1:5432`, so the host
virtualenv can run the tests against it. Production publishes no database port.

## Front-end workflow

Django renders the shell (`templates/pages/spa.html`) and loads the React
bundle. `VITE_DEV_MODE` selects between two modes.

**Development with hot reload** (`VITE_DEV_MODE=True` in `.env`):

```bash
docker compose up -d            # Django on :8000
npm --prefix frontend install   # first time only
npm --prefix frontend run dev   # Vite on :5173
```

Always open the site on `:8000`. The Vite dev server proxies `/api`,
`/static`, `/media` and the admin path to Django.

**Production-like build** (also used by the end-to-end tests):

```bash
npm --prefix frontend run build
docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d app
```

The shell then emits the hashed assets from the Vite manifest, served by
WhiteNoise with an immutable cache.

## Common commands

| Command | Purpose |
| --- | --- |
| `docker compose exec app python manage.py <command>` | Run a management command in the container |
| `.venv/bin/python manage.py test` | Django test suite (needs the `db` service; on a fresh clone run `manage.py collectstatic --noinput` first) |
| `.venv/bin/coverage run manage.py test && .venv/bin/coverage report` | Coverage (minimum 90%) |
| `.venv/bin/ruff check . && .venv/bin/ruff format --check .` | Python lint and formatting |
| `npx pyright@1.1.414` | Python type check, strict (same engine as Pylance) |
| `.venv/bin/python manage.py makemigrations --check --dry-run` | No pending migrations |
| `npm --prefix frontend run format:check` | Prettier formatting check (`format` rewrites the files) |
| `npm --prefix frontend run lint` | ESLint, including the TSDoc rules |
| `npm --prefix frontend run typecheck` | TypeScript type check |
| `npm --prefix frontend run test` | Vitest unit tests |
| `npm --prefix frontend run test:e2e` | Playwright against the app on `:8000` |

## Code conventions

- **Language:** identifiers, comments, docstrings and commit messages are in
  English. User-facing text is in Brazilian Portuguese.
- **Python:** `ruff` enforces PEP 8 (style, naming, imports at the top in
  order), PEP 257 docstrings in the Google convention and type hints in modern
  syntax (PEP 484, 585 and 604). `ruff format` formats the code at 100 columns.
  Every module, class and function has a docstring whose summary is in the
  imperative mood ("Return the ...", while test methods state the
  behavior they check); multi-line docstrings carry `Args`,
  `Returns` and `Raises` sections that match the code. Type hints are required in application code but not
  on test methods. Generated migrations are excluded from ruff.
- **Type checking:** Pyright runs in strict mode, the same engine and level as
  Pylance, configured in `[tool.pyright]` of `pyproject.toml`. Django types come
  from `django-stubs`; `typings/` holds a local stub for `django-environ`.
- **TypeScript:** Prettier formats the code with its defaults (80 columns), and
  every function, class and method has a TSDoc comment, enforced by
  `eslint-plugin-jsdoc`. Summaries of functions and methods use the third
  person ("Returns the ..."); components and classes are described as nouns.
  Types live in the signatures, so `@param` and `@returns` appear only where
  they add meaning.
- **Stylesheets:** components use semantic class names only (see below); no
  Tailwind utilities or inline styles in the markup.

### Stylesheets

Every style of the SPA lives in `frontend/src/styles/`. Components reference
semantic classes named block\_\_element--modifier, and the rules compose
Tailwind utilities with `@apply` on top of the design tokens. The import order
in `app.css` is the cascade order, from generic to specific:

```text
styles/
  app.css        entry point: imports every file below, in cascade order
  tokens.css     Tailwind and the design tokens (@theme): the only source of colors
  base/          element defaults, focus, global motion and keyframes
  components/    reusable pieces: typography, buttons, forms, cards, modal, hero
  layout/        site frame: shell, header, mobile navigation, footer
  pages/         one file per route
```

Each file opens with a header comment and is split into commented sections.
E-mail templates cannot load external stylesheets, so their CSS lives in
`templates/emails/css/` and is included inside each template's `<style>`
element.

## Content and Admin

- **Superuser:** `docker compose exec app python manage.py createsuperuser`. The
  Admin is served at `ADMIN_URL`.
- **Permission groups:** a data migration creates *Conteúdo* (projects) and
  *Comercial* (leads and contact messages). Only superusers can delete leads.
- **Import the portfolio projects:**

  ```bash
  docker compose run --rm -v "<path-to-portfolio>:/portfolio:ro" \
    app python manage.py import_portfolio_projects --source /portfolio
  ```

  The import is idempotent (keyed by slug), supports `--dry-run`, and leaves
  projects unpublished until they are reviewed in the Admin.
- **Scheduled jobs:** `resend_pending_notifications` runs every 15 minutes,
  `anonymize_expired_records` runs daily, plus daily backups and weekly log
  rotation. See [`scripts/crontab.example`](scripts/crontab.example).

## HTTP API

| Method and path | Description |
| --- | --- |
| `GET /api/csrf/` | Sets the CSRF cookie for the SPA forms (204) |
| `GET /api/services/` | Active services, in display order |
| `GET /api/projects/` | Published projects |
| `GET /api/projects/{slug}/` | Project detail with images; 404 when unpublished |
| `GET /api/localidades/ufs/` | The 27 states (IBGE, static fallback) |
| `GET /api/localidades/ufs/{UF}/municipios/` | Cities of a state; 503 when IBGE is down |
| `POST /api/leads/` | Creates a lead (JSON + `X-CSRFToken`, rate limited) |
| `POST /api/contact/` | Creates a contact message (JSON + `X-CSRFToken`, rate limited) |
| `GET /api/whatsapp/?origem=` | 302 redirect to WhatsApp; the number never reaches the HTML |
| `GET /api/privacy-policy/` | Privacy policy rendered from `docs/politica-de-privacidade.md` |
| `GET /health/` | Database health probe (200 or 503) |

Write endpoints reject bodies above 16 KiB (413), wrong content types (415)
and requests over the rate limit (429 with `Retry-After`). Errors use the JSON
shape `{"error": "...", "fields": {...}}`.

## Testing

Every business rule has at least one automated test:

- **Django suite:** settings, models, API contracts, validators, Admin
  permissions, notifications, commands and LGPD retention.
- **Vitest:** components, validation, the API client, the viewer lifecycle and
  a scan that keeps every color in the design tokens.
- **Playwright:** responsiveness from 320 to 1920 px, keyboard navigation,
  axe-core accessibility, zero CSP violations and the lead journey.

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and
pull request:

1. `ruff check`, `ruff format --check` and Pyright (strict).
2. Django: pending migrations check, tests with PostgreSQL 18 (`DEBUG=False`),
   coverage of at least 90%, and `check --deploy`.
3. Front end: Prettier, ESLint, `tsc`, Vitest and `vite build`.
4. Secret scan with gitleaks.
5. Dependency audit with `pip-audit`.

## Deployment

Production runs on Docker Swarm behind Traefik (TLS, HTTP to HTTPS and www to
apex redirects, rate limiting), with two app replicas and an nginx service for
media. The stack is validated on a local Swarm (phase 1); the VPS rollout
(phase 2) waits for the domain decision.

- [`docs/deploy.md`](docs/deploy.md): deployment steps
- [`docs/backup.md`](docs/backup.md): backup and restore
- [`docs/runbook.md`](docs/runbook.md): operations and validation history
- [`docs/env-vars.md`](docs/env-vars.md): environment variables

> **Go-live blocker:** the privacy policy is a v1.0 draft awaiting legal review
> (DP-08). Publish it, and bump `PRIVACY_POLICY_VERSION`, only after that review.

## Documentation

- [`docs/adr/`](docs/adr/): architecture decision records
- [`docs/ACCESSIBILITY_REPORT.md`](docs/ACCESSIBILITY_REPORT.md): accessibility audit
- [`docs/PERFORMANCE_VALIDATION_REPORT.md`](docs/PERFORMANCE_VALIDATION_REPORT.md): Lighthouse measurements
- [`docs/SECURITY_REVIEW.md`](docs/SECURITY_REVIEW.md): security review and LGPD checklist
