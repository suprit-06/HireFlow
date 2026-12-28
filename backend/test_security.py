import io
import os
import unittest
from unittest.mock import patch
from zipfile import ZipFile

from fastapi.testclient import TestClient
from jwt.exceptions import PyJWKClientConnectionError

from auth_fixtures import configure_auth, session
from main import app
from protection import RequestBudget, TEXT_BYTES

LOCAL = "http://localhost:3000"


class SecurityTests(unittest.TestCase):
    def setUp(self):
        limit = patch("protection.budget", RequestBudget())
        limit.start()
        self.addCleanup(limit.stop)
        self.api = TestClient(app, base_url="http://localhost:8000", client=("127.0.0.1", 4567))
        self.api.headers.update({"Origin": LOCAL})
        self.keys = configure_auth(self)

    def test_host_and_browser_origins(self):
        self.assertEqual(self.api.get("/health", headers={"Host":"other.example"}).status_code, 400)
        for origin, expected in [(LOCAL,200), ("https://other.example",400)]:
            response = self.api.options("/resume/analyze", headers={
                "Origin":origin, "Access-Control-Request-Method":"POST"})
            self.assertEqual(response.status_code, expected)
            self.assertNotIn("access-control-allow-credentials", response.headers)
        self.assertEqual(self.api.get("/docs").status_code, 404)

    def test_errors_do_not_reflect_private_text(self):
        response = self.api.post("/interview/start", headers=session(), json={"name":"private" * 25, "jd_text":"private"})
        self.assertEqual(response.status_code,422)
        self.assertNotIn("private", response.text)
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertEqual(response.headers["x-content-type-options"], "nosniff")

    def test_tools_require_session_even_on_localhost(self):
        path = "/interview/11111111-1111-4111-8111-111111111111"
        for route in ("/resume/analyze", "/resume/tailor", "/profile/resume", "/export",
                      "/interview/start", path + "/respond"):
            with self.subTest(route=route):
                self.assertEqual(self.api.post(route, json={}).status_code, 401)
        for route in ("/summary", "/transcript"):
            self.assertEqual(self.api.get(path + route, headers={"X-Interview-Token": "old"}).status_code, 401)
        for retired in ("/screen-local", "/tailor-local", "/export-local", "/profile-resume-local"):
            self.assertEqual(self.api.post(retired, json={}).status_code, 404)
        self.keys.assert_not_called()

    def test_invalid_sessions(self):
        for claims, expected in [({"exp": 1}, 401), ({"nbf": 4102444800}, 401),
                                 ({"iss": "https://other.example"}, 401), ({"azp": "https://other.example"}, 403),
                                 ({"sid": None}, 401), ({"sts": "pending"}, 401), ({"sub": ""}, 401)]:
            with self.subTest(claims=claims):
                self.assertEqual(self.api.post("/export", json={}, headers=session(**claims)).status_code, expected)
        invalid = session()
        invalid["Authorization"] = invalid["Authorization"].rsplit(".", 1)[0] + ".AAAA"
        self.assertEqual(self.api.post("/export", json={}, headers=invalid).status_code, 401)

    def test_hosted_access(self):
        site = "https://app.example.com"
        with patch("authentication.allowed_origins", return_value={site}):
            response = self.api.post("/export", headers={"Origin": site, **session(azp=site)},
                                     json={"text":"Resume", "format":"pdf"})
            self.assertEqual(response.status_code, 200)
            self.assertTrue(response.content.startswith(b"%PDF"))
            self.assertEqual(self.api.post("/export", headers=session(), json={}).status_code, 403)

    def test_unauthenticated_saved_data_denied(self):
        self.assertEqual(self.api.get("/screenings").status_code,401)
        self.assertEqual(self.api.post("/screen", data={"resume_id":"demo","jd_text":"test"}).status_code,401)

    def test_clerk_configuration_or_network_unavailable(self):
        with patch.dict(os.environ, {"CLERK_ISSUER": ""}):
            self.assertEqual(self.api.post("/export", headers=session(), json={}).status_code, 503)
        self.keys.assert_not_called()
        self.keys.return_value.get_signing_key.side_effect = PyJWKClientConnectionError("offline")
        self.assertEqual(self.api.post("/export", headers=session(), json={}).status_code, 503)

    @patch.dict(os.environ, {"SUPABASE_URL": "https://project.example.com", "GEMINI_API_KEY": "test-only"})
    @patch("main.get_supabase")
    @patch("main.save_remote")
    def test_supabase_interviews_use_only_verified_owner(self, save, client):
        headers = session(iss="https://project.example.com/auth/v1")
        data = {"name": "Avery", "jd_text": "Design accessible interfaces."}
        auth = client.return_value.auth.get_user
        auth.return_value.user = None
        self.assertEqual(self.api.post("/interview/start", headers=headers, json=data).status_code, 401)
        save.assert_not_called()
        auth.return_value.user = unittest.mock.Mock(id="verified-owner")
        self.assertEqual(self.api.post("/interview/start", headers=headers, json=data).status_code, 200)
        self.assertEqual(save.call_args.args[1], "verified-owner")
        self.keys.assert_not_called()

    def test_body_limit_and_rate(self):
        response = self.api.post("/interview/start", content=b"x" * (TEXT_BYTES+1))
        self.assertEqual(response.status_code,413)
        with patch("protection.budget",RequestBudget(limit=1)):
            self.api.post("/interview/start", json={})
            response = self.api.post("/interview/start", json={})
            self.assertEqual(response.status_code,429)
            self.assertEqual(response.headers["retry-after"],"60")

    def test_wrong_file_types_rejected_before_model(self):
        data = io.BytesIO()
        with ZipFile(data, "w") as archive:
            archive.writestr("example.txt", "Example document")
        for filename in ["wrong.docx", "wrong.pdf"]:
            response = self.api.post("/profile/resume", headers=session(), files={"file":(filename,data.getvalue())})
            self.assertEqual(response.status_code,400)
