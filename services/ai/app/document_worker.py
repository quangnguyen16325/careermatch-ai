"""Private subprocess: raw bytes on stdin; bounded JSON text/error on stdout."""

import io
import json
import resource
import sys
import zipfile
from pathlib import PurePosixPath

MAX_BYTES = 10 * 1024 * 1024
DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def safe_docx(content: bytes):
    from .parsers import FileParseError

    try:
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            entries = archive.infolist()
            if len(entries) > 256 or sum(item.file_size for item in entries) > 20 * 1024 * 1024:
                raise ValueError("Archive limits")
            names = set()
            for item in entries:
                name = item.filename
                if (
                    name in names
                    or name.startswith("/")
                    or "\\" in name
                    or ".." in PurePosixPath(name).parts
                    or item.flag_bits & 1
                    or item.compress_type not in (0, 8)
                    or name.lower().endswith("vbaproject.bin")
                ):
                    raise ValueError("Unsafe entry")
                names.add(name)
                data = archive.read(item)
                if name.endswith((".xml", ".rels")):
                    if (
                        len(data) > 1024 * 1024
                        or b"\x00" in data
                        or b"<!DOCTYPE" in data.upper()
                        or b"<!ENTITY" in data.upper()
                    ):
                        raise ValueError("Unsafe XML")
            if not {"[Content_Types].xml", "word/document.xml"}.issubset(names):
                raise ValueError("Missing parts")
    except Exception:
        raise FileParseError("Unreadable DOCX") from None


def main():
    # Apply before importing parser libraries. This is resource isolation, not a full sandbox.
    resource.setrlimit(resource.RLIMIT_AS, (512 * 1024 * 1024, 512 * 1024 * 1024))
    resource.setrlimit(resource.RLIMIT_CPU, (15, 15))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    from .parsers import FileParseError, extract_text_from_docx, extract_text_from_pdf

    try:
        content = sys.stdin.buffer.read(MAX_BYTES + 1)
        if not content or len(content) > MAX_BYTES:
            raise FileParseError("Document limit", "CV_DOCUMENT_LIMIT_EXCEEDED")
        mime = sys.argv[1]
        if mime == "application/pdf" and content.startswith(b"%PDF-"):
            text = extract_text_from_pdf(content)
        elif mime == DOCX and content.startswith(b"PK"):
            safe_docx(content)
            text = extract_text_from_docx(content)
        else:
            raise FileParseError("Unsupported type")
        print(
            json.dumps({"text": text, "parser_version": "private-document-v1"}, ensure_ascii=False)
        )
    except (FileParseError, MemoryError) as error:
        code = (
            error.error_code if isinstance(error, FileParseError) else "CV_DOCUMENT_LIMIT_EXCEEDED"
        )
        print(json.dumps({"error_code": code}))


if __name__ == "__main__":
    main()
