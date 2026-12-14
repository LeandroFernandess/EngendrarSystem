# EngendrarSystem

**English** · [Português (Brasil)](README.pt-BR.md)

Corporate and lead-generation website of **Engendrar Soluções Mecânicas**, a
mechanical design and 3D modeling company from Minas Gerais, Brazil. A Node.js
(Express + TypeScript) server serves the API and the HTML shell (with per-route
SEO). The public pages are
a React single-page app. The site uses no database: projects and services come
from static catalogs and the forms only send e-mail.

The site's content and interface are in Brazilian Portuguese. The code, comments
and commit messages are in English.

## Features

- **Home page ("Início"):** a hero with a technical-drawing photo as its
  background (responsive AVIF/WebP crops, preloaded by the server shell), plus
  services, target audience, partnerships, differentials and calls to action.
- **Projects:** a header with an isometric 2.5D scene of a fixing bracket
  that builds itself step by step, explodes into numbered items with their
  parts list and ends on its technical drawing sheet, beside a fixed
  "Ciclo de vida de um projeto mecânico" in three numbered columns (3D
  modeling, technical detailing and BOM, fabrication documentation); a section titled **"Do modelo 3D à fabricação"** with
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
| Server | Node.js 24, Express 5, TypeScript (no database), EJS shell, Nodemailer |
| Front end | React 19, TypeScript, Vite 8, Tailwind CSS 4, Three.js |
| Tests | Vitest + Supertest (server), Vitest (front end), Playwright, axe-core |
| Quality | Prettier, ESLint with TSDoc rules, `tsc` strict |
| Hosting | Hostinger Node.js Web App (Express preset); Vercel for the demo |
| Continuous integration | GitHub Actions |

The previous Django back end was frozen in `BACKUP/legacy-django/` for
reference only; the runtime never reads it. The folder is kept locally and
ignored by Git: recover it with `git checkout 00fc6fe -- BACKUP`.

## Repository layout

```text
.
├── .github/workflows/        CI: types, lint, tests, build, E2E, secret scan and audit
├── BACKUP/                   local frozen legacy code (ignored by Git, commit 00fc6fe)
│   └── legacy-django/        the former Django back end and its tests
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
├── pages/static/pages/hero/  generated hero variants
├── projects/                 static catalog (catalog.json)
│   └── static/projects/      project images and 3D files
├── scripts/                  Lighthouse checks
├── server/                   Express + TypeScript server
│   ├── emails/               notification e-mail templates and their CSS
│   ├── routes/               API, SEO and shell routes
│   ├── scripts/              mail test and runtime check
│   ├── tests/                Vitest + Supertest suites and Django fixtures
│   ├── validation/           form rules, validators and choice lists
│   ├── views/                SPA shell (spa.ejs)
│   ├── app.ts                middleware order and routes
│   ├── config.ts             environment, fail-fast in production
│   └── index.ts              entry point (listens on PORT)
├── assets/source/            original hero photo (ignored by Git)
├── eslint.config.js
├── package.json              server scripts and dependencies
├── PRD.md                    product requirements (local, ignored by Git)
├── README.md
└── README.pt-BR.md
```

## Getting started

### Requirements

- Node.js 24, the Hostinger and CI runtime (`engines` accepts 22.12 or newer,
  untested)
- Git

### 1. Environment variables

```bash
cp .env.example .env
```

Fill in the values. `.env` is never committed; `.env.example` holds
placeholders only. The server reads `.env` only outside production; on the
Hostinger every value is set in the hPanel. Every variable is described in
[`docs/env-vars.md`](docs/env-vars.md).

### E-mail delivery (Resend)

Lead and contact notifications go out by SMTP (Nodemailer). With
`RESEND_API_KEY` filled, the SMTP is the Resend's (`smtp.resend.com`, port 587,
user `resend`); the `EMAIL_HOST*` values are then ignored. Three things must
hold for a real delivery:

- `EMAIL_BACKEND=smtp`. The `console` backend only prints the message to the
  terminal. The site does not store the form, so the e-mail is the only record
  of a lead.
- `DEFAULT_FROM_EMAIL` on the domain verified at `resend.com/domains`
  (`nao-responda@engendrar.ind.br`); `gmail.com` and similar are refused.
- The server must be restarted after a change.

```bash
npm run mail:test -- contato.engendrar@gmail.com
```

`mail:test` prints the backend, the host and the sender, and exits with a
non-zero code and the provider's error on failure. The key and the SMTP
password never appear in the output or the logs. At start, the server warns
about a key set with a non-SMTP backend or a free-provider sender. See
[`docs/adr/0006-email-resend.md`](docs/adr/0006-email-resend.md) for the DNS
records and the delivery check.

### 2. Install

```bash
npm ci                       # server
npm --prefix frontend ci     # front end
```

### 3. Run the site

```bash
npm run build                # compiles the server and builds the front end
npm start
# site:   http://localhost:3000
# health: http://localhost:3000/health/  ->  {"status": "ok"}
```

`ALLOWED_HOSTS` in `.env` must include `localhost`. There are no migrations
and no database to prepare. The projects come from `projects/catalog.json` and
their files from `projects/static/projects/`.

## Front-end workflow

The server renders the shell (`server/views/spa.ejs`) and loads the React
bundle. `VITE_DEV_MODE` selects between two modes.

**Development with hot reload** (`VITE_DEV_MODE=true` in `.env`):

```bash
npm run dev                     # Node server on :3000 (tsx watch)
npm --prefix frontend run dev   # Vite on :5173
```

Always open the site on `:3000`. The Vite dev server proxies `/api` and
`/static` to the server (`SERVER_DEV_ORIGIN`).

**Production-like build** (also used by the end-to-end tests):

```bash
npm run build
VITE_DEV_MODE=false npm start
```

The shell then emits the hashed assets from the Vite manifest, served with an
immutable cache.

## Common commands

| Command | Purpose |
| --- | --- |
| `npm run build` | Compiles the server (`tsc`) and builds the front end; never starts the server |
| `npm start` | Runs `dist/server/index.js` on `PORT` |
| `npm run dev` | Server with reload (`tsx watch`) |
| `npm test` | Server suite (Vitest + Supertest, with the Django parity fixtures); run `npm run build` first: the shell and static-file tests read `frontend/dist` |
| `npm run typecheck` | Server type check, tests included |
| `npm run lint` | ESLint on the server, including the TSDoc rules |
| `npm run format:check` | Prettier on the server (`format` rewrites the files) |
| `npm run mail:test -- <address>` | Sends one test e-mail through the configured backend |
| `npm run check:runtime` | Fails if the server references `BACKUP/` or Python |
| `npm --prefix frontend run format:check` | Front-end Prettier check (`format` rewrites the files) |
| `npm --prefix frontend run lint` | Front-end ESLint, including the TSDoc rules |
| `npm --prefix frontend run typecheck` | Front-end TypeScript type check |
| `npm --prefix frontend run test` | Front-end Vitest unit tests |
| `npm run test:e2e` | Playwright against the Node server on `:3000` (desktop Chromium, desktop WebKit for the select layout, and the two mobile projects) |
| `npm --prefix frontend exec playwright install webkit` | Once: the WebKit browser of the "iPhone 13" project |
| `npm --prefix frontend exec playwright test -- --project "iPhone 13" --project "Pixel 7"` | Only the touch flows (`e2e/mobile.spec.ts`) in WebKit and Chromium with touch and mobile emulation |

## Code conventions

- **Language:** identifiers, comments, docstrings and commit messages are in
  English. User-facing text is in Brazilian Portuguese.
- **Server:** TypeScript strict (`module: NodeNext`), ESLint with the TSDoc
  rules and Prettier at 100 columns. Every exported function and class has a
  TSDoc comment. The form rules mirror the former Django forms (messages,
  whitespace and length semantics); the parity tests guard them.
- **Front end:** Prettier formats the code with its defaults (80 columns), and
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
`server/emails/css/` and is included inside each e-mail's `<style>` element.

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
inline script or style). With the Vite dev server (outside production and
`VITE_DEV_MODE=true`) the policy also allows the dev server origin, its
websocket and a per-request nonce, so the browser console stays clean while
you develop; `'unsafe-inline'` is never added. `cspDirectives` in
`server/security.ts` builds it and [ADR-0005](docs/adr/0005-dev-csp.md) explains
it.

The home hero photo is not in the repository (only its variants are). The
AVIF/WebP crops and `manifest.json` live in `pages/static/pages/hero/` (150 KiB
per variant, or 70 KiB for the 720 px mobile crop). Their generator was a
Python script and is frozen in `BACKUP/legacy-django/scripts/` (commit
`00fc6fe`); changing the
photo needs it ported to Node first.

## Content

- **Projects:** each project is an entry of `projects/catalog.json` (texts,
  cover, gallery and 3D model, with the width and height of every image), in
  display order. The files live in `projects/static/projects/<slug>/`. To ship
  a change: edit the JSON and the files and deploy (the server hashes the file
  names at start). A test
  checks that every file exists, that the sizes match and that the models are
  binary glTF.
- **Services:** the official list lives in `server/validation/choices.ts`.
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

- **Server (Vitest + Supertest):** parity with responses and e-mails captured
  from the former Django back end, API contracts, validators, CSRF, rate
  limits, body limits, static files, SEO, security headers, configuration and
  the team e-mails.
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
  starts the Node server on its own (synthetic settings, in-memory e-mail);
  build the front end first with `npm --prefix frontend run build`.

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on Node 24 on every
push and pull request:

1. Server: `tsc`, ESLint, Prettier, `npm run build`, Vitest and a production
   start probed on `/health/`.
2. Front end: Prettier, ESLint, `tsc`, Vitest and `vite build`.
3. Playwright against the Node server (Chromium and WebKit).
4. A runtime check that the server never references `BACKUP/` or Python.
5. Secret scan with gitleaks and `npm audit` of the runtime dependencies.

## Deployment

The app is stateless (no database, no uploads). Production is a Hostinger
Node.js Web App (Express preset, Node 24, build command `build`, entry file
`dist/server/index.js`), with the variables set in the hPanel.

- [`docs/deploy.md`](docs/deploy.md): the Hostinger setup, and the Vercel demo
- [`docs/env-vars.md`](docs/env-vars.md): environment variables
- [`docs/migracao-hostinger-node.md`](docs/migracao-hostinger-node.md): the Django → Node migration plan and its record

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
