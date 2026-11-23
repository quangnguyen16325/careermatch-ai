import io

import docx
import pypdf
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.parsers import (
    FileParseError,
    extract_career_sections,
    extract_text_from_docx,
    extract_text_from_pdf,
)
from app.services import extract_and_normalize_skills, normalize_skill

client = TestClient(app)

DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def create_sample_pdf() -> bytes:
    writer = pypdf.PdfWriter()
    writer.add_blank_page(width=72, height=72)
    buffer = io.BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


def create_sample_docx(
    paragraphs: list[str],
    table_rows: list[list[str]] | None = None,
) -> bytes:
    doc = docx.Document()
    for p in paragraphs:
        doc.add_paragraph(p)
    if table_rows:
        table = doc.add_table(rows=len(table_rows), cols=len(table_rows[0]))
        for r_idx, row in enumerate(table_rows):
            for c_idx, val in enumerate(row):
                table.cell(r_idx, c_idx).text = val
    buffer = io.BytesIO()
    doc.save(buffer)
    return buffer.getvalue()


# CM-101 Tests: PDF text extraction
def test_pdf_extraction_empty_file():
    with pytest.raises(FileParseError) as exc_info:
        extract_text_from_pdf(b"")
    assert "empty" in str(exc_info.value)


def test_pdf_extraction_corrupt_file():
    with pytest.raises(FileParseError) as exc_info:
        extract_text_from_pdf(b"not a valid pdf content")
    assert "Malformed" in str(exc_info.value)


def test_pdf_extraction_scanned_or_blank_pdf():
    blank_pdf = create_sample_pdf()
    with pytest.raises(FileParseError) as exc_info:
        extract_text_from_pdf(blank_pdf)
    assert exc_info.value.error_code == "CV_TEXT_UNREADABLE"


# CM-102 Tests: DOCX parsing
def test_docx_extraction_valid_with_table():
    content = create_sample_docx(
        paragraphs=["Alex Nguyen", "Software Engineer"],
        table_rows=[["Skill", "Level"], ["Python", "Advanced"]],
    )
    extracted = extract_text_from_docx(content)
    assert "Alex Nguyen" in extracted
    assert "Software Engineer" in extracted
    assert "Python | Advanced" in extracted


def test_docx_extraction_empty_and_corrupt():
    with pytest.raises(FileParseError):
        extract_text_from_docx(b"")

    with pytest.raises(FileParseError):
        extract_text_from_docx(b"PK corrupt docx zip")


# CM-103 Tests: Career profile sections
def test_career_sections_extraction():
    cv_text = """
    Alex Nguyen
    Summary: Seeking a software engineering internship to contribute to backend systems.
    Education:
    - Bachelor of Computer Science, HCMUT (2022-2026)
    Experience:
    - Software Intern at TechCorp (Jun 2024 - Sep 2024)
    Projects:
    - CareerMatch AI: Developed NestJS and FastAPI services.
    Certificates:
    - AWS Certified Cloud Practitioner
    """
    sections = extract_career_sections(cv_text)
    assert sections["career_goal"] is not None
    assert "software engineering internship" in sections["career_goal"]
    assert any("HCMUT" in e for e in sections["education"])
    assert any("TechCorp" in exp for exp in sections["experience"])
    assert any("CareerMatch AI" in p for p in sections["projects"])
    assert any("AWS" in c for c in sections["certificates"])


# CM-104 Tests: Skill extraction & catalog normalization
def test_skill_alias_normalization():
    assert normalize_skill("NodeJS") == "node.js"
    assert normalize_skill("node.js") == "node.js"
    assert normalize_skill("ReactJS") == "react"
    assert normalize_skill("Postgres") == "postgresql"
    assert normalize_skill("psql") == "postgresql"
    assert normalize_skill("fastapi") == "fastapi"


def test_skill_extraction_and_evidence():
    text = (
        "Experienced with NodeJS and ReactJS development. "
        "Also built databases using Postgresql and containerized with Docker."
    )
    skills = extract_and_normalize_skills(text)
    skill_names = [s.name for s in skills]

    assert "node.js" in skill_names
    assert "react" in skill_names
    assert "postgresql" in skill_names
    assert "docker" in skill_names

    # Verify evidence context
    for s in skills:
        assert s.evidence is not None
        assert s.confidence >= 0.85


# API endpoint tests for file parsing
def test_parse_file_endpoint_docx():
    docx_bytes = create_sample_docx(["John Doe", "Skills: Python, Git"])
    response = client.post(
        "/v1/cv/parse-file",
        files={"file": ("cv.docx", docx_bytes, DOCX_MIME)},
    )
    assert response.status_code == 200
    assert "John Doe" in response.json()["text"]
    assert response.json()["filename"] == "cv.docx"


def test_parse_file_endpoint_unsupported_format():
    response = client.post(
        "/v1/cv/parse-file",
        files={"file": ("cv.txt", b"plain text", "text/plain")},
    )
    assert response.status_code == 415
