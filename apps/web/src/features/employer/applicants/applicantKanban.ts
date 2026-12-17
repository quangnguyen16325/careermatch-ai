import type { Applicant, ApplicantStatus } from "./types";

export const APPLICANT_LANES: Array<{
  id: ApplicantStatus;
  label: string;
}> = [
  { id: "SUBMITTED", label: "Submitted" },
  { id: "REVIEWING", label: "Reviewing" },
  { id: "SHORTLISTED", label: "Shortlisted" },
  { id: "INTERVIEW", label: "Interview" },
  { id: "ACCEPTED", label: "Accepted" },
  { id: "REJECTED", label: "Rejected" },
  { id: "DECLINED", label: "Declined" },
  { id: "WITHDRAWN", label: "Withdrawn" },
];

function groupApplicantsByStatus(
  applicants: Applicant[],
): Record<ApplicantStatus, Applicant[]> {
  const grouped: Record<ApplicantStatus, Applicant[]> = {
    SUBMITTED: [],
    REVIEWING: [],
    SHORTLISTED: [],
    INTERVIEW: [],
    ACCEPTED: [],
    REJECTED: [],
    DECLINED: [],
    WITHDRAWN: [],
  };

  for (const applicant of applicants) {
    grouped[applicant.status].push(applicant);
  }

  return grouped;
}

export { groupApplicantsByStatus };
