import asyncio
import json
import os
import sys
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from .provider import ProviderFailure
from .schemas import ErrorResponse

router = APIRouter()
inflight = 0
DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


class DocumentText(BaseModel):
    text: str = Field(min_length=1, max_length=100000)
    parser_version: str


@router.post(
    "/v1/documents/extract",
    response_model=DocumentText,
    responses={status: {"model": ErrorResponse} for status in (413, 415, 422, 429, 504)},
)
async def extract_document(request: Request):
    global inflight
    mime = request.headers.get("content-type", "").split(";")[0].strip()
    if mime not in ("application/pdf", DOCX):
        raise ProviderFailure("UNSUPPORTED_CV_TYPE", 415)
    if inflight >= 2:
        raise ProviderFailure("AI_BUSY", 429, 1)
    inflight += 1
    process = None
    try:

        async def work():
            nonlocal process
            content = bytearray()
            async for chunk in request.stream():
                if len(content) + len(chunk) > 10 * 1024 * 1024:
                    raise ProviderFailure("FILE_TOO_LARGE", 413)
                content.extend(chunk)
            if not content:
                raise ProviderFailure("CV_TEXT_UNREADABLE", 422)
            process = await asyncio.create_subprocess_exec(
                sys.executable,
                "-m",
                "app.document_worker",
                mime,
                stdin=asyncio.subprocess.PIPE,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.DEVNULL,
                cwd=Path(__file__).resolve().parents[1],
                env={
                    "PATH": os.environ.get("PATH", ""),
                    "LANG": "C.UTF-8",
                    "PYTHONNOUSERSITE": "1",
                    "PYTHONDONTWRITEBYTECODE": "1",
                },
            )
            output, _ = await process.communicate(bytes(content))
            if process.returncode != 0 or len(output) > 512 * 1024:
                raise ProviderFailure("CV_DOCUMENT_LIMIT_EXCEEDED", 422)
            try:
                result = json.loads(output)
            except ValueError:
                raise ProviderFailure("CV_TEXT_UNREADABLE", 422) from None
            if not isinstance(result, dict):
                raise ProviderFailure("CV_TEXT_UNREADABLE", 422)
            if "error_code" in result:
                code = result["error_code"]
                if code not in {
                    "CV_TEXT_UNREADABLE",
                    "CV_TEXT_TOO_LONG",
                    "CV_DOCUMENT_LIMIT_EXCEEDED",
                }:
                    code = "CV_TEXT_UNREADABLE"
                raise ProviderFailure(code, 422)
            return JSONResponse(result, headers={"Cache-Control": "no-store"})

        try:
            return await asyncio.wait_for(work(), timeout=20)
        except TimeoutError:
            raise ProviderFailure("CV_PARSE_TIMEOUT", 504) from None
    finally:
        if process and process.returncode is None:
            process.kill()
            await process.wait()
        inflight -= 1
