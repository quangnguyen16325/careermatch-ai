import { apiClient } from "../../../shared/api";

export type CvAnalysisStatus = "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";

export type ExtractedSkill = {
  name: string;
  confidence: number;
  evidence: string;
};

export type CatalogSkill = ExtractedSkill & { skillId: string };

export type CvAnalysis = {
  id: string;
  cvId: string;
  status: CvAnalysisStatus;
  provider: string;
  model: string;
  modelVersion: string | null;
  promptVersion: string | null;
  parserVersion: string | null;
  result: {
    skills: ExtractedSkill[];
    education: string[];
    experience: string[];
    projects: string[];
    certificates: string[];
    careerGoal: string | null;
  } | null;
  catalogSkills: CatalogSkill[];
  errorCode: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
};

export class AnalysisResponseError extends Error {
  constructor() {
    super("The analysis service returned an unexpected response. Refresh the status or try again later.");
    this.name = "AnalysisResponseError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isSkill(value: unknown): value is ExtractedSkill {
  return isRecord(value)
    && typeof value.name === "string"
    && typeof value.evidence === "string"
    && typeof value.confidence === "number"
    && Number.isFinite(value.confidence)
    && value.confidence >= 0
    && value.confidence <= 1;
}

function isCatalogSkill(value: unknown): value is CatalogSkill {
  return isRecord(value) && typeof value.skillId === "string" && isSkill(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

export function parseCvAnalysis(value: unknown): CvAnalysis {
  if (!isRecord(value)) throw new AnalysisResponseError();
  const statuses: CvAnalysisStatus[] = ["QUEUED", "PROCESSING", "COMPLETED", "FAILED"];
  const result = value.result;
  const validResult = result === null || (
    isRecord(result)
    && Array.isArray(result.skills)
    && result.skills.every(isSkill)
    && isStringArray(result.education)
    && isStringArray(result.experience)
    && isStringArray(result.projects)
    && isStringArray(result.certificates)
    && isNullableString(result.careerGoal)
  );
  const catalogSkills = value.catalogSkills;
  const validCatalog = Array.isArray(catalogSkills) && catalogSkills.every(isCatalogSkill);
  const valid = typeof value.id === "string"
    && typeof value.cvId === "string"
    && statuses.includes(value.status as CvAnalysisStatus)
    && typeof value.provider === "string"
    && typeof value.model === "string"
    && isNullableString(value.modelVersion)
    && isNullableString(value.promptVersion)
    && isNullableString(value.parserVersion)
    && isNullableString(value.errorCode)
    && typeof value.createdAt === "string"
    && isNullableString(value.startedAt)
    && isNullableString(value.completedAt)
    && validResult
    && validCatalog;

  if (!valid) throw new AnalysisResponseError();
  return value as unknown as CvAnalysis;
}

export type AiEngineStatus = {
  provider: string;
  model: string;
  requiresExternalConsent: boolean;
};

export type CvReviewResult = {
  readinessScore: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  recommendedRoles: string[];
  provider: string;
  model: string;
  advisoryOnly: true;
};

export const getAiStatus = () =>
  apiClient.get<AiEngineStatus>("/students/me/cvs/ai-status");

export const startAnalysis = (
  cvId: string,
  consentToExternalProcessing: boolean,
) => apiClient.post<unknown>(
  `/students/me/cvs/${encodeURIComponent(cvId)}/analyses`,
  { consentToExternalProcessing },
).then(parseCvAnalysis);

export const getAnalysis = (cvId: string, id: string, signal?: AbortSignal) =>
  apiClient.get<unknown>(
    `/students/me/cvs/${encodeURIComponent(cvId)}/analyses/${encodeURIComponent(id)}`,
    { signal },
  ).then(parseCvAnalysis);

export const requestCvReview = (
  cvId: string,
  analysisId: string,
  consentToExternalProcessing: boolean,
  locale: "en" | "vi" = "en",
) =>
  apiClient.post<CvReviewResult>(
    `/students/me/cvs/${encodeURIComponent(cvId)}/analyses/${encodeURIComponent(analysisId)}/ai-review`,
    { consentToExternalProcessing, locale },
  );

export function validateCvUpload(file: Pick<File, "name" | "size">): string | null {
  if (!/\.(pdf|docx)$/i.test(file.name)) return "Choose a PDF or DOCX file.";
  if (!file.size || file.size > 10 * 1024 * 1024) {
    return "The CV must be non-empty and at most 10 MiB.";
  }
  return null;
}
