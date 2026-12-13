# EngendrarSystem

[English](README.md) · **Português (Brasil)**

Site institucional e de captação de clientes da **Engendrar Soluções
Mecânicas**, empresa de projeto mecânico e modelagem 3D de Minas Gerais. Um
back-end Django serve a API e o shell HTML (com SEO por rota). As páginas
públicas são uma SPA em React. O site não usa banco de dados: os projetos e os
serviços vêm de catálogos estáticos e os formulários só enviam e-mail.

O conteúdo e a interface do site são em português. Código, comentários e
mensagens de commit são em inglês.

## Funcionalidades

- **Início:** hero com a foto de um desenho técnico ao fundo (recortes AVIF/WebP
  responsivos, pré-carregados pelo shell do Django), além de serviços, público
  atendido, parcerias, diferenciais e chamadas para ação.
- **Projetos:** cabeçalho com uma cena isométrica 2.5D de um suporte de
  fixação que se monta etapa por etapa, se separa em vista explodida com os
  itens numerados e a lista de materiais e termina na folha de documentação
  técnica, com o texto de cada etapa abaixo da introdução; a seção
  **"Do modelo 3D à fabricação"** com as quatro etapas do fluxo (modelagem 3D,
  detalhamento técnico, documentação para fabricação e acompanhamento/revisão)
  e, abaixo dela, a grade do portfólio com prévias 3D sob
  demanda (Three.js e decoder Draco próprio, no máximo dois modelos carregando
  ao mesmo tempo) e um modal com o modelo ampliado, a ficha técnica e a galeria
  de imagens.
- **Seja um cliente (`/seja-cliente`):** formulário de lead com validação no
  servidor espelhada no navegador: CNPJ alfanumérico, regras de telefone, e UF
  e cidade pela API do IBGE, via proxy na mesma origem e com lista estática de
  reserva. Também tem honeypot, CSRF, limite de requisições e consentimento
  LGPD. O lead não é gravado: ele chega à equipe por e-mail, e se o envio
  falhar o visitante vê o erro e pode tentar de novo. Uma cena 2.5D ao lado do
  texto de abertura conta a história em quatro etapas: o cliente entra em
  contato, repassa a demanda técnica, a Engendrar desenvolve a solução e o
  cliente recebe a solução documentada. Os controles ficam acima do card e o
  texto da etapa preenche a coluna do texto.
- **Movimento:** o GSAP cuida do hover dos botões (um preenchimento que entra
  pelo lado do cursor e um rótulo que rola, também nos botões de WhatsApp e nos
  controles das cenas), do sublinhado dos links do cabeçalho, da transição
  animada entre as páginas e do modal de projeto (abertura, fechamento, troca de
  aba e botão de fechar). Tudo fica desligado ou instantâneo com
  `prefers-reduced-motion`, e o hover só existe com ponteiro preciso.
- **Contato:** redirecionamento para o WhatsApp que mantém o número só no
  servidor e a API `/api/contact/` (sem página própria) para mensagens
  embarcadas, com remetente e assunto protegidos. O caminho `/contato` leva ao
  formulário "Seja um cliente".
- **Endurecimento:** CSP (Report-Only, depois bloqueante), HSTS e cookies
  seguros, Permissions-Policy, verificações de acessibilidade com axe-core e
  orçamentos do Lighthouse.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Back-end | Python 3.15, Django 6.1 (sem banco de dados), Gunicorn, WhiteNoise |
| Front-end | React 19, TypeScript, Vite 8, Tailwind CSS 4, Three.js |
| Testes | Test runner do Django + coverage, Vitest, Playwright, axe-core |
| Qualidade | ruff (PEP 8, PEP 257, anotações de tipo), Pyright strict, Prettier, ESLint com regras TSDoc, `tsc` |
| Integração contínua | GitHub Actions |

## Estrutura do repositório

```text
.
├── .github/workflows/        CI: lint, testes, build, varredura de segredos e auditoria
├── base/                     infraestrutura Django compartilhada: middleware, validadores,
│                             limite de requisições, leitura de JSON e checagens de e-mail
├── contacts/                 API de contato por e-mail, redirect do WhatsApp, CSRF e notificações
├── core/                     projeto Django: settings, URLs, WSGI/ASGI
├── demo/                     retrato estático publicado pela demo da Vercel
│   ├── _demo/                respostas da API capturadas
│   ├── _pages/               rotas HTML capturadas
│   ├── api/                  funções serverless da demo
│   └── static/               assets do build copiados
├── docs/                     deploy, variáveis de ambiente, relatórios e ADRs
│   ├── adr/                  registros de decisão de arquitetura
│   ├── revisao/              material histórico da política (não publicado)
│   └── screenshots/          evidências visuais
├── frontend/                 SPA React/Vite
│   ├── e2e/                  testes Playwright
│   ├── public/               decoder Draco e marca do e-mail
│   ├── scripts/              geradores das funções da demo e da marca do e-mail
│   └── src/
│       ├── app/              rotas e layout global
│       ├── components/       componentes de interface
│       │   └── scenes/       cenas 2.5D
│       ├── demo/             funções da demo da Vercel e HTML do e-mail de lead
│       ├── features/         prévias dos projetos e visualizador 3D
│       │   ├── projects/
│       │   └── viewer/
│       ├── hooks/            movimento do hover e transições de rota
│       ├── lib/              cliente da API, validação, localidades e utilitários de movimento
│       ├── pages/            um componente por rota
│       ├── styles/           tokens de design e folhas de estilo
│       │   ├── base/
│       │   ├── components/
│       │   ├── layout/
│       │   └── pages/
│       └── tests/            suítes Vitest
├── leads/                    serviços, formulário de lead, proxy do IBGE, e-mail e API da política
├── pages/                    shell da SPA, SEO, sitemap, robots.txt, /health/ e tag do Vite
│   ├── static/pages/hero/    variantes geradas do hero
│   └── templatetags/         helpers de template
├── projects/                 catálogo estático e API de projetos
│   └── static/projects/      imagens e arquivos 3D dos projetos
├── scripts/                  retrato da demo, geração do hero e medição Lighthouse
├── templates/                shell da SPA e e-mails de notificação
│   ├── contacts/
│   ├── emails/
│   ├── leads/
│   └── pages/
├── typings/                  stubs locais de tipo
│   └── environ/              stubs do django-environ
├── assets/source/            foto original do hero (ignorada pelo Git)
├── manage.py
├── PRD.md
├── pyproject.toml
├── README.md
├── README.pt-BR.md
├── requirements.txt
└── requirements-dev.txt
```

## Primeiros passos

### Requisitos

- Python 3.15
- Node.js 26, para o front-end
- Git

### 1. Variáveis de ambiente

```bash
cp .env.example .env
```

Preencha os valores. O `.env` nunca é versionado; o `.env.example` tem só
valores de exemplo. Todas as variáveis estão descritas em
[`docs/env-vars.md`](docs/env-vars.md).

### E-mail (Resend)

As notificações de lead e de contato saem pelo backend SMTP do Django. Com
`RESEND_API_KEY` preenchida no `.env`, o SMTP é o da Resend (`smtp.resend.com`,
porta 587, usuário `resend`) e os `EMAIL_HOST*` são ignorados. Para a entrega
real, três coisas precisam valer:

- `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`. O backend
  `console` só imprime a mensagem no terminal. Como o site não guarda o
  formulário, o e-mail é o único registro do lead.
- `DEFAULT_FROM_EMAIL` no domínio verificado em `resend.com/domains`
  (`nao-responda@engendrar.ind.br`); `gmail.com` e afins são recusados.
- O servidor precisa ser reiniciado depois de editar o `.env`.

```bash
.venv/bin/python manage.py check                # avisa de combinação errada
.venv/bin/python manage.py send_test_email contato.engendrar@gmail.com
```

O `send_test_email` mostra o backend, o host e o remetente e, em falha, sai com
código diferente de zero e o erro do provedor. A chave e a senha SMTP nunca
aparecem na saída nem nos logs. Os registros DNS e a verificação da entrega
estão em [`docs/adr/0006-email-resend.md`](docs/adr/0006-email-resend.md).

### 2. Ambiente Python

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
```

### 3. Subir o site

```bash
npm --prefix frontend install && npm --prefix frontend run build
.venv/bin/python manage.py collectstatic --noinput
.venv/bin/python manage.py runserver 8000
# site:   http://localhost:8000
# health: http://localhost:8000/health/  ->  {"status": "ok"}
```

O `collectstatic` é necessário com `DEBUG=False`; para recarga automática local,
use `VITE_DEV_MODE=True` e o fluxo do Vite abaixo.

Não há migrações nem banco para preparar. Os projetos vêm de
`projects/catalog.json` e os arquivos deles de `projects/static/projects/`.

## Fluxo do front-end

O Django renderiza o shell (`templates/pages/spa.html`) e carrega o bundle
React. `VITE_DEV_MODE` escolhe entre dois modos.

**Desenvolvimento com recarga automática** (`VITE_DEV_MODE=True` no `.env`):

```bash
.venv/bin/python manage.py runserver 8000   # Django em :8000
npm --prefix frontend install   # só na primeira vez
npm --prefix frontend run dev   # Vite em :5173
```

Abra sempre o site em `:8000`. O servidor do Vite repassa `/api` e `/static`
para o Django.

**Build igual ao de produção** (também usado nos testes ponta a ponta):

```bash
npm --prefix frontend run build
.venv/bin/python manage.py collectstatic --noinput
VITE_DEV_MODE=False .venv/bin/python manage.py runserver 8000
```

O shell passa a emitir os assets com hash do manifesto do Vite, servidos pelo
WhiteNoise com cache imutável.

## Comandos úteis

| Comando | Finalidade |
| --- | --- |
| `.venv/bin/python manage.py <comando>` | Roda um comando de gestão |
| `.venv/bin/python manage.py test` | Suíte Django (rode antes `manage.py collectstatic --noinput` num clone novo ou depois de mudar arquivos estáticos) |
| `.venv/bin/coverage run manage.py test && .venv/bin/coverage report` | Cobertura (mínimo de 90%) |
| `.venv/bin/ruff check . && .venv/bin/ruff format --check .` | Lint e formatação do Python |
| `npx pyright@1.1.414` | Verificação de tipos do Python, modo strict (o mesmo motor do Pylance) |
| `npm --prefix frontend run format:check` | Verificação de formatação do Prettier (`format` reescreve os arquivos) |
| `npm --prefix frontend run lint` | ESLint, incluindo as regras TSDoc |
| `npm --prefix frontend run typecheck` | Verificação de tipos do TypeScript |
| `npm --prefix frontend run test` | Testes unitários com Vitest |
| `npm --prefix frontend run test:e2e` | Playwright contra o app em `:8000` (Chromium desktop, WebKit desktop para o layout dos selects e os dois projetos móveis) |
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
  mas não para os métodos de teste.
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

## Conteúdo

- **Projetos:** cada projeto é uma entrada de `projects/catalog.json` (textos,
  capa, galeria e modelo 3D, com largura e altura de cada imagem), na ordem de
  exibição. Os arquivos ficam em `projects/static/projects/<slug>/`. Para
  publicar uma mudança: editar o JSON e os arquivos, rodar `collectstatic` e
  fazer o deploy. Um teste confere que todo arquivo existe, que as dimensões
  batem e que os modelos são glTF binário.
- **Serviços:** a lista oficial fica em `leads/catalog.py`.
- **Leads e contatos:** chegam por e-mail a `NOTIFICATION_RECIPIENTS` (e a
  `EMAIL_HOST_USER`, quando é um endereço), com `Reply-To` do cliente e a
  versão da política aceita. Nada é gravado no servidor.

## API HTTP

| Método e caminho | Descrição |
| --- | --- |
| `GET /api/csrf/` | Define o cookie CSRF para os formulários da SPA (204) |
| `GET /api/services/` | Serviços oficiais, na ordem de exibição |
| `GET /api/projects/` | Projetos do catálogo |
| `GET /api/projects/{slug}/` | Detalhe do projeto com imagens; 404 para slug desconhecido |
| `GET /api/localidades/ufs/` | As 27 UFs (IBGE, com lista estática de reserva) |
| `GET /api/localidades/ufs/{UF}/municipios/` | Cidades de uma UF; 503 se o IBGE estiver fora |
| `POST /api/leads/` | Envia o lead por e-mail à equipe (JSON + `X-CSRFToken`, com limite de requisições) |
| `POST /api/contact/` | Envia a mensagem de contato por e-mail à equipe (JSON + `X-CSRFToken`, com limite) |
| `GET /api/whatsapp/?origem=` | Redireciona (302) para o WhatsApp; o número nunca chega ao HTML |
| `GET /api/privacy-policy/` | Política de privacidade renderizada de `docs/politica-de-privacidade.md` |
| `GET /health/` | Verificação de saúde (200) |

Os endpoints de escrita recusam corpos acima de 16 KiB (413), tipos de
conteúdo errados (415) e requisições acima do limite (429 com `Retry-After`),
e respondem 503 quando o e-mail não pôde ser enviado.
Os erros seguem o formato JSON `{"error": "...", "fields": {...}}`.

## Testes

Toda regra de negócio tem ao menos um teste automatizado:

- **Suíte Django:** settings, catálogo de projetos, contratos da API,
  validadores, e-mails para a equipe e comandos.
- **Vitest:** componentes, validação, cliente da API, ciclo de vida do
  visualizador e uma varredura que mantém todas as cores e durações de animação
  nos tokens de design.
- **Playwright:** responsividade de 320 a 1920 px, navegação por teclado,
  acessibilidade com axe-core, zero violações de CSP, a jornada do lead, o hero
  (preload, variante única baixada, elemento LCP, contraste do texto), as cenas
  2.5D, hover e transição de rota com e sem movimento reduzido, toque, console
  limpo (sem erro, aviso nem violação de CSP), o modal de projeto animado, a
  caixa do menu mobile, a folga do botão flutuante de WhatsApp e uma checagem de
  INP de laboratório com a CPU 4x mais lenta. As checagens de tempo dependem
  de uma CPU livre; uma execução completa com `--workers=2` pode oscilar, então
  isole a spec com `cd frontend && npx playwright test <spec> --workers=1`.
  O Playwright sobe o Django do `.venv` sozinho; gere antes o build com
  `npm --prefix frontend run build`.

## Integração contínua

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda a cada push e pull
request:

1. `ruff check`, `ruff format --check` e Pyright (strict).
2. Django: testes com `DEBUG=False`, cobertura mínima de 90% e
   `check --deploy`.
3. Front-end: Prettier, ESLint, `tsc`, Vitest e `vite build`.
4. Varredura de segredos com gitleaks.
5. Auditoria de dependências com `pip-audit`.

## Deploy

O app não tem estado (sem banco, sem uploads): basta Python, o build do front,
`collectstatic` e Gunicorn atrás de HTTPS. O destino de produção é a Hostinger;
o app continua independente do provedor.

- [`docs/deploy.md`](docs/deploy.md): o que o servidor precisa e a demo da Vercel
- [`docs/env-vars.md`](docs/env-vars.md): variáveis de ambiente

> **Bloqueio do go-live:** a política de privacidade é um rascunho v1.1 em
> revisão jurídica (DP-08) e ainda tem campos `[PREENCHER]`. A demo a serve
> apenas para validação visual; a publicação em produção continua bloqueada até
> a revisão e o preenchimento dos campos. Depois de qualquer mudança no texto,
> atualize `PRIVACY_POLICY_VERSION` antes de publicar.

## Documentação

- [`docs/adr/`](docs/adr/): registros de decisões de arquitetura
- [`docs/ACCESSIBILITY_REPORT.md`](docs/ACCESSIBILITY_REPORT.md): auditoria de acessibilidade (linha de base histórica; remedir antes de citar)
- [`docs/PERFORMANCE_VALIDATION_REPORT.md`](docs/PERFORMANCE_VALIDATION_REPORT.md): medições do Lighthouse (linha de base histórica; remedir antes de citar)
- [`docs/SECURITY_REVIEW.md`](docs/SECURITY_REVIEW.md): revisão de segurança e checklist LGPD
