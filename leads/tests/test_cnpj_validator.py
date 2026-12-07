"""CNPJ alfanumérico (RF-10) — fixtures do PRD e regras do algoritmo."""

from django.test import SimpleTestCase

from base.validators import normalize_cnpj, validate_cnpj_alphanumeric


class CnpjTests(SimpleTestCase):
    def test_prd_fixtures(self):
        # Alfanumérico e CNPJ da Engendrar conferidos na revisão (RF-10).
        self.assertTrue(validate_cnpj_alphanumeric("12.ABC.345/01DE-35")[0])
        self.assertTrue(validate_cnpj_alphanumeric("70.166.313/0001-08")[0])

    def test_wrong_check_digit_is_rejected(self):
        self.assertFalse(validate_cnpj_alphanumeric("11.222.333/0001-82")[0])

    def test_all_same_characters_is_rejected(self):
        self.assertFalse(validate_cnpj_alphanumeric("00000000000000")[0])
        self.assertFalse(validate_cnpj_alphanumeric("AAAAAAAAAAAA-01")[0])

    def test_wrong_length_is_rejected(self):
        self.assertFalse(validate_cnpj_alphanumeric("1122233300018")[0])
        self.assertFalse(validate_cnpj_alphanumeric("")[0])

    def test_lowercase_is_normalized(self):
        self.assertEqual(normalize_cnpj("12.abc.345/01de-35"), "12ABC34501DE35")
        self.assertTrue(validate_cnpj_alphanumeric("12.abc.345/01de-35")[0])

    def test_non_alphanumeric_body_is_rejected(self):
        self.assertFalse(validate_cnpj_alphanumeric("11.222.333/00@1-81")[0])

    def test_numeric_dvs_only(self):
        self.assertFalse(validate_cnpj_alphanumeric("11.222.333/0001-8A")[0])
