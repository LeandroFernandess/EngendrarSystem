# BACKUP — código legado (não é runtime)

Esta pasta guarda, **somente como histórico**, o backend Django que servia o
EngendrarSystem até a migração para Node.js/Express na Hostinger
(`docs/migracao-hostinger-node.md`).

- Nada aqui roda em produção nem no CI.
- O servidor Node (`server/`) **não pode importar** nem ler arquivos desta
  pasta; o CI falha se isso acontecer.
- A pasta não é servida como estático.
- Congelada: não editar `legacy-django/` depois da migração. Correções vão
  para o código Node.

Conteúdo:

| Caminho | O que é |
| --- | --- |
| `legacy-django/` | `manage.py`, apps (`core`, `base`, `contacts`, `leads`, `pages`, `projects`), templates, testes, `requirements*.txt`, `pyproject.toml`, `typings/` e scripts Python |
| `legacy-django/README-DJANGO.md`, `README.pt-BR-DJANGO.md` | READMEs da stack Django, copiados antes da reescrita |
| `legacy-django/ci-django.yml` | Workflow de CI da stack Django |
| `MIGRATION_NOTES.md` | Mapa Django → Node e limitações conhecidas |

Para recuperar o Django localmente (somente referência): copie
`legacy-django/` para um diretório temporário fora do repositório, crie um
`.venv` com `requirements-dev.txt` e rode `python manage.py test` lá. Os
arquivos estáticos que ele usa (`projects/catalog.json`,
`projects/static/`, `pages/static/`, `docs/politica-de-privacidade.md`)
continuam nos caminhos originais do repositório.

Nenhum segredo, `.env`, `.venv`, cache ou dado de cliente foi copiado para cá.
