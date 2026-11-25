import { apiClient } from "../../shared/api";
import type { JobPage, PublicJob } from "./publicJobsApi";

export type SavedJobsPage = Omit<JobPage, "data"> & {
  data: (PublicJob & { savedAt: string })[];
};

export function getSavedJobStatus(jobId: string, signal?: AbortSignal) {
  return apiClient.get<{ isSaved: boolean }>(
    `/saved-jobs/${encodeURIComponent(jobId)}/status`,
    { signal },
  );
}

export function saveJob(jobId: string) {
  return apiClient.post<{ success: boolean; message: string }>(
    `/saved-jobs/${encodeURIComponent(jobId)}`,
  );
}

export function unsaveJob(jobId: string) {
  return apiClient.delete<{ success: boolean; message: string }>(
    `/saved-jobs/${encodeURIComponent(jobId)}`,
  );
}

export function getSavedJobs(page = 1, pageSize = 9, signal?: AbortSignal) {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  return apiClient.get<SavedJobsPage>(`/saved-jobs?${query}`, { signal });
}
