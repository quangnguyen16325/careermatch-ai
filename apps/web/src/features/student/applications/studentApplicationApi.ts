import { apiClient } from "../../../shared/api";

export const APPLICATION_STATUSES = [
  "SUBMITTED",
  "REVIEWING",
  "SHORTLISTED",
  "INTERVIEW",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
] as const;

export type StudentApplicationStatus =
  (typeof APPLICATION_STATUSES)[number];

export type StudentApplicationStatusHistory = {
  id: string;
  fromStatus: StudentApplicationStatus | null;
  toStatus: StudentApplicationStatus;
  reason: string | null;
  changedById: string;
  createdAt: string;
};

export type StudentInterviewStatus =
  | "PROPOSED"
  | "ACCEPTED"
  | "DECLINED"
  | "COMPLETED"
  | "CANCELLED";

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

function isStatusHistory(value: unknown): value is StudentApplicationStatusHistory {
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
      (Array.isArray(value.interviews) &&
        value.interviews.every(isInterview)))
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
    throw new Error("The application service returned invalid pagination data.");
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
    WITHDRAWN: "Withdrawn",
  };
  return labels[status];
}
