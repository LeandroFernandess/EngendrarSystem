# Variáveis de ambiente — e-mail, WhatsApp e segurança (RNF-15, seção 12.3)

Referência para o deploy; o `.env.example` é o template local. Valores reais
nunca são versionados (RNF-13). O site não tem banco de dados.

## Obrigatórias em produção (`DEBUG=False`)

| Variável | Observações |
|---|---|
| `SECRET_KEY` | **Secret.** Sem ela o Django não sobe (RNF-13) |
| `ALLOWED_HOSTS` | Domínio e `www`; sem ela o Django não sobe |
| `CSRF_TRUSTED_ORIGINS` | `https://<domínio>,https://www.<domínio>` (exigida na operação; não entra no fail-fast) |
| `SITE_URL` | URL canônica (SEO, sitemap, robots); padrão local, ajustar no deploy |
| `IP_HASH_SALT` | **Secret.** Sem ela o Django não sobe (hash do IP) |
| `WHATSAPP_NUMBER` | Sem ela o Django não sobe (redirect do WhatsApp) |
| `NOTIFICATION_RECIPIENTS` | Ao menos um e-mail, ou `EMAIL_HOST_USER` com `@`; sem destinatário o Django não sobe |

## Núcleo e localização (RNF-12, RNF-13)

| Variável | Padrão | Observações |
|---|---|---|
| `DEBUG` | `False` | `True` só no desenvolvimento local |
| `TIME_ZONE` | `America/Sao_Paulo` | Datas e horários do site |
| `LANGUAGE_CODE` | `pt-br` | Idioma da interface e das mensagens |
| `STATIC_ROOT` | `staticfiles/` | Saída do `collectstatic`; o WhiteNoise serve |
| `VITE_DEV_MODE` | `False` | `True` só com o Vite rodando em `VITE_DEV_SERVER_URL` |
| `VITE_DEV_SERVER_URL` | `http://localhost:5173` | Origem do Vite no modo de desenvolvimento |

## E-mail (D-08, D-20, RF-11)

| Variável | Valor | Observações |
|---|---|---|
| `EMAIL_BACKEND` | `django.core.mail.backends.smtp.EmailBackend` | `console` e `dummy` não entregam: o e-mail só é impresso ou descartado. Como o site não guarda os formulários, em produção tem que ser o SMTP. `locmem` nos testes (automático). Com `RESEND_API_KEY` preenchida, tem que ser o SMTP (o `check` avisa) |
| `RESEND_API_KEY` | *(chave da API da Resend)* ou vazia | **Secret.** Preenchida: o SMTP passa a ser `smtp.resend.com:587` (STARTTLS, usuário `resend`, a chave como senha) e `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` e `EMAIL_USE_TLS` são ignorados. Vazia: valem os `EMAIL_*` abaixo (Gmail). Criar em `resend.com/api-keys`. Nunca commitar; reiniciar o servidor depois de editar o `.env` |
| `EMAIL_HOST` | `smtp.gmail.com` | Sem Resend: Gmail SMTP |
| `EMAIL_PORT` | `587` | STARTTLS |
| `EMAIL_HOST_USER` | `contato.engendrar@gmail.com` | Conta de envio. Só entra como destinatário dos leads quando é um endereço (tem `@`) |
| `EMAIL_HOST_PASSWORD` | *(senha de app do Google)* | **Secret.** Ignorada com `RESEND_API_KEY`. Exige verificação em duas etapas na conta; gerar em `https://myaccount.google.com/apppasswords` (16 caracteres). Nunca commitar |
| `EMAIL_USE_TLS` | `True` | STARTTLS obrigatório |
| `EMAIL_TIMEOUT` | `10` | Segundos; se o SMTP falhar, a API responde 503 e o visitante pode reenviar |
| `DEFAULT_FROM_EMAIL` | `Engendrar Soluções Mecânicas <nao-responda@engendrar.ind.br>` (Resend) ou `... <contato.engendrar@gmail.com>` (Gmail) | Gmail exige que o remetente seja a conta autenticada; a Resend exige um endereço do domínio verificado (`gmail.com`, `outlook.com`, `hotmail.com` e `yahoo.com` não são aceitos: o `check` avisa) |
| `NOTIFICATION_RECIPIENTS` | `contato.engendrar@gmail.com` | Único destinatário (DP-20); separado por vírgulas se houver mais caixas |

Conferir a entrega: `python manage.py send_test_email contato.engendrar@gmail.com` (mostra o backend, o host e o resultado; a chave e a senha nunca aparecem). `python manage.py check` avisa quando a chave convive com um backend que não é SMTP ou com um remetente `@gmail.com`.

## WhatsApp (RF-09, DP-13)

| Variável | Valor | Observações |
|---|---|---|
| `WHATSAPP_NUMBER` | `553175592326` | Somente no servidor (o número nunca vai para o HTML; `GET /api/whatsapp/` redireciona). 10–15 dígitos |

## Segurança / entrega (RNF-05, Sprint 7)

| Variável | Valor produção | Observações |
|---|---|---|
| `SECURE_SSL_REDIRECT` | `True` | Com `USE_PROXY_SSL_HEADER=True` quando o proxy termina o TLS |
| `SECURE_HSTS_SECONDS` | `31536000` | Com `SECURE_HSTS_INCLUDE_SUBDOMAINS=True` e `SECURE_HSTS_PRELOAD=True` |
| `SECURE_HSTS_INCLUDE_SUBDOMAINS` | `True` | Inclui subdomínios no HSTS; só depois de todos servirem HTTPS |
| `SECURE_HSTS_PRELOAD` | `True` | Envia o domínio para a lista de preload do navegador |
| `CSRF_COOKIE_SECURE` | `True` | Só no ambiente TLS; `False` em HTTP local quebra a SPA |
| `USE_PROXY_SSL_HEADER` | `True` | Confia em `X-Forwarded-Proto` do proxy que limpa os cabeçalhos |
| `CSP_MODE` | `report_only`, `enforce` ou `off` | D-10: política alvo em `core/settings.py` (`CSP_POLICY`). Valor inválido impede o start; promover a `enforce` na S8 após revalidação |

## Anti-spam / LGPD (RNF-07, RNF-08)

| Variável | Valor | Observações |
|---|---|---|
| `IP_HASH_SALT` | *(string aleatória ≥ 32)* | **Secret.** A chave do limite de requisições é SHA-256(IP + sal); o IP não é guardado |
| `RATE_LIMIT_CONTACT` | `5/h` | Contato (RF-08); excedente → 429 + `Retry-After` |
| `RATE_LIMIT_LEADS` | `5/h,20/d` | Leads (RF-10); excedente → 429 + `Retry-After` |
| `PRIVACY_POLICY_VERSION` | `2026-12-v1.1` | Vai no e-mail de cada lead com a data do consentimento (RF-10/RF-13); trocar ao publicar revisão jurídica (DP-08) |

## Ferramentas de front-end (shell, Vite e Playwright)

| Variável | Padrão | Observações |
|---|---|---|
| `DJANGO_DEV_ORIGIN` | `http://localhost:8000` | Destino do proxy do Vite em desenvolvimento; lida pelo `vite.config.ts` |
| `E2E_PORT` | `8000` | Porta que o Playwright usa para subir/reutilizar o Django |
