"""Shared helpers for projects tests."""

import tempfile
from io import BytesIO
from pathlib import Path

from PIL import Image


def image_bytes(fmt: str = "JPEG", size: tuple[int, int] = (200, 150), color="RGB") -> bytes:
    buffer = BytesIO()
    Image.new(color, size, color=(200, 180, 140)).save(buffer, format=fmt)
    return buffer.getvalue()


def make_portfolio(tmp_root: str, projects: list[dict]) -> Path:
    """Create a synthetic portfolio folder: projects.json + images + glbs."""
    source = Path(tmp_root)
    (source / "assets" / "data").mkdir(parents=True, exist_ok=True)
    (source / "assets" / "imgs" / "projects").mkdir(parents=True, exist_ok=True)
    (source / "assets" / "imgs" / "glb").mkdir(parents=True, exist_ok=True)
    for project in projects:
        for image_rel in project["images"]:
            path = source / image_rel
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(image_bytes())
        if "model" in project:
            path = source / project["model"]
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"glTF" + b"\x00" * 2048)
    (source / "assets" / "data" / "projects.json").write_text(__import__("json").dumps(projects))
    return source


def media_tmp_override():
    """Fresh MEDIA_ROOT for a test run."""
    return tempfile.mkdtemp(prefix="engendrar-media-")
