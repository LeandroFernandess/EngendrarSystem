"""Vite asset template tag (RF-01, D-02).

Reads ``frontend/dist/.vite/manifest.json`` (enabled via ``build.manifest``
in ``vite.config.ts``) and emits ``<script type="module">`` /
``<link rel="stylesheet">`` tags pointing at the hashed build assets
served by WhiteNoise under ``STATIC_URL``.

Two modes (controlled by ``VITE_DEV_MODE``):
- **dev** (``VITE_DEV_MODE=True`` and ``DEBUG``): emits the Vite dev
  server URLs (HMR); the SPA is served by the Django shell while Vite
  rebuilds on the fly.
- **build**: emits the hashed assets from the manifest.
"""

import json
from pathlib import Path

from django import template
from django.conf import settings
from django.utils.safestring import mark_safe

register = template.Library()

ENTRY = "index.html"


def _entry_and_css(manifest: dict) -> tuple[dict | None, list[str], list[dict]]:
    """Resolve the entry chunk, its CSS files and its imported chunks."""
    entry = manifest.get(ENTRY)
    if not entry:
        return None, [], []

    css_files: list[str] = list(entry.get("css", []))
    chunks: list[dict] = []

    def visit(chunk_key: str) -> None:
        chunk = manifest.get(chunk_key)
        if not chunk or any(c["file"] == chunk["file"] for c in chunks):
            return
        chunks.append(chunk)
        css_files.extend(chunk.get("css", []))
        for imported in chunk.get("imports", []):
            visit(imported)

    for imported in entry.get("imports", []):
        visit(imported)

    return entry, css_files, chunks


def _static_url(path: str) -> str:
    return f"{settings.STATIC_URL}{path}"


def _render_manifest_assets(manifest: dict) -> str:
    entry, css_files, chunks = _entry_and_css(manifest)
    if entry is None:
        return mark_safe(f'<!-- vite manifest: no "{ENTRY}" entry -->')

    tags: list[str] = []
    # Preload imported chunks so the browser fetches them early.
    for chunk in chunks:
        tags.append(f'<link rel="modulepreload" href="{_static_url(chunk["file"])}">')
    for css_file in dict.fromkeys(css_files):  # de-duplicate, keep order
        tags.append(f'<link rel="stylesheet" href="{_static_url(css_file)}">')
    tags.append(f'<script type="module" src="{_static_url(entry["file"])}"></script>')
    return mark_safe("\n".join(tags))


@register.simple_tag
def vite_assets() -> str:
    if settings.VITE_DEV_MODE and settings.DEBUG:
        base = settings.VITE_DEV_SERVER_URL.rstrip("/")
        return mark_safe(
            f'<script type="module" src="{base}/@vite/client"></script>\n'
            f'<script type="module" src="{base}/src/main.tsx"></script>'
        )

    manifest_path = Path(settings.FRONTEND_DIST_DIR) / ".vite" / "manifest.json"
    if not manifest_path.exists():
        return mark_safe(
            "<!-- vite build not found: run `npm --prefix frontend run build` "
            "and restart the app container (collectstatic) -->"
        )
    return _render_manifest_assets(json.loads(manifest_path.read_text()))
