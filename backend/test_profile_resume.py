import io
import unittest
from unittest.mock import patch

from docx import Document
from fastapi import HTTPException
from fastapi.testclient import TestClient
from reportlab.pdfgen.canvas import Canvas

from auth_fixtures import configure_auth, session
from main import app
from profile_resume import ResumeDetails


LINES = ["Name: Avery Lane", "Role: Product designer", "Location: Bengaluru, India",
         "Skills: Figma, Research", "Summary: I design tools for teams.", "test@example.com"]


def word(lines):
    doc = Document()
    for line in lines:
        doc.add_paragraph(line)
    buffer = io.BytesIO()
    doc.save(buffer)
    return buffer.getvalue()


def pdf():
    buf = io.BytesIO()
    page = Canvas(buf)
    for i, line in enumerate(LINES):
        page.drawString(40, 740 - i * 22, line)
    page.save()
    return buf.getvalue()


@patch("profile_resume.generate")
class ProfileTests(unittest.TestCase):
    def setUp(self):
        configure_auth(self)
        self.api = TestClient(app, base_url="http://localhost:8000", client=("127.0.0.1", 4567))

    def send(self, name, contents, origin="http://localhost:3000"):
        return self.api.post("/profile/resume", headers={"origin": origin, **session()},
                             files={"file": (name, contents)})

    def test_pdf_grounding(self, ai):
        ai.return_value = ResumeDetails(name="Avery Lane", role="Product designer", location="London",
                                       skills=["Figma", "Research", "Invented"], bio="I design tools for teams.")
        result = self.send("resume.PDF", pdf())
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.headers["cache-control"], "no-store")
        profile = result.json()["profile"]
        self.assertEqual(profile["skills"], "Figma, Research")
        self.assertEqual(profile["location"], "")
        self.assertNotIn("test@example.com", ai.call_args.args[1]["resume"])

    def test_word_fallback(self, ai):
        ai.side_effect = HTTPException(429, "Quota")
        result = self.send("resume.docx", word(LINES)).json()
        self.assertTrue(result["limited"])
        self.assertEqual(result["profile"], dict(name="Avery Lane", role="Product designer",
            skills="Figma, Research", location="Bengaluru, India", bio="I design tools for teams."))

    def test_invalid_files(self, ai):
        for name, data in [("x.doc", b"no"), ("x.docx", b"no"), ("x.pdf", b"no"), ("x.docx", word([]))]:
            self.assertEqual(self.send(name, data).status_code, 400)
        self.assertEqual(self.send("x.docx", b"x" * 5242881).status_code, 413)
        self.assertEqual(self.send("x.pdf", pdf(), "https://other.example").status_code, 403)
        ai.assert_not_called()
