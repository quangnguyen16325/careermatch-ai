import re

from fastapi import HTTPException, status

from .parsers import extract_career_sections
from .schemas import (
    AiErrorCode,
    CvAnalysisResponse,
    MatchRequest,
    MatchResponse,
    SkillEvidence,
)

SKILL_CATALOG: dict[str, list[str]] = {
    "docker": [r"\bdocker\b", r"\bcontainers?\b"],
    "express": [r"\bexpress(\.js|js)?\b"],
    "fastapi": [r"\bfastapi\b", r"\bfast-api\b"],
    "git": [r"\bgit\b", r"\bgithub\b", r"\bgitlab\b"],
    "nestjs": [r"\bnest(\.js|js)?\b"],
    "node.js": [r"\bnode(\.js|js)?\b"],
    "postgresql": [r"\bpostgres(ql)?\b", r"\bpsql\b"],
    "python": [r"\bpython\b"],
    "react": [r"\breact(\.js|js)?\b"],
    "redis": [r"\bredis\b"],
    "rest api": [r"\brest(\s+api|\s+apis|ful|\s+endpoints?)?\b"],
    "typescript": [r"\btypescript\b", r"\bts\b"],
}

SIMULATE_TIMEOUT = "__SIMULATE_TIMEOUT__"
SIMULATE_PROVIDER_FAILURE = "__SIMULATE_PROVIDER_FAILURE__"
SIMULATE_INVALID_OUTPUT = "__SIMULATE_INVALID_OUTPUT__"
SIMULATE_UNREADABLE = "__SIMULATE_UNREADABLE__"


def normalize_skill(skill: str) -> str:
    cleaned = re.sub(r"\s+", " ", skill.strip().lower())
    for canonical, patterns in SKILL_CATALOG.items():
        for pattern in patterns:
            if re.fullmatch(pattern, cleaned, re.IGNORECASE):
                return canonical
    return cleaned


def extract_and_normalize_skills(text: str) -> list[SkillEvidence]:
    """Extract skills from text, normalize aliases, and deduplicate."""
    found_skills: dict[str, SkillEvidence] = {}

    for canonical_name, patterns in sorted(SKILL_CATALOG.items()):
        for pattern in patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                start = max(0, match.start() - 30)
                end = min(len(text), match.end() + 30)
                snippet = text[start:end].replace("\n", " ").strip()
                evidence = f"...{snippet}..." if start > 0 or end < len(text) else snippet

                confidence = 0.95 if match.group(0).lower() == canonical_name else 0.88
                if (
                    canonical_name not in found_skills
                    or confidence > found_skills[canonical_name].confidence
                ):
                    found_skills[canonical_name] = SkillEvidence(
                        name=canonical_name,
                        confidence=confidence,
                        evidence=evidence,
                    )
                break

    return sorted(found_skills.values(), key=lambda s: s.name)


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

    skills = extract_and_normalize_skills(text)
    sections = extract_career_sections(text)

    return CvAnalysisResponse(
        skills=skills,
        education=sections["education"],
        projects=sections["projects"],
        experience=sections["experience"],
        certificates=sections["certificates"],
        career_goal=sections["career_goal"],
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
