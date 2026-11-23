from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field


class HealthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: str
    service: str
    version: str
    provider: str


class ReadinessResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: str
    service: str
    version: str
    provider: str
    provider_ready: bool
    details: str | None = None


class AiErrorCode(StrEnum):
    CV_TEXT_EMPTY = "CV_TEXT_EMPTY"
    CV_TEXT_TOO_LONG = "CV_TEXT_TOO_LONG"
    CV_TEXT_UNREADABLE = "CV_TEXT_UNREADABLE"
    AI_TIMEOUT = "AI_TIMEOUT"
    AI_UNAVAILABLE = "AI_UNAVAILABLE"
    AI_INVALID_RESPONSE = "AI_INVALID_RESPONSE"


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
    text: str = Field(
        min_length=1,
        max_length=100_000,
        description="Raw text content extracted from CV",
    )
    correlation_id: str | None = Field(
        default=None,
        description="Optional request correlation ID for tracing",
    )
    simulate_failure: AiErrorCode | None = Field(
        default=None,
        description="Deterministic simulation hook for testing failures",
    )


class CvAnalysisResponse(BaseModel):
    skills: list[SkillEvidence] = Field(default_factory=list)
    education: list[str] = Field(default_factory=list)
    projects: list[str] = Field(default_factory=list)
    experience: list[str] = Field(default_factory=list)
    certificates: list[str] = Field(default_factory=list)
    career_goal: str | None = None
    provider: str = Field(..., description="AI provider used: mock, openai, gemini, etc.")
    model: str = Field(default="mock-keyword", description="AI model identity used")
    model_version: str = Field(..., description="AI model or engine version")
    error_code: AiErrorCode | None = Field(
        default=None,
        description="Error code if partial or failed analysis",
    )
    correlation_id: str | None = Field(default=None, description="Echoed correlation ID")


class ParseFileResponse(BaseModel):
    text: str = Field(..., description="Extracted clean text content")
    filename: str = Field(..., description="Original filename")
    error_code: AiErrorCode | None = Field(
        default=None,
        description="Error code if extraction encountered issues",
    )


class MatchRequest(BaseModel):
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
    simulate_failure: AiErrorCode | None = Field(
        default=None,
        description="Deterministic simulation hook for testing failures",
    )


class MatchResponse(BaseModel):
    score: float = Field(ge=0, le=100, description="Overall match score (0-100)")
    skill_score: float = Field(
        default=0.0,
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
    advisory_only: bool = Field(
        default=True,
        description="Always true; AI never makes final hiring decisions",
    )


class ErrorResponse(BaseModel):
    error_code: AiErrorCode
    message: str
    details: dict[str, str] | None = None
