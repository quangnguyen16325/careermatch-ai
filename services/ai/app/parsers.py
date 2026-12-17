# Adapted from Noooark PR #158 (8673ef3); resource bounds and safe failures added for CM-105.
import io
import re

import docx
import pypdf


class FileParseError(Exception):
    """Raised when CV document cannot be parsed or contains no readable text."""

    def __init__(self, message: str, error_code: str = "CV_TEXT_UNREADABLE"):
        super().__init__(message)
        self.message = message
        self.error_code = error_code


def extract_text_from_pdf(content: bytes, max_pages: int = 20) -> str:
    """Bounded PDF extraction; never silently omit pages or accept encryption."""
    try:
        reader = pypdf.PdfReader(io.BytesIO(content), strict=True)
        if reader.is_encrypted or not reader.pages:
            raise FileParseError("No readable PDF")
        if len(reader.pages) > max_pages:
            raise FileParseError("Document limit", "CV_DOCUMENT_LIMIT_EXCEEDED")
        parts = []
        length = 0
        for page in reader.pages:
            value = (page.extract_text() or "").strip()
            if not value:
                continue
            length += len(value) + (2 if parts else 0)
            if length > 100_000:
                raise FileParseError("Text limit", "CV_TEXT_TOO_LONG")
            parts.append(value)
        text = "\n\n".join(parts).strip()
        if not text:
            raise FileParseError("No readable PDF text")
        return text
    except FileParseError:
        raise
    except Exception:
        raise FileParseError("Unreadable PDF") from None


def extract_text_from_docx(content: bytes, max_paragraphs: int = 500) -> str:
    """Paragraph/table extraction after ZIP safety checks in document_worker."""
    try:
        document = docx.Document(io.BytesIO(content))
        paragraphs = rows = length = 0
        lines = []

        def append_line(value: str) -> None:
            nonlocal length
            if value:
                length += len(value) + bool(lines)
                if length > 100_000:
                    raise FileParseError("Text limit", "CV_TEXT_TOO_LONG")
                lines.append(value)

        for block in document.iter_inner_content():
            if isinstance(block, docx.text.paragraph.Paragraph):
                paragraphs += 1
                if paragraphs > max_paragraphs:
                    raise FileParseError("Paragraph limit", "CV_DOCUMENT_LIMIT_EXCEEDED")
                append_line(block.text.strip())
                continue
            for row in block.rows:
                rows += 1
                cells = row.cells
                if rows > 500 or len(cells) > 30:
                    raise FileParseError("Table limit", "CV_DOCUMENT_LIMIT_EXCEEDED")
                values = [cell.text.strip() for cell in cells]
                append_line(" | ".join(value for value in values if value))
        text = "\n".join(lines)
        if not text:
            raise FileParseError("No readable DOCX text")
        return text
    except FileParseError:
        raise
    except Exception:
        raise FileParseError("Unreadable DOCX") from None


SECTION_PATTERNS = {
    "skills": re.compile(r"^(?:skills?|kỹ năng|technical skills?|core competencies)\b", re.I),
    "education": re.compile(
        r"^(?:education|học vấn & bằng cấp|học vấn|academic|qualifications?)\b\s*[:\n]?",
        re.IGNORECASE,
    ),
    "experience": re.compile(
        r"^(?:experience|kinh nghiệm|work experience|employment|lịch sử làm việc)\b\s*[:\n]?",
        re.IGNORECASE,
    ),
    "projects": re.compile(
        r"^(?:projects?|dự án|personal projects?|key projects?)\b\s*[:\n]?",
        re.IGNORECASE,
    ),
    "certificates": re.compile(
        r"^(?:certificates?|certifications?|chứng chỉ|licenses?)\b\s*[:\n]?",
        re.IGNORECASE,
    ),
    "career_goal": re.compile(
        r"^(?:career goal|objective|summary|tóm tắt|mục tiêu nghề nghiệp|giới thiệu)\b\s*[:\n]?",
        re.IGNORECASE,
    ),
}


def extract_career_sections(text: str) -> dict[str, list[str] | str | None]:
    """Parse text into structured career profile sections."""
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    sections: dict[str, list[str]] = {
        "education": [],
        "experience": [],
        "projects": [],
        "certificates": [],
    }
    career_goal: str | None = None

    current_section: str | None = None
    goal_lines: list[str] = []

    for line in lines:
        matched_section = None
        remaining_content = ""
        for sec_name, pattern in SECTION_PATTERNS.items():
            match = pattern.search(line)
            if match:
                matched_section = sec_name
                remaining_content = line[match.end() :].strip().lstrip(":- ")
                break

        if matched_section:
            current_section = matched_section
            if remaining_content:
                if current_section == "career_goal":
                    goal_lines.append(remaining_content)
                elif current_section in sections:
                    sections[current_section].append(remaining_content)
            continue

        if current_section == "career_goal":
            goal_lines.append(line)
        elif current_section in sections:
            sections[current_section].append(line)

    if goal_lines:
        career_goal = " ".join(goal_lines)

    return {
        **{key: [value[:1000] for value in values[:20]] for key, values in sections.items()},
        "career_goal": career_goal[:1000] if career_goal else None,
    }
