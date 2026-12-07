"""GET /api/whatsapp/ — every RF-09 acceptance criterion."""

from urllib.parse import parse_qs, urlparse

from django.test import SimpleTestCase, override_settings

VALID_NUMBER = "+55 (31) 0000-0000"


@override_settings(WHATSAPP_NUMBER=VALID_NUMBER)
class WhatsappRedirectTests(SimpleTestCase):
    def test_contato_redirects_to_wa_me_with_no_store(self):
        response = self.client.get("/api/whatsapp/?origem=contato")
        self.assertEqual(response.status_code, 302)
        location = response["Location"]
        self.assertTrue(location.startswith("https://wa.me/553100000000?text="))
        self.assertEqual(response["Cache-Control"], "no-store")

    def test_default_origin_uses_the_general_message(self):
        response = self.client.get("/api/whatsapp/")
        text = parse_qs(urlparse(response["Location"]).query)["text"][0]
        self.assertEqual(text, "Olá, gostaria de solicitar um orçamento!")

    def test_seja_cliente_uses_the_client_message(self):
        response = self.client.get("/api/whatsapp/?origem=seja-cliente")
        text = parse_qs(urlparse(response["Location"]).query)["text"][0]
        self.assertEqual(
            text,
            "Olá! Quero ser cliente da Engendrar e gostaria de conversar sobre uma demanda.",
        )

    def test_unknown_or_malicious_origin_falls_back_to_geral(self):
        for origin in ("<script>", "blog", "000000"):
            response = self.client.get(f"/api/whatsapp/?origem={origin}")
            text = parse_qs(urlparse(response["Location"]).query)["text"][0]
            self.assertEqual(text, "Olá, gostaria de solicitar um orçamento!")

    def test_no_form_data_reaches_the_redirect_url(self):
        response = self.client.get("/api/whatsapp/?origem=contato&nome=attacker")
        self.assertNotIn("attacker", response["Location"])

    def test_post_returns_405_with_allow_header(self):
        response = self.client.post("/api/whatsapp/")
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response["Allow"], "GET, HEAD")

    def test_post_without_csrf_still_returns_405(self):
        # The endpoint is read-only; the 405 must not be hidden behind a 403.
        client = SimpleTestCase.client_class(enforce_csrf_checks=True)
        response = client.post("/api/whatsapp/")
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response["Allow"], "GET, HEAD")

    @override_settings(WHATSAPP_NUMBER="")
    def test_empty_number_returns_500_without_digits(self):
        response = self.client.get("/api/whatsapp/")
        self.assertEqual(response.status_code, 500)
        self.assertNotIn("5531", response.content.decode("utf-8"))

    @override_settings(WHATSAPP_NUMBER="123")
    def test_short_number_returns_500(self):
        response = self.client.get("/api/whatsapp/")
        self.assertEqual(response.status_code, 500)

    @override_settings(WHATSAPP_NUMBER="1234567890123456")  # 16 digits
    def test_long_number_returns_500(self):
        response = self.client.get("/api/whatsapp/")
        self.assertEqual(response.status_code, 500)

    def test_head_is_allowed(self):
        response = self.client.head("/api/whatsapp/")
        self.assertEqual(response.status_code, 302)
