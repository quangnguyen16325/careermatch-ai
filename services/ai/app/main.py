from typing import Annotated

from fastapi import FastAPI, File, HTTPException, UploadFile, status

from .config import settings
from .parsers import FileParseError, extract_text_from_docx, extract_text_from_pdf
from .schemas import (
    CvAnalysisRequest,
    CvAnalysisResponse,
    HealthResponse,
    MatchRequest,
    MatchResponse,
    ParseFileResponse,
    ReadinessResponse,
)
from .services import analyze_cv, calculate_match

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Structured, explainable AI assistance. Hiring decisions remain human decisions.",
)


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        provider=settings.llm_provider,
    )


@app.get("/health/ready", response_model=ReadinessResponse)
def readiness() -> ReadinessResponse:
    ready, error_msg = settings.validate_provider_credentials()
    if not ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=error_msg,
        )
    return ReadinessResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        provider=settings.llm_provider,
        provider_ready=True,
    )


@app.post("/v1/cv/parse-file", response_model=ParseFileResponse)
async def parse_cv_file(
    file: Annotated[UploadFile, File(...)],
) -> ParseFileResponse:
    filename = file.filename or "unknown"
    lower_name = filename.lower()
    content = await file.read()

    try:
        if lower_name.endswith(".pdf"):
            text = extract_text_from_pdf(content)
        elif lower_name.endswith(".docx"):
            text = extract_text_from_docx(content)
        else:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Unsupported format. Only PDF and DOCX files are supported.",
            )
        return ParseFileResponse(text=text, filename=filename)
    except FileParseError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"{e.error_code}: {e.message}",
        ) from e


@app.post("/v1/cv/analyze", response_model=CvAnalysisResponse)
def cv_analysis(request: CvAnalysisRequest) -> CvAnalysisResponse:
    return analyze_cv(
        text=request.text,
        provider=settings.llm_provider,
        correlation_id=request.correlation_id,
        simulate_failure=request.simulate_failure,
    )


@app.post("/v1/matches/calculate", response_model=MatchResponse)
def match(request: MatchRequest) -> MatchResponse:
    return calculate_match(request)
