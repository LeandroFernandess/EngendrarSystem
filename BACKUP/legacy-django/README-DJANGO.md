# EngendrarSystem

**English** · [Português (Brasil)](README.pt-BR.md)

Corporate and lead-generation website of **Engendrar Soluções Mecânicas**, a
mechanical design and 3D modeling company from Minas Gerais, Brazil. A Django back
end serves the API and the HTML shell (with per-route SEO). The public pages are
a React single-page app. The site uses no database: projects and services come
from static catalogs and the forms only send e-mail.

The site's content and interface are in Brazilian Portuguese. The code, comments
and commit messages are in English.

## Features

- **Home page ("Início"):** a hero with a technical-drawing photo as its
  background (responsive AVIF/WebP crops, preloaded by the Django shell), plus
  services, target audience, partnerships, differentials and calls to action.
- **Projects:** a header with an isometric 2.5D scene of a fixing bracket
  that builds itself step by step, explodes into numbered items with their
  parts list and ends on its technical drawing sheet, with the text of each
  step under the intro; a section titled **"Do modelo 3D à fabricação"** with
  the four stages of the mechanical flow (3D modeling, technical detailing,
  fabrication documentation and follow-up/review), and below it the portfolio
  grid with lazy 3D previews
  (Three.js and a self-hosted Draco decoder, at most two models loading at
  once) and a modal with the enlarged model, a technical sheet and an image
  gallery.
- **Become a client (`/seja-cliente`):** a lead form with server-side
  validation mirrored on the client: alphanumeric CNPJ, phone rules, and states
  and cities from the IBGE API through a same-origin proxy with a static
  fallback. It also has a honeypot, CSRF, rate limiting and LGPD consent. The
  lead is not stored: it reaches the team by e-mail, and when the send fails
  the visitor sees the error and can try again. A 2.5D
  scene beside the opening text tells the story in four steps: the client
  gets in touch, sends the technical demand, Engendrar develops the solution
  and the client receives the documented solution. The controls sit above the
  card and the step text fills the text column.
- **Motion:** GSAP drives the button hover (a fill that comes in from the side
  of the cursor and a rolling label, also on the WhatsApp buttons and on the
  controls of the scenes), the header link underline, the animated transition
  between pages and the project modal (opening, closing, tab switch and the
  close button). Everything is off or instant with `prefers-reduced-motion`,
  and the hover only exists with a precise pointer.
- **Contact:** a WhatsApp redirect that keeps the number on the server only and
  the `/api/contact/` API (no page of its own) for embedded messages, with
  sender and subject protected. `/contato` leads to the "Seja um cliente" form.
- **Hardening:** CSP (Report-Only, then enforced), HSTS and secure cookies,
  Permissions-Policy, accessibility checks with axe-core and Lighthouse budgets.

## Tech stack

| Layer | Technology |
| --- | --- |
| Back end | Python 3.15, Django 6.1 (no database), Gunicorn, WhiteNoise |
| Front end | React 19, TypeScript, Vite 8, Tailwind CSS 4, Three.js |
| Tests | Django test runner + coverage, Vitest, Playwright, axe-core |
| Quality | ruff (PEP 8, PEP 257, type hints), Pyright strict, Prettier, ESLint with TSDoc rules, `tsc` |
| Continuous integration | GitHub Actions |

## Repository layout

```text
.
├── .github/workflows/        CI: lint, tests, build, secret scan and dependency audit
├── base/                     shared Django infrastructure: middleware, validators,
│                             rate limiting, JSON parsing and e-mail guards
├── contacts/                 contact e-mail API, WhatsApp redirect, CSRF and notifications
├── core/                     Django project: settings, URLs, WSGI/ASGI
├── demo/                     static snapshot published by the Vercel demo
│   ├── _demo/                captured API payloads
│   ├── _pages/               captured HTML routes
│   ├── api/                  demo serverless functions
│   └── static/               copied build assets
├── docs/                     deployment, environment variables, reports and ADRs
│   ├── adr/                  architecture decision records
│   ├── revisao/              historical policy material (not served)
│   └── screenshots/          visual evidence
├── frontend/                 React/Vite SPA
│   ├── e2e/                  Playwright specs
│   ├── public/               Draco decoder and e-mail brand assets
│   ├── scripts/              demo-function and e-mail-mark builders
│   └── src/
│       ├── app/              routes and global layout
│       ├── components/       UI components
│       │   └── scenes/       2.5D scenes
│       ├── demo/             Vercel demo functions and lead e-mail HTML
│       ├── features/         project previews and the 3D viewer
│       │   ├── projects/
│       │   └── viewer/
│       ├── hooks/            hover motion and route transitions
│       ├── lib/              API client, validation, localities and motion helpers
│       ├── pages/            one component per route
│       ├── styles/           design tokens and stylesheets
│       │   ├── base/
│       │   ├── components/
│       │   ├── layout/
│       │   └── pages/
│       └── tests/            Vitest suites
├── leads/                    services, lead form, IBGE proxy, lead e-mail and privacy API
├── pages/                    SPA shell, SEO, sitemap, robots.txt, /health/ and Vite tag
│   ├── static/pages/hero/    generated hero variants
│   └── templatetags/         template helpers
├── projects/                 static catalog and projects API
│   └── static/projects/      project images and 3D files
├── scripts/                  demo snapshot, hero generation and Lighthouse checks
├── templates/                SPA shell and notification e-mails
│   ├── contacts/
│   ├── emails/
│   ├── leads/
│   └── pages/
├── typings/                  local type stubs
│   └── environ/              django-environ stubs
├── assets/source/            original hero photo (ignored by Git)
├── manage.py
├── PRD.md
├── pyproject.toml
├── README.md
├── README.pt-BR.md
├── requirements.txt
└── requirements-dev.txt
```

## Getting started

### Requirements

- Python 3.15
- Node.js 26, for the front end
- Git

### 1. Environment variables

```bash
cp .env.example .env
```

Fill in the values. `.env` is never committed; `.env.example` holds
placeholders only. Every variable is described in
[`docs/env-vars.md`](docs/env-vars.md).

### E-mail delivery (Resend)

Lead and contact notifications go out through Django's SMTP backend. With
`RESEND_API_KEY` filled in `.env`, the SMTP is the Resend's (`smtp.resend.com`,
port 587, user `resend`); the `EMAIL_HOST*` values are then ignored. Three
things must hold for a real delivery:

- `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`. The `console`
  backend only prints the message to the terminal. The site does not store the
  form, so the e-mail is the only record of a lead.
- `DEFAULT_FROM_EMAIL` on the domain verified at `resend.com/domains`
  (`nao-responda@engendrar.ind.br`); `gmail.com` and similar are refused.
- The server must be restarted after editing `.env`.

```bash
.venv/bin/python manage.py check                # warns on a wrong combination
.venv/bin/python manage.py send_test_email contato.engendrar@gmail.com
```

`send_test_email` prints the backend, the host and the sender, and exits with a
non-zero code and the provider's error on failure. The key and the SMTP
password never appear in the output or the logs. See
[`docs/adr/0006-email-resend.md`](docs/adr/0006-email-resend.md) for the DNS
records and the delivery check.

### 2. Python environment

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
```

### 3. Run the site

```bash
npm --prefix frontend install && npm --prefix frontend run build
.venv/bin/python manage.py collectstatic --noinput
.venv/bin/python manage.py runserver 8000
# site:   http://localhost:8000
# health: http://localhost:8000/health/  ->  {"status": "ok"}
```

`collectstatic` is required with `DEBUG=False`; for local hot reload, set
`VITE_DEV_MODE=True` and use the Vite workflow below instead.

There are no migrations and no database to prepare. The projects come from
`projects/catalog.json` and their files from `projects/static/projects/`.

## Front-end workflow

Django renders the shell (`templates/pages/spa.html`) and loads the React
bundle. `VITE_DEV_MODE` selects between two modes.

**Development with hot reload** (`VITE_DEV_MODE=True` in `.env`):

```bash
.venv/bin/python manage.py runserver 8000   # Django on :8000
npm --prefix frontend install   # first time only
npm --prefix frontend run dev   # Vite on :5173
```

Always open the site on `:8000`. The Vite dev server proxies `/api` and
`/static` to Django.

**Production-like build** (also used by the end-to-end tests):

```bash
npm --prefix frontend run build
.venv/bin/python manage.py collectstatic --noinput
VITE_DEV_MODE=False .venv/bin/python manage.py runserver 8000
```

The shell then emits the hashed assets from the Vite manifest, served by
WhiteNoise with an immutable cache.

## Common commands

| Command | Purpose |
| --- | --- |
| `.venv/bin/python manage.py <command>` | Run a management command |
| `.venv/bin/python manage.py test` | Django test suite (run `manage.py collectstatic --noinput` first on a fresh clone or after changing static files) |
| `.venv/bin/coverage run manage.py test && .venv/bin/coverage report` | Coverage (minimum 90%) |
| `.venv/bin/ruff check . && .venv/bin/ruff format --check .` | Python lint and formatting |
| `npx pyright@1.1.414` | Python type check, strict (same engine as Pylance) |
| `npm --prefix frontend run format:check` | Prettier formatting check (`format` rewrites the files) |
| `npm --prefix frontend run lint` | ESLint, including the TSDoc rules |
| `npm --prefix frontend run typecheck` | TypeScript type check |
| `npm --prefix frontend run test` | Vitest unit tests |
| `npm --prefix frontend run test:e2e` | Playwright against the app on `:8000` (desktop Chromium, desktop WebKit for the select layout, and the two mobile projects) |
| `npm --prefix frontend exec playwright install webkit` | Once: the WebKit browser of the "iPhone 13" project |
| `npm --prefix frontend exec playwright test -- --project "iPhone 13" --project "Pixel 7"` | Only the touch flows (`e2e/mobile.spec.ts`) in WebKit and Chromium with touch and mobile emulation |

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
  on test methods.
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

### Motion and the hero image

Motion uses GSAP (`gsap` and `@gsap/react`, core only, pinned versions). The
rules the code follows:

- Durations and curves come from the `--duration-*` and `--ease-*` tokens
  (`lib/gsapMotion.ts` reads them); colors stay in the CSS, never in
  TypeScript.
- Only `transform`, `opacity` and `clip-path` are animated. Hover colors are
  swapped by layers (`ButtonFace` renders the fill and the rolling label), so
  every `.btn-*` control wraps its label in `ButtonFace`; a test enforces it.
- Effects are registered with `gsap.matchMedia`, only for a precise pointer
  and no reduced-motion request, and they follow a change of either setting.
  Animations created in events go through `contextSafe`.
- Without GSAP active, `<html data-fx>` is unset and plain CSS swaps the
  colors at once.
- The hover color of a button is never the color of the surface it sits on.
  Colored surfaces declare their context (`.on-dark`, `.on-accent`) and each
  variant sets its pair for it (`buttons.css`, `whatsapp.css`); an E2E scan
  fails if a fill equals the background of the button or of its container.
- Round controls (the numbered steps and the modal close button) use
  `DotFace` and `.dot-btn`: a circle grows from the center and the glyph takes
  the hover color. Their wrapper class is enforced like `ButtonFace`.
- Every enabled control shows the pointer cursor and every disabled one
  `not-allowed` (global rule in `styles/base/base.css`); an E2E scan checks
  every route and the open modal.
- No ancestor of a `position: fixed` element may use `backdrop-filter`,
  `filter` or `transform`: it would become the containing block. The header
  glass is a `::before` for that reason (it cut the mobile menu).

### CSP in development

In production the Content-Security-Policy is strict (same origin only, no
inline script or style). With the Vite dev server (`DEBUG=True` and
`VITE_DEV_MODE=True`) the policy also allows the dev server origin, its
websocket and a per-request nonce, so the browser console stays clean while
you develop; `'unsafe-inline'` is never added. `build_csp_policy` in
`core/settings.py` builds it and [ADR-0005](docs/adr/0005-dev-csp.md) explains
it.

The home hero photo is not in the repository (only its variants are). To
change it, point the script at the new original; it writes the AVIF/WebP
crops and `manifest.json` to `pages/static/pages/hero/`, and fails if a
variant is over its weight limit (150 KiB, or 70 KiB for the 720 px mobile
crop):

```bash
.venv/bin/python scripts/build_hero_images.py path/to/original.jpeg
```

## Content

- **Projects:** each project is an entry of `projects/catalog.json` (texts,
  cover, gallery and 3D model, with the width and height of every image), in
  display order. The files live in `projects/static/projects/<slug>/`. To ship
  a change: edit the JSON and the files, run `collectstatic` and deploy. A test
  checks that every file exists, that the sizes match and that the models are
  binary glTF.
- **Services:** the official list lives in `leads/catalog.py`.
- **Leads and contacts:** they reach `NOTIFICATION_RECIPIENTS` (and
  `EMAIL_HOST_USER`, when it is an address) by e-mail, with the client as
  `Reply-To` and the accepted policy version. Nothing is stored on the server.

## HTTP API

| Method and path | Description |
| --- | --- |
| `GET /api/csrf/` | Sets the CSRF cookie for the SPA forms (204) |
| `GET /api/services/` | Official services, in display order |
| `GET /api/projects/` | Projects of the catalog |
| `GET /api/projects/{slug}/` | Project detail with images; 404 for an unknown slug |
| `GET /api/localidades/ufs/` | The 27 states (IBGE, static fallback) |
| `GET /api/localidades/ufs/{UF}/municipios/` | Cities of a state; 503 when IBGE is down |
| `POST /api/leads/` | E-mails a lead to the team (JSON + `X-CSRFToken`, rate limited) |
| `POST /api/contact/` | E-mails a contact message to the team (JSON + `X-CSRFToken`, rate limited) |
| `GET /api/whatsapp/?origem=` | 302 redirect to WhatsApp; the number never reaches the HTML |
| `GET /api/privacy-policy/` | Privacy policy rendered from `docs/politica-de-privacidade.md` |
| `GET /health/` | Health probe (200) |

Write endpoints reject bodies above 16 KiB (413), wrong content types (415)
and requests over the rate limit (429 with `Retry-After`), and answer 503 when
the e-mail could not be sent. Errors use the JSON
shape `{"error": "...", "fields": {...}}`.

## Testing

Every business rule has at least one automated test:

- **Django suite:** settings, the project catalog, API contracts, validators,
  team e-mails and commands.
- **Vitest:** components, validation, the API client, the viewer lifecycle and
  a scan that keeps every color and animation duration in the design tokens.
- **Playwright:** responsiveness from 320 to 1920 px, keyboard navigation,
  axe-core accessibility, zero CSP violations, the lead journey, the hero
  (preload, single downloaded variant, LCP element, text contrast), the 2.5D
  scenes, hover and route transition with and without reduced motion, touch,
  a clean console (no error, warning or CSP violation), the animated project
  modal, the mobile menu box, the clearance of the floating WhatsApp button and
  a lab INP check with the CPU throttled 4x. The timing checks depend on a
  quiet CPU; a full run with `--workers=2` can flake, so isolate the failing
  spec with `cd frontend && npx playwright test <spec> --workers=1`. Playwright
  starts Django from `.venv` on its own; build the front end first with
  `npm --prefix frontend run build`.

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and
pull request:

1. `ruff check`, `ruff format --check` and Pyright (strict).
2. Django: tests with `DEBUG=False`, coverage of at least 90%, and
   `check --deploy`.
3. Front end: Prettier, ESLint, `tsc`, Vitest and `vite build`.
4. Secret scan with gitleaks.
5. Dependency audit with `pip-audit`.

## Deployment

The app is stateless (no database, no uploads): it needs Python, the front-end
build, `collectstatic` and Gunicorn behind HTTPS. The production target is
Hostinger; the app itself remains provider-agnostic.

- [`docs/deploy.md`](docs/deploy.md): what the server needs, and the Vercel demo
- [`docs/env-vars.md`](docs/env-vars.md): environment variables

> **Go-live blocker:** the privacy policy is a v1.1 draft under legal review
> (DP-08) and still has `[PREENCHER]` fields. The demo serves it for visual
> validation only; production publication remains blocked until the review and
> the fields are completed. After any text change, bump
> `PRIVACY_POLICY_VERSION` before publishing.

## Documentation

- [`docs/adr/`](docs/adr/): architecture decision records
- [`docs/ACCESSIBILITY_REPORT.md`](docs/ACCESSIBILITY_REPORT.md): accessibility audit (historical baseline; remeasure before citing)
- [`docs/PERFORMANCE_VALIDATION_REPORT.md`](docs/PERFORMANCE_VALIDATION_REPORT.md): Lighthouse measurements (historical baseline; remeasure before citing)
- [`docs/SECURITY_REVIEW.md`](docs/SECURITY_REVIEW.md): security review and LGPD checklist
