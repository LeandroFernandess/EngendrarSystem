"""Run migrations under a PostgreSQL advisory lock (RNF-14).

With multiple app replicas (production topology, PRD 12.1), concurrent
containers must not run migrations at the same time. The lock is session-scoped
and is taken on the same connection the migrate executor uses.
"""

from typing import Any

from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandParser
from django.db import connection

ADVISORY_LOCK_ID = 615_929_001_849_367_041


class Command(BaseCommand):
    """Runs ``migrate`` while holding the advisory lock."""

    help = "Apply migrations while holding a PostgreSQL advisory lock."

    def add_arguments(self, parser: CommandParser) -> None:
        """Declare the command options.

        Args:
            parser: Argument parser of the command.
        """
        parser.add_argument(
            "--no-input", action="store_true", help="Accepted for parity with `migrate --no-input`."
        )

    def handle(self, *args: Any, **options: Any) -> None:
        """Take the advisory lock, apply the migrations and release the lock."""
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_lock(%s)", [ADVISORY_LOCK_ID])
            try:
                self.stdout.write("Advisory lock acquired, applying migrations...")
                call_command("migrate", interactive=False)
            finally:
                cursor.execute("SELECT pg_advisory_unlock(%s)", [ADVISORY_LOCK_ID])
        self.stdout.write(self.style.SUCCESS("Migrations complete."))
