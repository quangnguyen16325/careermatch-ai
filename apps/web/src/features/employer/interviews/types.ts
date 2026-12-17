/** Values mirror the InterviewStatus enum currently present in Prisma. */
export type InterviewStatus =
  "PROPOSED" | "ACCEPTED" | "DECLINED" | "COMPLETED" | "CANCELLED";

export type CandidateInterviewResponse = {
  status: "PENDING" | "ACCEPTED" | "DECLINED";
  respondedAt: string | null;
  declineReason: string | null;
};

export type HumanHiringOutcome = {
  /** Free-form human-entered label; no backend outcome enum is defined. */
  label: string;
  notes: string;
  recordedAt: string | null;
  recordedBy: string | null;
};

export type InterviewInvitation = {
  applicationStatus?: string;
  id: string;
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  scheduledAt: string;
  durationMin: number;
  meetingUrl: string | null;
  location: string | null;
  notes: string | null;
  status: InterviewStatus;
  response: CandidateInterviewResponse | null;
  outcome: HumanHiringOutcome | null;
  source: "development-fixture" | "development-preview" | "backend";
};

export type CreateInterviewInvitationInput = Pick<
  InterviewInvitation,
  | "applicationId"
  | "scheduledAt"
  | "durationMin"
  | "meetingUrl"
  | "location"
  | "notes"
>;

export type InterviewDataState =
  | { status: "loading" }
  | { status: "success"; data: InterviewInvitation[] }
  | { status: "empty" }
  | { status: "unavailable"; message: string }
  | { status: "error"; message: string };

export type PreviewMutationResult<T> =
  { ok: true; value: T; persisted: boolean } | { ok: false; message: string };

export interface InterviewDataSource {
  list(): Promise<InterviewInvitation[]>;
}

export interface InterviewInvitationMutation {
  create(
    input: CreateInterviewInvitationInput,
  ): Promise<PreviewMutationResult<InterviewInvitation>>;
}

export interface HiringOutcomeMutation {
  record(
    interviewId: string,
    outcome: HumanHiringOutcome,
  ): Promise<PreviewMutationResult<HumanHiringOutcome>>;
}
