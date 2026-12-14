import { apiClient } from "../../shared/api/apiClient";

export type JobRecommendationMatch = {
  calculationStatus: "COMPLETED" | "UNAVAILABLE";
  requirementsSource: "STRUCTURED" | "DESCRIPTION_INFERRED" | "NONE";
  errorCode: string | null;
  score: number | null;
  skillScore: number | null;
  semanticScore: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  explanation: string;
  engineVersion: string;
  advisoryOnly: true;
};

export type RecommendedJob = {
  id: string;
  title: string;
  description: string;
  location: string | null;
  workMode: string | null;
  publishedAt: string | null;
  company: {
    id?: string;
    name: string;
    location: string | null;
    industry?: string | null;
    logoUrl?: string | null;
    verificationStatus?: string;
  };
  category: { id: string; name: string } | null;
  skills: { skill: { id: string; name: string }; required: boolean }[];
  rank: number;
  match: JobRecommendationMatch;
};

export type JobRecommendationsPage = {
  data: RecommendedJob[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
  profileStatus: "PROFILE_MISSING" | "SKILLS_MISSING" | "READY";
};

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function invalidRecommendations(): never {
  throw new Error("Recommendation data was invalid. Please try again.");
}

function boundedScore(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

function stringList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === "string" && item.trim().length > 0) &&
    new Set(value.map((item) => item.toLocaleLowerCase())).size === value.length
  );
}

function parseJob(value: unknown): RecommendedJob {
  if (
    !isRecord(value) ||
    !isRecord(value.company) ||
    !Array.isArray(value.skills)
  )
    return invalidRecommendations();

  const { company, category } = value;
  if (
    typeof value.id !== "string" ||
    !value.id ||
    typeof value.title !== "string" ||
    typeof value.description !== "string" ||
    (value.location !== null && typeof value.location !== "string") ||
    (value.workMode !== null && typeof value.workMode !== "string") ||
    (value.publishedAt !== null && typeof value.publishedAt !== "string") ||
    typeof company.name !== "string" ||
    (company.location !== null && typeof company.location !== "string") ||
    (category !== null &&
      (!isRecord(category) ||
        typeof category.id !== "string" ||
        typeof category.name !== "string"))
  ) {
    return invalidRecommendations();
  }

  const skills = value.skills.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.required !== "boolean" ||
      !isRecord(item.skill) ||
      typeof item.skill.id !== "string" ||
      typeof item.skill.name !== "string"
    ) {
      return invalidRecommendations();
    }
    return {
      skill: { id: item.skill.id, name: item.skill.name },
      required: item.required,
    };
  });

  if (!isRecord(value.match)) return invalidRecommendations();
  const match = value.match;
  const calculationStatus = match.calculationStatus;
  const requirementsSource = match.requirementsSource;
  const errorCode = match.errorCode;
  const semanticScore = match.semanticScore;
  const completed =
    calculationStatus === "COMPLETED" &&
    (requirementsSource === "STRUCTURED" ||
      requirementsSource === "DESCRIPTION_INFERRED") &&
    errorCode === null &&
    boundedScore(match.score) &&
    boundedScore(match.skillScore);
  const unavailable =
    calculationStatus === "UNAVAILABLE" &&
    requirementsSource === "NONE" &&
    errorCode === "JOB_REQUIREMENTS_MISSING" &&
    match.score === null &&
    match.skillScore === null &&
    semanticScore === null;
  if (
    (!completed && !unavailable) ||
    (semanticScore !== null && !boundedScore(semanticScore)) ||
    !stringList(match.matchedSkills) ||
    !stringList(match.missingSkills) ||
    match.matchedSkills.some((skill) =>
      (match.missingSkills as string[]).some(
        (missing) => missing.toLocaleLowerCase() === skill.toLocaleLowerCase(),
      ),
    ) ||
    typeof match.explanation !== "string" ||
    !match.explanation.trim() ||
    typeof match.engineVersion !== "string" ||
    !match.engineVersion ||
    match.advisoryOnly !== true ||
    !Number.isInteger(value.rank) ||
    (value.rank as number) < 1
  ) {
    return invalidRecommendations();
  }

  return {
    id: value.id,
    title: value.title,
    description: value.description,
    location: value.location,
    workMode: value.workMode,
    publishedAt: value.publishedAt,
    company: {
      ...(typeof company.id === "string" ? { id: company.id } : {}),
      name: company.name,
      location: company.location,
      ...(typeof company.industry === "string" || company.industry === null
        ? { industry: company.industry }
        : {}),
      ...(typeof company.logoUrl === "string" || company.logoUrl === null
        ? { logoUrl: company.logoUrl }
        : {}),
      ...(typeof company.verificationStatus === "string"
        ? { verificationStatus: company.verificationStatus }
        : {}),
    },
    category:
      category === null
        ? null
        : { id: category.id as string, name: category.name as string },
    skills,
    rank: value.rank as number,
    match: {
      calculationStatus: calculationStatus as JobRecommendationMatch["calculationStatus"],
      requirementsSource: requirementsSource as JobRecommendationMatch["requirementsSource"],
      errorCode: errorCode as string | null,
      score: match.score as number | null,
      skillScore: match.skillScore as number | null,
      semanticScore: semanticScore as number | null,
      matchedSkills: match.matchedSkills,
      missingSkills: match.missingSkills,
      explanation: match.explanation,
      engineVersion: match.engineVersion,
      advisoryOnly: true,
    },
  };
}

function parseRecommendations(value: unknown): JobRecommendationsPage {
  if (
    !isRecord(value) ||
    !isRecord(value.meta) ||
    !Array.isArray(value.data) ||
    (value.profileStatus !== "PROFILE_MISSING" &&
      value.profileStatus !== "SKILLS_MISSING" &&
      value.profileStatus !== "READY")
  ) {
    return invalidRecommendations();
  }

  const { page, pageSize, total, totalPages } = value.meta;
  if (
    !Number.isInteger(page) ||
    (page as number) < 1 ||
    !Number.isInteger(pageSize) ||
    (pageSize as number) < 1 ||
    !Number.isInteger(total) ||
    (total as number) < 0 ||
    !Number.isInteger(totalPages) ||
    (totalPages as number) < 0 ||
    totalPages !== Math.ceil((total as number) / (pageSize as number)) ||
    value.data.length > (pageSize as number)
  ) {
    return invalidRecommendations();
  }

  const jobs = value.data.map(parseJob);
  if (new Set(jobs.map((job) => job.id)).size !== jobs.length) {
    return invalidRecommendations();
  }

  jobs.sort(
    (left, right) =>
      (right.match.score ?? -1) - (left.match.score ?? -1) ||
      left.rank - right.rank ||
      left.id.localeCompare(right.id),
  );
  const firstRank = ((page as number) - 1) * (pageSize as number) + 1;

  return {
    data: jobs.map((job, index) => ({ ...job, rank: firstRank + index })),
    meta: {
      page: page as number,
      pageSize: pageSize as number,
      total: total as number,
      totalPages: totalPages as number,
    },
    profileStatus: value.profileStatus,
  };
}

export type JobFitAdvice = {
  summary: string;
  strengths: string[];
  gaps: string[];
  actionPlan: string[];
  provider: string;
  model: string;
  advisoryOnly: true;
};

export async function getJobRecommendations(
  page: number,
  pageSize: number,
  signal?: AbortSignal,
): Promise<JobRecommendationsPage> {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  const response = await apiClient.get<unknown>(
    `/students/me/recommendations?${query}`,
    { signal },
  );
  return parseRecommendations(response);
}

export function requestJobFitAdvice(
  jobId: string,
  consentToExternalProcessing: boolean,
  locale: "en" | "vi" = "en",
): Promise<JobFitAdvice> {
  return apiClient.post<JobFitAdvice>(
    `/students/me/recommendations/${encodeURIComponent(jobId)}/ai-advice`,
    { consentToExternalProcessing, locale },
  );
}
