from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

CorrelationId = Annotated[str, Field(max_length=128, pattern=r"^[A-Za-z0-9._:-]+$")]


class HealthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: str
    service: str
    version: str
    provider: str


class ReadinessResponse(HealthResponse):
    provider_ready: Literal[True] = True


class AiErrorCode(StrEnum):
    CV_TEXT_EMPTY = "CV_TEXT_EMPTY"
    CV_DOCUMENT_LIMIT_EXCEEDED = "CV_DOCUMENT_LIMIT_EXCEEDED"
    CV_PARSE_TIMEOUT = "CV_PARSE_TIMEOUT"
    FILE_TOO_LARGE = "FILE_TOO_LARGE"
    UNSUPPORTED_CV_TYPE = "UNSUPPORTED_CV_TYPE"
    CV_TEXT_TOO_LONG = "CV_TEXT_TOO_LONG"
    CV_TEXT_UNREADABLE = "CV_TEXT_UNREADABLE"
    AI_TIMEOUT = "AI_TIMEOUT"
    AI_UNAVAILABLE = "AI_UNAVAILABLE"
    AI_INVALID_RESPONSE = "AI_INVALID_RESPONSE"
    AI_CONFIGURATION_ERROR = "AI_CONFIGURATION_ERROR"
    AI_RATE_LIMITED = "AI_RATE_LIMITED"
    AI_BUSY = "AI_BUSY"
    AI_INVALID_REQUEST = "AI_INVALID_REQUEST"
    AI_CONSENT_REQUIRED = "AI_CONSENT_REQUIRED"


class SkillEvidence(BaseModel):
    name: str = Field(..., description="Normalized skill name")
    confidence: float = Field(ge=0, le=1, description="Confidence score between 0 and 1")
    evidence: str | None = Field(
        default=None,
        description="Context from CV proving skill presence",
    )


class EducationEntry(BaseModel):
    institution: str = Field(..., description="School or university name")
    degree: str | None = Field(default=None, description="Degree or qualification")
    field_of_study: str | None = Field(default=None, description="Major or field of study")
    graduation_year: int | None = None


class ExperienceEntry(BaseModel):
    title: str = Field(..., description="Job or internship title")
    company: str | None = Field(default=None, description="Organization name")
    description: str | None = None
    duration: str | None = None


class ProjectEntry(BaseModel):
    name: str = Field(..., description="Project title")
    description: str | None = None
    technologies: list[str] = Field(default_factory=list)


class CvAnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_provider: Literal["mock", "gemini", "groq"] | None = None
    expected_model: str | None = Field(
        default=None,
        max_length=120,
        pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]*(/[A-Za-z0-9][A-Za-z0-9._-]*)?$",
    )
    consent_to_external_processing: bool = Field(default=False, strict=True)

    text: str = Field(
        min_length=1,
        max_length=100_000,
        description="Raw text content extracted from CV",
    )
    correlation_id: CorrelationId | None = None


class CvAnalysisResponse(BaseModel):
    skills: list[SkillEvidence] = Field(default_factory=list)
    education: list[str] = Field(default_factory=list)
    projects: list[str] = Field(default_factory=list)
    experience: list[str] = Field(default_factory=list)
    certificates: list[str] = Field(default_factory=list)
    career_goal: str | None = None
    prompt_version: str | None = None
    provider: str = Field(..., description="AI provider used: mock, openai, gemini, etc.")
    model: str = Field(default="mock-keyword", description="AI model identity used")
    model_version: str = Field(..., description="AI model or engine version")
    error_code: AiErrorCode | None = Field(
        default=None,
        description="Error code if partial or failed analysis",
    )
    correlation_id: str | None = Field(default=None, description="Echoed correlation ID")


class MatchRequest(BaseModel):
    correlation_id: CorrelationId | None = None
    student_skills: list[str] = Field(
        ...,
        description="List of skills possessed by the student",
    )
    required_skills: list[str] = Field(
        ...,
        description="List of skills required by the job posting",
    )
    preferred_skills: list[str] = Field(
        default_factory=list,
        description="Optional preferred skills",
    )
    student_id: str | None = Field(
        default=None,
        description="Optional student identifier for correlation",
    )
    job_id: str | None = Field(
        default=None,
        description="Optional job identifier for correlation",
    )
    student_experience: str | None = Field(
        default=None,
        max_length=100_000,
        description="Optional student summary/experience text for semantic matching",
    )
    job_description: str | None = Field(
        default=None,
        max_length=100_000,
        description="Optional job description text for semantic matching",
    )
    include_semantic: bool = Field(
        default=False,
        description="Whether to incorporate semantic cosine similarity into composite score",
    )


class EmbeddingOptions(BaseModel):
    model: Literal["mock-embedding-v1"] = Field(
        default="mock-embedding-v1",
        description="Embedding model name or engine version",
    )
    dimensions: int = Field(
        default=384,
        ge=16,
        le=3072,
        description="Number of vector dimensions",
    )


class EmbeddingRequest(EmbeddingOptions):
    text: str = Field(
        min_length=1,
        max_length=100_000,
        description="Text content to compute vector embedding for",
    )
    correlation_id: CorrelationId | None = None


class EmbeddingResponse(BaseModel):
    vector: list[float] = Field(..., description="L2-normalized embedding vector")
    dimensions: int = Field(..., description="Vector length")
    model: Literal["mock-embedding-v1"] = Field(..., description="Embedding model used")
    engine_version: str = Field(default="deterministic-v1", description="Engine version")
    correlation_id: str | None = None


class SemanticSimilarityRequest(EmbeddingOptions):
    text_a: str = Field(
        min_length=1,
        max_length=100_000,
        description="First text (e.g. CV experience)",
    )
    text_b: str = Field(
        min_length=1,
        max_length=100_000,
        description="Second text (e.g. Job description)",
    )
    correlation_id: CorrelationId | None = None


class SemanticSimilarityResponse(EmbeddingOptions):
    advisory_only: Literal[True] = True
    similarity: float = Field(
        ge=0.0,
        le=1.0,
        description="Cosine similarity normalized between 0.0 and 1.0",
    )
    engine_version: str = Field(default="cosine-v1", description="Algorithm version")
    correlation_id: str | None = None


class MatchResponse(BaseModel):
    correlation_id: str | None = None
    calculation_status: Literal["COMPLETED", "UNAVAILABLE"] = "COMPLETED"
    requirements_source: Literal["STRUCTURED", "DESCRIPTION_INFERRED", "NONE"] = "NONE"
    error_code: str | None = None
    score: float | None = Field(
        default=None,
        ge=0,
        le=100,
        description="Overall match score (0-100)",
    )
    skill_score: float | None = Field(
        default=None,
        ge=0,
        le=100,
        description="Rule-based skill coverage score",
    )
    semantic_score: float | None = Field(
        default=None,
        ge=0,
        le=100,
        description="Semantic similarity score if computed",
    )
    matched_skills: list[str] = Field(
        default_factory=list,
        description="Skills present in both student profile and job",
    )
    missing_skills: list[str] = Field(
        default_factory=list,
        description="Required skills missing from student profile",
    )
    explanation: str = Field(..., description="Human-readable explanation of calculation")
    engine_version: str = Field(..., description="Version of the matching algorithm/engine")
    advisory_only: Literal[True] = Field(
        default=True,
        description="Always true; AI never makes final hiring decisions",
    )


class ErrorResponse(BaseModel):
    error_code: AiErrorCode
    message: str
    details: dict[str, str] | None = None
