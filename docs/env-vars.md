# Variáveis de ambiente — deploy, e-mail e WhatsApp (RNF-15, seção 12.3)

Referência para o deploy; o `.env.example` é o template local. Valores reais
nunca são versionados (RNF-13). O `.env` vive em
`/home/deploy/engendrar/.env` (dono `deploy`, `chmod 600`) e é montado
read-only no serviço `app` (12.4); o `deploy.sh` também o carrega para a
substituição `${VAR}` do `docker-stack.yml`.

## Deploy / Traefik (Sprint 8)

| Variável | Valor | Observações |
|---|---|---|
| `DOMAIN` | `engendrar.localhost` (Fase 1) / domínio real (Fase 2) | Roteadores Traefik, `ALLOWED_HOSTS`/`CSRF_TRUSTED_ORIGINS` runtime |
| `ACME_EMAIL` | *(vazio na Fase 1)* | Setado ⇒ Let's Encrypt TLS-ALPN para DOMAIN e www |
| `IMAGE_TAG` | `ghcr.io/<owner>/engendrar-system:<sha>` | Passado ao `deploy.sh` |
| `TLS_ENABLED` | `true` | Fase 2; false apenas para testar sem TLS |
| `BACKUP_DIR` / `BACKUP_KEEP_LOCAL` / `BACKUP_OFFSITE_REMOTE` | `/var/backups/engendrar` / `7` / *(remote rclone crypt)* | 12.6 |
| `BACKUP_ALERT_EMAIL` | *(e-mail de alerta)* | Falha de backup/verificação |

## E-mail (D-08, D-20, RF-11)

| Variável | Valor | Observações |
|---|---|---|
| `EMAIL_BACKEND` | `django.core.mail.backends.smtp.EmailBackend` | `console` e `dummy` não entregam: o e-mail só é impresso ou descartado, `notified_at` fica vazio e o lead ou contato espera o reenvio. `locmem` nos testes (automático). Com `RESEND_API_KEY` preenchida, tem que ser o SMTP (o `check` avisa) |
| `RESEND_API_KEY` | *(chave da API da Resend)* ou vazia | **Secret.** Preenchida: o SMTP passa a ser `smtp.resend.com:587` (STARTTLS, usuário `resend`, a chave como senha) e `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` e `EMAIL_USE_TLS` são ignorados. Vazia: valem os `EMAIL_*` abaixo (Gmail). Criar em `resend.com/api-keys`. Nunca commitar; recriar o container depois de editar o `.env` |
| `EMAIL_HOST` | `smtp.gmail.com` | Sem Resend: Gmail SMTP |
| `EMAIL_PORT` | `587` | STARTTLS |
| `EMAIL_HOST_USER` | `contato.engendrar@gmail.com` | Conta de envio. Só entra como destinatário dos leads quando é um endereço (tem `@`) |
| `EMAIL_HOST_PASSWORD` | *(senha de app do Google)* | **Secret.** Ignorada com `RESEND_API_KEY`. Exige verificação em duas etapas na conta; gerar em `https://myaccount.google.com/apppasswords` (16 caracteres). Nunca commitar |
| `EMAIL_USE_TLS` | `True` | STARTTLS obrigatório |
| `EMAIL_TIMEOUT` | `10` | Segundos; falha do SMTP não perde a mensagem (RF-11) |
| `DEFAULT_FROM_EMAIL` | `Engendrar Soluções Mecânicas <nao-responda@engendrar.ind.br>` (Resend) ou `... <contato.engendrar@gmail.com>` (Gmail) | Gmail exige que o remetente seja a conta autenticada; a Resend exige um endereço do domínio verificado (`gmail.com`, `outlook.com`, `hotmail.com` e `yahoo.com` não são aceitos: o `check` avisa) |
| `NOTIFICATION_RECIPIENTS` | `contato.engendrar@gmail.com` | Único destinatário (DP-20); separado por vírgulas se houver mais caixas |

Conferir a entrega: `docker compose exec app python manage.py send_test_email contato.engendrar@gmail.com` (mostra o backend, o host e o resultado; a chave e a senha nunca aparecem). `python manage.py check` avisa quando a chave convive com um backend que não é SMTP ou com um remetente `@gmail.com`.

## WhatsApp (RF-09, DP-13)

| Variável | Valor | Observações |
|---|---|---|
| `WHATSAPP_NUMBER` | `553175592326` | Somente no servidor (o número nunca vai para o HTML; `GET /api/whatsapp/` redireciona). 10–15 dígitos |

## Segurança / entrega (RNF-05, Sprint 7)

| Variável | Valor produção | Observações |
|---|---|---|
| `SECURE_SSL_REDIRECT` | `True` | Com `USE_PROXY_SSL_HEADER=True` (Traefik termina TLS) |
| `SECURE_HSTS_SECONDS` | `31536000` | Com `SECURE_HSTS_INCLUDE_SUBDOMAINS=True` e `SECURE_HSTS_PRELOAD=True` |
| `SESSION_COOKIE_SECURE` / `CSRF_COOKIE_SECURE` | `True` | Só no ambiente TLS; `False` em HTTP local quebra a SPA |
| `USE_PROXY_SSL_HEADER` | `True` | Confia em `X-Forwarded-Proto` do proxy que limpa os cabeçalhos |
| `CSP_MODE` | `report_only` → `enforce` | D-10: política alvo em `core/settings.py` (`CSP_POLICY`); promover a `enforce` na S8 após revalidação |

## Anti-spam / LGPD (RNF-07, RNF-08)

| Variável | Valor | Observações |
|---|---|---|
| `IP_HASH_SALT` | *(string aleatória ≥ 32)* | **Secret.** IP armazenado apenas como SHA-256(IP + sal) |
| `RATE_LIMIT_CONTACT` | `5/h` | Contato (RF-08); excedente → 429 + `Retry-After` |
| `RATE_LIMIT_LEADS` | `5/h,20/d` | Leads (RF-10); excedente → 429 + `Retry-After` |
| `LEAD_RETENTION_DAYS` | `730` | Retenção de leads (RNF-08; `anonymize_expired_records`) |
| `CONTACT_RETENTION_DAYS` | `365` | Retenção de contatos (RNF-08; `anonymize_expired_records`) |
| `PRIVACY_POLICY_VERSION` | `2026-12-v1` | Gravada em cada consentimento (RF-10/RF-13); trocar ao publicar revisão jurídica (DP-08) |

## Cron do host (seção 12.6)

```cron
# Reenvio de notificações pendentes (RF-11) — a cada 15 min
*/15 * * * * cd /srv/engendrar && .venv/bin/python manage.py resend_pending_notifications >> /var/log/engendrar/resend.log 2>&1
# Anonimização por retenção (RNF-08) — diário, madrugada
15 3 * * * cd /srv/engendrar && .venv/bin/python manage.py anonymize_expired_records >> /var/log/engendrar/anonymize.log 2>&1
```

## Reenvio de notificações (RF-11, seção 12.6)

Cron do host a cada 15 min:

```cron
*/15 * * * * cd /srv/engendrar && .venv/bin/python manage.py resend_pending_notifications >> /var/log/engendrar/resend.log 2>&1
```

O comando sai com código 1 quando algo continua pendente (registrado no log
sem dados pessoais).
