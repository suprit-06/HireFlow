from io import BytesIO
import unittest

from docx import Document
from fastapi import HTTPException
import pdfplumber
from pydantic import ValidationError

from exports import export_document, ExportRequest


class ExportTests(unittest.TestCase):
    sample = "Ren\u00e9e Wilson\nExperience\n- Built APIs & tools for <teams>.\nSkills\nPython"

    def export(self, fmt, text=None):
        result = export_document(ExportRequest(format=fmt, text=text or self.sample))
        self.assertEqual(result.headers["cache-control"], "no-store")
        self.assertIn("." + fmt, result.headers["content-disposition"])
        return result.body

    def test_text_preserves_exact_input(self):
        self.assertEqual(self.export("txt").decode("utf-8"), self.sample)

    def test_word_has_editable_sections_and_bullets(self):
        doc = Document(BytesIO(self.export("docx")))
        self.assertEqual(doc.paragraphs[1].style.name, "Heading 1")
        self.assertEqual(doc.paragraphs[2].style.name, "List Bullet")
        self.assertEqual(doc.paragraphs[2].text, "Built APIs & tools for <teams>.")

    def test_pdf_keeps_unicode_and_paginated_text(self):
        text = self.sample + "\n" + ("- Job history item\n" * 80) + "Final entry"
        with pdfplumber.open(BytesIO(self.export("pdf", text))) as doc:
            self.assertGreater(len(doc.pages), 1)
            first = doc.pages[0].extract_text()
            self.assertIn("Ren\u00e9e Wilson", first)
            self.assertIn("<teams>", first)
            self.assertIn("Final entry", doc.pages[-1].extract_text())

    def test_invalid_inputs(self):
        with self.assertRaises(ValidationError):
            ExportRequest(format="exe", text="sample")
        with self.assertRaises(HTTPException):
            self.export("docx", "\0")
