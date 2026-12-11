# Deploy (PRD 12.2, RNF-14)

## Pipeline

1. **CI** a cada push/PR (`.github/workflows/ci.yml`): lint, migrações, testes
   com cobertura ≥ 90%, `check --deploy`, auditorias, E2E.
2. **Build** na merge para `main`: `scripts/deploy.sh` constrói a imagem
   multi-stage e faz o `docker stack deploy` com tag do Git SHA
   (`IMAGE_TAG=ghcr.io/<owner>/engendrar-system:<sha>`; para publicar no
   GHCR: `docker push`).
3. **Release manual** na VPS (usuário `deploy`), a partir do diretório
   `/home/deploy/engendrar` (código + `docker-stack.yml` + `infra/`).

## Pré-requisitos do nó (Fase 1 local ou VPS)

```sh
docker swarm init
docker network create -d overlay traefik_public
# configs são criadas idempotentemente pelo deploy.sh (media + traefik)
```

## Fase 1 — Swarm local (validada na Sprint 8)

```sh
docker compose build app && docker tag engendrarsystem-app:latest engendrar-system:local
IMAGE_TAG=engendrar-system:local DOMAIN=engendrar.localhost ENV_FILE=.env \
  scripts/deploy.sh
# Cert autoassinado padrão do Traefik (sem ACME). Verificar:
curl -fsSk --resolve engendrar.localhost:443:127.0.0.1 https://engendrar.localhost/health/
```

## Fase 2 — VPS/homologação

1. `.env` em `/home/deploy/engendrar/.env` (dono `deploy`, `chmod 600`),
   com `ACME_EMAIL=…` e `DOMAIN=<domínio real>` (Let's Encrypt TLS-ALPN).
2. `IMAGE_TAG=ghcr.io/<owner>/engendrar-system:<sha> DOMAIN=<domínio> \
   ENV_FILE=/home/deploy/engendrar/.env scripts/deploy.sh`.
3. Pós-deploy (12.2): `docker stack services engendrar`;
   `curl -fsS https://$DOMAIN/health/`; smoke das rotas; `curl -I` dos
   cabeçalhos (RNF-05).

## O que o deploy.sh faz

- valida `IMAGE_TAG`/`DOMAIN`, carrega o `.env` (permissão 600) para a
  substituição `${VAR}` do stack;
- calcula as `RUNTIME_*` (host do banco → `db`, `SITE_URL`/`ALLOWED_HOSTS`/
  `CSRF_TRUSTED_ORIGINS` de https://DOMAIN) e as injeta no serviço `app`
  (os.environ prevalece sobre o `.env` montado — django-environ);
- cria idempotentemente o Swarm, a rede `traefik_public` e as configs
  (nginx de mídia + Traefik estático, com ACME quando `ACME_EMAIL` setado);
- snapshot pré-deploy do banco (12.7) em `BACKUP_DIR`;
- `docker stack deploy -c docker-stack.yml --prune engendrar` com
  `update_config: start-first, failure_action: rollback`;
- espera `/health/` (60 × 5 s) e falha se não passar.

## Segredos (12.4)

O `.env` nunca entra na imagem (`.dockerignore`; verificado com
`docker run --rm <imagem> ls -a /app` — RNF-13). O serviço `app` monta o
arquivo do host read-only e o `db` recebe só `POSTGRES_*` (substituição no
deploy). Rotação de segredos: ver `docs/runbook.md`.

## Rollback (12.7)

```sh
docker service rollback engendrar_app   # volta ao spec anterior (~10 s medidos)
# ou
IMAGE_TAG=engendrar-system:<sha-anterior> scripts/deploy.sh
```

Falha no deploy: o Swarm reverte sozinho quando o healthcheck falha
durante o update (`failure_action: rollback`).

## Demonstração pública (Vercel)

Link para mostrar a interface sem o backend: `https://engendrar-demo.vercel.app`.
Não é o deploy de produção (esse é o Swarm da VPS, acima): é um retrato
estático do site local, na pasta `demo/`, que o projeto `engendrar-demo` da
Vercel usa como **Root Directory** e publica a cada push em `main`.

Fluxo de atualização:

1. Subir a stack local no build de produção:
   `docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d app`
   e gerar o front: `cd frontend && npm run build`.
2. Gerar o retrato: `python scripts/build_demo_snapshot.py --origin
   https://engendrar-demo.vercel.app` (cria `demo/`: HTML de cada rota, JSON da
   API, mídia dos projetos publicados, arquivos do build atual e três funções).
3. `git add demo scripts && git commit && git push`. A Vercel publica sozinha.

O que a demo não faz: o formulário de `/seja-cliente` não grava nem envia nada
(a resposta diz isso), o Admin não existe e todas as páginas têm `noindex`.
O retrato mostra o conteúdo do banco local no momento da geração; se o front
mudar e `demo/` não for regenerado, a demo fica desatualizada.
A pasta `demo/` não entra na imagem Docker (`.dockerignore`).
