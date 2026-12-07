# EngendrarSystem

Site institucional e de captação de clientes da Engendrar Soluções Mecânicas —
Django 6.1 + PostgreSQL 18 (back-end e Admin) + SPA React (front-end, a partir da
Sprint 1). Especificação completa em [`PRD.md`](PRD.md).

**Estado atual: Sprint 0 (setup do projeto) concluída.** O back-end sobe em
Docker Compose com PostgreSQL 18, health check com verificação de banco, migrações
sob advisory lock e suíte de testes verde.

## Requisitos

- Python 3.15 (desenvolvimento local no host)
- Docker + Docker Compose v2+ (`docker compose`)
- Git

## Estrutura

```text
core/      # projeto Django: settings (django-environ), urls, wsgi/asgi
base/      # infraestrutura compartilhada: TimeStampedModel, wait_for_db, migrate_locked
pages/     # views públicas: /health/ (shell da SPA chega na Sprint 1)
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

## Comandos úteis

| Comando | Descrição |
|---|---|
| `docker compose up --build` | Sobe app (runserver) + db (postgres:18-alpine) |
| `docker compose exec app python manage.py <cmd>` | Comandos de gestão no container |
| `.venv/bin/python manage.py test` | Suíte de testes (requer `db` no ar; RNF-11) |
| `.venv/bin/coverage run manage.py test && .venv/bin/coverage report --fail-under=90` | Cobertura (meta ≥ 90%) |
| `.venv/bin/ruff check . && .venv/bin/ruff format --check .` | Lint e formatação (RNF-16) |
| `python manage.py makemigrations --check --dry-run` | Nenhuma migração pendente (RNF-10) |

O banco de desenvolvimento também é publicado em `127.0.0.1:5432`
(para uso pelo venv do host); em produção nenhuma porta do banco é publicada.

## Testes

Cada regra de negócio tem ao menos um teste automatizado (RNF-11). Na Sprint 0:

- **Settings** (RNF-12, RNF-13, RNF-06): localização pt-BR/America/Sao_Paulo/USE_TZ,
  falha rápida de produção sem `SECRET_KEY`/`DATABASE_URL`/`ALLOWED_HOSTS`,
  validação de `ADMIN_URL`, cache `DatabaseCache`.
- **Modelos** (RNF-10): todo modelo de negócio concreto precisa herdar
  `created_at`/`updated_at` de `base.TimeStampedModel`.
- **Comandos** (RNF-14): `wait_for_db` (espera/timeout) e `migrate_locked`
  (advisory lock).
- **Health** (RNF-14): `GET /health/` → 200 com banco; 503 sem banco.

## CI

`.github/workflows/ci.yml` roda a cada push/PR:

1. `ruff check` + `ruff format --check`
2. `makemigrations --check` (sem migrações pendentes)
3. Suíte Django com serviço PostgreSQL 18 + cobertura ≥ 90% (DEBUG=False, RNF-13)
4. Gitleaks (varredura de segredos)
5. `pip-audit` (vulnerabilidades)

## Documentação do PRD

- [`PRD.md`](PRD.md) — requisitos, arquitetura, sprints e plano de deploy
- [`docs/politica-de-privacidade.md`](docs/politica-de-privacidade.md) — rascunho v1.0 (publicação condicionada a DP-08)

## Roadmap

Sprints detalhadas na seção 11 do PRD: S1 fundação do front-end · S2 home e SEO ·
S3 projetos (back-end/Admin) · S4 projetos 3D · S5 contato/WhatsApp ·
S6 "Seja um cliente" · S7 endurecimento · S8 infraestrutura · S9 go-live.
