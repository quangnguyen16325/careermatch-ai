import { apiClient } from "../../../shared/api";

export const APPLICATION_STATUSES = [
  "SUBMITTED",
  "REVIEWING",
  "SHORTLISTED",
  "INTERVIEW",
  "ACCEPTED",
  "REJECTED",
  "DECLINED",
  "WITHDRAWN",
] as const;

export type StudentApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export type StudentApplicationStatusHistory = {
  id: string;
  fromStatus: StudentApplicationStatus | null;
  toStatus: StudentApplicationStatus;
  reason: string | null;
  changedById: string;
  createdAt: string;
};

export type StudentInterviewStatus =
  "PROPOSED" | "ACCEPTED" | "DECLINED" | "COMPLETED" | "CANCELLED";

export type StudentInterview = {
  id: string;
  applicationId: string;
  scheduledAt: string;
  durationMin: number;
  meetingUrl: string | null;
  location: string | null;
  status: StudentInterviewStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StudentApplicationCv = {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
};

export type StudentApplication = {
  id: string;
  jobId: string;
  status: StudentApplicationStatus;
  submittedAt: string;
  coverLetter?: string | null;
  cv?: StudentApplicationCv | null;
  history?: StudentApplicationStatusHistory[];
  interviews?: StudentInterview[];
  job: {
    id: string;
    title: string;
    location: string | null;
    company: { name: string };
  };
};

export type ApplyForJobOptions = {
  cvId?: string | null;
  coverLetter?: string | null;
};

type StudentApplicationsPage = {
  data: StudentApplication[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
};

const pageSize = 50;
const applicationStatuses = new Set<string>(APPLICATION_STATUSES);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStatusHistory(
  value: unknown,
): value is StudentApplicationStatusHistory {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    (value.fromStatus === null ||
      (typeof value.fromStatus === "string" &&
        applicationStatuses.has(value.fromStatus))) &&
    typeof value.toStatus === "string" &&
    applicationStatuses.has(value.toStatus) &&
    (typeof value.reason === "string" || value.reason === null) &&
    typeof value.changedById === "string" &&
    typeof value.createdAt === "string" &&
    Number.isFinite(Date.parse(value.createdAt))
  );
}

const interviewStatuses = new Set<StudentInterviewStatus>([
  "PROPOSED",
  "ACCEPTED",
  "DECLINED",
  "COMPLETED",
  "CANCELLED",
]);

function isInterview(value: unknown): value is StudentInterview {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.applicationId === "string" &&
    typeof value.scheduledAt === "string" &&
    Number.isFinite(Date.parse(value.scheduledAt)) &&
    typeof value.durationMin === "number" &&
    (typeof value.meetingUrl === "string" || value.meetingUrl === null) &&
    (typeof value.location === "string" || value.location === null) &&
    typeof value.status === "string" &&
    interviewStatuses.has(value.status as StudentInterviewStatus) &&
    (typeof value.notes === "string" || value.notes === null) &&
    typeof value.createdAt === "string" &&
    Number.isFinite(Date.parse(value.createdAt)) &&
    typeof value.updatedAt === "string" &&
    Number.isFinite(Date.parse(value.updatedAt))
  );
}

function isStudentApplication(value: unknown): value is StudentApplication {
  if (!isRecord(value) || !isRecord(value.job)) return false;
  const { job } = value;
  return (
    typeof value.id === "string" &&
    typeof value.jobId === "string" &&
    typeof value.status === "string" &&
    applicationStatuses.has(value.status) &&
    typeof value.submittedAt === "string" &&
    Number.isFinite(Date.parse(value.submittedAt)) &&
    typeof job.id === "string" &&
    typeof job.title === "string" &&
    (typeof job.location === "string" || job.location === null) &&
    isRecord(job.company) &&
    typeof job.company.name === "string" &&
    (value.history === undefined ||
      (Array.isArray(value.history) && value.history.every(isStatusHistory))) &&
    (value.interviews === undefined ||
      (Array.isArray(value.interviews) && value.interviews.every(isInterview)))
  );
}

export function chronologicalStatusHistory(
  application: StudentApplication,
): StudentApplicationStatusHistory[] {
  return [...(application.history ?? [])].sort(
    (left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt),
  );
}

function parseApplicationsPage(
  value: unknown,
  requestedPage: number,
): StudentApplicationsPage {
  if (
    !isRecord(value) ||
    !Array.isArray(value.data) ||
    !isRecord(value.meta) ||
    !value.data.every(isStudentApplication)
  ) {
    throw new Error("The application service returned invalid data.");
  }

  const { total, page, pageSize: responsePageSize, totalPages } = value.meta;
  if (
    !Number.isSafeInteger(total) ||
    Number(total) < 0 ||
    page !== requestedPage ||
    responsePageSize !== pageSize ||
    !Number.isSafeInteger(totalPages) ||
    Number(totalPages) < 0 ||
    Number(totalPages) !== Math.ceil(Number(total) / pageSize) ||
    value.data.length > pageSize
  ) {
    throw new Error(
      "The application service returned invalid pagination data.",
    );
  }

  return value as StudentApplicationsPage;
}

async function getMyApplicationsPage(
  page: number,
  signal?: AbortSignal,
): Promise<StudentApplicationsPage> {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  const result = await apiClient.get<unknown>(
    `/applications/my?${query.toString()}`,
    { signal },
  );
  return parseApplicationsPage(result, page);
}

export async function getMyApplications(
  signal?: AbortSignal,
): Promise<StudentApplication[]> {
  const firstPage = await getMyApplicationsPage(1, signal);
  const applications = [...firstPage.data];
  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const nextPage = await getMyApplicationsPage(page, signal);
    applications.push(...nextPage.data);
  }

  if (
    new Set(applications.map((application) => application.id)).size !==
      applications.length ||
    new Set(applications.map((application) => application.jobId)).size !==
      applications.length
  ) {
    throw new Error("The application service returned duplicate records.");
  }
  return applications;
}

function parseMutationResult(
  value: unknown,
  expectedJobId: string,
  expectedStatus: StudentApplicationStatus,
): StudentApplication {
  if (
    !isStudentApplication(value) ||
    value.jobId !== expectedJobId ||
    value.status !== expectedStatus
  ) {
    throw new Error("The application service returned an unexpected status.");
  }
  return value;
}

export async function applyForJob(
  jobId: string,
  options?: ApplyForJobOptions,
): Promise<StudentApplication> {
  const payload: Record<string, string> = {};
  if (options?.cvId) payload.cvId = options.cvId;
  if (options?.coverLetter?.trim()) {
    payload.coverLetter = options.coverLetter.trim();
  }
  const result = await apiClient.post<unknown>(
    `/jobs/${encodeURIComponent(jobId)}/apply`,
    payload,
  );
  return parseMutationResult(result, jobId, "SUBMITTED");
}

export async function withdrawApplication(
  application: StudentApplication,
): Promise<StudentApplication> {
  const result = await apiClient.post<unknown>(
    `/applications/${encodeURIComponent(application.id)}/withdraw`,
    {},
  );
  return parseMutationResult(result, application.jobId, "WITHDRAWN");
}

export async function acceptInterview(
  interviewId: string,
): Promise<StudentInterview> {
  const result = await apiClient.post<unknown>(
    `/interviews/${encodeURIComponent(interviewId)}/accept`,
    {},
  );
  if (!isInterview(result)) {
    throw new Error("The interview service returned invalid data.");
  }
  return result;
}

export async function declineInterview(
  interviewId: string,
  reason?: string,
): Promise<StudentInterview> {
  const result = await apiClient.post<unknown>(
    `/interviews/${encodeURIComponent(interviewId)}/decline`,
    reason?.trim() ? { reason: reason.trim() } : {},
  );
  if (!isInterview(result)) {
    throw new Error("The interview service returned invalid data.");
  }
  return result;
}

export type RejectionAnalysis = {
  id: string;
  applicationId: string;
  cvId: string;
  cvAnalysisId: string | null;
  submittedCvSnapshot?: Record<string, unknown> | null;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
  locale: "en" | "vi";
  result: null | {
    summary: string;
    strengths: string[];
    gaps: string[];
    actionPlan: string[];
    matchedSkills: string[];
    missingSkills: string[];
    matchScore: number;
    submittedCvId: string;
    provider: string;
    model: string;
    advisoryOnly: true;
  };
  progress: null | { completedActionIds: string[] };
  errorCode: string | null;
};

export async function startRejectionAnalysis(
  applicationId: string,
  consentToExternalProcessing: boolean,
  locale: "en" | "vi" = "en",
): Promise<RejectionAnalysis> {
  return apiClient.post<RejectionAnalysis>(
    `/applications/${encodeURIComponent(applicationId)}/rejection-analysis`,
    { consentToExternalProcessing, locale },
  );
}

export async function getRejectionAnalysis(
  applicationId: string,
): Promise<RejectionAnalysis> {
  return apiClient.get<RejectionAnalysis>(
    `/applications/${encodeURIComponent(applicationId)}/rejection-analysis`,
  );
}

export async function updateRejectionProgress(
  applicationId: string,
  completedActionIds: string[],
): Promise<RejectionAnalysis> {
  return apiClient.post<RejectionAnalysis>(
    `/applications/${encodeURIComponent(applicationId)}/rejection-analysis/progress`,
    { completedActionIds },
  );
}

export type RejectionImprovementType = "CV" | "STAR" | "COVER_LETTER";

export type RejectionImprovementVersion = {
  id: string;
  taskId: string;
  version: number;
  content: Record<string, unknown>;
  editedContent: Record<string, unknown> | null;
  status: "PREVIEW_READY" | "APPROVED" | "COMPLETED";
  approvedAt: string | null;
  completedAt: string | null;
  createdAt: string;
};

export type RejectionImprovementTask = {
  id: string;
  analysisId: string;
  taskKey: RejectionImprovementType;
  type: RejectionImprovementType;
  status:
    | "NOT_STARTED"
    | "GENERATING"
    | "PREVIEW_READY"
    | "APPROVED"
    | "COMPLETED"
    | "FAILED";
  generationVersion: number;
  currentVersion: number;
  errorCode: string | null;
  versions: RejectionImprovementVersion[];
};

const improvementTypes = new Set<RejectionImprovementType>([
  "CV",
  "STAR",
  "COVER_LETTER",
]);
const improvementTaskStatuses = new Set([
  "NOT_STARTED",
  "GENERATING",
  "PREVIEW_READY",
  "APPROVED",
  "COMPLETED",
  "FAILED",
]);
const improvementVersionStatuses = new Set([
  "PREVIEW_READY",
  "APPROVED",
  "COMPLETED",
]);

function isRejectionImprovementVersion(
  value: unknown,
): value is RejectionImprovementVersion {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.taskId === "string" &&
    typeof value.version === "number" &&
    isRecord(value.content) &&
    (value.editedContent === null || isRecord(value.editedContent)) &&
    typeof value.status === "string" &&
    improvementVersionStatuses.has(value.status) &&
    (typeof value.approvedAt === "string" || value.approvedAt === null) &&
    (typeof value.completedAt === "string" || value.completedAt === null) &&
    typeof value.createdAt === "string"
  );
}

function isRejectionImprovementTask(
  value: unknown,
): value is RejectionImprovementTask {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.analysisId === "string" &&
    typeof value.taskKey === "string" &&
    improvementTypes.has(value.taskKey as RejectionImprovementType) &&
    value.type === value.taskKey &&
    typeof value.status === "string" &&
    improvementTaskStatuses.has(value.status) &&
    typeof value.generationVersion === "number" &&
    typeof value.currentVersion === "number" &&
    (typeof value.errorCode === "string" || value.errorCode === null) &&
    Array.isArray(value.versions) &&
    value.versions.every(isRejectionImprovementVersion)
  );
}

export async function getRejectionImprovements(
  applicationId: string,
): Promise<RejectionImprovementTask[]> {
  const result = await apiClient.get<unknown>(
    `/applications/${encodeURIComponent(applicationId)}/rejection-improvements`,
  );
  if (!Array.isArray(result) || !result.every(isRejectionImprovementTask)) {
    throw new Error("The improvement service returned invalid data.");
  }
  return result;
}

export async function generateRejectionImprovement(
  applicationId: string,
  type: RejectionImprovementType,
): Promise<RejectionImprovementVersion> {
  const result = await apiClient.post<unknown>(
    `/applications/${encodeURIComponent(applicationId)}/rejection-improvements/${type}/generate`,
    {},
  );
  if (!isRejectionImprovementVersion(result)) {
    throw new Error("The improvement service returned invalid data.");
  }
  return result;
}

export async function updateRejectionImprovementDraft(
  applicationId: string,
  type: RejectionImprovementType,
  version: number,
  content: Record<string, unknown>,
): Promise<RejectionImprovementVersion> {
  const result = await apiClient.patch<unknown>(
    `/applications/${encodeURIComponent(applicationId)}/rejection-improvements/${type}/versions/${version}`,
    { content },
  );
  if (!isRejectionImprovementVersion(result)) {
    throw new Error("The improvement service returned invalid data.");
  }
  return result;
}

export async function approveRejectionImprovement(
  applicationId: string,
  type: RejectionImprovementType,
  version: number,
): Promise<RejectionImprovementVersion> {
  const result = await apiClient.post<unknown>(
    `/applications/${encodeURIComponent(applicationId)}/rejection-improvements/${type}/versions/${version}/approve`,
    {},
  );
  if (!isRejectionImprovementVersion(result)) {
    throw new Error("The improvement service returned invalid data.");
  }
  return result;
}

export async function completeRejectionImprovement(
  applicationId: string,
  type: RejectionImprovementType,
  version: number,
): Promise<RejectionImprovementVersion> {
  const result = await apiClient.post<unknown>(
    `/applications/${encodeURIComponent(applicationId)}/rejection-improvements/${type}/versions/${version}/complete`,
    {},
  );
  if (!isRejectionImprovementVersion(result)) {
    throw new Error("The improvement service returned invalid data.");
  }
  return result;
}

export function canWithdrawApplication(
  status: StudentApplicationStatus,
): boolean {
  return ["SUBMITTED", "REVIEWING", "SHORTLISTED"].includes(status);
}

export function applicationStatusLabel(
  status: StudentApplicationStatus,
): string {
  const labels: Record<StudentApplicationStatus, string> = {
    SUBMITTED: "Submitted",
    REVIEWING: "In review",
    SHORTLISTED: "Shortlisted",
    INTERVIEW: "Interview",
    ACCEPTED: "Accepted",
    REJECTED: "Rejected",
    DECLINED: "Declined",
    WITHDRAWN: "Withdrawn",
  };
  return labels[status];
}
