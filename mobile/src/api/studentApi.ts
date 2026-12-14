import { apiClient } from "./apiClient";

export interface EducationItem {
  institution: string;
  degree: string;
  fieldOfStudy?: string | null;
  startDate: string;
  endDate?: string | null;
}

export interface ExperienceItem {
  title: string;
  employer: string;
  description?: string | null;
  startDate: string;
  endDate?: string | null;
}

export interface ProjectItem {
  name: string;
  description?: string | null;
  url?: string | null;
}

export interface StudentProfile {
  id: string;
  fullName: string;
  headline: string | null;
  biography: string | null;
  careerGoal: string | null;
  location: string | null;
  graduationYear: number | null;
  education?: EducationItem[];
  experience?: ExperienceItem[];
  projects?: ProjectItem[];
  avatarUrl?: string | null;
  coverUrl?: string | null;
  version: number;
  skills: { skillId: string; name: string; level: number | null; source: string | null }[];
}

export interface CatalogSkill {
  id: string;
  name: string;
  normalizedName?: string;
}

export interface CvAnalysisSnapshot {
  id: string;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
  provider: string;
  model: string;
  summary?: {
    careerGoal?: string | null;
    education?: string[];
    experience?: string[];
    projects?: string[];
    certificates?: string[];
  } | null;
  skills?: {
    skillId?: string;
    name?: string;
    skillName?: string;
    confidence: number;
    evidence?: string | null;
  }[];
  errorCode?: string | null;
}

export interface StudentCv {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  latestAnalysis?: CvAnalysisSnapshot | null;
}

export interface CvAiReview {
  readinessScore: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  recommendedRoles: string[];
  provider: string;
  model: string;
  advisoryOnly: true;
}

export function getStudentProfile() {
  return apiClient.get<StudentProfile>("/students/me/profile");
}

export function updateStudentProfile(payload: {
  expectedVersion: number;
  fullName?: string;
  headline?: string | null;
  biography?: string | null;
  careerGoal?: string | null;
  location?: string | null;
  graduationYear?: number | null;
  education?: EducationItem[];
  experience?: ExperienceItem[];
  projects?: ProjectItem[];
}) {
  return apiClient.patch<StudentProfile>("/students/me/profile", payload);
}

export function searchCatalogSkills(search = "", limit = 30) {
  const query = new URLSearchParams();
  if (search.trim()) query.set("search", search.trim());
  query.set("limit", String(limit));
  return apiClient.get<CatalogSkill[] | { data: CatalogSkill[] }>(
    `/skills?${query.toString()}`,
    { auth: false },
  );
}

export function replaceStudentSkills(payload: {
  expectedVersion: number;
  skills: { skillId: string; level: number | null }[];
}) {
  return apiClient.put<StudentProfile>("/students/me/skills", payload);
}

export function uploadStudentMedia(
  kind: "avatar" | "cover",
  file: { uri: string; name: string; mimeType: string },
) {
  const formData = new FormData();
  formData.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.mimeType,
  } as unknown as Blob);
  return apiClient.request<StudentProfile>(`/students/me/profile/media/${kind}`, {
    method: "POST",
    formData,
  });
}

export function deleteStudentMedia(kind: "avatar" | "cover") {
  return apiClient.delete<StudentProfile>(`/students/me/profile/media/${kind}`);
}

export function listStudentCvs(page = 1, pageSize = 20) {
  return apiClient.get<{
    data: StudentCv[];
    meta: { page: number; pageSize: number; total: number; totalPages: number };
  }>(`/students/me/cvs?page=${page}&pageSize=${pageSize}`);
}

export function uploadStudentCv(file: { uri: string; name: string; mimeType: string }) {
  const formData = new FormData();
  formData.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.mimeType,
  } as unknown as Blob);
  return apiClient.request<StudentCv>("/students/me/cvs", {
    method: "POST",
    formData,
  });
}

export function deleteStudentCv(cvId: string) {
  return apiClient.delete(`/students/me/cvs/${encodeURIComponent(cvId)}`);
}

export function triggerCvAnalysis(cvId: string, consentToExternalProcessing = false) {
  return apiClient.post<CvAnalysisSnapshot>(
    `/students/me/cvs/${encodeURIComponent(cvId)}/analyses`,
    { consentToExternalProcessing },
  );
}

export function getCvAnalysis(cvId: string, analysisId: string) {
  return apiClient.get<CvAnalysisSnapshot>(
    `/students/me/cvs/${encodeURIComponent(cvId)}/analyses/${encodeURIComponent(analysisId)}`,
  );
}

export function requestCvAiReview(
  cvId: string,
  analysisId: string,
  consentToExternalProcessing: boolean,
  locale: "vi" | "en",
) {
  return apiClient.post<CvAiReview>(
    `/students/me/cvs/${encodeURIComponent(cvId)}/analyses/${encodeURIComponent(analysisId)}/ai-review`,
    { consentToExternalProcessing, locale },
  );
}
