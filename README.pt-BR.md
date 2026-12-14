# EngendrarSystem

[English](README.md) · **Português (Brasil)**

Site institucional e de captação de clientes da **Engendrar Soluções
Mecânicas**, empresa de projeto mecânico e modelagem 3D de Minas Gerais. Um
servidor Node.js (Express + TypeScript) serve a API e o shell HTML (com SEO por
rota). As páginas
públicas são uma SPA em React. O site não usa banco de dados: os projetos e os
serviços vêm de catálogos estáticos e os formulários só enviam e-mail.

O conteúdo e a interface do site são em português. Código, comentários e
mensagens de commit são em inglês.

## Funcionalidades

- **Início:** hero com a foto de um desenho técnico ao fundo (recortes AVIF/WebP
  responsivos, pré-carregados pelo shell do servidor), além de serviços, público
  atendido, parcerias, diferenciais e chamadas para ação.
- **Projetos:** cabeçalho com uma cena isométrica 2.5D de um suporte de
  fixação que se monta etapa por etapa, se separa em vista explodida com os
  itens numerados e a lista de materiais e termina na folha de documentação
  técnica, ao lado do texto fixo "Ciclo de vida de um projeto mecânico" em
  três colunas numeradas (modelagem 3D, detalhamento técnico e BOM,
  documentação para fabricação); a seção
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
| Servidor | Node.js 24, Express 5, TypeScript (sem banco de dados), shell EJS, Nodemailer |
| Front-end | React 19, TypeScript, Vite 8, Tailwind CSS 4, Three.js |
| Testes | Vitest + Supertest (servidor), Vitest (front-end), Playwright, axe-core |
| Qualidade | Prettier, ESLint com regras TSDoc, `tsc` strict |
| Hospedagem | Web App Node.js da Hostinger (preset Express); Vercel para a demo |
| Integração contínua | GitHub Actions |

O back-end Django anterior foi congelado em `BACKUP/legacy-django/` apenas
como referência; o runtime nunca o lê. A pasta fica só na máquina local e é
ignorada pelo Git: recupere com `git checkout 00fc6fe -- BACKUP`.

## Estrutura do repositório

```text
.
├── .github/workflows/        CI: tipos, lint, testes, build, E2E, segredos e auditoria
├── BACKUP/                   código legado local (ignorado pelo Git, commit 00fc6fe)
│   └── legacy-django/        o antigo back-end Django e os testes dele
├── demo/                     retrato estático publicado pela demo na Vercel
│   ├── _demo/                payloads capturados da API
│   ├── _pages/               rotas HTML capturadas
│   ├── api/                  funções serverless da demo
│   └── static/               arquivos copiados do build
├── docs/                     deploy, variáveis de ambiente, relatórios e ADRs
│   ├── adr/                  registros de decisão de arquitetura
│   ├── revisao/              material histórico da política (não servido)
│   └── screenshots/          evidências visuais
├── frontend/                 SPA React/Vite
│   ├── e2e/                  specs do Playwright
│   ├── public/               decodificador Draco e marca do e-mail
│   ├── scripts/              geradores das funções da demo e da marca do e-mail
│   └── src/
│       ├── app/              rotas e layout global
│       ├── components/       componentes de interface
│       │   └── scenes/       cenas 2.5D
│       ├── demo/             funções da demo na Vercel e HTML do e-mail de lead
│       ├── features/         prévias de projetos e o visualizador 3D
│       │   ├── projects/
│       │   └── viewer/
│       ├── hooks/            movimento do hover e transições de rota
│       ├── lib/              cliente da API, validação, localidades e movimento
│       ├── pages/            um componente por rota
│       ├── styles/           tokens de design e folhas de estilo
│       │   ├── base/
│       │   ├── components/
│       │   ├── layout/
│       │   └── pages/
│       └── tests/            suítes do Vitest
├── pages/static/pages/hero/  variantes geradas do hero
├── projects/                 catálogo estático (catalog.json)
│   └── static/projects/      imagens e arquivos 3D dos projetos
├── scripts/                  checagens do Lighthouse
├── server/                   servidor Express + TypeScript
│   ├── emails/               modelos dos e-mails de notificação e o CSS deles
│   ├── routes/               rotas da API, de SEO e do shell
│   ├── scripts/              teste de e-mail e checagem do runtime
│   ├── tests/                suítes Vitest + Supertest e fixtures do Django
│   ├── validation/           regras dos formulários, validadores e listas
│   ├── views/                shell da SPA (spa.ejs)
│   ├── app.ts                ordem dos middlewares e rotas
│   ├── config.ts             ambiente, fail-fast em produção
│   └── index.ts              ponto de entrada (escuta em PORT)
├── assets/source/            foto original do hero (ignorada pelo Git)
├── eslint.config.js
├── package.json              scripts e dependências do servidor
├── PRD.md                    requisitos do produto (local, ignorado pelo Git)
├── README.md
└── README.pt-BR.md
```

## Primeiros passos

### Requisitos

- Node.js 24, o runtime da Hostinger e do CI (o `engines` aceita 22.12 ou mais
  novo, sem teste)
- Git

### 1. Variáveis de ambiente

```bash
cp .env.example .env
```

Preencha os valores. O `.env` nunca é commitado; o `.env.example` só tem
marcadores. O servidor só lê o `.env` fora de produção; na Hostinger todos os
valores ficam no hPanel. Cada variável está descrita em
[`docs/env-vars.md`](docs/env-vars.md).

### E-mail (Resend)

As notificações de lead e de contato saem por SMTP (Nodemailer). Com a
`RESEND_API_KEY` preenchida, o SMTP é o da Resend (`smtp.resend.com`, porta
587, usuário `resend`) e os valores `EMAIL_HOST*` são ignorados. Para a entrega
real, três coisas precisam valer:

- `EMAIL_BACKEND=smtp`. O backend `console` só imprime a mensagem no terminal.
  O site não guarda o formulário, então o e-mail é o único registro do lead.
- `DEFAULT_FROM_EMAIL` no domínio verificado em `resend.com/domains`
  (`nao-responda@engendrar.ind.br`); `gmail.com` e afins são recusados.
- Reiniciar o servidor depois de mudar a configuração.

```bash
npm run mail:test -- contato.engendrar@gmail.com
```

O `mail:test` mostra o backend, o host e o remetente, e termina com código
diferente de zero e o erro do provedor quando falha. A chave e a senha do SMTP
nunca aparecem na saída nem nos logs. No start, o servidor avisa quando a chave
convive com um backend que não é SMTP ou com um remetente de provedor gratuito.
Veja [`docs/adr/0006-email-resend.md`](docs/adr/0006-email-resend.md) para os
registros de DNS e a conferência da entrega.

### 2. Instalar

```bash
npm ci                       # servidor
npm --prefix frontend ci     # front-end
```

### 3. Subir o site

```bash
npm run build                # compila o servidor e gera o front-end
npm start
# site:   http://localhost:3000
# health: http://localhost:3000/health/  ->  {"status": "ok"}
```

O `ALLOWED_HOSTS` do `.env` precisa incluir `localhost`. Não há migrations nem
banco para preparar. Os projetos vêm de `projects/catalog.json` e os arquivos
de `projects/static/projects/`.

## Fluxo do front-end

O servidor renderiza o shell (`server/views/spa.ejs`) e carrega o bundle
React. O `VITE_DEV_MODE` escolhe entre dois modos.

**Desenvolvimento com recarga automática** (`VITE_DEV_MODE=true` no `.env`):

```bash
npm run dev                     # servidor Node em :3000 (tsx watch)
npm --prefix frontend run dev   # Vite em :5173
```

Abra sempre o site em `:3000`. O servidor do Vite repassa `/api` e `/static`
para o servidor Node (`SERVER_DEV_ORIGIN`).

**Build parecido com produção** (também usado pelos testes ponta a ponta):

```bash
npm run build
VITE_DEV_MODE=false npm start
```

O shell passa a emitir os arquivos com hash do manifesto do Vite, servidos com
cache imutável.

## Comandos úteis

| Comando | Para quê |
| --- | --- |
| `npm run build` | Compila o servidor (`tsc`) e gera o front-end; nunca inicia o servidor |
| `npm start` | Roda `dist/server/index.js` na `PORT` |
| `npm run dev` | Servidor com recarga (`tsx watch`) |
| `npm test` | Suíte do servidor (Vitest + Supertest, com as fixtures de paridade do Django); rode antes `npm run build`: os testes do shell e dos estáticos leem o `frontend/dist` |
| `npm run typecheck` | Tipos do servidor, testes incluídos |
| `npm run lint` | ESLint do servidor, com as regras TSDoc |
| `npm run format:check` | Prettier do servidor (`format` reescreve os arquivos) |
| `npm run mail:test -- <endereço>` | Envia um e-mail de teste pelo backend configurado |
| `npm run check:runtime` | Falha se o servidor referenciar `BACKUP/` ou Python |
| `npm --prefix frontend run format:check` | Prettier do front-end (`format` reescreve os arquivos) |
| `npm --prefix frontend run lint` | ESLint do front-end, com as regras TSDoc |
| `npm --prefix frontend run typecheck` | Verificação de tipos do front-end |
| `npm --prefix frontend run test` | Testes unitários do front-end (Vitest) |
| `npm run test:e2e` | Playwright contra o servidor Node em `:3000` (Chromium desktop, WebKit desktop para o layout dos selects e os dois projetos móveis) |
| `npm --prefix frontend exec playwright install webkit` | Uma vez: o navegador WebKit do projeto "iPhone 13" |
| `npm --prefix frontend exec playwright test -- --project "iPhone 13" --project "Pixel 7"` | Só os fluxos de toque (`e2e/mobile.spec.ts`) em WebKit e Chromium com emulação de toque e de celular |

## Convenções de código

- **Idioma:** identificadores, comentários, docstrings e mensagens de commit em
  inglês. Textos exibidos ao usuário em português.
- **Servidor:** TypeScript strict (`module: NodeNext`), ESLint com as regras
  TSDoc e Prettier em 100 colunas. Toda função e classe exportada tem
  comentário TSDoc. As regras dos formulários espelham os antigos formulários
  do Django (mensagens, espaços e contagem de caracteres); os testes de
  paridade as protegem.
- **Front-end:** o Prettier formata o código com o padrão dele (80 colunas), e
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
nem estilo inline). Com o servidor do Vite (fora de produção e `VITE_DEV_MODE=true`)
a política também aceita a origem do servidor, o websocket e um nonce por
requisição, e o console do navegador fica limpo enquanto você desenvolve;
`'unsafe-inline'` nunca entra. Quem monta a política é `cspDirectives`, em
`server/security.ts`, e o [ADR-0005](docs/adr/0005-dev-csp.md) explica a decisão.

A foto do hero da home não está no repositório (só as variantes). Os recortes
AVIF/WebP e o `manifest.json` ficam em `pages/static/pages/hero/` (150 KiB por
variante, ou 70 KiB no recorte mobile de 720 px). O gerador era um script
Python e está congelado em `BACKUP/legacy-django/scripts/` (commit
`00fc6fe`); trocar a foto exige
portá-lo para Node antes.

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
deles fica em `server/emails/css/` e é incluído no `<style>` de cada
e-mail.

## Conteúdo

- **Projetos:** cada projeto é uma entrada de `projects/catalog.json` (textos,
  capa, galeria e modelo 3D, com largura e altura de cada imagem), na ordem de
  exibição. Os arquivos ficam em `projects/static/projects/<slug>/`. Para
  publicar uma mudança: editar o JSON e os arquivos e fazer o deploy (o
  servidor calcula os nomes com hash no start). Um teste confere que todo arquivo existe, que as dimensões
  batem e que os modelos são glTF binário.
- **Serviços:** a lista oficial fica em `server/validation/choices.ts`.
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

- **Servidor (Vitest + Supertest):** paridade com respostas e e-mails
  capturados do antigo back-end Django, contratos da API, validadores, CSRF,
  limites de requisição e de corpo, estáticos, SEO, cabeçalhos de segurança,
  configuração e os e-mails para a equipe.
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
  O Playwright sobe o servidor Node sozinho (configuração sintética, e-mail em
  memória); gere antes o build com `npm --prefix frontend run build`.

## Integração contínua

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda no Node 24 a cada
push e pull request:

1. Servidor: `tsc`, ESLint, Prettier, `npm run build`, Vitest e um start de
   produção sondado em `/health/`.
2. Front-end: Prettier, ESLint, `tsc`, Vitest e `vite build`.
3. Playwright contra o servidor Node (Chromium e WebKit).
4. Checagem de que o servidor nunca referencia `BACKUP/` nem Python.
5. Varredura de segredos com gitleaks e `npm audit` das dependências de runtime.

## Deploy

O app não tem estado (sem banco, sem uploads). A produção é um Web App Node.js
da Hostinger (preset Express, Node 24, comando de build `build`, entry file
`dist/server/index.js`), com as variáveis no hPanel.

- [`docs/deploy.md`](docs/deploy.md): a configuração da Hostinger e a demo da Vercel
- [`docs/env-vars.md`](docs/env-vars.md): variáveis de ambiente
- [`docs/migracao-hostinger-node.md`](docs/migracao-hostinger-node.md): o plano de migração Django → Node e o registro dela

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
