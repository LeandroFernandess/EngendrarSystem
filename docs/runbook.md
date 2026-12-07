# Runbook de operação — EngendrarSystem

Registro de operações de deploy, restauração e rollback (PRD 12.6/12.7).
Cada entrada: data, operação, duração e resultado.

## Backup e restauração (12.6)

| Data | Operação | Duração | Resultado |
|---|---|---|---|

## Rollbacks (12.7)

| Data | Operação | Duração | Resultado |
|---|---|---|---|

## Incidentes

| Data | O que | Ação | Resultado |
|---|---|---|---|

## Registro da validação Fase 1 (Sprint 8)

| Data | Operação | Duração | Resultado |
|---|---|---|---|
| 2026-12-07 | Deploy da stack em Swarm local (`DOMAIN=engendrar.localhost`, cert autoassinado) | ~2 min | app 2/2, db 1/1, media 1/1, traefik 1/1; `/health/` 200 |
| 2026-12-07 | Rolling update start-first (`service update --image v2`) | ~20 s | 3/2 durante o update (novas tasks healthy antes de matar as antigas), 2/2 no final, `/health/` 200 contínuo |
| 2026-12-07 | Rollback manual (`docker service rollback engendrar_app`) | ~10 s | spec voltou à versão anterior, 2/2, `/health/` 200 (meta ≤ 5 min ✓) |
| 2026-12-07 | Backup (db + media) | < 10 s | dump custom verificado com `pg_restore --list`; tar.gz verificado com `gzip -t` |
| 2026-12-07 | Restauração completa (`scripts/restore.sh`) | ~45 s | lead criado antes do backup reapareceu (1/1 contagens); `/health/` 200 (RTO meta 2 h ✓) |
