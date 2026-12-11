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
from typing import NotRequired, TypedDict

from django import template
from django.conf import settings
from django.utils.safestring import mark_safe

register = template.Library()

ENTRY = "index.html"


class ManifestChunk(TypedDict):
    """One chunk of the Vite manifest (only the keys this tag reads)."""

    file: str
    css: NotRequired[list[str]]
    imports: NotRequired[list[str]]


Manifest = dict[str, ManifestChunk]


def _entry_and_css(
    manifest: Manifest,
) -> tuple[ManifestChunk | None, list[str], list[ManifestChunk]]:
    """Resolve the entry chunk, its CSS files and its imported chunks."""
    entry = manifest.get(ENTRY)
    if not entry:
        return None, [], []

    css_files: list[str] = list(entry.get("css", []))
    chunks: list[ManifestChunk] = []

    def visit(chunk_key: str) -> None:
        """Collect a chunk once, with its CSS and the chunks it imports."""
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
    """Return the URL of a built asset under ``STATIC_URL``."""
    return f"{settings.STATIC_URL}{path}"


def _render_manifest_assets(manifest: Manifest) -> str:
    """Render the preload, stylesheet and script tags of a Vite manifest entry."""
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


def _render_dev_server_assets(base: str, nonce: str) -> str:
    """Render the Vite dev server scripts, preceded by the React Refresh preamble.

    @vitejs/plugin-react cannot inject its preamble into HTML served by Django,
    so the shell installs it before the entry (Vite "Backend Integration").

    Args:
        base: Vite dev server URL, without a trailing slash.
        nonce: CSP nonce of the request, for the inline preamble and for the
            ``csp-nonce`` meta that the Vite client applies to injected styles.

    Returns:
        The nonce meta, the preamble, the Vite client and the entry scripts.
    """
    nonce_attr = f' nonce="{nonce}"' if nonce else ""
    nonce_meta = f'<meta property="csp-nonce" nonce="{nonce}">\n' if nonce else ""
    return (
        f"{nonce_meta}"
        f'<script type="module"{nonce_attr}>\n'
        f'import RefreshRuntime from "{base}/@react-refresh";\n'
        "RefreshRuntime.injectIntoGlobalHook(window);\n"
        "window.$RefreshReg$ = () => {};\n"
        "window.$RefreshSig$ = () => (type) => type;\n"
        "window.__vite_plugin_react_preamble_installed__ = true;\n"
        "</script>\n"
        f'<script type="module" src="{base}/@vite/client"></script>\n'
        f'<script type="module" src="{base}/src/main.tsx"></script>'
    )


@register.simple_tag(takes_context=True)
def vite_assets(context: template.Context) -> str:
    """Render the script and stylesheet tags of the SPA entry.

    Loads from the Vite dev server (HMR) when ``VITE_DEV_MODE`` and ``DEBUG``
    are on; otherwise from the built manifest, with hashed static URLs.

    Args:
        context: Template context; its ``csp_nonce`` signs the dev preamble.

    Returns:
        The ``<script>`` and ``<link>`` tags, marked safe for the template.
    """
    if settings.VITE_DEV_MODE and settings.DEBUG:
        base = str(settings.VITE_DEV_SERVER_URL).rstrip("/")
        nonce = str(context.get("csp_nonce") or "")
        return mark_safe(_render_dev_server_assets(base, nonce))

    manifest_path = Path(settings.FRONTEND_DIST_DIR) / ".vite" / "manifest.json"
    if not manifest_path.exists():
        return mark_safe(
            "<!-- vite build not found: run `npm --prefix frontend run build` "
            "and restart the app container (collectstatic) -->"
        )
    manifest: Manifest = json.loads(manifest_path.read_text())
    return _render_manifest_assets(manifest)
