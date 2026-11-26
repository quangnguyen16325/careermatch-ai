import io
import zipfile

import docx
import pypdf
import pytest
from fastapi.testclient import TestClient
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from app.main import app

DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def pdf_bytes(text="Python Docker Git", pages=1, encrypted=False):
    writer = pypdf.PdfWriter()
    for _ in range(pages):
        page = writer.add_blank_page(612, 792)
        font = DictionaryObject(
            {
                NameObject("/Type"): NameObject("/Font"),
                NameObject("/Subtype"): NameObject("/Type1"),
                NameObject("/BaseFont"): NameObject("/Helvetica"),
            }
        )
        page[NameObject("/Resources")] = DictionaryObject(
            {NameObject("/Font"): DictionaryObject({NameObject("/F1"): writer._add_object(font)})}
        )
        stream = DecodedStreamObject()
        stream.set_data(f"BT /F1 12 Tf 40 700 Td ({text}) Tj ET".encode())
        page[NameObject("/Contents")] = writer._add_object(stream)
    if encrypted:
        writer.encrypt("secret")
    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()


def docx_bytes(text="Python Docker Git"):
    document = docx.Document()
    document.add_paragraph(text)
    table = document.add_table(rows=1, cols=1)
    table.cell(0, 0).text = "TypeScript"
    output = io.BytesIO()
    document.save(output)
    return output.getvalue()


@pytest.mark.parametrize("mime,content", [("application/pdf", pdf_bytes()), (DOCX, docx_bytes())])
def test_real_subprocess_parses_pdf_and_docx(mime, content):
    with TestClient(app) as client:
        response = client.post(
            "/v1/documents/extract", content=content, headers={"Content-Type": mime}
        )
    assert response.status_code == 200, response.text
    assert "Python" in response.json()["text"]
    assert response.json()["parser_version"] == "private-document-v1"
    assert response.headers["Cache-Control"] == "no-store"


@pytest.mark.parametrize(
    "content",
    [
        b"private malformed text",
        b"%PDF-1.7\nprivate broken file\n%%EOF",
        pdf_bytes("", encrypted=True),
        pdf_bytes("", pages=21),
    ],
)
def test_bad_encrypted_or_overlong_documents_fail_safely(content):
    with TestClient(app) as client:
        response = client.post(
            "/v1/documents/extract", content=content, headers={"Content-Type": "application/pdf"}
        )
    assert response.status_code == 422
    assert response.json()["error_code"] in ["CV_TEXT_UNREADABLE", "CV_DOCUMENT_LIMIT_EXCEEDED"]
    assert "private" not in response.text


def test_docx_zip_bomb_and_xml_entities_rejected():
    for name, value in [
        ("bomb.txt", b"a" * (21 * 1024 * 1024)),
        ("word/document.xml", b'<!DOCTYPE x [<!ENTITY secret SYSTEM "file:///etc/passwd">]>'),
    ]:
        output = io.BytesIO()
        with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("[Content_Types].xml", "<Types/>")
            archive.writestr(name, value)
        with TestClient(app) as client:
            response = client.post(
                "/v1/documents/extract", content=output.getvalue(), headers={"Content-Type": DOCX}
            )
        assert response.status_code == 422
        assert "root:" not in response.text


def test_missing_oversized_and_unsupported_bodies():
    with TestClient(app) as client:
        assert (
            client.post(
                "/v1/documents/extract", content=b"", headers={"Content-Type": DOCX}
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/v1/documents/extract",
                content=b"a" * (10 * 1024 * 1024 + 1),
                headers={"Content-Type": DOCX},
            ).status_code
            == 413
        )
        assert (
            client.post(
                "/v1/documents/extract", content=b"data", headers={"Content-Type": "text/html"}
            ).status_code
            == 415
        )


def test_pdf_text_limit_includes_only_emitted_page_separators():
    from app.parsers import FileParseError, extract_text_from_pdf

    at_limit = "x" * 49_999
    assert extract_text_from_pdf(pdf_bytes(at_limit, pages=2)) == at_limit + "\n\n" + at_limit
    with pytest.raises(FileParseError) as error:
        extract_text_from_pdf(pdf_bytes(at_limit + "x", pages=2))
    assert error.value.error_code == "CV_TEXT_TOO_LONG"


def test_pdf_without_text_returns_the_unreadable_document_code():
    with TestClient(app) as client:
        result = client.post("/v1/documents/extract", content=pdf_bytes(""),
                             headers={"Content-Type": "application/pdf"})
    assert result.status_code == 422
    assert result.json()["error_code"] == "CV_TEXT_UNREADABLE"


def test_interleaved_docx_tables_stay_under_their_source_headings():
    document = docx.Document()
    for heading, value in [("Education:", "BSc"), ("Experience:", "Developer")]:
        document.add_paragraph(heading)
        document.add_table(rows=1, cols=1).cell(0, 0).text = value
    stream = io.BytesIO()
    document.save(stream)
    with TestClient(app) as client:
        parsed = client.post("/v1/documents/extract", content=stream.getvalue(),
                             headers={"Content-Type": DOCX})
        assert parsed.status_code == 200
        text = parsed.json()["text"]
        assert text == "Education:\nBSc\nExperience:\nDeveloper"
        analyzed = client.post("/v1/cv/analyze", json={"text": text})
    assert analyzed.status_code == 200
    assert analyzed.json()["education"] == ["BSc"]
    assert analyzed.json()["experience"] == ["Developer"]
