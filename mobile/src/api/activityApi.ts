import { apiClient } from "./apiClient";

export interface StudentApplication {
  id: string;
  status: string;
  coverLetter?: string | null;
  submittedAt?: string;
  createdAt: string;
  job: {
    id: string;
    title: string;
    location: string | null;
    workMode: string | null;
    company?: { id: string; name: string };
  };
  interviews?: {
    id: string;
    scheduledAt: string;
    mode: string;
    locationOrLink?: string | null;
    status: string;
  }[];
}

export interface RejectionAnalysis {
  id?: string;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED" | string;
  summary?: string | null;
  missingSkills?: string[];
  strengths?: string[];
  actionPlan?: string[];
  completedActionIds?: string[];
  provider?: string;
  errorCode?: string | null;
}

export interface StudentNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export function getMyApplications(page = 1, pageSize = 20) {
  return apiClient.get<{
    data: StudentApplication[];
    meta: { page: number; pageSize: number; total: number; totalPages: number };
  }>(`/applications/my?page=${page}&pageSize=${pageSize}`);
}

export function withdrawApplication(applicationId: string) {
  return apiClient.post(
    `/applications/${encodeURIComponent(applicationId)}/withdraw`,
    {},
  );
}

export function getRejectionAnalysis(applicationId: string) {
  return apiClient.get<RejectionAnalysis>(
    `/applications/${encodeURIComponent(applicationId)}/rejection-analysis`,
  );
}

export function startRejectionAnalysis(
  applicationId: string,
  consentToExternalProcessing: boolean,
  locale: "vi" | "en",
) {
  return apiClient.post<RejectionAnalysis>(
    `/applications/${encodeURIComponent(applicationId)}/rejection-analysis`,
    { consentToExternalProcessing, locale },
  );
}

export function updateRejectionProgress(
  applicationId: string,
  completedActionIds: string[],
) {
  return apiClient.post<RejectionAnalysis>(
    `/applications/${encodeURIComponent(applicationId)}/rejection-analysis/progress`,
    { completedActionIds },
  );
}

export function acceptInterview(interviewId: string) {
  return apiClient.post(`/interviews/${encodeURIComponent(interviewId)}/accept`, {});
}

export function declineInterview(interviewId: string, reason?: string) {
  return apiClient.post(`/interviews/${encodeURIComponent(interviewId)}/decline`, {
    ...(reason ? { reason } : {}),
  });
}

export function getMyNotifications(page = 1, pageSize = 20) {
  return apiClient.get<{
    data: StudentNotification[];
    meta: { page: number; pageSize: number; total: number; totalPages: number };
    unreadCount?: number;
  }>(`/notifications?page=${page}&pageSize=${pageSize}`);
}

export function markNotificationRead(notificationId: string) {
  return apiClient.patch(`/notifications/${encodeURIComponent(notificationId)}/read`, {});
}

export function markAllNotificationsRead() {
  return apiClient.patch("/notifications/read-all", {});
}
