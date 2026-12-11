"""Build a static demo snapshot of the running site for a public preview link.

The snapshot lets the client open the interface without the Django backend or
the database: it saves the rendered shell of every route, the static files, the
published projects (JSON, images and 3D models), the services, the privacy
policy and the IBGE lists, then writes a ``vercel.json`` that serves them at
the same URLs the SPA already calls. Three tiny serverless functions answer the
CSRF cookie, the WhatsApp redirect and the lead form; the form stores nothing
and says so in its success message.

Usage:
    python scripts/build_demo_snapshot.py --origin https://engendrar-demo.vercel.app

The output goes to ``demo/``, which is committed: the Vercel project uses it
as its root directory, so a push updates the public link.

The site must be running in production mode (``VITE_DEV_MODE=False``) at
``--source`` (default ``http://localhost:8000``) and the app container must be
up, because the static files are copied from it.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from email.message import Message
from pathlib import Path
from typing import IO, cast

CONTAINER = "engendrarsystem-app-1"
ROUTES = (
    "/",
    "/projetos",
    "/seja-cliente",
    "/central-tecnica",
    "/politica-de-privacidade",
)
UF_CODES = (
    "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split()
)
WHATSAPP_ORIGINS = ("geral", "contato", "seja-cliente")
SECURITY_HEADERS = (
    "Content-Security-Policy",
    "Content-Security-Policy-Report-Only",
    "Cross-Origin-Opener-Policy",
    "Permissions-Policy",
    "Referrer-Policy",
    "X-Content-Type-Options",
    "X-Frame-Options",
)
DEMO_MESSAGE = (
    "Versão de demonstração: nenhum dado foi enviado ou guardado. "
    "No site real, a solicitação chega à equipe da Engendrar."
)
DJANGO_HASH = re.compile(r"\.[0-9a-f]{12}\.")
NOINDEX = '<meta name="robots" content="noindex, nofollow">'


def get(url: str) -> tuple[int, dict[str, str], bytes]:
    """Fetch ``url`` without following redirects.

    Args:
        url: Absolute URL of the local site.

    Returns:
        The status code, the response headers and the body.
    """
    request = urllib.request.Request(url)
    opener = urllib.request.build_opener(_NoRedirect)
    try:
        with opener.open(request, timeout=30) as response:
            return response.status, dict(response.headers), response.read()
    except urllib.error.HTTPError as error:
        return error.code, dict(error.headers), error.read()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """Return redirects as responses instead of following them."""

    def redirect_request(
        self,
        req: urllib.request.Request,
        fp: IO[bytes],
        code: int,
        msg: str,
        headers: Message,
        newurl: str,
    ) -> urllib.request.Request | None:
        """Refuse to follow the redirect so the caller sees its ``Location``.

        Args:
            req: The request that was redirected.
            fp: The redirect response body.
            code: The redirect status code.
            msg: The redirect status message.
            headers: The redirect response headers.
            newurl: The redirect target.

        Returns:
            Always None, which makes urllib raise the redirect as an HTTP error.
        """
        return None


def get_json(url: str) -> object:
    """Fetch ``url`` and decode a 200 JSON answer.

    Args:
        url: Absolute URL of the local site.

    Returns:
        The decoded JSON value.

    Raises:
        RuntimeError: The answer is not a 200.
    """
    status, _, body = get(url)
    if status != 200:
        raise RuntimeError(f"{url} answered {status}")
    return json.loads(body)


def media_paths(value: object) -> set[str]:
    """Collect every ``/media/...`` string of a decoded JSON value.

    Args:
        value: A decoded JSON value.

    Returns:
        The media paths found at any depth.
    """
    found: set[str] = set()
    if isinstance(value, str):
        if value.startswith("/media/"):
            found.add(value)
    elif isinstance(value, list):
        for item in cast(list[object], value):
            found |= media_paths(item)
    elif isinstance(value, dict):
        for item in cast(dict[str, object], value).values():
            found |= media_paths(item)
    return found


def write(path: Path, content: bytes | str) -> None:
    """Write a file, creating its folders.

    Args:
        path: Destination file.
        content: Bytes or text (UTF-8).
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(content, str):
        path.write_text(content, encoding="utf-8")
    else:
        path.write_bytes(content)


def page_html(source: str, origin: str, route: str) -> str:
    """Fetch the shell of a route and adapt it to the public address.

    Args:
        source: Local site base URL.
        origin: Public base URL of the demo.
        route: Route path, such as ``/projetos``.

    Returns:
        The HTML with the local address replaced and ``noindex`` set.
    """
    _, _, body = get(f"{source}{route}")
    html = body.decode("utf-8").replace(source, origin)
    if 'name="robots"' in html:
        start = html.index('<meta name="robots"')
        html = html[:start] + NOINDEX + html[html.index(">", start) + 1 :]
    else:
        html = html.replace("</head>", f"{NOINDEX}</head>", 1)
    return html


def current_assets(manifest: Path) -> set[str]:
    """List the build files of the current Vite build.

    Args:
        manifest: Path of ``frontend/dist/.vite/manifest.json``.

    Returns:
        Paths relative to ``/static/``, such as ``assets/index-abc.js``.
    """
    entries = cast(dict[str, dict[str, object]], json.loads(manifest.read_text(encoding="utf-8")))
    files: set[str] = set()
    for entry in entries.values():
        files.add(str(entry["file"]))
        for key in ("css", "assets"):
            files.update(str(name) for name in cast(list[object], entry.get(key, [])))
    return files


def copy_static(out: Path, manifest: Path) -> None:
    """Copy the static files the current build uses from the app container.

    The container accumulates the files of every earlier build and Django's
    hashed copies of them; only the current build, the Draco decoder, the hero
    images and the favicon are copied, so the folder stays small and stable.

    Args:
        out: Demo output folder.
        manifest: Path of the Vite manifest of the current build.
    """
    wanted = current_assets(manifest)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(
            ["docker", "cp", f"{CONTAINER}:/app/staticfiles", tmp],
            check=True,
            capture_output=True,
        )
        source = Path(tmp) / "staticfiles"
        target = out / "static"
        for item in source.rglob("*"):
            relative = item.relative_to(source)
            name = relative.as_posix()
            keep = (
                name in wanted
                or name == "favicon.png"
                or (relative.parts[0] in {"draco", "pages"} and item.suffix != ".gz")
            )
            if item.is_file() and keep and not DJANGO_HASH.search(item.name):
                (target / relative).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(item, target / relative)


def function_sources(whatsapp: dict[str, str]) -> dict[str, str]:
    """Return the source of the three serverless functions.

    Args:
        whatsapp: Redirect URL per ``origem`` value.

    Returns:
        File name inside ``api/`` mapped to its JavaScript source.
    """
    csrf = (
        "module.exports = (req, res) => {\n"
        "  res.setHeader('Set-Cookie', 'csrftoken=demo; Path=/; SameSite=Lax; Secure');\n"
        "  res.setHeader('Cache-Control', 'no-store');\n"
        "  res.status(204).end();\n"
        "};\n"
    )
    leads = (
        "module.exports = (req, res) => {\n"
        "  res.setHeader('Cache-Control', 'no-store');\n"
        "  if (req.method !== 'POST') {\n"
        "    res.setHeader('Allow', 'POST');\n"
        "    res.status(405).json({ error: 'Método não permitido.' });\n"
        "    return;\n"
        "  }\n"
        f"  res.status(201).json({{ ok: true, message: {json.dumps(DEMO_MESSAGE)} }});\n"
        "};\n"
    )
    whatsapp_js = (
        f"const TARGETS = {json.dumps(whatsapp, indent=2)};\n"
        "module.exports = (req, res) => {\n"
        "  const origin = new URL(req.url, 'http://x').searchParams.get('origem') || 'geral';\n"
        "  res.setHeader('Cache-Control', 'no-store');\n"
        "  res.redirect(302, TARGETS[origin] || TARGETS.geral);\n"
        "};\n"
    )
    return {"csrf.js": csrf, "leads.js": leads, "whatsapp.js": whatsapp_js}


def build_config(
    slugs: list[str], headers: dict[str, str], has_localities: bool
) -> dict[str, object]:
    """Build the ``vercel.json`` content.

    Args:
        slugs: Published project slugs.
        headers: Security headers copied from the local shell.
        has_localities: Whether the IBGE lists were saved.

    Returns:
        The configuration for ``vercel.json``.
    """
    rewrites: list[dict[str, str]] = [
        {"source": "/api/csrf/", "destination": "/api/csrf"},
        {"source": "/api/leads/", "destination": "/api/leads"},
        {"source": "/api/whatsapp/", "destination": "/api/whatsapp"},
        {"source": "/api/projects/", "destination": "/_demo/projects.json"},
        {"source": "/api/services/", "destination": "/_demo/services.json"},
        {"source": "/api/privacy-policy/", "destination": "/_demo/privacy-policy.json"},
    ]
    rewrites += [
        {"source": f"/api/projects/{slug}/", "destination": f"/_demo/projects/{slug}.json"}
        for slug in slugs
    ]
    if has_localities:
        rewrites.append({"source": "/api/localidades/ufs/", "destination": "/_demo/ufs.json"})
        rewrites += [
            {
                "source": f"/api/localidades/ufs/{uf}/municipios/",
                "destination": f"/_demo/municipios/{uf}.json",
            }
            for uf in UF_CODES
        ]
    rewrites += [
        {"source": route, "destination": f"/_pages{route}.html"} for route in ROUTES if route != "/"
    ]
    rewrites += [
        {"source": f"/projetos/{slug}", "destination": f"/_pages/projetos/{slug}.html"}
        for slug in slugs
    ]
    header_rules: list[dict[str, object]] = [
        {
            "source": "/(.*)",
            "headers": [
                {"key": "X-Robots-Tag", "value": "noindex, nofollow"},
                *({"key": key, "value": value} for key, value in headers.items()),
            ],
        },
        {
            "source": "/static/(.*)",
            "headers": [{"key": "Cache-Control", "value": "public, max-age=31536000, immutable"}],
        },
    ]
    return {
        "rewrites": rewrites,
        "headers": header_rules,
    }


def main() -> int:
    """Run the snapshot.

    Returns:
        The process exit code (0 on success).

    Raises:
        RuntimeError: A saved URL did not answer as expected.
    """
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--origin", required=True, help="public base URL of the demo")
    parser.add_argument("--source", default="http://localhost:8000")
    parser.add_argument("--out", default="demo")
    parser.add_argument("--manifest", default="frontend/dist/.vite/manifest.json")
    args = parser.parse_args()
    origin = cast(str, args.origin).rstrip("/")
    source = cast(str, args.source).rstrip("/")
    out = Path(cast(str, args.out))
    for entry in out.iterdir() if out.exists() else ():
        if entry.name != ".vercel":
            shutil.rmtree(entry) if entry.is_dir() else entry.unlink()

    projects = cast(list[dict[str, object]], get_json(f"{source}/api/projects/"))
    slugs = [str(project["slug"]) for project in projects]
    write(out / "_demo/projects.json", json.dumps(projects, ensure_ascii=False))
    media: set[str] = media_paths(projects)
    for slug in slugs:
        detail = get_json(f"{source}/api/projects/{slug}/")
        write(out / f"_demo/projects/{slug}.json", json.dumps(detail, ensure_ascii=False))
        media |= media_paths(detail)
    for name, path in (("services", "services"), ("privacy-policy", "privacy-policy")):
        write(
            out / f"_demo/{name}.json",
            json.dumps(get_json(f"{source}/api/{path}/"), ensure_ascii=False),
        )

    has_localities = True
    try:
        write(
            out / "_demo/ufs.json",
            json.dumps(get_json(f"{source}/api/localidades/ufs/"), ensure_ascii=False),
        )
        for uf in UF_CODES:
            write(
                out / f"_demo/municipios/{uf}.json",
                json.dumps(
                    get_json(f"{source}/api/localidades/ufs/{uf}/municipios/"),
                    ensure_ascii=False,
                ),
            )
    except RuntimeError as error:
        print(f"IBGE lists skipped: {error}", file=sys.stderr)
        has_localities = False

    for path in sorted(media):
        status, _, body = get(f"{source}{path}")
        if status != 200:
            raise RuntimeError(f"{path} answered {status}")
        write(out / path.lstrip("/"), body)

    for route in ROUTES:
        target = "index.html" if route == "/" else f"_pages{route}.html"
        write(out / target, page_html(source, origin, route))
    for slug in slugs:
        write(out / f"_pages/projetos/{slug}.html", page_html(source, origin, f"/projetos/{slug}"))
    write(out / "404.html", page_html(source, origin, "/rota-que-nao-existe"))
    write(out / "robots.txt", "User-agent: *\nDisallow: /\n")
    copy_static(out, Path(cast(str, args.manifest)))

    whatsapp: dict[str, str] = {}
    for name in WHATSAPP_ORIGINS:
        status, headers, _ = get(f"{source}/api/whatsapp/?origem={name}")
        if status != 302:
            raise RuntimeError(f"whatsapp origem={name} answered {status}")
        whatsapp[name] = headers["Location"]
    for name, js in function_sources(whatsapp).items():
        write(out / "api" / name, js)

    _, shell_headers, _ = get(f"{source}/")
    kept = {key: shell_headers[key] for key in SECURITY_HEADERS if key in shell_headers}
    config = build_config(slugs, kept, has_localities)
    write(out / "vercel.json", json.dumps(config, indent=2, ensure_ascii=False))
    print(f"Snapshot at {out}: {len(slugs)} projects, {len(media)} media files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
