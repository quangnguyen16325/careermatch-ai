export type ApplicantStatus =
  | "SUBMITTED"
  | "REVIEWING"
  | "SHORTLISTED"
  | "INTERVIEW"
  | "ACCEPTED"
  | "REJECTED"
  | "WITHDRAWN";

export type RankingEvidence = {
  matchedSkills: string[];
  missingSkills: string[];
  explanation: string;
  engineVersion: string;
  calculatedAt: string;
};

export type Applicant = {
  applicationId: string;
  jobId: string;
  candidateName: string;
  candidateEmail: string;
  status: ApplicantStatus;
  submittedAt: string;
  matchScore: number | null;
  rankingEvidence: RankingEvidence | null;
};

export type EmployerJobOption = {
  id: string;
  title: string;
};

export type ApplicantListResult = {
  job: EmployerJobOption;
  applicants: Applicant[];
};

export type ApplicantDataState<T> =
  | { status: "loading" }
  | { status: "success"; data: T; source: "development-fixture" }
  | { status: "empty"; source: "development-fixture" }
  | { status: "error"; message: string };
