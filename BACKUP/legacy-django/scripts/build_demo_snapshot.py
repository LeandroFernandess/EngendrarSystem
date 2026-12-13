"""Build a static demo snapshot of the running site for a public preview link.

The snapshot lets the client open the interface without the Django backend:
it saves the rendered shell of every route, the static files, the projects of
the catalog (JSON, images and 3D models), the services, the privacy policy and
the IBGE lists, then writes a ``vercel.json`` that serves them at
the same URLs the SPA already calls. Three serverless functions answer the
CSRF cookie, the WhatsApp redirect and the lead form. The last two are
bundled from ``frontend/src/demo`` and read the Vercel environment on each
request: ``WHATSAPP_NUMBER`` for the redirect, and ``RESEND_API_KEY`` and
``EMAIL_HOST_USER`` to e-mail the lead to the team, as the real site does.
No secret is written into ``demo/``.

Usage:
    python scripts/build_demo_snapshot.py --origin https://engendrar-demo.vercel.app

The output goes to ``demo/``, which is committed: the Vercel project uses it
as its root directory, so a push updates the public link.

The site must be running in production mode (``DEBUG=False`` and
``VITE_DEV_MODE=False``) at ``--source`` (default ``http://localhost:8000``),
after ``npm run build`` and ``manage.py collectstatic``: the build files are
copied from ``frontend/dist`` and the rest is fetched from the source. The
script stops before touching ``--out`` when the source is in either dev mode.
"""

from __future__ import annotations

import argparse
import json
import os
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
from urllib.parse import parse_qs, urlsplit

sys.dont_write_bytecode = True

BUILD_DIR = Path("frontend/dist")
ROOT = Path(__file__).resolve().parent.parent
FUNCTIONS_SCRIPT = ROOT / "frontend" / "scripts" / "build-demo-functions.mjs"
ROUTES = (
    "/",
    "/projetos",
    "/seja-cliente",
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
NOINDEX = '<meta name="robots" content="noindex, nofollow">'
NOT_FOUND_ROUTE = "/rota-que-nao-existe"
LOCAL_HOSTS = ("//localhost", "//127.0.0.1")
STATIC_URL = re.compile(r"/static/[^\s\"',)]+")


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


def asset_paths(value: object) -> set[str]:
    """Collect every ``/static/projects/...`` string of a decoded JSON value.

    Args:
        value: A decoded JSON value.

    Returns:
        The project file paths found at any depth.
    """
    found: set[str] = set()
    if isinstance(value, str):
        if value.startswith("/static/projects/"):
            found.add(value)
    elif isinstance(value, list):
        for item in cast(list[object], value):
            found |= asset_paths(item)
    elif isinstance(value, dict):
        for item in cast(dict[str, object], value).values():
            found |= asset_paths(item)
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


def ensure_production(source: str) -> None:
    """Refuse a source that is not in production mode.

    A source with ``DEBUG=True`` answers unknown routes with Django's technical
    404 page, which lists every URL pattern; with ``VITE_DEV_MODE=True`` the
    shell points at the Vite dev server. Either would end up in the public
    snapshot, so the check runs before ``--out`` is emptied.

    Args:
        source: Local site base URL.

    Raises:
        RuntimeError: The source answers in debug or Vite dev mode, or its
            ``SITE_URL`` is a local address other than ``source``.
    """
    status, _, body = get(f"{source}/")
    if status != 200:
        raise RuntimeError(f"{source}/ answered {status}")
    if b"/@vite/client" in body:
        raise RuntimeError(
            "the source runs with VITE_DEV_MODE=True; start it with VITE_DEV_MODE=False"
        )
    if any(local.encode() in body.replace(source.encode(), b"") for local in LOCAL_HOSTS):
        raise RuntimeError(
            f"the shell links to a local address other than {source}; "
            f"start the source with SITE_URL={source}"
        )
    status, _, body = get(f"{source}{NOT_FOUND_ROUTE}")
    if status != 404 or b"DEBUG = True" in body:
        raise RuntimeError(
            f"{NOT_FOUND_ROUTE} answered {status} with the debug page; "
            "start the source with DEBUG=False"
        )


def page_html(source: str, origin: str, route: str) -> str:
    """Fetch the shell of a route and adapt it to the public address.

    Args:
        source: Local site base URL.
        origin: Public base URL of the demo.
        route: Route path, such as ``/projetos``.

    Returns:
        The HTML with the local address replaced and ``noindex`` set.

    Raises:
        RuntimeError: The page still links to a local address, which happens
            when the source's ``SITE_URL`` is not ``source``.
    """
    _, _, body = get(f"{source}{route}")
    html = body.decode("utf-8").replace(source, origin)
    if any(local in html for local in LOCAL_HOSTS):
        raise RuntimeError(
            f"{route} still links to a local address; start the source with SITE_URL={source}"
        )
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
    """Copy the static files the current build uses.

    Only the files of the current Vite build, the Draco decoder, the favicon
    and the images of the team e-mail (``email/``, linked by absolute URL from
    the lead e-mail) are copied, so the folder stays small and stable. The project files and the
    hero images are fetched from the running site (``asset_paths`` and
    ``fetch_page_statics``), under the hashed names the pages cite.

    Args:
        out: Demo output folder.
        manifest: Path of the Vite manifest of the current build.
    """
    wanted = current_assets(manifest)
    target = out / "static"
    for item in BUILD_DIR.rglob("*"):
        relative = item.relative_to(BUILD_DIR)
        name = relative.as_posix()
        keep = name in wanted or name == "favicon.png" or relative.parts[0] in {"draco", "email"}
        if item.is_file() and keep:
            (target / relative).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(item, target / relative)


def fetch_page_statics(out: Path, source: str) -> int:
    """Download the static files the saved pages cite and the copy lacks.

    In production mode Django adds a content hash to static URLs (the hero
    images, for example), so the files copied under their source names are not
    the ones the HTML asks for.

    Args:
        out: Demo output folder, with the pages already saved.
        source: Local site base URL.

    Returns:
        How many files were downloaded.

    Raises:
        RuntimeError: A cited static file did not answer 200.
    """
    cited: set[str] = set()
    for page in out.rglob("*.html"):
        cited |= set(STATIC_URL.findall(page.read_text(encoding="utf-8")))
    fetched = 0
    for path in sorted(cited):
        target = out / path.lstrip("/")
        if target.exists():
            continue
        status, _, body = get(f"{source}{path}")
        if status != 200:
            raise RuntimeError(f"{path} answered {status}")
        write(target, body)
        fetched += 1
    return fetched


CSRF_FUNCTION = (
    "module.exports = (req, res) => {\n"
    "  res.setHeader('Set-Cookie', 'csrftoken=demo; Path=/; SameSite=Lax; Secure');\n"
    "  res.setHeader('Cache-Control', 'no-store');\n"
    "  res.status(204).end();\n"
    "};\n"
)


def lead_config() -> dict[str, object]:
    """Read from Django the option lists and messages of the lead form.

    The demo function validates the closed lists and labels the e-mail with
    them, so they come from the same source as the real site.

    Returns:
        The ``LeadConfig`` of ``frontend/src/demo/leadsFunction.ts``.
    """
    sys.path.insert(0, str(ROOT))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
    import django  # noqa: PLC0415

    django.setup()
    from django.conf import settings  # noqa: PLC0415

    from leads.catalog import SERVICES  # noqa: PLC0415
    from leads.choices import UF, DemandType, DesiredDeadline, ReferralSource, Segment  # noqa: PLC0415
    from leads.views import SEND_FAILED_MESSAGE, SUCCESS_MESSAGE  # noqa: PLC0415

    return {
        "states": [str(value) for value in UF.values],
        "segments": {str(value): str(label) for value, label in Segment.choices},
        "demandTypes": {str(value): str(label) for value, label in DemandType.choices},
        "deadlines": {str(value): str(label) for value, label in DesiredDeadline.choices},
        "referrals": {str(value): str(label) for value, label in ReferralSource.choices},
        "services": {service.code: service.name for service in SERVICES},
        "policyVersion": settings.PRIVACY_POLICY_VERSION,
        "successMessage": SUCCESS_MESSAGE,
        "sendFailedMessage": SEND_FAILED_MESSAGE,
    }


def whatsapp_messages(source: str) -> dict[str, str]:
    """Read the message of each ``origem`` from the local redirect.

    Only the ``text`` of the ``wa.me`` URL is kept: the demo function builds
    the URL with ``WHATSAPP_NUMBER`` from the Vercel environment.

    Args:
        source: Local site base URL.

    Returns:
        Message per ``origem``.

    Raises:
        RuntimeError: The local redirect did not answer 302.
    """
    messages: dict[str, str] = {}
    for name in WHATSAPP_ORIGINS:
        status, headers, _ = get(f"{source}/api/whatsapp/?origem={name}")
        if status != 302:
            raise RuntimeError(f"whatsapp origem={name} answered {status}")
        messages[name] = parse_qs(urlsplit(headers["Location"]).query)["text"][0]
    return messages


def write_functions(out: Path, source: str) -> None:
    """Write the three serverless functions into ``out/api``.

    ``csrf.js`` is a fixed cookie; ``leads.js`` and ``whatsapp.js`` are
    bundled from ``frontend/src/demo`` by ``build-demo-functions.mjs``.

    Args:
        out: Output directory of the snapshot.
        source: Local site base URL.
    """
    write(out / "api" / "csrf.js", CSRF_FUNCTION)
    config = {"lead": lead_config(), "whatsapp": whatsapp_messages(source)}
    with tempfile.TemporaryDirectory() as folder:
        config_path = Path(folder) / "functions.json"
        config_path.write_text(json.dumps(config, ensure_ascii=False), encoding="utf-8")
        subprocess.run(
            ["node", str(FUNCTIONS_SCRIPT), str(config_path), str((out / "api").resolve())],
            check=True,
            cwd=FUNCTIONS_SCRIPT.parent.parent,
        )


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
    parser = argparse.ArgumentParser(description=(__doc__ or "").split("\n")[0])
    parser.add_argument("--origin", required=True, help="public base URL of the demo")
    parser.add_argument("--source", default="http://localhost:8000")
    parser.add_argument("--out", default="demo")
    parser.add_argument("--manifest", default="frontend/dist/.vite/manifest.json")
    args = parser.parse_args()
    origin = cast(str, args.origin).rstrip("/")
    source = cast(str, args.source).rstrip("/")
    out = Path(cast(str, args.out))
    ensure_production(source)
    for entry in out.iterdir() if out.exists() else ():
        if entry.name not in {".vercel", ".vercelignore"}:
            shutil.rmtree(entry) if entry.is_dir() else entry.unlink()

    projects = cast(list[dict[str, object]], get_json(f"{source}/api/projects/"))
    slugs = [str(project["slug"]) for project in projects]
    write(out / "_demo/projects.json", json.dumps(projects, ensure_ascii=False))
    assets: set[str] = asset_paths(projects)
    for slug in slugs:
        detail = get_json(f"{source}/api/projects/{slug}/")
        write(out / f"_demo/projects/{slug}.json", json.dumps(detail, ensure_ascii=False))
        assets |= asset_paths(detail)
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

    for path in sorted(assets):
        status, _, body = get(f"{source}{path}")
        if status != 200:
            raise RuntimeError(f"{path} answered {status}")
        write(out / path.lstrip("/"), body)

    for route in ROUTES:
        target = "index.html" if route == "/" else f"_pages{route}.html"
        write(out / target, page_html(source, origin, route))
    for slug in slugs:
        write(out / f"_pages/projetos/{slug}.html", page_html(source, origin, f"/projetos/{slug}"))
    write(out / "404.html", page_html(source, origin, NOT_FOUND_ROUTE))
    write(out / "robots.txt", "User-agent: *\nDisallow: /\n")
    copy_static(out, Path(cast(str, args.manifest)))
    fetch_page_statics(out, source)

    write_functions(out, source)

    _, shell_headers, _ = get(f"{source}/")
    kept = {key: shell_headers[key] for key in SECURITY_HEADERS if key in shell_headers}
    config = build_config(slugs, kept, has_localities)
    write(out / "vercel.json", json.dumps(config, indent=2, ensure_ascii=False))
    print(f"Snapshot at {out}: {len(slugs)} projects, {len(assets)} project files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
