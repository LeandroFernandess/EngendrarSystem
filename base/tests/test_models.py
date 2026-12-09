"""Every business model must inherit created_at/updated_at (RNF-10)."""

from django.apps import apps
from django.db import models
from django.test import TestCase

from base.models import TimeStampedModel

BUSINESS_APP_LABELS = ("base", "pages", "projects", "leads", "contacts")


class TimeStampedModelTest(TestCase):
    """Every business model inherits created_at/updated_at (RNF-10)."""

    def test_all_business_concrete_models_have_timestamps(self):
        """All business concrete models have timestamps."""
        business_labels = set(BUSINESS_APP_LABELS)
        installed = {config.label for config in apps.get_app_configs()}
        checked: list[str] = []

        for label in business_labels & installed:
            for model in apps.get_app_config(label).get_models():
                with self.subTest(model=model.__name__):
                    created = model._meta.get_field("created_at")
                    updated = model._meta.get_field("updated_at")
                    assert isinstance(created, models.DateTimeField)
                    assert isinstance(updated, models.DateTimeField)
                    self.assertTrue(created.auto_now_add)
                    self.assertTrue(updated.auto_now)
                    self.assertTrue(issubclass(model, TimeStampedModel))
                    checked.append(model.__name__)

        self.assertIsNotNone(checked)
