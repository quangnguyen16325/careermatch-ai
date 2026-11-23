import re

from fastapi import HTTPException, status

from .schemas import (
    AiErrorCode,
    CvAnalysisResponse,
    MatchRequest,
    MatchResponse,
    SkillEvidence,
)

KNOWN_SKILLS = {
    "docker",
    "express",
    "fastapi",
    "git",
    "nestjs",
    "node.js",
    "postgresql",
    "python",
    "react",
    "redis",
    "rest api",
    "typescript",
}

SIMULATE_TIMEOUT = "__SIMULATE_TIMEOUT__"
SIMULATE_PROVIDER_FAILURE = "__SIMULATE_PROVIDER_FAILURE__"
SIMULATE_INVALID_OUTPUT = "__SIMULATE_INVALID_OUTPUT__"
SIMULATE_UNREADABLE = "__SIMULATE_UNREADABLE__"


def normalize_skill(skill: str) -> str:
    return re.sub(r"\s+", " ", skill.strip().lower())


def analyze_cv(
    text: str,
    provider: str,
    correlation_id: str | None = None,
    simulate_failure: AiErrorCode | None = None,
) -> CvAnalysisResponse:
    if simulate_failure == AiErrorCode.AI_TIMEOUT or SIMULATE_TIMEOUT in text:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="AI provider request timed out (AI_TIMEOUT)",
        )

    if (
        simulate_failure == AiErrorCode.AI_UNAVAILABLE
        or SIMULATE_PROVIDER_FAILURE in text
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI provider service is currently unavailable (AI_UNAVAILABLE)",
        )

    if (
        simulate_failure == AiErrorCode.AI_INVALID_RESPONSE
        or SIMULATE_INVALID_OUTPUT in text
    ):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI provider returned malformed response (AI_INVALID_RESPONSE)",
        )

    if (
        simulate_failure == AiErrorCode.CV_TEXT_UNREADABLE
        or SIMULATE_UNREADABLE in text
        or not text.strip()
    ):
        return CvAnalysisResponse(
            skills=[],
            provider=provider,
            model="mock-keyword",
            model_version="mock-keyword-v1",
            error_code=AiErrorCode.CV_TEXT_UNREADABLE,
            correlation_id=correlation_id,
        )

    normalized_text = text.lower()
    skills = [
        SkillEvidence(name=skill, confidence=0.9, evidence=f"Found '{skill}' in CV text")
        for skill in sorted(KNOWN_SKILLS)
        if skill in normalized_text
    ]
    return CvAnalysisResponse(
        skills=skills,
        provider=provider,
        model="mock-keyword",
        model_version="mock-keyword-v1",
        correlation_id=correlation_id,
    )


def calculate_match(request: MatchRequest) -> MatchResponse:
    all_skills = (
        request.student_skills
        + request.required_skills
        + request.preferred_skills
    )

    if (
        request.simulate_failure == AiErrorCode.AI_TIMEOUT
        or any(SIMULATE_TIMEOUT in s for s in all_skills)
    ):
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Matching engine request timed out (AI_TIMEOUT)",
        )

    if (
        request.simulate_failure == AiErrorCode.AI_UNAVAILABLE
        or any(SIMULATE_PROVIDER_FAILURE in s for s in all_skills)
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Matching engine is currently unavailable (AI_UNAVAILABLE)",
        )

    if (
        request.simulate_failure == AiErrorCode.AI_INVALID_RESPONSE
        or any(SIMULATE_INVALID_OUTPUT in s for s in all_skills)
    ):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Matching engine produced invalid calculation (AI_INVALID_RESPONSE)",
        )

    student = {normalize_skill(skill) for skill in request.student_skills}
    required = {normalize_skill(skill) for skill in request.required_skills}
    preferred = {normalize_skill(skill) for skill in request.preferred_skills}
    matched = sorted(student & (required | preferred))
    missing = sorted(required - student)

    if not required:
        score = 0.0
        skill_score = 0.0
    else:
        required_score = len(student & required) / len(required)
        preferred_bonus = min(len(student & preferred) * 0.02, 0.1)
        skill_score = round(min(required_score * 0.9 + preferred_bonus, 1.0) * 100, 2)
        score = skill_score

    explanation = (
        f"Matched {len(student & required)} of {len(required)} required skills. "
        f"Missing required skills: {', '.join(missing) if missing else 'none'}."
    )
    return MatchResponse(
        score=score,
        skill_score=skill_score,
        semantic_score=None,
        matched_skills=matched,
        missing_skills=missing,
        explanation=explanation,
        engine_version="rule-based-v1",
        advisory_only=True,
    )
