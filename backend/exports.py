"""Build local, in-memory downloads from the exact draft the user reviewed."""
import io
import re
from pathlib import Path
from typing import Literal
from xml.sax.saxutils import escape

from docx import Document
from docx.shared import Inches, Pt, RGBColor
from fastapi import HTTPException, Response
from pydantic import BaseModel, Field
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate


class ExportRequest(BaseModel):
    text: str = Field(min_length=1, max_length=120000)
    format: Literal["pdf", "docx", "txt"]


MIMES = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "txt": "text/plain",
}

# Use installed Unicode fonts and embed only the subset needed in each PDF.
for regular, bold in (
    ("C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/arialbd.ttf"),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
    ("Vera.ttf", "VeraBd.ttf"),
):
    if regular == "Vera.ttf" or (Path(regular).is_file() and Path(bold).is_file()):
        pdfmetrics.registerFont(TTFont("Resume", regular))
        pdfmetrics.registerFont(TTFont("ResumeBold", bold))
        break

HEADINGS = re.compile(
    r"(?:(?:professional|technical|work|relevant|key|core|career|selected|additional) )?"
    r"(?:summary|profile|skills|experience|education|employment|certifications|projects|"
    r"languages|interests|awards|publications|achievements|competencies|objective|training)"
    r":?$|^0[1-4] / ", re.I,
)


def paragraphs(text):
    for i, line in enumerate(filter(None, map(str.strip, text.splitlines()))):
        if HEADINGS.match(line):
            yield "Heading 1", line
        elif re.match(r"^[-*•]\s+", line):
            yield "List Bullet", line[1:].strip()
        elif i == 0 and len(line) < 85:
            yield "Title", line
        else:
            yield "Normal", line


def word(text, buffer):
    doc = Document()
    section = doc.sections[0]
    section.page_width, section.page_height = Inches(8.5), Inches(11)
    section.left_margin = section.right_margin = Inches(1)
    section.top_margin = section.bottom_margin = Inches(1)
    for name, size in (("Title", 18), ("Heading 1", 14), ("Normal", 12), ("List Bullet", 12)):
        style = doc.styles[name]
        style.font.name = "Times New Roman"
        style.font.size = Pt(size)
        style.font.color.rgb = RGBColor(0, 0, 0)
        style.font.bold = size > 12
        fmt = style.paragraph_format
        fmt.keep_with_next = size > 12
        fmt.space_before = Pt(10 if name == "Heading 1" else 0)
        fmt.space_after = Pt(6)
        fmt.line_spacing = 1.1
        for border in style.element.xpath("./w:pPr/w:pBdr"):
            border.getparent().remove(border)
        for fonts in style.element.xpath("./w:rPr/w:rFonts"):
            for attr in list(fonts.attrib):
                if attr.lower().endswith("theme"):
                    del fonts.attrib[attr]
    for name, line in paragraphs(text):
        doc.add_paragraph(line, name)
    doc.save(buffer)


def pdf(text, buffer):
    doc = SimpleDocTemplate(buffer, pagesize=LETTER, leftMargin=56, rightMargin=56,
                            topMargin=50, bottomMargin=50, title="HireFlow")
    story = []
    for name, line in paragraphs(text):
        size = {"Title": 19, "Heading 1": 14}.get(name, 11)
        font = "ResumeBold" if size > 11 else "Resume"
        # A missing glyph would silently corrupt the downloaded resume.
        glyphs = pdfmetrics.getFont(font).face.charToGlyph
        if any(not glyphs.get(ord(c)) for c in line):
            raise HTTPException(422, "The PDF font cannot display some characters. Choose Word or TXT to preserve them.")
        bullet = name == "List Bullet"
        style = ParagraphStyle(name, fontName=font, fontSize=size, leading=size*1.32,
                               spaceAfter=5, spaceBefore=9 if name == "Heading 1" else 0,
                               keepWithNext=size > 11, leftIndent=15 if bullet else 0,
                               bulletFontName=font, bulletFontSize=11)
        story.append(Paragraph(escape(line), style, bulletText="•" if bullet else None))
    doc.build(story)


def export_document(payload: ExportRequest):
    text = payload.text
    if not text.strip() or re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]", text):
        raise HTTPException(422, "The document is empty or contains invalid characters.")
    if payload.format == "txt":
        data = text.encode("utf-8")
    else:
        output = io.BytesIO()
        writer = word if payload.format == "docx" else pdf
        writer(text.expandtabs(4), output)
        data = output.getvalue()
    return Response(data, media_type=MIMES[payload.format], headers={
        "Content-Disposition": f'attachment; filename="hireflow.{payload.format}"',
        "Cache-Control": "no-store",
    })
