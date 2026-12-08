# EngendrarSystem

Site institucional e de captação de clientes da Engendrar Soluções Mecânicas —
Django 6.1 + PostgreSQL 18 (back-end e Admin) + SPA React (front-end, a partir da
Sprint 1). Especificação completa em [`PRD.md`](PRD.md).

**Estado atual: Sprint 4 (front-end 3D de projetos) concluída.** O back-end sobe em
Docker Compose com PostgreSQL 18, o shell da SPA é renderizado pelo Django com
SEO por rota, a home tem as 7 seções com serviços vindos de `/api/services/`
(com fallback estático), sitemap/robots/JSON-LD publicados, os 6 projetos do
portfólio estão persistidos/importáveis via Admin, e `/projetos` lista os
cards com preview 3D lazy (Three.js + Draco self-hosted, concorrência 2) e
modal técnico com abas Imagens/Modelo 3D. Linha de base de performance em
`docs/PERFORMANCE_VALIDATION_REPORT.md`.

## Requisitos

- Python 3.15 (desenvolvimento local no host)
- Node.js 26 (front-end)
- Docker + Docker Compose v2+ (`docker compose`)
- Git

## Estrutura

```text
core/        # projeto Django: settings (django-environ), urls, wsgi/asgi
base/        # infraestrutura compartilhada: TimeStampedModel, wait_for_db, migrate_locked
pages/       # shell da SPA (spa.html), SEO por rota, sitemap, robots, /health/, template tag do Vite
projects/    # Project/ProjectImage, validadores (imagem/GLB), Admin, /api/projects/, importação do portfólio
leads/       # Service (seed por migração), /api/services/ (formulário de leads na S6)
frontend/    # SPA React (Vite 8, React 19, TypeScript, Tailwind 4, Vitest, Playwright)
             # features/viewer (porte 3D do portfólio) + features/projects (cards/modal)
scripts/     # scripts de operação (medição Lighthouse, deploy/backup na S8)
```

## Setup local

1. **Variáveis de ambiente** (RNF-13):

   ```bash
   cp .env.example .env   # preencha os valores; o .env local já pode existir
   ```

   `.env` nunca é versionado; `.env.example` contém apenas placeholders.
   O `ADMIN_URL` deve ser um caminho não padrão terminado em `/` (ex.: `engendrar-admin/`).

2. **Subir o ambiente com Docker Compose** (app + PostgreSQL 18):

   ```bash
   docker compose up --build
   # app:  http://localhost:8000
   # health: http://localhost:8000/health/  ->  {"status": "ok"}
   ```

   O container `app` executa `entrypoint.sh`: aguarda o banco
   (`wait_for_db`), aplica migrações sob advisory lock do PostgreSQL
   (`migrate_locked`), cria a tabela de cache (`createcachetable`, RNF-07) e roda
   `collectstatic`.

3. **Ambiente Python no host** (para testes e lint sem container):

   ```bash
   python3 -m venv .venv
   .venv/bin/pip install -r requirements-dev.txt
   ```

## Fluxo de front-end (D-02)

O Django renderiza o shell (`templates/pages/spa.html`) com SEO por rota e
carrega o bundle React. Há dois modos, controlados por `VITE_DEV_MODE`:

**Desenvolvimento com HMR** (`.env` com `VITE_DEV_MODE=True`):

```bash
docker compose up -d            # Django em :8000
cd frontend && npm install      # primeira vez
npm run dev                     # Vite em :5173 com HMR
# abra http://localhost:8000     (o shell carrega os scripts do dev server)
```

O dev server do Vite faz proxy de `/api`, `/static`, `/media` e `ADMIN_URL`
para o Django — abra sempre o site em `:8000`, nunca em `:5173`.

**Build production-like** (usado no E2E e como base do deploy):

```bash
cd frontend && npm run build    # gera dist/ + .vite/manifest.json
docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d app
# VITE_DEV_MODE=False: o shell emite os assets com hash servidos por WhiteNoise
# (cache `public, immutable` para nomes com hash — RNF-03)
```

## Comandos úteis

| Comando | Descrição |
|---|---|
| `docker compose up --build` | Sobe app (runserver) + db (postgres:18-alpine) |
| `docker compose exec app python manage.py <cmd>` | Comandos de gestão no container |
| `.venv/bin/python manage.py test` | Suíte Django (requer `db` no ar e, em um clone limpo, `manage.py collectstatic --noinput`; RNF-11) |
| `.venv/bin/coverage run manage.py test && .venv/bin/coverage report --fail-under=90` | Cobertura (meta ≥ 90%) |
| `.venv/bin/ruff check . && .venv/bin/ruff format --check .` | Lint e formatação Python (RNF-16) |
| `python manage.py makemigrations --check --dry-run` | Nenhuma migração pendente (RNF-10) |
| `npm --prefix frontend run lint && npm --prefix frontend run typecheck` | ESLint e tsc (RNF-16) |
| `npm --prefix frontend run test` | Vitest (unidade, RNF-11) |
| `npm --prefix frontend run test:e2e` | Playwright contra o Django em :8000 (RNF-01) |

O banco de desenvolvimento também é publicado em `127.0.0.1:5432`
(para uso pelo venv do host); em produção nenhuma porta do banco é publicada.

## Projetos e Admin

- **Importação do portfólio** (RF-06):

  ```bash
  # pela via do container, apontando a pasta do portfólio:
  docker compose run --rm \
    -v "/Users/leandro/Projetos/PortfólioEngendrar:/portfolio:ro" \
    app python manage.py import_portfolio_projects --source /portfolio
  ```

  Idempotente (chave: slug; imagens por `display_order`), com `--dry-run`
  para listar sem gravar. Projetos importados começam
  `is_published=False`; re-importar **não** reverte publicação nem textos
  alternativos editados no Admin.

- **Superusuário** (Admin em `/engendrar-admin/`, RNF-06):

  ```bash
  docker compose exec app python manage.py createsuperuser
  ```

- **Grupos** (RF-12): migração de dados cria "Conteúdo" (CRUD de
  Project/ProjectImage, view de Service) e "Comercial" (view/change de
  ContactMessage; permissões de Lead chegam na S6). Excluir leads é só
  superusuário.
- **APIs de leitura** (RF-03/RF-04): `GET /api/projects/` (somente
  publicados, ordem por `display_order`, `Cache-Control: public,
  max-age=300`) e `GET /api/projects/{slug}/` (404 JSON para slug
  inexistente/despublicado). Uploads validados por conteúdo: imagens
  (Pillow, ≤ 5 MB, ≤ 4000×4000 px, variante WebP ≤ 1600 px gerada no
  salvamento) e GLB (magic bytes `glTF`, limite `MAX_GLB_UPLOAD_MB`).
  Mídia em `media/projects/{id}/` com nome uuid4.
- **Contato (Sprint 5)** (RF-08/RF-09/RF-11): `GET /api/csrf/` (204 +
  cookie), `POST /api/contact/` (JSON + `X-CSRFToken`, honeypot `website`,
  persistência em `ContactMessage` antes do envio do e-mail, `429` +
  `Retry-After` com `DatabaseCache`, corpo ≤ 16 KiB com 413/415/400) e
  `GET /api/whatsapp/?origem={geral|contato|seja-cliente}` (302 para
  `wa.me`, número só no servidor, `Cache-Control: no-store`, 405/500).
  Notificações por SMTP do Gmail (D-08) com assunto sanitizado, `Reply-To`
  e `transaction.on_commit`; `notified_at` + ação "Reenviar notificação" no
  Admin + comando `resend_pending_notifications` (cron 15 min;
  `docs/env-vars.md`). Página `/contato` com máscara, contador `n / 500`
  (`aria-live`), erros por `aria-describedby` e botão flutuante global de
  WhatsApp (`WhatsAppButton`, RF-01).
- **Seja um cliente (Sprint 6)** (RF-10/RF-11/RF-12/RF-13):
  `POST /api/leads/` (honeypot, CSRF, limite `5/h,20/d`, consentimento
  gravado com versão da política e hash do IP), CNPJ alfanumérico
  (IN RFB 2.229/2024) validado dos dois lados (`base/validators.py` +
  `lib/cnpj.ts`, fixtures `12.ABC.345/01DE-35` e `70.166.313/0001-08`),
  Admin de leads (lista, filtros, busca, dados enviados somente leitura,
  `internal_notes`, `status_changed_at`, ações "Reenviar notificação",
  "Marcar como Em contato" e "Anonimizar dados pessoais"; exclusão só
  superusuário), comando `anonymize_expired_records` (730 d leads /
  365 d contatos), `GET /api/privacy-policy/` (Markdown de `docs/` como
  fonte única, renderizado no servidor) e página `/seja-cliente` com
  máscara de CNPJ, validação espelhada, foco no primeiro erro e rascunho
  em `sessionStorage`.
- **Endurecimento (Sprint 7)** (RNF-03/04/05/06/09/12/15): CSP nativa do
  Django (D-10) em Report-Only com política alvo definida
  (`CSP_POLICY`; `wasm-unsafe-eval` e `blob:` do Draco) e **zero
  violações** validadas por E2E (`securitypolicyviolation`) na home, no
  viewer 3D e nos formulários; HSTS/cookies Secure/SSL redirect via env
  com `check --deploy` **zerado**; `Permissions-Policy` restritiva
  (`base/middleware.py`); `pip-audit` e `npm audit --omit=dev` limpos;
  axe-core com 0 violações serious/critical em 6 rotas × 2 viewports
  (`docs/ACCESSIBILITY_REPORT.md`); Lighthouse re-medido por rota
  (`docs/PERFORMANCE_VALIDATION_REPORT.md`); pior caso de formulários
  (break-ui) sem quebras; revisão de Admin/pt-BR/LGPD em
  `docs/SECURITY_REVIEW.md`.
- **Infraestrutura (Sprint 8)** (RNF-14/12.1-12.7): `Dockerfile`
  multi-stage (Node 26 builda o Vite → `python:3.15-slim` + Gunicorn
  gthread 2×2 como usuário não root, healthcheck stdlib em `/health/`);
  `docker-stack.yml` (Traefik v3.8 TLS-ALPN + redirect HTTP→HTTPS +
  www→apex + rate limit + limite de corpo 16 KiB em `/api`, app ×2 com
  `start-first`/rollback, nginx de mídia com extensões permitidas e MIME
  `model/gltf-binary`, db sem porta publicada, rede interna sem saída);
  access log JSON do Traefik com retenção de 180 dias
  (`scripts/rotate_access_logs.sh`); `scripts/deploy.sh` (snapshot
  pré-deploy, configs versionadas, espera `/health/`),
  `backup.sh`/`restore.sh` (verificação, retenção 7 local, off-site
  rclone), `crontab.example` (resend 15 min, anonimização diário).
  **Validado em Swarm local:** deploy, rolling update start-first
  (3/2 → 2/2 sem downtime), rollback (~10 s), backup+restauração
  completa (~45 s), `/media` via nginx (GLB 200, `model/gltf-binary`,
  cache imutável), `.env` fora da imagem (RNF-13). Detalhes em
  `docs/deploy.md`, `docs/backup.md`, `docs/runbook.md`.

> **DP-08 (bloqueio de go-live):** a página de privacidade serve o rascunho
> v1.0 com campos `[PREENCHER]`; publicar só após revisão jurídica e
> atualizar `PRIVACY_POLICY_VERSION`.

## Deploy

Fase 1 (Swarm local, validado) e Fase 2 (VPS Hostinger/homologação, após
DP-02/DP-03): instruções completas em `docs/deploy.md`; backup e
restauração em `docs/backup.md`; operação e histórico em
`docs/runbook.md`; variáveis em `docs/env-vars.md`.

## Testes

Cada regra de negócio tem ao menos um teste automatizado (RNF-11).

**Back-end (Django):**

- **Settings** (RNF-12, RNF-13, RNF-06): localização pt-BR/America/Sao_Paulo/USE_TZ,
  falha rápida de produção sem `SECRET_KEY`/`DATABASE_URL`/`ALLOWED_HOSTS`,
  validação de `ADMIN_URL`, cache `DatabaseCache`.
- **Modelos** (RNF-10): todo modelo de negócio concreto precisa herdar
  `created_at`/`updated_at` de `base.TimeStampedModel`.
- **Comandos** (RNF-14): `wait_for_db` (espera/timeout) e `migrate_locked`
  (advisory lock).
- **Health** (RNF-14): `GET /health/` → 200 com banco; 503 sem banco.
- **Shell da SPA** (RF-01, RNF-09): SEO (title, description, canonical,
  Open Graph) por rota no HTML servido pelo Django; rota `/projetos/{slug}`
  com shell; rota desconhecida → HTTP 404 com o shell e `noindex`.
- **Template tag do Vite** (RF-01, D-02): modo dev (HMR) e modo manifest
  (assets com hash + modulepreload).
- **Serviços** (RF-02): `GET /api/services/` com os 6 serviços da tabela 1.2
  (seed idempotente por migração), somente ativos, por `display_order`;
  POST → 405.
- **Projetos** (RF-03/RF-04/RF-05/RF-06): API de leitura (publicados,
  ordem, 404 com `{"error": ...}`), validadores de imagem (conteúdo via
  Pillow, limites de tamanho/dimensões, variante WebP) e de GLB (magic
  bytes, limite configurável), mídia uuid em `projects/{id}/`,
  `import_portfolio_projects` (idempotente, `--dry-run`, source ausente
  → erro), shell de `/projetos/{slug}` com 404 real (inexistente ou
  despublicado), permissões Admin (anônimo → login; sem permissão → 403).
- **Front-end 3D** (RF-03/RF-04, porte do portfólio): `features/viewer/`
  (scene, controls, lifecycle, model-loader, fallback) portado para
  TypeScript com `import()` dinâmico — Three.js e o decoder Draco
  (self-hosted em `/static/draco/`, sem CDN) saem do carregamento inicial;
  `ProjectPreviewLoader` (IntersectionObserver, `rootMargin` 160 px,
  concorrência 2), DPR limitado (1,25 touch / 1,75 fino), pausa fora da
  viewport e com aba oculta, fallback silencioso por card e descarte
  completo (`dispose`/`forceContextLoss`/remoção de listeners) ao fechar o
  modal ou trocar de aba; `prefers-reduced-motion` ouvido dinamicamente.
  `/projetos/:slug` abre o modal com abas Imagens/Modelo 3D e foco preso.
- **SEO técnico** (RNF-09): `sitemap.xml` com as 6 rotas públicas;
  `robots.txt` bloqueando `ADMIN_URL` e `/api/`; JSON-LD `LocalBusiness`
  (nome, razão social, CNPJ, matriz em Cataguases/MG, `areaServed`,
  e-mail) no shell com slot de nonce CSP; preload do hero por `media` na
  home (mobile ≤ 640 px e desktop).

**Front-end (Vitest + Playwright):**

- `Header`: cinco itens na ordem, `aria-current="page"`, CTA para
  `/seja-cliente`, botão de menu com `aria-controls` (RF-01).
- `MobileNav`: `aria-expanded`, foco no primeiro link, prisão de foco com
  Tab/Shift+Tab, Esc fecha devolvendo o foco, fecha ao navegar (RF-01, RNF-04).
- `Layout`: skip link primeiro focável, `<main>` focável, redirecionamento
  das 8 âncoras legadas do portfólio (RF-01).
- `NotFound`: mensagem e link para `/` (RF-01).
- `About` (home): 7 seções na ordem, CTAs do hero e da chamada final, imagens
  do hero com dimensões explícitas, serviços via API e fallback estático
  (RF-02).
- `loadServices`: sucesso da API, fallback em falha/5xx/corpo inválido (RF-02).
- `ProjectPreviewLoader`: concorrência 2, fila, status por card, pausa/retomada
  e descarte (RF-03).
- `createViewerLoop`: render só na viewport, pausa/retomada, descarte
  completo do canvas/contexto (RF-03/RF-04).
- `loadModel`: texto de progresso, centralização/escala, erro propagado (RF-03).
- `lib/api` (Sprint 5): CSRF via `GET /api/csrf/` (token em cache), envio com
  `X-CSRFToken`, mapeamento de 400/403/413/415/429/500 em mensagens pt-BR e
  `fields` por campo (RF-08).
- `contactValidation`/`Contact` (Sprint 5): máscara `(31) 9 1234-1234`,
  validação espelhada do servidor, contador `n / 500`, foco no primeiro
  campo inválido, botão desabilitado durante o envio, status `role=status`,
  reset após sucesso (RF-08).
- `WhatsAppButton` (Sprint 5): link flutuante global com `origem=geral` e
  número ausente do HTML (RF-01, RF-09).
- Varredura de cores literais fora de `tokens.css` (RNF-02).
- **E2E Playwright** (RNF-01 + DoD): sem overflow horizontal em
  320/360/768/1280/1920 px em todas as rotas públicas; skip link focado
  primeiro e levando a `<main>`; menu móvel com foco preso e Esc; Tab pelo
  cabeçalho desktop (5 itens + CTA).
- **E2E 3D (Sprint 4):** home sem requisições `.glb`/draco/viewer;
  `/projetos` com ≤ 2 GLB simultâneos; modal abre por card e por URL direta,
  troca de aba e fecha descartando o canvas; slug inexistente → 404 (RF-03,
  RF-04, RNF-03).

## CI

`.github/workflows/ci.yml` roda a cada push/PR:

1. `ruff check` + `ruff format --check` (Python)
2. `makemigrations --check` (sem migrações pendentes)
3. Suíte Django com serviço PostgreSQL 18 + cobertura ≥ 90% (DEBUG=False, RNF-13)
4. Front-end: ESLint, `tsc --noEmit`, Vitest, `vite build`
5. Gitleaks (varredura de segredos)
6. `pip-audit` (vulnerabilidades)

## Documentação do PRD

- [`PRD.md`](PRD.md) — requisitos, arquitetura, sprints e plano de deploy
- [`docs/politica-de-privacidade.md`](docs/politica-de-privacidade.md) — rascunho v1.0 (publicação condicionada a DP-08)
- [`docs/adr/`](docs/adr/) — decisões registradas (orientações de design da S1)
- [`docs/PERFORMANCE_VALIDATION_REPORT.md`](docs/PERFORMANCE_VALIDATION_REPORT.md) — linha de base Lighthouse (5 execuções por perfil)

## Performance

Medição de linha de base (laboratório local, 5 execuções por perfil):

```bash
# build production-like no ar (docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d app)
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  scripts/measure_lighthouse_home.sh /tmp/lighthouse-home
```

Metas (RNF-03): Performance ≥ 91 (mediana de 5 execuções) em mobile e desktop;
LCP ≤ 2,5 s mobile; CLS ≤ 0,05; TBT ≤ 150 ms. Resultados e medianas em
`docs/PERFORMANCE_VALIDATION_REPORT.md`.

## Roadmap

Sprints detalhadas na seção 11 do PRD: S1 fundação do front-end · S2 home e SEO ·
S3 projetos (back-end/Admin) · S4 projetos 3D · S5 contato/WhatsApp ·
S6 "Seja um cliente" · S7 endurecimento · S8 infraestrutura · S9 go-live.
