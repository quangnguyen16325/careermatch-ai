import { apiClient } from "../../shared/api/apiClient";
import type { JobRecommendationMatch } from "./recommendationsApi";

export type ComparedJob = {
  id: string;
  title: string;
  description: string;
  location: string | null;
  workMode: string | null;
  employmentType: string | null;
  salary: string | null;
  experienceLevel: string | null;
  requirements: string | null;
  benefits: string | null;
  publishedAt: string | null;
  company: {
    id: string;
    name: string;
    location: string | null;
    industry: string | null;
    logoUrl: string | null;
    verificationStatus: string;
  };
  category: { id: string; name: string } | null;
  skills: { skill: { id: string; name: string }; required: boolean }[];
  match: JobRecommendationMatch | null;
  isSaved: boolean;
};

export type JobComparisonData = {
  jobs: ComparedJob[];
  profileStatus: "PROFILE_MISSING" | "SKILLS_MISSING" | "READY";
  hasCareerGoal: boolean;
};

export type JobComparisonRankItem = {
  jobId: string;
  rank: number;
  reason: string;
};

export type JobComparisonItemAnalysis = {
  jobId: string;
  pros: string[];
  cons: string[];
  careerGoalAlignment: string;
};

export type JobComparisonAiAdvice = {
  summary: string;
  recommendedOrder: JobComparisonRankItem[];
  jobAnalyses: JobComparisonItemAnalysis[];
  decisionTip: string;
  provider: string;
  model: string;
  advisoryOnly: true;
};

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function invalidResponse(message: string): never {
  throw new Error(message);
}

function isStringList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === "string" && item.trim().length > 0)
  );
}

function isBoundedScore(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
}

function parseMatch(value: unknown): JobRecommendationMatch | null {
  if (value === null) return null;
  if (!isRecord(value)) {
    return invalidResponse("Job comparison match payload was invalid.");
  }
  const calculationStatus = value.calculationStatus;
  const requirementsSource = value.requirementsSource;
  const errorCode = value.errorCode;
  const score = value.score;
  const skillScore = value.skillScore;
  const semanticScore = value.semanticScore;
  const completed =
    calculationStatus === "COMPLETED" &&
    (requirementsSource === "STRUCTURED" ||
      requirementsSource === "DESCRIPTION_INFERRED") &&
    errorCode === null &&
    isBoundedScore(score) &&
    isBoundedScore(skillScore);
  const unavailable =
    calculationStatus === "UNAVAILABLE" &&
    requirementsSource === "NONE" &&
    errorCode === "JOB_REQUIREMENTS_MISSING" &&
    score === null &&
    skillScore === null &&
    semanticScore === null;
  if (
    (!completed && !unavailable) ||
    (semanticScore !== null && !isBoundedScore(semanticScore)) ||
    !isStringList(value.matchedSkills) ||
    !isStringList(value.missingSkills) ||
    typeof value.explanation !== "string" ||
    !value.explanation.trim() ||
    typeof value.engineVersion !== "string" ||
    !value.engineVersion.trim() ||
    value.advisoryOnly !== true
  ) {
    return invalidResponse("Job comparison match payload was invalid.");
  }
  return {
    calculationStatus: calculationStatus as JobRecommendationMatch["calculationStatus"],
    requirementsSource: requirementsSource as JobRecommendationMatch["requirementsSource"],
    errorCode: errorCode as string | null,
    score: score as number | null,
    skillScore: skillScore as number | null,
    semanticScore: semanticScore as number | null,
    matchedSkills: value.matchedSkills,
    missingSkills: value.missingSkills,
    explanation: value.explanation,
    engineVersion: value.engineVersion,
    advisoryOnly: true,
  };
}

function parseComparedJob(value: unknown): ComparedJob {
  if (
    !isRecord(value) ||
    !isRecord(value.company) ||
    !Array.isArray(value.skills) ||
    typeof value.id !== "string" ||
    typeof value.title !== "string" ||
    typeof value.description !== "string" ||
    typeof value.company.id !== "string" ||
    typeof value.company.name !== "string"
  ) {
    return invalidResponse("Job comparison data was invalid. Please try again.");
  }

  return {
    id: value.id,
    title: value.title,
    description: value.description,
    location: typeof value.location === "string" ? value.location : null,
    workMode: typeof value.workMode === "string" ? value.workMode : null,
    employmentType:
      typeof value.employmentType === "string" ? value.employmentType : null,
    salary: typeof value.salary === "string" ? value.salary : null,
    experienceLevel:
      typeof value.experienceLevel === "string" ? value.experienceLevel : null,
    requirements:
      typeof value.requirements === "string" ? value.requirements : null,
    benefits: typeof value.benefits === "string" ? value.benefits : null,
    publishedAt:
      typeof value.publishedAt === "string" ? value.publishedAt : null,
    company: {
      id: value.company.id,
      name: value.company.name,
      location:
        typeof value.company.location === "string"
          ? value.company.location
          : null,
      industry:
        typeof value.company.industry === "string"
          ? value.company.industry
          : null,
      logoUrl:
        typeof value.company.logoUrl === "string"
          ? value.company.logoUrl
          : null,
      verificationStatus:
        typeof value.company.verificationStatus === "string"
          ? value.company.verificationStatus
          : "PENDING",
    },
    category:
      isRecord(value.category) &&
      typeof value.category.id === "string" &&
      typeof value.category.name === "string"
        ? { id: value.category.id, name: value.category.name }
        : null,
    skills: value.skills.map((item) => {
      if (
        !isRecord(item) ||
        typeof item.required !== "boolean" ||
        !isRecord(item.skill) ||
        typeof item.skill.id !== "string" ||
        typeof item.skill.name !== "string"
      ) {
        return invalidResponse("Job comparison skills payload was invalid.");
      }
      return {
        skill: { id: item.skill.id, name: item.skill.name },
        required: item.required,
      };
    }),
    match: parseMatch(value.match),
    isSaved: value.isSaved === true,
  };
}

export async function compareJobs(
  jobIds: string[],
  signal?: AbortSignal,
): Promise<JobComparisonData> {
  const payload = await apiClient.post<unknown>(
    "/students/me/jobs/compare",
    { jobIds },
    { signal },
  );

  if (
    !isRecord(payload) ||
    !Array.isArray(payload.jobs) ||
    (payload.profileStatus !== "PROFILE_MISSING" &&
      payload.profileStatus !== "SKILLS_MISSING" &&
      payload.profileStatus !== "READY") ||
    typeof payload.hasCareerGoal !== "boolean"
  ) {
    return invalidResponse("Job comparison data was invalid. Please try again.");
  }

  return {
    jobs: payload.jobs.map(parseComparedJob),
    profileStatus: payload.profileStatus,
    hasCareerGoal: payload.hasCareerGoal,
  };
}

export async function requestJobComparisonAiAdvice(
  jobIds: string[],
  consentToExternalProcessing: boolean,
  locale: "vi" | "en" = "en",
): Promise<JobComparisonAiAdvice> {
  const payload = await apiClient.post<unknown>(
    "/students/me/jobs/compare/ai-advice",
    {
      jobIds,
      consentToExternalProcessing,
      locale,
    },
  );

  if (
    !isRecord(payload) ||
    typeof payload.summary !== "string" ||
    !payload.summary.trim() ||
    typeof payload.decisionTip !== "string" ||
    !payload.decisionTip.trim() ||
    typeof payload.provider !== "string" ||
    typeof payload.model !== "string" ||
    payload.advisoryOnly !== true ||
    !Array.isArray(payload.recommendedOrder) ||
    !Array.isArray(payload.jobAnalyses)
  ) {
    return invalidResponse(
      "AI job comparison advice was invalid. Please try again.",
    );
  }

  const recommendedOrder: JobComparisonRankItem[] = payload.recommendedOrder.map(
    (entry) => {
      if (
        !isRecord(entry) ||
        typeof entry.jobId !== "string" ||
        typeof entry.rank !== "number" ||
        typeof entry.reason !== "string"
      ) {
        return invalidResponse("AI comparison ranking was invalid.");
      }
      return {
        jobId: entry.jobId,
        rank: entry.rank,
        reason: entry.reason,
      };
    },
  );

  const jobAnalyses: JobComparisonItemAnalysis[] = payload.jobAnalyses.map(
    (entry) => {
      if (
        !isRecord(entry) ||
        typeof entry.jobId !== "string" ||
        !isStringList(entry.pros) ||
        !isStringList(entry.cons) ||
        typeof entry.careerGoalAlignment !== "string"
      ) {
        return invalidResponse("AI job analysis payload was invalid.");
      }
      return {
        jobId: entry.jobId,
        pros: entry.pros,
        cons: entry.cons,
        careerGoalAlignment: entry.careerGoalAlignment,
      };
    },
  );

  return {
    summary: payload.summary,
    recommendedOrder,
    jobAnalyses,
    decisionTip: payload.decisionTip,
    provider: payload.provider,
    model: payload.model,
    advisoryOnly: true,
  };
}
