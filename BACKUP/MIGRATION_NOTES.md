# Notas da migração Django → Node.js (Express)

Plano: `docs/migracao-hostinger-node.md`. Fixtures do Django (dados
sintéticos) para comparação: `server/tests/fixtures/django/`.

## Mapa de módulos

| Django (`legacy-django/`) | Node (`server/`) |
| --- | --- |
| `core/settings.py` | `config.ts` |
| `core/urls.py` | `app.ts` + `routes/` |
| `base/http.py` | `http.ts` |
| `base/client_ip.py` | `clientIp.ts` |
| `base/ratelimit.py` | `rateLimit.ts` |
| `base/validators.py` | `validation/validators.ts` |
| `base/middleware.py` + headers de `settings.py` | `security.ts` |
| `base/mail.py`, `base/checks.py` | `mail.ts` |
| `contacts/forms.py` | `validation/contact.ts` |
| `contacts/views.py` | `routes/contact.ts` |
| `contacts/notifications.py` + templates | `emails/contact.ts` |
| `contacts/management/commands/send_test_email.py` | `scripts/mailTest.ts` (`npm run mail:test`) |
| `leads/forms.py`, `leads/choices.py` | `validation/lead.ts`, `validation/choices.ts` |
| `leads/catalog.py`, `projects/catalog.py` | `catalog.ts` |
| `leads/localities.py` | `localities.ts` |
| `leads/views.py` | `routes/leads.ts` |
| `leads/notifications.py` + templates | `emails/lead.ts` |
| `projects/views.py` | `routes/projects.ts` |
| `pages/seo.py`, `pages/sitemaps.py` | `seo.ts` |
| `pages/hero.py` | `hero.ts` |
| `pages/templatetags/vite.py` | `assets.ts` |
| `pages/views.py`, `templates/pages/spa.html` | `routes/pages.ts`, `views/spa.ejs` |
| WhiteNoise (`CompressedManifestStaticFilesStorage`) | `staticFiles.ts` (mesmo nome com hash MD5 de 12 caracteres) |

## Limitações conhecidas

- `scripts/build_hero_images.py` (gera as variantes do hero a partir de
  `assets/source/`) e `scripts/build_demo_snapshot.py` (gera `demo/`) são
  Python e ficaram aqui. Para regenerar o hero ou o snapshot, rode-os a partir
  de uma cópia de `legacy-django/` com o Pillow instalado; os arquivos gerados
  continuam em `pages/static/pages/hero/` e `demo/`.
- O cache (rate limit, localidades) continua em memória por processo, como o
  `LocMemCache` do Django.
