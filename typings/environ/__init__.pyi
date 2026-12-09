"""Type stub for the subset of django-environ used by core/settings.py.

django-environ ships annotations but no ``py.typed`` marker, so type checkers
ignore them. Signatures mirror ``environ/environ.py`` (django-environ 0.14).
"""

from pathlib import Path
from typing import IO, Any

class NoValue: ...

NOTSET: NoValue

class Env:
    """Reads typed settings from the environment, with per-variable defaults."""

    def __init__(self, **scheme: tuple[type, Any]) -> None: ...
    def str(
        self,
        var: str,
        default: str | NoValue = ...,  # type: ignore
        multiline: bool = False,
        choices: Any = ...,
    ) -> str: ...
    def bool(self, var: str, default: bool | NoValue = ...) -> bool: ...
    def int(self, var: str, default: int | NoValue = ...) -> int: ...
    def list(self, var: str, cast: Any = None, default: Any = ...) -> list[str]: ...
    def db_url(
        self, var: str = ..., default: Any = ..., engine: str | None = None
    ) -> dict[str, Any]: ...
    @classmethod
    def read_env(
        cls,
        env_file: str | Path | IO[str] | None = None,
        overwrite: bool = False,
        parse_comments: bool = False,
        encoding: str = "utf8",
        **overrides: Any,
    ) -> None: ...
