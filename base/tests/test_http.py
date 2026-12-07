"""parse_json_body behaviour (RNF-05): 16 KiB budget, 415/413/400."""

from io import BytesIO

from django.test import RequestFactory, TestCase

from base.http import MAX_BODY_BYTES, parse_json_body

CONTACT_URL = "/api/contact/"


class ParseJsonBodyTests(TestCase):
    def setUp(self):
        self.factory = RequestFactory()

    def post(self, body: bytes, content_type="application/json", with_length=True):
        request = self.factory.post(CONTACT_URL, data=body, content_type=content_type)
        # An empty body makes RequestFactory skip the content type; force it
        # so the tests exercise the parse path, not the 415 path.
        request.META.setdefault("CONTENT_TYPE", content_type)
        if not with_length:
            request.META.pop("CONTENT_LENGTH", None)
        return parse_json_body(request)

    def test_valid_json_object_is_returned(self):
        data, error = self.post(b'{"company": "Engendrar"}')
        self.assertEqual(data, {"company": "Engendrar"})
        self.assertIsNone(error)

    def test_empty_body_returns_empty_dict(self):
        data, error = self.post(b"")
        self.assertEqual(data, {})
        self.assertIsNone(error)

    def test_wrong_content_type_is_rejected_415(self):
        data, error = self.post(b'{"x": 1}', content_type="text/plain")
        self.assertIsNone(data)
        self.assertEqual(error.status_code, 415)

    def test_body_above_budget_is_rejected_before_parse_413(self):
        payload = b'{"a": "' + b"z" * (MAX_BODY_BYTES + 1) + b'"}'
        data, error = self.post(payload)
        self.assertIsNone(data)
        self.assertEqual(error.status_code, 413)

    def test_exactly_the_budget_is_accepted(self):
        # 16 KiB exactly: a JSON object padded with a digit array.
        obj = b'{"pad": [' + b",".join(b"1" for _ in range(8187)) + b"]}"
        self.assertEqual(len(obj), MAX_BODY_BYTES)
        data, error = self.post(obj)
        self.assertIsNotNone(data)
        self.assertIsNone(error)

    def test_utf8_content_is_decoded(self):
        data, error = self.post('{"company": "Construção Mecânica — São Paulo"}'.encode())
        self.assertEqual(data["company"], "Construção Mecânica — São Paulo")
        self.assertIsNone(error)

    def test_invalid_utf8_is_400(self):
        data, error = self.post(b'{"company": "\xff\xfe"}')
        self.assertIsNone(data)
        self.assertEqual(error.status_code, 400)

    def test_chunked_body_without_content_length_is_capped(self):
        payload = b'{"a": "' + b"z" * (MAX_BODY_BYTES + 10) + b'"}'
        data, error = self.post(payload, with_length=False)
        self.assertIsNone(data)
        self.assertEqual(error.status_code, 413)

    def test_chunked_body_within_budget_is_read_from_the_stream(self):
        data, error = self.post(b'{"company": "chunked"}', with_length=False)
        self.assertEqual(data, {"company": "chunked"})
        self.assertIsNone(error)

    def test_invalid_json_is_400(self):
        data, error = self.post(b'{"company": ')
        self.assertIsNone(data)
        self.assertEqual(error.status_code, 400)

    def test_non_object_body_is_400(self):
        data, error = self.post(b"[1, 2, 3]")
        self.assertIsNone(data)
        self.assertEqual(error.status_code, 400)

    def test_declared_length_larger_than_the_body_is_413_before_parse(self):
        # A forged Content-Length must be rejected without reading/parse.
        request = self.factory.post(CONTACT_URL, data=b'{"a": 1}', content_type="application/json")
        request.META["CONTENT_LENGTH"] = str(MAX_BODY_BYTES + 1)
        request._stream = BytesIO(b'{"a": 1}')  # noqa: SLF001 — simulate raw stream
        data, error = parse_json_body(request)
        self.assertIsNone(data)
        self.assertEqual(error.status_code, 413)
