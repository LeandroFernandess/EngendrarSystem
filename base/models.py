"""Shared infrastructure models (no business rules)."""

from django.db import models


class TimeStampedModel(models.Model):
    """Abstract base for every business model (RNF-10).

    All concrete business models inherit ``created_at``/``updated_at``;
    the test in ``base.tests.test_models`` enforces this.
    """

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        """Abstract: no table of its own; newest records first."""

        abstract = True
        ordering = ("-created_at",)
