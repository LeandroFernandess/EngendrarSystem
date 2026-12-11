# EngendrarSystem

[English](README.md) · **Português (Brasil)**

Site institucional e de captação de clientes da **Engendrar Soluções
Mecânicas**, empresa de projeto mecânico e modelagem 3D de Minas Gerais. Um
back-end Django serve a API, o Admin e o shell HTML (com SEO por rota). As
páginas públicas são uma SPA em React.

O conteúdo e a interface do site são em português. Código, comentários e
mensagens de commit são em inglês.

## Funcionalidades

- **Início:** hero com a foto de um desenho técnico ao fundo (recortes AVIF/WebP
  responsivos, pré-carregados pelo shell do Django), além de serviços, público
  atendido, parcerias, diferenciais e chamadas para ação.
- **Projetos:** uma montagem isométrica 2.5D no cabeçalho da página, que o
  visitante monta etapa por etapa, a grade do portfólio com prévias 3D sob
  demanda (Three.js e decoder Draco próprio, no máximo dois modelos carregando
  ao mesmo tempo) e um modal com o modelo ampliado, a ficha técnica e a galeria
  de imagens.
- **Seja um cliente (`/seja-cliente`):** formulário de lead com validação no
  servidor espelhada no navegador: CNPJ alfanumérico, regras de telefone, e UF
  e cidade pela API do IBGE, via proxy na mesma origem e com lista estática de
  reserva. Também tem honeypot, CSRF, limite de requisições e consentimento
  LGPD. Uma cena 2.5D ao lado do texto de abertura conta a história em quatro
  etapas: um cliente com um problema no processo conhece a Engendrar, conversa
  com a equipe e tem o problema resolvido. Os controles ficam acima do card e o
  texto da etapa preenche a coluna do texto.
- **Movimento:** o GSAP cuida do hover dos botões (um preenchimento que entra
  pelo lado do cursor e um rótulo que rola, também nos botões de WhatsApp e nos
  controles das cenas), do sublinhado dos links do cabeçalho, da transição
  animada entre as páginas e do modal de projeto (abertura, fechamento, troca de
  aba e botão de fechar). Tudo fica desligado ou instantâneo com
  `prefers-reduced-motion`, e o hover só existe com ponteiro preciso.
- **Contato:** redirecionamento para o WhatsApp que mantém o número só no
  servidor, e notificações por e-mail para a equipe com reenvio automático.
- **Admin:** gestão de projetos com galeria e upload de modelos 3D, funil de
  leads com os dados enviados somente leitura, e ações LGPD (anonimização e
  prazos de retenção).
- **Endurecimento:** CSP (Report-Only, depois bloqueante), HSTS e cookies
  seguros, Permissions-Policy, verificações de acessibilidade com axe-core e
  orçamentos do Lighthouse.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Back-end | Python 3.15, Django 6.1, PostgreSQL 18, Gunicorn, WhiteNoise |
| Front-end | React 19, TypeScript, Vite 8, Tailwind CSS 4, Three.js |
| Testes | Test runner do Django + coverage, Vitest, Playwright, axe-core |
| Qualidade | ruff (PEP 8, PEP 257, anotações de tipo), Pyright strict, Prettier, ESLint com regras TSDoc, `tsc` |
| Infraestrutura | Docker, Docker Swarm, Traefik v3, nginx (mídia), GitHub Actions |

## Estrutura do repositório

```text
core/          projeto Django: settings (django-environ), URLs, WSGI/ASGI
base/          infraestrutura compartilhada: middleware, validadores, limite de
               requisições, leitura de JSON, comandos de entrypoint e retenção
pages/         shell da SPA (SEO por rota), sitemap, robots.txt, /health/, tag do Vite
projects/      Project e ProjectImage, validadores de upload, Admin, API de
               projetos, comando de importação do portfólio
leads/         Service e Lead, formulário de lead, proxy de localidades do IBGE,
               notificações, serviços LGPD, API da política de privacidade
contacts/      mensagens de contato, redirecionamento do WhatsApp, CSRF, notificações
templates/     shell da SPA e e-mails de notificação (CSS dos e-mails em emails/css/)
frontend/      SPA React
  src/app/         rotas e layout global
  src/components/  componentes de interface (scenes/ guarda as cenas 2.5D)
  src/hooks/       movimento do hover e a transição animada entre rotas
  src/features/    visualizador 3D e carregador das prévias dos projetos
  src/pages/       um componente por rota
  src/lib/         cliente da API, validação, localidades, utilitários de movimento
  src/styles/      todas as folhas de estilo (ver "Folhas de estilo" abaixo)
  e2e/             testes Playwright
docs/          deploy, backup, runbook, variáveis de ambiente, relatórios, ADRs
infra/         configuração estática do Traefik e servidor nginx de mídia
scripts/       deploy, backup/restauração, rotação de logs, medição Lighthouse
```

## Primeiros passos

### Requisitos

- Docker com Compose v2 (`docker compose`)
- Python 3.15, para rodar testes e linters no host
- Node.js 26, para o front-end
- Git

### 1. Variáveis de ambiente

```bash
cp .env.example .env
```

Preencha os valores. O `.env` nunca é versionado; o `.env.example` tem só
valores de exemplo. `ADMIN_URL` deve ser um caminho não padrão terminado em
`/` (ex.: `engendrar-admin/`). Todas as variáveis estão descritas em
[`docs/env-vars.md`](docs/env-vars.md).

### E-mail (Resend)

As notificações de lead e de contato saem pelo backend SMTP do Django. Com
`RESEND_API_KEY` preenchida no `.env`, o SMTP é o da Resend (`smtp.resend.com`,
porta 587, usuário `resend`) e os `EMAIL_HOST*` são ignorados. Para a entrega
real, três coisas precisam valer:

- `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`. O backend
  `console` só imprime a mensagem: o lead fica pendente (`notified_at` vazio) e
  o `resend_pending_notifications` o entrega quando o SMTP estiver ligado.
- `DEFAULT_FROM_EMAIL` no domínio verificado em `resend.com/domains`
  (`nao-responda@engendrar.ind.br`); `gmail.com` e afins são recusados.
- O container precisa ser recriado depois de editar o `.env`:
  `docker compose up -d --force-recreate app`.

```bash
docker compose exec app python manage.py check                # avisa de combinação errada
docker compose exec app python manage.py send_test_email contato.engendrar@gmail.com
docker compose exec app python manage.py resend_pending_notifications
```

O `send_test_email` mostra o backend, o host e o remetente e, em falha, sai com
código diferente de zero e o erro do provedor. A chave e a senha SMTP nunca
aparecem na saída nem nos logs. Os registros DNS e a verificação da entrega
estão em [`docs/adr/0006-email-resend.md`](docs/adr/0006-email-resend.md).

### 2. Subir o ambiente

```bash
docker compose up --build
# site:   http://localhost:8000
# health: http://localhost:8000/health/  ->  {"status": "ok"}
```

Ao iniciar, o container `app` espera o banco, aplica as migrações sob um
advisory lock do PostgreSQL, cria a tabela de cache e coleta os arquivos
estáticos (`entrypoint.sh`).

### 3. Ambiente Python no host

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
```

O banco de desenvolvimento é publicado em `127.0.0.1:5432` para que o
virtualenv do host rode os testes contra ele. Em produção, nenhuma porta do
banco é publicada.

## Fluxo do front-end

O Django renderiza o shell (`templates/pages/spa.html`) e carrega o bundle
React. `VITE_DEV_MODE` escolhe entre dois modos.

**Desenvolvimento com recarga automática** (`VITE_DEV_MODE=True` no `.env`):

```bash
docker compose up -d            # Django em :8000
npm --prefix frontend install   # só na primeira vez
npm --prefix frontend run dev   # Vite em :5173
```

Abra sempre o site em `:8000`. O servidor do Vite repassa `/api`, `/static`,
`/media` e o caminho do Admin para o Django.

**Build igual ao de produção** (também usado nos testes ponta a ponta):

```bash
npm --prefix frontend run build
docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d app
```

O shell passa a emitir os assets com hash do manifesto do Vite, servidos pelo
WhiteNoise com cache imutável.

## Comandos úteis

| Comando | Finalidade |
| --- | --- |
| `docker compose exec app python manage.py <comando>` | Roda um comando de gestão no container |
| `.venv/bin/python manage.py test` | Suíte Django (precisa do serviço `db`; num clone novo, rode antes `manage.py collectstatic --noinput`) |
| `.venv/bin/coverage run manage.py test && .venv/bin/coverage report` | Cobertura (mínimo de 90%) |
| `.venv/bin/ruff check . && .venv/bin/ruff format --check .` | Lint e formatação do Python |
| `npx pyright@1.1.414` | Verificação de tipos do Python, modo strict (o mesmo motor do Pylance) |
| `.venv/bin/python manage.py makemigrations --check --dry-run` | Nenhuma migração pendente |
| `npm --prefix frontend run format:check` | Verificação de formatação do Prettier (`format` reescreve os arquivos) |
| `npm --prefix frontend run lint` | ESLint, incluindo as regras TSDoc |
| `npm --prefix frontend run typecheck` | Verificação de tipos do TypeScript |
| `npm --prefix frontend run test` | Testes unitários com Vitest |
| `npm --prefix frontend run test:e2e` | Playwright contra o app em `:8000` (Chromium desktop mais os dois projetos móveis) |
| `npm --prefix frontend exec playwright install webkit` | Uma vez: o navegador WebKit do projeto "iPhone 13" |
| `npm --prefix frontend exec playwright test -- --project "iPhone 13" --project "Pixel 7"` | Só os fluxos de toque (`e2e/mobile.spec.ts`) em WebKit e Chromium com emulação de toque e de celular |

## Convenções de código

- **Idioma:** identificadores, comentários, docstrings e mensagens de commit em
  inglês. Textos exibidos ao usuário em português.
- **Python:** o `ruff` exige a PEP 8 (estilo, nomes, imports no topo e em
  ordem), docstrings da PEP 257 no padrão Google e anotações de tipo na sintaxe
  atual (PEPs 484, 585 e 604). O `ruff format` formata o código em 100 colunas.
  Todo módulo, classe e função tem docstring com o resumo no imperativo
  ("Return the ...", enquanto os métodos de teste descrevem o comportamento
  verificado); docstrings de várias linhas trazem as seções `Args`,
  `Returns` e `Raises` de acordo com o código. As anotações de tipo valem para o código da aplicação,
  mas não para os métodos de teste. Migrações geradas ficam fora do ruff.
- **Verificação de tipos:** o Pyright roda em modo strict, o mesmo motor e nível
  do Pylance, configurado em `[tool.pyright]` no `pyproject.toml`. Os tipos do
  Django vêm do `django-stubs`; `typings/` guarda um stub local do `django-environ`.
- **TypeScript:** o Prettier formata o código com o padrão dele (80 colunas), e
  toda função, classe e método tem comentário TSDoc, exigido pelo
  `eslint-plugin-jsdoc`. Resumos de funções e métodos ficam na terceira pessoa
  ("Returns the ..."); componentes e classes são descritos como substantivos.
  Os tipos ficam nas assinaturas, então `@param` e `@returns` aparecem só
  quando acrescentam algo.
- **Folhas de estilo:** os componentes usam apenas classes semânticas (ver
  abaixo), sem utilitários do Tailwind nem estilos inline na marcação.

### Movimento e a imagem do hero

O movimento usa o GSAP (`gsap` e `@gsap/react`, só o núcleo, versões fixadas).
As regras que o código segue:

- Durações e curvas vêm dos tokens `--duration-*` e `--ease-*` (o
  `lib/gsapMotion.ts` os lê); as cores ficam no CSS, nunca no TypeScript.
- Só `transform`, `opacity` e `clip-path` são animados. As cores do hover são
  trocadas por camadas (o `ButtonFace` renderiza o preenchimento e o rótulo
  rolante), então todo controle `.btn-*` envolve o rótulo em `ButtonFace`; um
  teste garante isso.
- Os efeitos são registrados com `gsap.matchMedia`, só para ponteiro preciso e
  sem pedido de movimento reduzido, e acompanham a mudança de qualquer um dos
  dois. Animações criadas em eventos passam pelo `contextSafe`.
- Sem o GSAP ativo, o `<html data-fx>` fica sem valor e o CSS puro troca as
  cores na hora.
- A cor do hover de um botão nunca é a cor da superfície onde ele está. As
  superfícies coloridas declaram o contexto (`.on-dark`, `.on-accent`) e cada
  variante define o seu par (`buttons.css`, `whatsapp.css`); uma varredura E2E
  falha se um preenchimento for igual ao fundo do botão ou do contêiner.
- Os controles redondos (os passos numerados e o botão de fechar do modal) usam
  `DotFace` e `.dot-btn`: um círculo cresce do centro e o glifo troca de cor. A
  classe e o componente são verificados como no `ButtonFace`.
- Todo controle habilitado mostra o cursor de clique e todo desabilitado
  `not-allowed` (regra global em `styles/base/base.css`); uma varredura E2E
  confere cada rota e o modal aberto.
- Nenhum ancestral de um elemento `position: fixed` pode usar `backdrop-filter`,
  `filter` ou `transform`: ele viraria o bloco de contenção. O vidro do
  cabeçalho é um `::before` por isso (o menu mobile aparecia cortado).

### CSP em desenvolvimento

Em produção a Content-Security-Policy é estrita (só a mesma origem, sem script
nem estilo inline). Com o servidor do Vite (`DEBUG=True` e `VITE_DEV_MODE=True`)
a política também aceita a origem do servidor, o websocket e um nonce por
requisição, e o console do navegador fica limpo enquanto você desenvolve;
`'unsafe-inline'` nunca entra. Quem monta a política é `build_csp_policy`, em
`core/settings.py`, e o [ADR-0005](docs/adr/0005-dev-csp.md) explica a decisão.

A foto do hero da home não está no repositório (só as variantes). Para trocá-la,
aponte o script para o novo original; ele grava os recortes AVIF/WebP e o
`manifest.json` em `pages/static/pages/hero/` e falha se alguma variante passar
do limite de peso (150 KiB, ou 70 KiB no recorte mobile de 720 px):

```bash
.venv/bin/python scripts/build_hero_images.py caminho/do/original.jpeg
```

### Folhas de estilo

Todo estilo da SPA fica em `frontend/src/styles/`. Os componentes usam classes
semânticas no padrão bloco\_\_elemento--modificador, e as regras compõem
utilitários do Tailwind com `@apply` sobre os tokens de design. A ordem dos
imports em `app.css` é a ordem da cascata, do genérico ao específico:

```text
styles/
  app.css        ponto de entrada: importa os arquivos abaixo, na ordem da cascata
  tokens.css     Tailwind e os tokens de design (@theme): a única fonte de cores
  base/          padrões dos elementos, foco, movimento global e keyframes
  components/    peças reutilizáveis: tipografia, botões, formulários, cards, modal, hero
  layout/        moldura do site: shell, cabeçalho, navegação móvel, rodapé
  pages/         um arquivo por rota
```

Cada arquivo abre com um comentário de cabeçalho e é dividido em seções
comentadas. Os templates de e-mail não carregam folhas externas, então o CSS
deles fica em `templates/emails/css/` e é incluído no `<style>` de cada
template.

## Conteúdo e Admin

- **Superusuário:** `docker compose exec app python manage.py createsuperuser`.
  O Admin fica em `ADMIN_URL`.
- **Grupos de permissão:** uma migração de dados cria *Conteúdo* (projetos) e
  *Comercial* (leads e mensagens de contato). Só superusuários excluem leads.
- **Importar os projetos do portfólio:**

  ```bash
  docker compose run --rm -v "<caminho-do-portfolio>:/portfolio:ro" \
    app python manage.py import_portfolio_projects --source /portfolio
  ```

  A importação é idempotente (chave: slug), aceita `--dry-run` e deixa os
  projetos despublicados até a revisão no Admin.
- **Tarefas agendadas:** `resend_pending_notifications` roda a cada 15 minutos,
  `anonymize_expired_records` roda diariamente, além dos backups diários e da
  rotação semanal de logs. Veja [`scripts/crontab.example`](scripts/crontab.example).

## API HTTP

| Método e caminho | Descrição |
| --- | --- |
| `GET /api/csrf/` | Define o cookie CSRF para os formulários da SPA (204) |
| `GET /api/services/` | Serviços ativos, na ordem de exibição |
| `GET /api/projects/` | Projetos publicados |
| `GET /api/projects/{slug}/` | Detalhe do projeto com imagens; 404 se despublicado |
| `GET /api/localidades/ufs/` | As 27 UFs (IBGE, com lista estática de reserva) |
| `GET /api/localidades/ufs/{UF}/municipios/` | Cidades de uma UF; 503 se o IBGE estiver fora |
| `POST /api/leads/` | Cria um lead (JSON + `X-CSRFToken`, com limite de requisições) |
| `POST /api/contact/` | Cria uma mensagem de contato (JSON + `X-CSRFToken`, com limite) |
| `GET /api/whatsapp/?origem=` | Redireciona (302) para o WhatsApp; o número nunca chega ao HTML |
| `GET /api/privacy-policy/` | Política de privacidade renderizada de `docs/politica-de-privacidade.md` |
| `GET /health/` | Verificação de saúde com o banco (200 ou 503) |

Os endpoints de escrita recusam corpos acima de 16 KiB (413), tipos de
conteúdo errados (415) e requisições acima do limite (429 com `Retry-After`).
Os erros seguem o formato JSON `{"error": "...", "fields": {...}}`.

## Testes

Toda regra de negócio tem ao menos um teste automatizado:

- **Suíte Django:** settings, modelos, contratos da API, validadores,
  permissões do Admin, notificações, comandos e retenção LGPD.
- **Vitest:** componentes, validação, cliente da API, ciclo de vida do
  visualizador e uma varredura que mantém todas as cores nos tokens de design.
- **Playwright:** responsividade de 320 a 1920 px, navegação por teclado,
  acessibilidade com axe-core, zero violações de CSP, a jornada do lead, o hero
  (preload, variante única baixada, elemento LCP, contraste do texto), as cenas
  2.5D, hover e transição de rota com e sem movimento reduzido, toque, console
  limpo (sem erro, aviso nem violação de CSP), o modal de projeto animado, a
  caixa do menu mobile, a folga do botão flutuante de WhatsApp e uma checagem de
  INP de laboratório com a CPU 4x mais lenta. As checagens de tempo dependem
  de uma CPU livre: se alguma oscilar, rode `npx playwright test --workers=2`.

## Integração contínua

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda a cada push e pull
request:

1. `ruff check`, `ruff format --check` e Pyright (strict).
2. Django: verificação de migrações pendentes, testes com PostgreSQL 18
   (`DEBUG=False`), cobertura mínima de 90% e `check --deploy`.
3. Front-end: Prettier, ESLint, `tsc`, Vitest e `vite build`.
4. Varredura de segredos com gitleaks.
5. Auditoria de dependências com `pip-audit`.

## Deploy

A produção roda em Docker Swarm atrás do Traefik (TLS, redirecionamentos de
HTTP para HTTPS e de www para o domínio raiz, limite de requisições), com duas
réplicas do app e um serviço nginx para a mídia. A stack está validada num
Swarm local (fase 1); a implantação na VPS (fase 2) aguarda a decisão do
domínio.

- [`docs/deploy.md`](docs/deploy.md): passos do deploy
- [`docs/backup.md`](docs/backup.md): backup e restauração
- [`docs/runbook.md`](docs/runbook.md): operação e histórico de validação
- [`docs/env-vars.md`](docs/env-vars.md): variáveis de ambiente

> **Bloqueio do go-live:** a política de privacidade é um rascunho v1.0 à
> espera de revisão jurídica (DP-08). Publique, e atualize
> `PRIVACY_POLICY_VERSION`, só depois dessa revisão.

## Documentação

- [`docs/adr/`](docs/adr/): registros de decisões de arquitetura
- [`docs/ACCESSIBILITY_REPORT.md`](docs/ACCESSIBILITY_REPORT.md): auditoria de acessibilidade
- [`docs/PERFORMANCE_VALIDATION_REPORT.md`](docs/PERFORMANCE_VALIDATION_REPORT.md): medições do Lighthouse
- [`docs/SECURITY_REVIEW.md`](docs/SECURITY_REVIEW.md): revisão de segurança e checklist LGPD
