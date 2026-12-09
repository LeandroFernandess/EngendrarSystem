"""Alphanumeric CNPJ (RF-10): PRD fixtures and algorithm rules."""

from django.test import SimpleTestCase

from base.validators import normalize_cnpj, validate_cnpj_alphanumeric


class CnpjTests(SimpleTestCase):
    """validate_cnpj_alphanumeric (IN RFB 2.229/2024)."""

    def test_prd_fixtures(self):
        # Alphanumeric and Engendrar CNPJ checked during review (RF-10).
        """The CNPJs from the PRD (alphanumeric and numeric) are valid."""
        self.assertTrue(validate_cnpj_alphanumeric("12.ABC.345/01DE-35")[0])
        self.assertTrue(validate_cnpj_alphanumeric("70.166.313/0001-08")[0])

    def test_wrong_check_digit_is_rejected(self):
        """Wrong check digit is rejected."""
        self.assertFalse(validate_cnpj_alphanumeric("11.222.333/0001-82")[0])

    def test_all_same_characters_is_rejected(self):
        """All same characters is rejected."""
        self.assertFalse(validate_cnpj_alphanumeric("00000000000000")[0])
        self.assertFalse(validate_cnpj_alphanumeric("AAAAAAAAAAAA-01")[0])

    def test_wrong_length_is_rejected(self):
        """Wrong length is rejected."""
        self.assertFalse(validate_cnpj_alphanumeric("1122233300018")[0])
        self.assertFalse(validate_cnpj_alphanumeric("")[0])

    def test_lowercase_is_normalized(self):
        """Lowercase letters are accepted after normalization."""
        self.assertEqual(normalize_cnpj("12.abc.345/01de-35"), "12ABC34501DE35")
        self.assertTrue(validate_cnpj_alphanumeric("12.abc.345/01de-35")[0])

    def test_non_alphanumeric_body_is_rejected(self):
        """Symbols in the body are rejected."""
        self.assertFalse(validate_cnpj_alphanumeric("11.222.333/00@1-81")[0])

    def test_numeric_dvs_only(self):
        """The two check digits must be numeric."""
        self.assertFalse(validate_cnpj_alphanumeric("11.222.333/0001-8A")[0])
