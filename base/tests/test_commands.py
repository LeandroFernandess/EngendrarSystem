"""Tests for the entrypoint management commands (RNF-14)."""

import io
from unittest import mock

from django.core.management import call_command
from django.db import OperationalError, connections
from django.test import TestCase


def captured_call(*args, **kwargs) -> str:
    """Run a management command and return its captured stdout."""
    out = io.StringIO()
    call_command(*args, stdout=out, **kwargs)
    return out.getvalue()


class WaitForDbCommandTests(TestCase):
    def test_succeeds_when_connection_is_available(self):
        with mock.patch.object(
            connections["default"], "ensure_connection", return_value=None
        ) as ensure:
            out = captured_call("wait_for_db")
        ensure.assert_called_once()
        self.assertIn("Database is available", out)

    def test_retries_until_success(self):
        side_effects = [OperationalError("not yet"), None]
        ensure = mock.patch.object(
            connections["default"], "ensure_connection", side_effect=side_effects
        )
        with (
            ensure,
            mock.patch("base.management.commands.wait_for_db.time.sleep") as sleep_mock,
        ):
            out = captured_call("wait_for_db")
        self.assertIn("Database is available", out)
        self.assertEqual(sleep_mock.call_count, 1)

    def test_raises_when_timeout_expires(self):
        with mock.patch.object(
            connections["default"],
            "ensure_connection",
            side_effect=OperationalError("down"),
        ):
            with self.assertRaises(OperationalError):
                captured_call("wait_for_db", timeout=0)


class MigrateLockedCommandTests(TestCase):
    def test_runs_migrations_under_advisory_lock(self):
        # Runs against the PostgreSQL test database; the advisory lock is
        # taken and released on the same connection.
        out = captured_call("migrate_locked")
        self.assertIn("Advisory lock acquired", out)
        self.assertIn("Migrations complete", out)
