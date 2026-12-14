import { apiClient } from "./apiClient";

export interface JobSummary {
  id: string;
  title: string;
  description: string;
  location: string | null;
  workMode: string | null;
  employmentType?: string | null;
  salary?: string | null;
  experienceLevel?: string | null;
  requirements?: string | null;
  benefits?: string | null;
  publishedAt?: string | null;
  company: {
    id: string;
    name: string;
    location: string | null;
    industry?: string | null;
    logoUrl?: string | null;
    verificationStatus?: string;
  };
  category?: { id: string; name: string } | null;
  skills?: { skill: { id: string; name: string }; required: boolean }[];
}

export interface JobMatchSnapshot {
  score: number;
  skillScore: number;
  semanticScore: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  explanation: string;
  engineVersion: string;
  advisoryOnly: true;
}

export interface RecommendedJob extends JobSummary {
  rank: number;
  match: JobMatchSnapshot;
}

export interface ComparedJob extends JobSummary {
  match: JobMatchSnapshot | null;
  isSaved: boolean;
}

export interface JobComparisonData {
  jobs: ComparedJob[];
  profileStatus: "PROFILE_MISSING" | "SKILLS_MISSING" | "READY";
  hasCareerGoal: boolean;
}

export interface JobComparisonAiAdvice {
  summary: string;
  recommendedOrder: { jobId: string; rank: number; reason: string }[];
  jobAnalyses: {
    jobId: string;
    pros: string[];
    cons: string[];
    careerGoalAlignment: string;
  }[];
  decisionTip: string;
  provider: string;
  model: string;
  advisoryOnly: true;
}

export interface JobFitAdvice {
  summary: string;
  strengths: string[];
  gaps: string[];
  actionPlan: string[];
  provider: string;
  model: string;
  advisoryOnly: true;
}

export interface CareerCategory {
  id: string;
  name: string;
  description?: string | null;
}

export interface CompanyPublicProfile {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  website: string | null;
  industry?: string | null;
  companySize?: string | null;
  foundedYear?: number | null;
  benefits?: string[];
  techStack?: string[];
  logoUrl?: string | null;
  coverUrl?: string | null;
  verificationStatus: string;
  jobs?: JobSummary[];
}

export function searchPublicJobs(params: {
  search?: string;
  workMode?: string;
  categoryId?: string;
  page?: number;
  pageSize?: number;
}) {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.set("search", params.search.trim());
  if (params.workMode && params.workMode !== "ALL") query.set("workMode", params.workMode);
  if (params.categoryId && params.categoryId !== "ALL") query.set("categoryId", params.categoryId);
  query.set("page", String(params.page ?? 1));
  query.set("pageSize", String(params.pageSize ?? 12));
  return apiClient.get<{
    data: JobSummary[];
    meta: { page: number; pageSize: number; total: number; totalPages: number };
  }>(`/jobs?${query.toString()}`, { auth: false });
}

export function listCategories() {
  return apiClient.get<CareerCategory[]>("/categories", { auth: false });
}

export function getCompanyProfile(companyId: string) {
  return apiClient.get<CompanyPublicProfile>(
    `/companies/${encodeURIComponent(companyId)}`,
    { auth: false },
  );
}

export function reportContent(payload: {
  targetType: "JOB" | "COMPANY" | "USER";
  targetId: string;
  reason: string;
  details?: string;
}) {
  return apiClient.post("/reports", payload);
}

export function getJobDetail(jobId: string) {
  return apiClient.get<JobSummary>(`/jobs/${encodeURIComponent(jobId)}`, { auth: false });
}

export function getSavedJobs(page = 1, pageSize = 20) {
  return apiClient.get<{
    data: (JobSummary & { savedAt?: string })[];
    meta: { page: number; pageSize: number; total: number; totalPages: number };
  }>(`/saved-jobs?page=${page}&pageSize=${pageSize}`);
}

export function saveJob(jobId: string) {
  return apiClient.post(`/saved-jobs/${encodeURIComponent(jobId)}`);
}

export function unsaveJob(jobId: string) {
  return apiClient.delete(`/saved-jobs/${encodeURIComponent(jobId)}`);
}

export function getJobRecommendations(page = 1, pageSize = 15) {
  return apiClient.get<{
    data: RecommendedJob[];
    meta: { page: number; pageSize: number; total: number; totalPages: number };
    profileStatus: "PROFILE_MISSING" | "SKILLS_MISSING" | "READY";
  }>(`/students/me/recommendations?page=${page}&pageSize=${pageSize}`);
}

export function requestJobFitAdvice(
  jobId: string,
  consentToExternalProcessing: boolean,
  locale: "vi" | "en",
) {
  return apiClient.post<JobFitAdvice>(
    `/students/me/recommendations/${encodeURIComponent(jobId)}/ai-advice`,
    { consentToExternalProcessing, locale },
  );
}

export function compareJobs(jobIds: string[]) {
  return apiClient.post<JobComparisonData>("/students/me/jobs/compare", { jobIds });
}

export function requestJobComparisonAiAdvice(
  jobIds: string[],
  consentToExternalProcessing: boolean,
  locale: "vi" | "en",
) {
  return apiClient.post<JobComparisonAiAdvice>("/students/me/jobs/compare/ai-advice", {
    jobIds,
    consentToExternalProcessing,
    locale,
  });
}

export function applyToJob(jobId: string, payload: { cvId?: string; coverLetter?: string }) {
  return apiClient.post(`/jobs/${encodeURIComponent(jobId)}/apply`, payload);
}
