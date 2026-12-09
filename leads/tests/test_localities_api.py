"""IBGE localities proxy for the lead form (2026-12-08)."""

import json
import urllib.error
from unittest.mock import MagicMock, patch

from django.core.cache import cache
from django.test import TestCase

from leads import localities


def ibge_response(payload: object) -> MagicMock:
    """Fake a urlopen response with the given JSON body."""
    response = MagicMock()
    response.read.return_value = json.dumps(payload).encode()
    response.__enter__.return_value = response
    return response


STATES_PAYLOAD = [{"sigla": code, "nome": name} for code, name in localities.STATES]


class StatesApiTests(TestCase):
    """GET /api/localidades/ufs/: IBGE with a static fallback."""

    def setUp(self):
        """Clean cache before each test."""
        cache.clear()

    @patch("leads.localities.urllib.request.urlopen")
    def test_returns_the_27_states_from_ibge_and_caches_them(self, urlopen: MagicMock):
        """Returns the 27 states from IBGE and caches them."""
        urlopen.return_value = ibge_response(STATES_PAYLOAD)
        first = self.client.get("/api/localidades/ufs/")
        second = self.client.get("/api/localidades/ufs/")
        self.assertEqual(first.status_code, 200)
        self.assertEqual(len(first.json()), 27)
        self.assertIn({"sigla": "MG", "nome": "Minas Gerais"}, first.json())
        self.assertEqual(second.json(), first.json())
        urlopen.assert_called_once()  # second answer came from the cache
        self.assertTrue(urlopen.call_args.args[0].full_url.startswith(localities.IBGE_BASE))

    @patch("leads.localities.urllib.request.urlopen", side_effect=urllib.error.URLError("down"))
    def test_falls_back_to_the_static_list_when_ibge_is_down(self, _urlopen: MagicMock):
        """Falls back to the static list when IBGE is down."""
        data = self.client.get("/api/localidades/ufs/").json()
        self.assertEqual(len(data), 27)
        self.assertEqual(data[0], {"sigla": "AC", "nome": "Acre"})

    @patch("leads.localities.urllib.request.urlopen")
    def test_incomplete_ibge_answer_uses_the_static_list(self, urlopen: MagicMock):
        """Incomplete IBGE answer uses the static list."""
        urlopen.return_value = ibge_response(STATES_PAYLOAD[:3])
        self.assertEqual(len(self.client.get("/api/localidades/ufs/").json()), 27)

    def test_only_get_is_allowed(self):
        """Only GET is allowed."""
        self.assertEqual(self.client.post("/api/localidades/ufs/").status_code, 405)


class MunicipalitiesApiTests(TestCase):
    """GET /api/localidades/ufs/<UF>/municipios/."""

    def setUp(self):
        """Clean cache before each test."""
        cache.clear()

    @patch("leads.localities.urllib.request.urlopen")
    def test_returns_city_names_of_the_state_in_ibge_order(self, urlopen: MagicMock):
        """Returns city names of the state in IBGE order."""
        urlopen.return_value = ibge_response(
            [{"nome": "Abadia dos Dourados"}, {"nome": "Belo Horizonte"}, {"nome": "Contagem"}]
        )
        response = self.client.get("/api/localidades/ufs/mg/municipios/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), ["Abadia dos Dourados", "Belo Horizonte", "Contagem"])
        self.assertIn("/estados/MG/municipios", urlopen.call_args.args[0].full_url)

    @patch("leads.localities.urllib.request.urlopen")
    def test_unknown_state_is_404_and_never_reaches_ibge(self, urlopen: MagicMock):
        """Unknown state is 404 and never reaches IBGE."""
        for state in ("XX", "../estados", "MG%2F..", "mgx"):
            with self.subTest(state=state):
                response = self.client.get(f"/api/localidades/ufs/{state}/municipios/")
                self.assertEqual(response.status_code, 404)
        urlopen.assert_not_called()

    @patch("leads.localities.urllib.request.urlopen", side_effect=TimeoutError())
    def test_ibge_failure_is_503(self, _urlopen: MagicMock):
        """A network failure at IBGE answers 503."""
        response = self.client.get("/api/localidades/ufs/SP/municipios/")
        self.assertEqual(response.status_code, 503)

    @patch("leads.localities.urllib.request.urlopen")
    def test_invalid_json_or_empty_list_is_503(self, urlopen: MagicMock):
        """Invalid JSON or an empty list from IBGE answers 503."""
        bad = MagicMock()
        bad.read.return_value = b"<html>"
        bad.__enter__.return_value = bad
        for payload in (bad, ibge_response([])):
            with self.subTest(payload=payload):
                cache.clear()
                urlopen.return_value = payload
                self.assertEqual(
                    self.client.get("/api/localidades/ufs/RJ/municipios/").status_code, 503
                )
