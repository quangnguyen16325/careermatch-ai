import type {
  CreateInterviewInvitationInput,
  HiringOutcomeMutation,
  HumanHiringOutcome,
  InterviewDataSource,
  InterviewInvitation,
  InterviewInvitationMutation,
  PreviewMutationResult,
} from "./types";

export class DevelopmentInterviewDataSource implements InterviewDataSource {
  private readonly records: InterviewInvitation[];

  constructor(records: InterviewInvitation[]) {
    this.records = records.map((record) => structuredClone(record));
  }

  async list(): Promise<InterviewInvitation[]> {
    return this.records.map((record) => structuredClone(record));
  }

  async create(
    input: CreateInterviewInvitationInput,
  ): Promise<InterviewInvitation> {
    const application = this.records.find(
      (record) => record.applicationId === input.applicationId,
    );
    const invitation: InterviewInvitation = {
      ...input,
      id: `dev-interview-created-${this.records.length + 1}`,
      candidateName:
        application?.candidateName ?? "Selected development candidate",
      jobTitle: application?.jobTitle ?? "Selected development job",
      status: "PROPOSED",
      response: { status: "PENDING", respondedAt: null, declineReason: null },
      outcome: null,
      source: "development-preview",
    };
    this.records.unshift(invitation);
    return structuredClone(invitation);
  }

  async recordOutcome(
    interviewId: string,
    outcome: HumanHiringOutcome,
  ): Promise<boolean> {
    const invitation = this.records.find((record) => record.id === interviewId);
    if (!invitation) return false;
    invitation.outcome = structuredClone(outcome);
    invitation.source = "development-preview";
    return true;
  }
}

export class UnavailableInterviewDataSource implements InterviewDataSource {
  async list(): Promise<InterviewInvitation[]> {
    throw new Error("Interview scheduling API is not connected.");
  }
}

export class UnavailableInterviewInvitationMutation implements InterviewInvitationMutation {
  async create(
    _input: CreateInterviewInvitationInput,
  ): Promise<PreviewMutationResult<InterviewInvitation>> {
    return { ok: false, message: "Interview invitation API is unavailable." };
  }
}

export class UnavailableHiringOutcomeMutation implements HiringOutcomeMutation {
  async record(
    _interviewId: string,
    _outcome: HumanHiringOutcome,
  ): Promise<PreviewMutationResult<HumanHiringOutcome>> {
    return { ok: false, message: "Hiring outcome API is unavailable." };
  }
}

export class DevelopmentInterviewMutations
  implements InterviewInvitationMutation, HiringOutcomeMutation
{
  private readonly source: DevelopmentInterviewDataSource;

  constructor(source: DevelopmentInterviewDataSource) {
    this.source = source;
  }

  async create(
    input: CreateInterviewInvitationInput,
  ): Promise<PreviewMutationResult<InterviewInvitation>> {
    if (!input.applicationId.trim()) {
      return { ok: false, message: "Select an application for this preview." };
    }
    const value = await this.source.create(input);
    return { ok: true, value, persisted: false };
  }

  async record(
    interviewId: string,
    outcome: HumanHiringOutcome,
  ): Promise<PreviewMutationResult<HumanHiringOutcome>> {
    const recorded = await this.source.recordOutcome(interviewId, outcome);
    return recorded
      ? { ok: true, value: structuredClone(outcome), persisted: false }
      : {
          ok: false,
          message: "This preview interview is no longer available.",
        };
  }
}
