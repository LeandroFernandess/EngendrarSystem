# Revisão de segurança (RNF-05) — Sprint 7

**Data:** 2026-12-07 · **Escopo:** código, configuração e dependências do
EngendrarSystem (Django 6.1 + SPA React/Vite), Fase 1 local · **Método:**
revisão guiada pelas skills `lf-security-review` e `security-best-practices`
(Django + front-end), sem alteração do código auditado e sem varredura
intrusiva. Evidências citadas por arquivo; limitações declaradas ao fim.

## Resumo executivo

`check --deploy` zerado com as variáveis de produção; CSP Report-Only
validada com zero violações (home, viewer 3D com Draco e formulários);
`pip-audit` e `npm audit --omit=dev` sem vulnerabilidades; nenhum achado
**crítico/alto confirmado** em código. Achados de configuração resolvidos
nesta sprint (headers, cookies, proxy) e três recomendações para a
homologação (S8) ficam registradas.

## Configuração verificada nesta sprint

| Item (RNF-05) | Estado | Evidência |
|---|---|---|
| `check --deploy` sem avisos | ✅ 0 problemas com env de produção | comando no registro; CI roda com as envs |
| CSP (D-10) nativa, Report-Only | ✅ header `Content-Security-Policy-Report-Only` com a política alvo | `core/settings.py` (`CSP_POLICY`, `CSP_MODE`); `curl -I /` |
| CSP sem violações (home / viewer 3D / formulários) | ✅ 0 `securitypolicyviolation` nos 3 cenários | `frontend/e2e/csp-validation.spec.ts` (3 testes) |
| HSTS | ✅ `SECURE_HSTS_SECONDS=31536000` + includeSubDomains + preload (env de TLS) | settings |
| `Referrer-Policy: strict-origin-when-cross-origin` | ✅ | `SECURE_REFERRER_POLICY` |
| `X-Content-Type-Options: nosniff` | ✅ | `SECURE_CONTENT_TYPE_NOSNIFF=True` |
| `X-Frame-Options: DENY` | ✅ | `X_FRAME_OPTIONS` (S0) |
| `Permissions-Policy` restritiva | ✅ câmera/microfone/USB/etc. desabilitadas | `base/middleware.py` |
| `Cross-Origin-Opener-Policy: same-origin` | ✅ | `SECURE_CROSS_ORIGIN_OPENER_POLICY` |
| Cookies `Secure` (sessão + CSRF) | ✅ por env (off no HTTP local por design) | `SESSION_COOKIE_SECURE`/`CSRF_COOKIE_SECURE` |
| `SameSite=Lax` + `HttpOnly` (sessão) | ✅ padrões Django mantidos | settings |
| Proxy de confiança | ✅ `SECURE_PROXY_SSL_HEADER` condicionado a `USE_PROXY_SSL_HEADER` (Traefik strips `X-Forwarded-*`) | settings |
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
- **SQL/OS:** apenas ORM; nenhum `raw()`/`extra()`/`subprocess` (varredura).
- **Uploads:** imagens e GLB validados por conteúdo (Pillow/magic bytes),
  tamanho limitado, armazenados em `media/projects/{id}/` separado de
  `staticfiles`; produção serve `/media` por nginx com allowlist de
  extensões (D-09) — **configuração do nginx não verificada nesta sprint**.
- **AuthZ:** Admin com grupos ("Comercial"/"Conteúdo"), exclusão de leads
  só superusuário (403), ações sensíveis por permissão (testes).
- **Logging:** sem PII nos erros de notificação (testes cobrem); nada de
  `print(settings…)` no código.
- **Dependências:** `pip-audit` → "No known vulnerabilities found";
  `npm audit --omit=dev` → 0 vulnerabilidades (data desta revisão).

## Achados

| ID | Severidade | Local | Descrição | Status |
|---|---|---|---|---|
| SEC-1 | Média (config) | `core/settings.py` | `check --deploy` acumulava 5 avisos (HSTS, SSL redirect, cookies Secure) | **Resolvido nesta sprint**: envs de produção zeram todos os avisos |
| SEC-2 | Baixa | `contacts/views.py:86` | `csrf_exempt` no redirect do WhatsApp — necessário para o 405 de método prevalecer; endpoint read-only sem estado | Aceito (registro explícito); revisar se ganhar parâmetros mutáveis |
| SEC-3 | Informação | Admin | IDs autoincrementais nas URLs do Admin (`/leads/<id>/change/`) — recuo aceito no PRD (Admin autenticado; ações de público não expõem IDs de leads) | Monitorar em mudanças de API pública |
| SEC-4 | Baixa (defesa) | CSP | `CSP_MODE=enforce` disponível por env, porém ainda **não promovido** — a política bloqueante só deve entrar na homologação após nova validação (D-10) | Pendência programada para S8 |

## Checklist LGPD (PRD 9.3) — revisão Sprint 7

| Aspecto (9.3) | Status | Evidência |
|---|---|---|
| Dados coletados (mínimos, tabela RF-10/RF-08) | ✅ | Somente campos dos forms; IP só como SHA-256 com sal (`base/client_ip.py`; testes) |
| Base legal | ⚠️ | Consentimento explícito obrigatório gravado com data+versão (`privacy_consent_at`, `privacy_policy_version`); confirmação jurídica pendente (**DP-08**) |
| Minimização | ✅ | Logs sem e-mail/telefone/conteúdo (teste `test_failure_..._logs_without_personal_data`); logs de acesso são do Traefik (infra) |
| Retenção | ✅ | `anonymize_expired_records` (730 d leads / 365 d contatos) com `--dry-run` e testes de datas simuladas; cron documentado em `docs/env-vars.md` |
| Anonimização | ✅ | Comando + ação do Admin substituem `contact_name`, `job_title`, `email`, `phone`, `description` e hash por valores neutros e preenchem `anonymized_at` (dados da empresa preservados) |
| Direitos do titular | ⚠️ | Ação de anonimização atende em minutos quando executada; fluxo de pedido e registro em `internal_notes` é operacional (documentado na política) |
| Compartilhamento | ✅ | Listado na política (Google/Gmail, hospedagem, backup); nenhum dado de formulário vai para o WhatsApp (redirect server-side sem dados digitados — RF-09, testado) |
| Backups | ⏳ | Script ainda não implementado (S9, seção 12.6) — anonimização/retenção dos backups dependem do rclone crypt |
| Acesso | ✅ | Grupos "Comercial" (view/change, sem excluir) e superusuário; sessão 8 h; HTTPS na produção |

**Pendências LGPD:** DP-08 (revisão jurídica, bloqueia publicação da
política), scripts de backup (S9), rotação do access log (infra S8/S9).

## Recomendações para a homologação (S8)

1. Promover a CSP para bloqueante (`CSP_MODE=enforce`) **após** repetir a
   validação no ambiente de homologação (o harness local não prova o
   comportamento do Traefik/nginx).
2. Verificar no ambiente real: headers de resposta de `/`, `/api/*`,
   `/media/*` (nginx) e a rotação do access log do Traefik (180 dias, LGPD).
3. Confirmação jurídica da base legal (DP-08) antes do go-live.

## Limitações (não verificadas nesta sprint)

- Configuração efetiva do Traefik/nginx (headers na borda, `trustedIPs`,
  rate limit de borda) — projeto de infraestrutura da Sprint 8/9.
- Sem varredura de segredos no histórico Git (não autorizada por padrão;
  segredos vivem em `.env` não versionado).
- Sem teste de penetração ou avaliação da conta Gmail/2FA (procedimento
  operacional fora do escopo de código).
