"""Wait until the default database accepts connections (RNF-14, entrypoint.sh)."""

import time
from typing import Any

from django.core.management.base import BaseCommand, CommandParser
from django.db import OperationalError, connections


class Command(BaseCommand):
    """Polls the default database until it accepts connections."""

    help = "Wait until the database accepts connections before running migrations."

    def add_arguments(self, parser: CommandParser) -> None:
        """Declare the command options.

        Args:
            parser: Argument parser of the command.
        """
        parser.add_argument("--timeout", type=int, default=30, help="Max seconds to wait")
        parser.add_argument("--interval", type=float, default=1.0, help="Seconds between attempts")

    def handle(self, *args: Any, **options: Any) -> None:
        """Retry the connection every ``--interval`` seconds until ``--timeout``.

        Raises:
            OperationalError: The database is still unavailable at the deadline.
        """
        timeout: int = options["timeout"]
        interval: float = options["interval"]
        deadline = time.monotonic() + timeout
        last_error = None

        while time.monotonic() < deadline:
            try:
                connections["default"].ensure_connection()
                self.stdout.write(self.style.SUCCESS("Database is available."))
                return
            except OperationalError as exc:
                last_error = exc
                self.stdout.write("Database unavailable, waiting...")
                time.sleep(interval)

        raise OperationalError(f"Database still unavailable after {timeout}s: {last_error}")
