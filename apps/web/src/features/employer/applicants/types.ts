export type MatchStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "SOURCE_UNAVAILABLE"
  | "INSUFFICIENT_EVIDENCE"
  | "UNAVAILABLE"
  | "FAILED"
  | "STALE";

export type ApplicantStatus =
  | "SUBMITTED"
  | "REVIEWING"
  | "SHORTLISTED"
  | "INTERVIEW"
  | "ACCEPTED"
  | "REJECTED"
  | "DECLINED"
  | "WITHDRAWN";

export type RankingEvidence = {
  status: MatchStatus;
  applicationId: string | null;
  cvId: string | null;
  cvAnalysisId: string | null;
  requirementsSource: "STRUCTURED" | "DESCRIPTION_INFERRED" | "NONE" | null;
  errorCode: string | null;
  matchedSkills: string[];
  missingSkills: string[];
  supportingEvidence: { skill: string; source: string; excerpt: string }[];
  explanation: string | null;
  engineVersion: string;
  cvAnalysisProvider: string | null;
  cvAnalysisModel: string | null;
  calculatedAt: string;
};

export type Applicant = {
  applicationId: string;
  jobId: string;
  candidateName: string;
  candidateEmail: string;
  status: ApplicantStatus;
  submittedAt: string;
  matchStatus: MatchStatus;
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
  pagination?: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
};

export type ApplicantDataState<T> =
  | { status: "loading" }
  | { status: "success"; data: T; source: "development-fixture" | "backend" }
  | { status: "empty"; source: "development-fixture" | "backend" }
  | { status: "error"; message: string };
