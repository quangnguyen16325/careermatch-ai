import type {
  CandidateDetailDataSource,
  CandidateDetailRecord,
  ShortlistMutation,
  ShortlistMutationResult,
} from "./types";

export class DevelopmentCandidateDetailDataSource implements CandidateDetailDataSource {
  private readonly records: CandidateDetailRecord[];

  constructor(records: CandidateDetailRecord[]) {
    this.records = records;
  }

  async get(applicationId: string) {
    return (
      this.records.find((record) => record.applicationId === applicationId) ??
      null
    );
  }
}

export class UnavailableCandidateDetailDataSource implements CandidateDetailDataSource {
  async get(_applicationId: string): Promise<CandidateDetailRecord | null> {
    throw new Error("Candidate detail API is not connected.");
  }
}

export class UnavailableShortlistMutation implements ShortlistMutation {
  async setShortlisted(
    _applicationId: string,
    _shortlisted: boolean,
  ): Promise<ShortlistMutationResult> {
    return {
      ok: false,
      message: "Shortlist changes are not connected to a backend API.",
    };
  }
}
