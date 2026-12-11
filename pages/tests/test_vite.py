"""vite_assets template tag: dev mode and manifest mode (RF-01, D-02)."""

import json
import tempfile
from pathlib import Path

from django.template import Context, Template
from django.test import SimpleTestCase, override_settings

MANIFEST = {
    "index.html": {
        "file": "assets/index-abc123.js",
        "css": ["assets/index-abc123.css"],
        "imports": ["chunk-shared"],
    },
    "chunk-shared": {
        "file": "assets/chunk-shared-def456.js",
        "css": ["assets/chunk-shared-def456.css"],
    },
}


def render_tag() -> str:
    """Render the vite_assets tag."""
    return Template("{% load vite %}{% vite_assets %}").render(Context())


class ViteAssetsTagTests(SimpleTestCase):
    """vite_assets: dev server and manifest modes (D-02)."""

    def test_dev_mode_emits_vite_dev_server_scripts(self):
        """Dev mode loads the Vite client and entry from the dev server."""
        with override_settings(DEBUG=True, VITE_DEV_MODE=True):
            html = render_tag()
        self.assertIn('src="http://localhost:5173/@vite/client"', html)
        self.assertIn('src="http://localhost:5173/src/main.tsx"', html)

    def test_dev_mode_installs_the_react_refresh_preamble_first(self):
        """Dev mode installs the React Refresh preamble before the entry."""
        with override_settings(DEBUG=True, VITE_DEV_MODE=True):
            html = Template("{% load vite %}{% vite_assets %}").render(
                Context({"csp_nonce": "abc123"})
            )
        self.assertIn('<script type="module" nonce="abc123">', html)
        self.assertIn('from "http://localhost:5173/@react-refresh"', html)
        self.assertIn("__vite_plugin_react_preamble_installed__ = true", html)
        self.assertLess(html.index("@react-refresh"), html.index("src/main.tsx"))

    def test_dev_mode_exposes_the_nonce_to_the_vite_client(self):
        """Vite reads <meta property="csp-nonce"> to sign the styles it injects (D-18)."""
        with override_settings(DEBUG=True, VITE_DEV_MODE=True):
            html = Template("{% load vite %}{% vite_assets %}").render(
                Context({"csp_nonce": "abc123"})
            )
        self.assertIn('<meta property="csp-nonce" nonce="abc123">', html)
        self.assertLess(html.index("csp-nonce"), html.index("@vite/client"))

    def test_dev_mode_without_a_nonce_omits_the_meta(self):
        """No nonce in the context, no meta tag."""
        with override_settings(DEBUG=True, VITE_DEV_MODE=True):
            html = render_tag()
        self.assertNotIn("csp-nonce", html)

    def test_build_mode_never_emits_the_nonce_meta(self):
        """Production output has no csp-nonce meta (D-18)."""
        with tempfile.TemporaryDirectory() as tmp:
            dist = Path(tmp)
            (dist / ".vite").mkdir()
            (dist / ".vite" / "manifest.json").write_text(json.dumps(MANIFEST))
            with override_settings(DEBUG=False, VITE_DEV_MODE=False, FRONTEND_DIST_DIR=dist):
                html = Template("{% load vite %}{% vite_assets %}").render(
                    Context({"csp_nonce": "abc123"})
                )
        self.assertNotIn("csp-nonce", html)

    def test_dev_mode_ignored_when_debug_false(self):
        """Dev mode is ignored when DEBUG is off."""
        with tempfile.TemporaryDirectory() as tmp:
            with override_settings(
                DEBUG=False, VITE_DEV_MODE=True, FRONTEND_DIST_DIR=Path(tmp) / "missing"
            ):
                html = render_tag()
        self.assertNotIn("5173", html)
        self.assertIn("vite build not found", html)

    def test_build_mode_emits_manifest_assets(self):
        """Build mode emits the hashed assets of the manifest."""
        with tempfile.TemporaryDirectory() as tmp:
            dist = Path(tmp)
            (dist / ".vite").mkdir()
            (dist / ".vite" / "manifest.json").write_text(json.dumps(MANIFEST))
            with override_settings(DEBUG=False, VITE_DEV_MODE=False, FRONTEND_DIST_DIR=dist):
                html = render_tag()
        self.assertIn('<script type="module" src="/static/assets/index-abc123.js"></script>', html)
        self.assertIn('<link rel="stylesheet" href="/static/assets/index-abc123.css">', html)
        self.assertIn(
            '<link rel="modulepreload" href="/static/assets/chunk-shared-def456.js">', html
        )
        self.assertIn('<link rel="stylesheet" href="/static/assets/chunk-shared-def456.css">', html)

    def test_missing_manifest_renders_comment(self):
        """Without a manifest the tag renders an HTML comment."""
        with tempfile.TemporaryDirectory() as tmp:
            with override_settings(DEBUG=False, VITE_DEV_MODE=False, FRONTEND_DIST_DIR=Path(tmp)):
                html = render_tag()
        self.assertIn("vite build not found", html)

    def test_manifest_without_entry_renders_comment(self):
        """A manifest without the entry renders an HTML comment."""
        with tempfile.TemporaryDirectory() as tmp:
            dist = Path(tmp)
            (dist / ".vite").mkdir()
            (dist / ".vite" / "manifest.json").write_text("{}")
            with override_settings(DEBUG=False, VITE_DEV_MODE=False, FRONTEND_DIST_DIR=dist):
                html = render_tag()
        self.assertIn('no "index.html" entry', html)
