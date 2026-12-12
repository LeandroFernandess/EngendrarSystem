# Revisão de segurança (RNF-05)

**Data da revisão original:** 2026-12-07 · **Atualização:** 2026-12-11, após a
remoção do banco de dados, do Admin, das sessões e das rotas `/contato` e
`/central-tecnica`. **Escopo atual:** Django 6.1 + SPA React/Vite sem estado;
os formulários chegam por e-mail. **Método:** revisão guiada pelas skills
`lf-security-review` e `security-best-practices`, sem varredura intrusiva.
Evidências citadas por arquivo; limitações declaradas ao fim.

## Resumo executivo

`check --deploy` zerado com as variáveis de produção; CSP validada com zero
violações (home, viewer 3D com Draco e formulários); `pip-audit` e
`npm audit --omit=dev` sem vulnerabilidades. A aplicação não tem banco, Admin,
auth, sessões nem uploads; o único estado persistente é o e-mail de
notificação. Não há achado **crítico/alto confirmado** em código. A pendência
central continua sendo a revisão jurídica da política (DP-08).

## Configuração verificada (estado atual)

| Item (RNF-05) | Estado | Evidência |
|---|---|---|
| `check --deploy` sem avisos | ✅ 0 problemas com env de produção | comando no registro; CI roda com as envs |
| CSP (D-10) nativa | ✅ `CSP_MODE=report_only` por padrão; `enforce` e `off` validados | `core/settings.py` (`CSP_POLICY`, `CSP_MODE`); `curl -I /` |
| CSP sem violações (home / viewer 3D / formulários) | ✅ 0 `securitypolicyviolation` nos 3 cenários | `frontend/e2e/csp-validation.spec.ts` (3 testes) |
| HSTS | ✅ `SECURE_HSTS_SECONDS=31536000` + includeSubDomains + preload (env de TLS) | settings |
| `Referrer-Policy: strict-origin-when-cross-origin` | ✅ | `SECURE_REFERRER_POLICY` |
| `X-Content-Type-Options: nosniff` | ✅ | `SECURE_CONTENT_TYPE_NOSNIFF=True` |
| `X-Frame-Options: DENY` | ✅ | `X_FRAME_OPTIONS` (S0) |
| `Permissions-Policy` restritiva | ✅ câmera/microfone/USB/etc. desabilitadas | `base/middleware.py` |
| `Cross-Origin-Opener-Policy: same-origin` | ✅ | `SECURE_CROSS_ORIGIN_OPENER_POLICY` |
| Cookie CSRF `Secure` | ✅ por env (off no HTTP local por design) | `CSRF_COOKIE_SECURE`; não há cookie de sessão |
| `CSP_MODE` validado | ✅ valor inválido impede o start | `core/settings.py`; testes de `report_only`/`enforce`/`off` |
| Fail-fast de produção | ✅ exige `SECRET_KEY`, `ALLOWED_HOSTS`, `IP_HASH_SALT`, `WHATSAPP_NUMBER` e destinatário | `validate_production_settings` |
| Proxy de confiança | ✅ `SECURE_PROXY_SSL_HEADER` condicionado a `USE_PROXY_SSL_HEADER` (o proxy reverso remove `X-Forwarded-*` vindos do cliente) | settings |
| CORS | ✅ nenhuma origem cruzada (API mesma origem, D-02) | sem `django-cors` |

## Controles existentes revisados (sem achados)

- **CSRF:** `CsrfViewMiddleware` presente; SPA envia `X-CSRFToken`
  (`lib/api.ts`); único `csrf_exempt` é o redirect read-only do WhatsApp
  (`contacts/views.py`), decisão registrada — o endpoint não altera estado
  e o 405 precisa prevalecer sobre o 403 (RF-09).
- **Entradas:** 100% via Django Forms; corpo ≤ 16 KiB com 413/415/400
  (`base/http.py`), testes de limite exato, UTF-8 e chunked; honeypot;
  assuntos de e-mail sanitizados (sem injeção de cabeçalho — testes).
- **XSS:** templates com autoescape; e-mails com autoescape do Django;
  conteúdo da política de privacidade vem do repositório (`docs/`), não de
  usuários; nenhum `mark_safe`/`|safe` sobre dados de usuário (varredura).
- **SQL/OS:** a aplicação não usa ORM nem banco (`DATABASES = {}`); nenhum
  `raw()`/`extra()`/`subprocess` no código da aplicação.
- **Uploads:** não existem: o catálogo de projetos é estático
  (`projects/catalog.json` + `projects/static/projects/`), servido pelo
  WhiteNoise.
- **AuthZ:** não há área autenticada, Admin, grupos ou sessão. As únicas
  operações são leitura pública e os dois POSTs de formulário, limitados por
  IP e CSRF.
- **Logging:** as notificações registram só a classe da exceção, sem endereço,
  nome ou conteúdo (o teste cobre `SMTPRecipientsRefused`); nada de
  `print(settings…)` no código.
- **Dependências:** `pip-audit` → "No known vulnerabilities found";
  `npm audit --omit=dev` → 0 vulnerabilidades (data desta revisão).

## Achados

| ID | Severidade | Local | Descrição | Status |
|---|---|---|---|---|
| SEC-1 | Média (config) | `core/settings.py` | `check --deploy` acumulava 5 avisos (HSTS, SSL redirect, cookies Secure) | **Resolvido nesta sprint**: envs de produção zeram todos os avisos |
| SEC-2 | Baixa | `contacts/views.py:86` | `csrf_exempt` no redirect do WhatsApp — necessário para o 405 de método prevalecer; endpoint read-only sem estado | Aceito (registro explícito); revisar se ganhar parâmetros mutáveis |
| SEC-3 | Informação | Formulários | Os formulários não expõem IDs nem estado interno; o visitante recebe só a mensagem do contrato e os erros por campo | Aceito |
| SEC-4 | Baixa (defesa) | CSP | `CSP_MODE=enforce` disponível por env, porém ainda **não promovido** — a política bloqueante só deve entrar na homologação após nova validação (D-10) | Pendência programada para S8 |

## Checklist LGPD (PRD 9.3) — estado atual

| Aspecto (9.3) | Status | Evidência |
|---|---|---|
| Dados coletados (mínimos, tabela RF-10/RF-08) | ✅ | Somente campos dos forms; IP só como SHA-256 com sal (`base/client_ip.py`; testes) |
| Base legal | ⚠️ | Consentimento explícito obrigatório no formulário, com versão e data carimbadas no e-mail de notificação; confirmação jurídica pendente (**DP-08**) |
| Minimização | ✅ | Logs sem e-mail/telefone/conteúdo; o site não grava os formulários, só envia o e-mail |
| Retenção | ⚠️ | Operacional nos e-mails e backups, conforme a política; não há automação nem banco no site |
| Anonimização | ⚠️ | Procedimento operacional sobre o e-mail (inclusive texto livre); não há comando no repositório |
| Direitos do titular | ⚠️ | Canal `contato.engendrar@gmail.com`; fluxo de atendimento é operacional (documentado na política) |
| Compartilhamento | ✅ | Listado na política (Resend, Google/Gmail, WhatsApp, hospedagem, backup); nenhum dado de formulário vai para o WhatsApp (redirect server-side sem dados digitados — RF-09, testado) |
| Backups | ⏳ | Estratégia/provedor ainda não definidos (campos pendentes na política) |
| Acesso | ✅ | Sem área autenticada; acesso às caixas e ferramentas restrito à equipe, fora do site |

**Pendências LGPD:** DP-08 (revisão jurídica, bloqueia publicação da
política), definição de hospedagem/backups e da retenção operacional dos
e-mails e registros de acesso (infra).

## Recomendações para a homologação (S8)

1. Promover a CSP para bloqueante (`CSP_MODE=enforce`) **após** repetir a
   validação no ambiente de homologação (o harness local não prova o
   comportamento do proxy reverso).
2. Verificar no ambiente real: headers de resposta de `/`, `/api/*` e
   `/static/*`, e a rotação do access log do proxy reverso (180 dias, LGPD).
3. Confirmação jurídica da base legal (DP-08) antes do go-live.

## Limitações (não verificadas nesta sprint)

- Configuração efetiva do proxy reverso (headers na borda, IPs confiáveis,
  rate limit de borda) — projeto de infraestrutura da Sprint 8/9.
- Sem varredura de segredos no histórico Git (não autorizada por padrão;
  segredos vivem em `.env` não versionado).
- Sem teste de penetração ou avaliação da conta Gmail/2FA (procedimento
  operacional fora do escopo de código).
