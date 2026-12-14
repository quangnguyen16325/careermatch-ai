import type {
  StudentApplication,
  StudentApplicationStatus,
} from "./studentApplicationApi";

export type ApplicationLaneId =
  "pending" | "interviews" | "completed" | "declined";

export const APPLICATION_LANES: Array<{
  id: ApplicationLaneId;
  label: string;
  labelVi: string;
}> = [
  { id: "pending", label: "In progress", labelVi: "Đang xử lý" },
  { id: "interviews", label: "Interviews", labelVi: "Phỏng vấn" },
  { id: "completed", label: "Completed", labelVi: "Hoàn tất" },
  { id: "declined", label: "Declined", labelVi: "Đã từ chối" },
];

export const completedStatuses = new Set<StudentApplicationStatus>([
  "ACCEPTED",
  "WITHDRAWN",
]);

export const declinedStatuses = new Set<StudentApplicationStatus>([
  "REJECTED",
  "DECLINED",
]);

export const pendingStatuses = new Set<StudentApplicationStatus>([
  "SUBMITTED",
  "REVIEWING",
  "SHORTLISTED",
  "INTERVIEW",
]);

function applicationLaneId(application: StudentApplication): ApplicationLaneId {
  if (declinedStatuses.has(application.status)) return "declined";
  if (completedStatuses.has(application.status)) return "completed";
  if (
    application.status === "INTERVIEW" ||
    application.interviews?.some(
      (interview) =>
        interview.status === "PROPOSED" || interview.status === "ACCEPTED",
    )
  ) {
    return "interviews";
  }
  return "pending";
}

function groupByApplicationLane(
  applications: StudentApplication[],
): Record<ApplicationLaneId, StudentApplication[]> {
  const grouped: Record<ApplicationLaneId, StudentApplication[]> = {
    pending: [],
    interviews: [],
    completed: [],
    declined: [],
  };

  for (const application of applications) {
    grouped[applicationLaneId(application)].push(application);
  }

  return grouped;
}

function filterAndSortStudentApplications(
  applications: StudentApplication[],
  query: string,
): StudentApplication[] {
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? applications.filter((application) =>
        [
          application.job.title,
          application.job.company.name,
          application.job.location ?? "",
          application.status.replaceAll("_", " "),
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery),
      )
    : [...applications];

  return filtered.sort(
    (left, right) =>
      Date.parse(right.submittedAt) - Date.parse(left.submittedAt),
  );
}

export { filterAndSortStudentApplications, groupByApplicationLane };
