"""parse_json_body behaviour (RNF-05): 16 KiB budget, 415/413/400."""

from io import BytesIO
from typing import Any

from django.http import HttpResponse
from django.test import RequestFactory, SimpleTestCase

from base.http import MAX_BODY_BYTES, parse_json_body

CONTACT_URL = "/api/contact/"


class ParseJsonBodyTests(SimpleTestCase):
    """parse_json_body: 16 KiB budget, content type and JSON errors (RNF-05)."""

    def setUp(self):
        """Create the request factory for the raw bodies."""
        self.factory = RequestFactory()

    def post(
        self, body: bytes, content_type: str = "application/json", with_length: bool = True
    ) -> tuple[dict[str, Any] | None, HttpResponse | None]:
        """Build a POST request with a raw body and content type."""
        request = self.factory.post(CONTACT_URL, data=body, content_type=content_type)
        request.META.setdefault("CONTENT_TYPE", content_type)
        if not with_length:
            request.META.pop("CONTENT_LENGTH", None)
        return parse_json_body(request)

    def test_valid_json_object_is_returned(self):
        """Valid JSON object is returned."""
        data, error = self.post(b'{"company": "Engendrar"}')
        self.assertEqual(data, {"company": "Engendrar"})
        self.assertIsNone(error)

    def test_empty_body_returns_empty_dict(self):
        """Empty body returns empty dict."""
        data, error = self.post(b"")
        self.assertEqual(data, {})
        self.assertIsNone(error)

    def test_wrong_content_type_is_rejected_415(self):
        """A content type other than JSON is rejected with 415."""
        data, error = self.post(b'{"x": 1}', content_type="text/plain")
        self.assertIsNone(data)
        assert error is not None
        self.assertEqual(error.status_code, 415)

    def test_body_above_budget_is_rejected_before_parse_413(self):
        """A body above 16 KiB is rejected with 413 before parsing."""
        payload = b'{"a": "' + b"z" * (MAX_BODY_BYTES + 1) + b'"}'
        data, error = self.post(payload)
        self.assertIsNone(data)
        assert error is not None
        self.assertEqual(error.status_code, 413)

    def test_exactly_the_budget_is_accepted(self):
        """Exactly the budget is accepted."""
        obj = b'{"pad": [' + b",".join(b"1" for _ in range(8187)) + b"]}"
        self.assertEqual(len(obj), MAX_BODY_BYTES)
        data, error = self.post(obj)
        self.assertIsNotNone(data)
        self.assertIsNone(error)

    def test_utf8_content_is_decoded(self):
        """UTF-8 content is decoded."""
        data, error = self.post('{"company": "Construção Mecânica — São Paulo"}'.encode())
        assert data is not None
        self.assertEqual(data["company"], "Construção Mecânica — São Paulo")
        self.assertIsNone(error)

    def test_invalid_utf8_is_400(self):
        """A body that is not valid UTF-8 is rejected with 400."""
        data, error = self.post(b'{"company": "\xff\xfe"}')
        self.assertIsNone(data)
        assert error is not None
        self.assertEqual(error.status_code, 400)

    def test_chunked_body_without_content_length_is_capped(self):
        """A chunked body without Content-Length still stops at 16 KiB."""
        payload = b'{"a": "' + b"z" * (MAX_BODY_BYTES + 10) + b'"}'
        data, error = self.post(payload, with_length=False)
        self.assertIsNone(data)
        assert error is not None
        self.assertEqual(error.status_code, 413)

    def test_chunked_body_within_budget_is_read_from_the_stream(self):
        """Chunked body within budget is read from the stream."""
        data, error = self.post(b'{"company": "chunked"}', with_length=False)
        self.assertEqual(data, {"company": "chunked"})
        self.assertIsNone(error)

    def test_invalid_json_is_400(self):
        """Malformed JSON is rejected with 400."""
        data, error = self.post(b'{"company": ')
        self.assertIsNone(data)
        assert error is not None
        self.assertEqual(error.status_code, 400)

    def test_non_object_body_is_400(self):
        """JSON that is not an object (e.g. a list) is rejected with 400."""
        data, error = self.post(b"[1, 2, 3]")
        self.assertIsNone(data)
        assert error is not None
        self.assertEqual(error.status_code, 400)

    def test_declared_length_larger_than_the_body_is_413_before_parse(self):
        """A declared Content-Length above 16 KiB is rejected with 413 before reading."""
        request = self.factory.post(CONTACT_URL, data=b'{"a": 1}', content_type="application/json")
        request.META["CONTENT_LENGTH"] = str(MAX_BODY_BYTES + 1)
        request._stream = BytesIO(b'{"a": 1}')
        data, error = parse_json_body(request)
        self.assertIsNone(data)
        assert error is not None
        self.assertEqual(error.status_code, 413)
