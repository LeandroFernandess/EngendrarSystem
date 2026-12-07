# Backups e restauração (PRD 12.6, RNF-14)

## O que é copiado

| Item | Formato | Agendamento (cron do host) | Verificação automática |
|---|---|---|---|
| Banco | `pg_dump --format=custom` no container `db` | diário 03:00 (Brasil) | `pg_restore --list` lê o dump |
| Mídia | `tar` + `gzip` do volume `media_data` (~48 MB hoje) | diário 03:15 | `gzip -t` |
| Configuração | cópia do `.env` e `docker-stack.yml` | semanal (manual com `--dry-run` off) | — |

Falha de verificação encerra com código 1 (o cron registra no log) e deve
gerar alerta para `BACKUP_ALERT_EMAIL` (wiring com o provedor de e-mail).

## Retenção

- Local: 7 diários (`BACKUP_KEEP_LOCAL`, padrão 7).
- Off-site: `rclone copy` para remote `crypt` (S3-compatível em outro
  provedor) logo após cada backup — 7 diários + 4 semanais + 3 mensais
  (≈ 90 dias). Ativa com `BACKUP_OFFSITE_REMOTE=<remote>` no `.env`.

## Cron (ver `scripts/crontab.example`)

```cron
0 3 * * *   /srv/engendrar/scripts/backup.sh db     >> /var/log/engendrar/backup.log 2>&1
15 3 * * *  /srv/engendrar/scripts/backup.sh media  >> /var/log/engendrar/backup.log 2>&1
30 3 * * *  /srv/engendrar/scripts/run-in-stack.sh manage.py anonymize_expired_records >> /var/log/engendrar/anonymize.log 2>&1
*/15 * * * * /srv/engendrar/scripts/run-in-stack.sh manage.py resend_pending_notifications >> /var/log/engendrar/resend.log 2>&1
0 4 * * 0   /srv/engendrar/scripts/rotate_access_logs.sh >> /var/log/engendrar/logs.log 2>&1
```

## Restauração (`scripts/restore.sh`)

```sh
scripts/restore.sh /var/backups/engendrar/db-YYYYMMDD-HHMMSS.dump \
                   /var/backups/engendrar/media-YYYYMMDD-HHMMSS.tar.gz
```

1. `docker service scale engendrar_app=0`;
2. `pg_restore --clean --if-exists` no banco;
3. extração da mídia no volume `media_data`;
4. `docker service scale engendrar_app=2`;
5. verificação de `/health/`, contagens de `Lead`/`Project` e registro da
   duração em `docs/runbook.md` (com `RUNBOOK=1`).

**Metas:** RPO ≤ 24 h · RTO ≤ 2 h. **Teste de restauração:** mensal
(primeira segunda-feira); o último resultado registrado fica no runbook.

## Validação executada (Fase 1, Sprint 8)

- Backup db+media com verificação: ✅ (dump 51,9 KiB; mídia 40,8 MiB).
- Restauração completa em Swarm local: ✅ em ~45 s — o lead criado antes
  do backup reapareceu após o `pg_restore`; `/health/` 200. Registro no
  `docs/runbook.md`.
