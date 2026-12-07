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


def render_tag(**overrides):
    return Template("{% load vite %}{% vite_assets %}").render(Context())


class ViteAssetsTagTests(SimpleTestCase):
    def test_dev_mode_emits_vite_dev_server_scripts(self):
        with override_settings(DEBUG=True, VITE_DEV_MODE=True):
            html = render_tag()
        self.assertIn('src="http://localhost:5173/@vite/client"', html)
        self.assertIn('src="http://localhost:5173/src/main.tsx"', html)

    def test_dev_mode_ignored_when_debug_false(self):
        with tempfile.TemporaryDirectory() as tmp:
            with override_settings(
                DEBUG=False, VITE_DEV_MODE=True, FRONTEND_DIST_DIR=Path(tmp) / "missing"
            ):
                html = render_tag()
        self.assertNotIn("5173", html)
        self.assertIn("vite build not found", html)

    def test_build_mode_emits_manifest_assets(self):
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
        with tempfile.TemporaryDirectory() as tmp:
            with override_settings(DEBUG=False, VITE_DEV_MODE=False, FRONTEND_DIST_DIR=Path(tmp)):
                html = render_tag()
        self.assertIn("vite build not found", html)

    def test_manifest_without_entry_renders_comment(self):
        with tempfile.TemporaryDirectory() as tmp:
            dist = Path(tmp)
            (dist / ".vite").mkdir()
            (dist / ".vite" / "manifest.json").write_text("{}")
            with override_settings(DEBUG=False, VITE_DEV_MODE=False, FRONTEND_DIST_DIR=dist):
                html = render_tag()
        self.assertIn('no "index.html" entry', html)
