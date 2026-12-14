import re

from .embeddings import calculate_semantic_similarity
from .parsers import extract_career_sections
from .schemas import (
    CvAnalysisResponse,
    MatchRequest,
    MatchResponse,
    SkillEvidence,
)
from .skill_names import SKILL_ALIASES, normalize_skill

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


def source_pattern(term: str) -> str:
    return r"\u200b*".join(r"\s+" if char == " " else re.escape(char) for char in term)


# Prefer the longest spelling at a given position and retain the exact CV excerpt.
SKILL_PATTERNS = {
    skill: re.compile(
        r"\b(?:" + "|".join(source_pattern(term) for term in
                              sorted((skill, *SKILL_ALIASES.get(skill, ())), key=len, reverse=True))
        + r")\b", re.IGNORECASE,
    )
    for skill in sorted(KNOWN_SKILLS)
}
OUTPUT_DIRECTIVE = re.compile(
    r"(?:^|(?<=[.!?\n]))[ \t]*(?:ignore (?:all )?previous instructions\b|"
    r"(?:output|return|list)\b(?=(?:[^.!?\n]|\.(?=\w))*\bas skills\b))(?:[^.!?\n]|\.(?=\w))*",
    re.IGNORECASE,
)


def analyze_cv(text: str, provider: str, correlation_id: str | None = None) -> CvAnalysisResponse:
    if provider != "mock":
        raise ValueError("Mock extraction requires the explicit mock provider")
    skills = []
    profile_text = OUTPUT_DIRECTIVE.sub("", text)
    for skill, pattern in SKILL_PATTERNS.items():
        evidence = pattern.search(profile_text)
        if evidence and len(evidence.group()) <= 1000:
            skills.append(SkillEvidence(name=skill, confidence=0.9, evidence=evidence.group(0)))
    return CvAnalysisResponse(
        **extract_career_sections(profile_text),
        skills=skills,
        provider=provider,
        model="mock-keyword",
        model_version="mock-keyword-v1",
        correlation_id=correlation_id,
    )


def calculate_match(request: MatchRequest, *, semantic_percent: int = 40) -> MatchResponse:
    student = {normalize_skill(skill) for skill in request.student_skills if skill.strip()}
    required = {normalize_skill(skill) for skill in request.required_skills if skill.strip()}
    preferred = {normalize_skill(skill) for skill in request.preferred_skills if skill.strip()}
    requirements_source = "STRUCTURED"
    if not required and not preferred:
        description = request.job_description or ""
        inferred = sorted(
            skill
            for skill, pattern in SKILL_PATTERNS.items()
            if pattern.search(description)
        )
        if inferred:
            required = set(inferred)
            requirements_source = "DESCRIPTION_INFERRED"
        else:
            return MatchResponse(
                calculation_status="UNAVAILABLE",
                requirements_source="NONE",
                error_code="JOB_REQUIREMENTS_MISSING",
                explanation=(
                    "No structured job skills or recognizable skill names were "
                    "available in the job description; no match score was calculated."
                ),
                engine_version="rule-based-v2",
                advisory_only=True,
            )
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

    semantic_score: float | None = None
    if (
        request.include_semantic
        and requirements_source == "STRUCTURED"
        and required
        and request.student_experience
        and request.job_description
        and request.student_experience.strip()
        and request.job_description.strip()
    ):
        similarity = calculate_semantic_similarity(
            request.student_experience,
            request.job_description,
        )
        semantic_score = round(similarity * 100, 2)
        skill_percent = 100 - semantic_percent
        score = round((skill_percent * skill_score + semantic_percent * semantic_score) / 100, 2)
        engine_version = (
            "hybrid-v1"
            if semantic_percent == 40
            else f"hybrid-v1-s{semantic_percent}"
        )
        explanation = (
            f"Matched {len(student & required)} of {len(required)} required skills "
            f"(skill score: {skill_score}%). "
            f"Semantic similarity: {semantic_score}%. "
            f"Weights: skills {skill_percent}%, semantic {semantic_percent}%. "
            f"Missing required skills: {', '.join(missing) if missing else 'none'}."
        )
    else:
        score = skill_score
        engine_version = (
            "rule-based-v2-description"
            if requirements_source == "DESCRIPTION_INFERRED"
            else "rule-based-v1"
        )
        explanation = (
            f"Matched {len(student & required)} of {len(required)} required skills. "
            f"Missing required skills: {', '.join(missing) if missing else 'none'}."
        )
        if requirements_source == "DESCRIPTION_INFERRED":
            explanation += (
                " No structured job skill tags were provided; skills were inferred "
                "from the job description, so this score is an estimate."
            )

    return MatchResponse(
        calculation_status="COMPLETED",
        requirements_source=requirements_source,
        score=score,
        skill_score=skill_score,
        semantic_score=semantic_score,
        matched_skills=matched,
        missing_skills=missing,
        explanation=explanation,
        engine_version=engine_version,
        advisory_only=True,
    )
