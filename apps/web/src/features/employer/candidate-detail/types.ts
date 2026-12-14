export type CandidateProfile = {
  displayName: string;
  email: string;
  location: string | null;
  summary: string | null;
  skills: string[];
  education: Array<{
    institution: string;
    qualification: string;
    period: string;
  }>;
  experience: Array<{
    employer: string;
    title: string;
    period: string;
    summary: string;
  }>;
};

export type CandidateCvMetadata = {
  fileName: string;
  contentType: string | null;
  sizeBytes?: number | null;
  uploadedAt: string | null;
  authorizedUrl: string | null;
  downloadableApplicationId?: string | null;
};

export type CandidateMatchExplanation = {
  status:
    | "PENDING"
    | "PROCESSING"
    | "COMPLETED"
    | "SOURCE_UNAVAILABLE"
    | "INSUFFICIENT_EVIDENCE"
    | "UNAVAILABLE"
    | "FAILED"
    | "STALE";
  applicationId: string | null;
  cvId: string | null;
  cvAnalysisId: string | null;
  requirementsSource: "STRUCTURED" | "DESCRIPTION_INFERRED" | "NONE" | null;
  errorCode: string | null;
  score: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  supportingEvidence: { skill: string; source: string; excerpt: string }[];
  explanation: string | null;
  engineVersion: string | null;
  cvAnalysisProvider: string | null;
  cvAnalysisModel: string | null;
  calculatedAt: string | null;
};

export type CandidateShortlistState = {
  shortlisted: boolean;
};

export type CandidateApplicationHistoryEntry = {
  id: string;
  status: string;
  changedAt: string | null;
  actorLabel: string | null;
  reason: string | null;
};

export type CandidateDetailRecord = {
  applicationStatus?: string;
  applicationId: string;
  jobId: string;
  jobTitle?: string;
  submittedAt?: string | null;
  coverLetter?: string | null;
  profile: CandidateProfile;
  cv: CandidateCvMetadata | null;
  match: CandidateMatchExplanation | null;
  shortlist: CandidateShortlistState;
  history: CandidateApplicationHistoryEntry[];
  source: "development-fixture" | "backend";
};

export type CandidateDetailState =
  | { status: "loading" }
  | { status: "success"; data: CandidateDetailRecord }
  | { status: "empty" }
  | { status: "unauthorized"; message: string }
  | { status: "forbidden"; message: string }
  | { status: "error"; message: string };

export type ShortlistMutationResult =
  | { ok: true; shortlisted: boolean; persisted: boolean }
  | { ok: false; message: string };

export type CandidateWorkflowAction = "review" | "shortlist" | "accept" | "reject";

export type CandidateWorkflowActionResult =
  | { ok: true; status: string; persisted: true; refreshWarning?: string }
  | { ok: false; message: string };

export interface CandidateWorkflowMutation {
  perform(
    applicationId: string,
    currentStatus: string,
    action: CandidateWorkflowAction,
    note?: string,
  ): Promise<CandidateWorkflowActionResult>;
}

export interface CandidateDetailDataSource {
  get(applicationId: string): Promise<CandidateDetailRecord | null>;
}

export interface ShortlistMutation {
  setShortlisted(
    applicationId: string,
    shortlisted: boolean,
  ): Promise<ShortlistMutationResult>;
}
