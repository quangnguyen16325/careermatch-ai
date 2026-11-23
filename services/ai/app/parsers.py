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
    """Extract text from PDF binary content.

    Detects empty or scanned image documents and malformed files.
    """
    if not content or len(content.strip()) == 0:
        raise FileParseError("PDF file is empty")

    try:
        reader = pypdf.PdfReader(io.BytesIO(content))
    except Exception as e:
        raise FileParseError(f"Malformed PDF file: {e}") from e

    num_pages = len(reader.pages)
    if num_pages == 0:
        raise FileParseError("PDF contains no pages")

    pages_to_read = min(num_pages, max_pages)
    extracted_parts: list[str] = []

    for idx in range(pages_to_read):
        try:
            page_text = reader.pages[idx].extract_text() or ""
            if page_text.strip():
                extracted_parts.append(page_text.strip())
        except Exception as e:
            raise FileParseError(f"Error reading page {idx + 1}: {e}") from e

    full_text = "\n\n".join(extracted_parts).strip()
    if not full_text:
        raise FileParseError(
            "Document contains no readable text (likely empty or scanned image)",
            error_code="CV_TEXT_UNREADABLE",
        )

    return full_text


def extract_text_from_docx(content: bytes, max_paragraphs: int = 500) -> str:
    """Extract text from DOCX binary content (paragraphs and tables).

    Detects malformed files and enforces resource bounds.
    """
    if not content or len(content.strip()) == 0:
        raise FileParseError("DOCX file is empty")

    try:
        doc = docx.Document(io.BytesIO(content))
    except Exception as e:
        raise FileParseError(f"Malformed or corrupt DOCX file: {e}") from e

    lines: list[str] = []

    for p in doc.paragraphs[:max_paragraphs]:
        text = p.text.strip()
        if text:
            lines.append(text)

    # Also extract text from tables
    for table in doc.tables:
        for row in table.rows:
            row_cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if row_cells:
                lines.append(" | ".join(row_cells))

    full_text = "\n".join(lines).strip()
    if not full_text:
        raise FileParseError(
            "DOCX contains no readable text content",
            error_code="CV_TEXT_UNREADABLE",
        )

    return full_text


SECTION_PATTERNS = {
    "education": re.compile(
        r"^(?:education|học vấn|học vấn & bằng cấp|academic|qualifications?)\s*[:\n]?",
        re.IGNORECASE,
    ),
    "experience": re.compile(
        r"^(?:experience|kinh nghiệm|work experience|employment|lịch sử làm việc)\s*[:\n]?",
        re.IGNORECASE,
    ),
    "projects": re.compile(
        r"^(?:projects?|dự án|personal projects?|key projects?)\s*[:\n]?",
        re.IGNORECASE,
    ),
    "certificates": re.compile(
        r"^(?:certificates?|certifications?|chứng chỉ|licenses?)\s*[:\n]?",
        re.IGNORECASE,
    ),
    "career_goal": re.compile(
        r"^(?:career goal|objective|summary|tóm tắt|mục tiêu nghề nghiệp|giới thiệu)\s*[:\n]?",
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
                remaining_content = line[match.end():].strip().lstrip(":- ")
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
        "education": sections["education"],
        "experience": sections["experience"],
        "projects": sections["projects"],
        "certificates": sections["certificates"],
        "career_goal": career_goal,
    }
