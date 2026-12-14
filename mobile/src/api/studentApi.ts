import { apiClient } from "./apiClient";

export interface StudentProfile {
  id: string;
  fullName: string;
  headline: string | null;
  biography: string | null;
  careerGoal: string | null;
  location: string | null;
  graduationYear: number | null;
  version: number;
  skills: { skillId: string; name: string; level: number | null; source: string | null }[];
}

export interface StudentCv {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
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
  } | null;
  skills?: { skillName: string; confidence: number }[];
  errorCode?: string | null;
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
}) {
  return apiClient.patch<StudentProfile>("/students/me/profile", payload);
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

export function getLatestCvAnalysis(cvId: string) {
  return apiClient.get<CvAnalysisSnapshot>(
    `/students/me/cvs/${encodeURIComponent(cvId)}/analyses/latest`,
  );
}
