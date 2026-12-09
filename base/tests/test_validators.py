"""Field validators ported from the portfolio (RF-08)."""

from django.test import SimpleTestCase

from base import validators


class ValidatorsTests(SimpleTestCase):
    """Field validators ported from the portfolio (RF-08)."""

    def test_control_chars_are_detected(self):
        """Control chars are detected."""
        self.assertTrue(validators.has_control_chars("a\x00b"))
        self.assertTrue(validators.has_control_chars("a\x1fb"))
        self.assertTrue(validators.has_control_chars("a\x7fb"))
        self.assertFalse(validators.has_control_chars("Engendrar Mecânica"))

    def test_phone_digits_normalization(self):
        """Phone masks are reduced to digits."""
        self.assertEqual(validators.only_digits("(31) 9 1234-1234"), "31912341234")
        self.assertEqual(validators.only_digits("31 91234-1234"), "31912341234")

    def test_phone_accepts_10_or_11_digits(self):
        """Phone accepts 10 or 11 digits."""
        valid, _ = validators.validate_phone_digits("31912341234")
        self.assertTrue(valid)
        valid, _ = validators.validate_phone_digits("3123241234")
        self.assertTrue(valid)

    def test_phone_rejects_other_lengths(self):
        """Phone rejects other lengths."""
        valid, message = validators.validate_phone_digits("319123412")
        self.assertFalse(valid)
        self.assertEqual(message, "Telefone inválido. Use o formato (31) 9 1234-1234.")
        self.assertFalse(validators.validate_phone_digits("319123412345")[0])

    def test_email_format(self):
        """E-mails without a valid format are rejected."""
        self.assertTrue(validators.validate_contact_email("contato@engendrar.com.br")[0])
        self.assertFalse(validators.validate_contact_email("sem-arroba")[0])
        self.assertFalse(validators.validate_contact_email("a@b")[0])

    def test_email_length_cap_254(self):
        """E-mails longer than 254 characters are rejected."""
        self.assertFalse(validators.validate_contact_email("a" * 250 + "@b.com")[0])

    def test_disposable_domains_are_rejected(self):
        """Disposable domains are rejected."""
        valid, message = validators.validate_contact_email("teste@mailinator.com")
        self.assertFalse(valid)
        self.assertEqual(message, "Por favor, use um provedor de e-mail válido.")
        for domain in ("yopmail.com", "temp-mail.org", "sharklasers.com"):
            self.assertFalse(validators.validate_contact_email(f"teste@{domain}")[0])

    def test_domain_equal_to_local_com_is_rejected(self):
        """A domain equal to the local part plus .com is rejected."""
        self.assertFalse(validators.validate_contact_email("teste@teste.com")[0])

    def test_free_providers_are_accepted(self):
        """Free providers (Gmail, Outlook) are accepted."""
        valid, _ = validators.validate_contact_email("engendrarsolucoesmecanicas@gmail.com")
        self.assertTrue(valid)
