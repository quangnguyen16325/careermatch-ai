import { apiClient } from "../../../shared/api";
export type ExtractedSkill = {
  name: string;
  confidence: number;
  evidence: string;
};
export type CvAnalysis = {
  id: string;
  cvId: string;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
  provider: string;
  model: string;
  modelVersion: string | null;
  parserVersion: string | null;
  errorCode: string | null;
  result: {
    skills: ExtractedSkill[];
    education: string[];
    experience: string[];
    projects: string[];
    certificates: string[];
    careerGoal: string | null;
  } | null;
};
export const startAnalysis = (
  cvId: string,
  consentToExternalProcessing: boolean,
) =>
  apiClient.post<CvAnalysis>(
    `/students/me/cvs/${encodeURIComponent(cvId)}/analyses`,
    { consentToExternalProcessing },
  );
export const getAnalysis = (cvId: string, id: string, signal?: AbortSignal) =>
  apiClient.get<CvAnalysis>(
    `/students/me/cvs/${encodeURIComponent(cvId)}/analyses/${encodeURIComponent(id)}`,
    { signal },
  );
export function validateCvUpload(
  file: Pick<File, "name" | "size">,
): string | null {
  if (!/\.(pdf|docx)$/i.test(file.name)) return "Choose a PDF or DOCX file.";
  if (!file.size || file.size > 10 * 1024 * 1024)
    return "The CV must be non-empty and at most 10 MiB.";
  return null;
}
