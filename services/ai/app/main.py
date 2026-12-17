from typing import Annotated
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .advisor import (
    CareerAdvisor,
    CoverLetterResponse,
    CvImprovementResponse,
    CvReviewRequest,
    CvReviewResponse,
    ImprovementContext,
    JobComparisonRequest,
    JobComparisonResponse,
    JobFitAdviceRequest,
    JobFitAdviceResponse,
    StarImprovementResponse,
    StartupTeammateFitRequest,
    StartupTeammateFitResponse,
)
from .config import settings
from .document_api import router as document_router
from .embeddings import MOCK_EMBEDDING_MODEL, calculate_semantic_similarity, generate_embedding
from .provider import ExtractionProvider, GeminiProvider, GroqProvider, ProviderFailure
from .schemas import (
    CorrelationId,
    CvAnalysisRequest,
    CvAnalysisResponse,
    EmbeddingRequest,
    EmbeddingResponse,
    ErrorResponse,
    HealthResponse,
    MatchRequest,
    MatchResponse,
    ReadinessResponse,
    SemanticSimilarityRequest,
    SemanticSimilarityResponse,
)
from .services import analyze_cv, calculate_match

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Structured, explainable AI assistance. Hiring decisions remain human decisions.",
)


app.include_router(document_router)

gemini_provider = GeminiProvider(settings)
groq_provider = GroqProvider(settings)
career_advisor = CareerAdvisor(settings)


def get_career_advisor() -> CareerAdvisor:
    return career_advisor


CorrelationHeader = Annotated[CorrelationId | None, Header(alias="X-Correlation-ID")]


def trace_response(response: Response, header: str | None, body: str | None) -> str:
    correlation_id = header or body or str(uuid4())
    response.headers["X-Correlation-ID"] = correlation_id
    return correlation_id


def get_extraction_provider() -> ExtractionProvider:
    return groq_provider if settings.llm_provider == "groq" else gemini_provider


@app.exception_handler(ProviderFailure)
async def provider_error(_request, error: ProviderFailure):
    headers = {"Cache-Control": "no-store"}
    if error.retry_after is not None:
        headers["Retry-After"] = str(error.retry_after)
    return JSONResponse(
        status_code=error.status,
        headers=headers,
        content={
            "error_code": error.code,
            "message": "AI request failed. Check provider configuration or retry later.",
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_error(_request, _error):
    # FastAPI's default validation detail can include the entire private CV input.
    return JSONResponse(
        status_code=422,
        headers={"Cache-Control": "no-store"},
        content={
            "error_code": "AI_INVALID_REQUEST",
            "message": "Invalid AI request.",
        },
    )


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        provider=settings.llm_provider,
    )


@app.get(
    "/health/ready", response_model=ReadinessResponse, responses={503: {"model": ErrorResponse}}
)
def readiness() -> ReadinessResponse:
    if settings.llm_provider != "mock" and not (
        settings.llm_provider in {"gemini", "groq"} and settings.external_provider_configured()
    ):
        raise ProviderFailure("AI_CONFIGURATION_ERROR", 503)
    return ReadinessResponse(**health().model_dump())


@app.post(
    "/v1/cv/analyze",
    response_model=CvAnalysisResponse,
    responses={status: {"model": ErrorResponse} for status in (403, 422, 429, 502, 503, 504)},
)
async def cv_analysis(
    request: CvAnalysisRequest,
    response: Response,
    provider: Annotated[ExtractionProvider, Depends(get_extraction_provider)],
    correlation_header: CorrelationHeader = None,
) -> CvAnalysisResponse:
    correlation_id = trace_response(response, correlation_header, request.correlation_id)
    response.headers["Cache-Control"] = "no-store"
    if not request.text.strip():
        raise ProviderFailure("CV_TEXT_EMPTY", 422)
    actual_model = "mock-keyword" if settings.llm_provider == "mock" else settings.llm_model
    if (
        request.expected_provider is not None and request.expected_provider != settings.llm_provider
    ) or (request.expected_model is not None and request.expected_model != actual_model):
        raise ProviderFailure("AI_CONFIGURATION_ERROR")
    if settings.llm_provider in {"gemini", "groq"}:
        if not request.consent_to_external_processing:
            raise ProviderFailure("AI_CONSENT_REQUIRED", 403)
        return await provider.analyze(request.text, correlation_id)
    if settings.llm_provider != "mock":
        raise ProviderFailure("AI_CONFIGURATION_ERROR")
    return analyze_cv(request.text, "mock", correlation_id)


@app.post(
    "/v1/matches/calculate", response_model=MatchResponse, responses={422: {"model": ErrorResponse}}
)
def match(
    request: MatchRequest,
    response: Response,
    correlation_header: CorrelationHeader = None,
) -> MatchResponse:
    result = calculate_match(request, semantic_percent=settings.match_semantic_percent)
    result.correlation_id = trace_response(response, correlation_header, request.correlation_id)
    return result


@app.post(
    "/v1/embeddings",
    response_model=EmbeddingResponse,
    responses={422: {"model": ErrorResponse}},
)
def create_embedding(
    request: EmbeddingRequest,
    response: Response,
    correlation_header: CorrelationHeader = None,
) -> EmbeddingResponse:
    vector = generate_embedding(
        text=request.text,
        dimensions=request.dimensions,
        model=MOCK_EMBEDDING_MODEL,
    )
    return EmbeddingResponse(
        vector=vector,
        dimensions=len(vector),
        model=MOCK_EMBEDDING_MODEL,
        correlation_id=trace_response(response, correlation_header, request.correlation_id),
    )


@app.post(
    "/v1/matches/semantic",
    response_model=SemanticSimilarityResponse,
    responses={422: {"model": ErrorResponse}},
)
def compute_semantic_similarity(
    request: SemanticSimilarityRequest,
    response: Response,
    correlation_header: CorrelationHeader = None,
) -> SemanticSimilarityResponse:
    similarity = calculate_semantic_similarity(request.text_a, request.text_b, request.dimensions)
    return SemanticSimilarityResponse(
        similarity=similarity,
        dimensions=request.dimensions,
        model=MOCK_EMBEDDING_MODEL,
        correlation_id=trace_response(response, correlation_header, request.correlation_id),
    )


@app.post(
    "/v1/advisor/cv-review",
    response_model=CvReviewResponse,
    responses={status: {"model": ErrorResponse} for status in (403, 422, 429, 502, 503, 504)},
)
async def advisor_cv_review(
    request: CvReviewRequest,
    response: Response,
    advisor: Annotated[CareerAdvisor, Depends(get_career_advisor)],
    correlation_header: CorrelationHeader = None,
) -> CvReviewResponse:
    correlation_id = trace_response(response, correlation_header, request.correlation_id)
    response.headers["Cache-Control"] = "no-store"
    return await advisor.review_cv(request, correlation_id)


@app.post(
    "/v1/advisor/job-fit",
    response_model=JobFitAdviceResponse,
    responses={status: {"model": ErrorResponse} for status in (403, 422, 429, 502, 503, 504)},
)
async def advisor_job_fit(
    request: JobFitAdviceRequest,
    response: Response,
    advisor: Annotated[CareerAdvisor, Depends(get_career_advisor)],
    correlation_header: CorrelationHeader = None,
) -> JobFitAdviceResponse:
    correlation_id = trace_response(response, correlation_header, request.correlation_id)
    response.headers["Cache-Control"] = "no-store"
    return await advisor.advise_job_fit(request, correlation_id)


@app.post(
    "/v1/advisor/improvement/cv-preview",
    response_model=CvImprovementResponse,
    responses={status: {"model": ErrorResponse} for status in (403, 422, 429, 502, 503, 504)},
)
async def advisor_cv_improvement(
    request: ImprovementContext,
    response: Response,
    advisor: Annotated[CareerAdvisor, Depends(get_career_advisor)],
    correlation_header: CorrelationHeader = None,
) -> CvImprovementResponse:
    correlation_id = trace_response(response, correlation_header, request.correlation_id)
    response.headers["Cache-Control"] = "no-store"
    return await advisor.generate_cv_improvement(request, correlation_id)


@app.post(
    "/v1/advisor/improvement/star-examples",
    response_model=StarImprovementResponse,
    responses={status: {"model": ErrorResponse} for status in (403, 422, 429, 502, 503, 504)},
)
async def advisor_star_improvement(
    request: ImprovementContext,
    response: Response,
    advisor: Annotated[CareerAdvisor, Depends(get_career_advisor)],
    correlation_header: CorrelationHeader = None,
) -> StarImprovementResponse:
    correlation_id = trace_response(response, correlation_header, request.correlation_id)
    response.headers["Cache-Control"] = "no-store"
    return await advisor.generate_star_examples(request, correlation_id)


@app.post(
    "/v1/advisor/improvement/cover-letter",
    response_model=CoverLetterResponse,
    responses={status: {"model": ErrorResponse} for status in (403, 422, 429, 502, 503, 504)},
)
async def advisor_cover_letter(
    request: ImprovementContext,
    response: Response,
    advisor: Annotated[CareerAdvisor, Depends(get_career_advisor)],
    correlation_header: CorrelationHeader = None,
) -> CoverLetterResponse:
    correlation_id = trace_response(response, correlation_header, request.correlation_id)
    response.headers["Cache-Control"] = "no-store"
    return await advisor.generate_cover_letter(request, correlation_id)


@app.post(
    "/v1/advisor/compare-jobs",
    response_model=JobComparisonResponse,
    responses={status: {"model": ErrorResponse} for status in (403, 422, 429, 502, 503, 504)},
)
async def advisor_compare_jobs(
    request: JobComparisonRequest,
    response: Response,
    advisor: Annotated[CareerAdvisor, Depends(get_career_advisor)],
    correlation_header: CorrelationHeader = None,
) -> JobComparisonResponse:
    correlation_id = trace_response(response, correlation_header, request.correlation_id)
    response.headers["Cache-Control"] = "no-store"
    return await advisor.compare_jobs(request, correlation_id)


@app.post(
    "/v1/advisor/startup-fit",
    response_model=StartupTeammateFitResponse,
    responses={status: {"model": ErrorResponse} for status in (403, 422, 429, 502, 503, 504)},
)
async def advisor_startup_fit(
    request: StartupTeammateFitRequest,
    response: Response,
    advisor: Annotated[CareerAdvisor, Depends(get_career_advisor)],
    correlation_header: CorrelationHeader = None,
) -> StartupTeammateFitResponse:
    correlation_id = trace_response(response, correlation_header, request.correlation_id)
    response.headers["Cache-Control"] = "no-store"
    return await advisor.advise_startup_fit(request, correlation_id)
