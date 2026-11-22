import type { ApplicantListResult } from "./types";

export interface ApplicantDataSource {
  listForJob(jobId: string): Promise<ApplicantListResult | null>;
}

export class DevelopmentFixtureApplicantDataSource implements ApplicantDataSource {
  private readonly fixtures: ApplicantListResult[];

  constructor(fixtures: ApplicantListResult[]) {
    this.fixtures = fixtures;
  }

  async listForJob(jobId: string) {
    return this.fixtures.find((result) => result.job.id === jobId) ?? null;
  }
}

export class UnavailableApplicantDataSource implements ApplicantDataSource {
  async listForJob(_jobId: string): Promise<ApplicantListResult> {
    throw new Error("Applicant data is not connected to a backend API yet.");
  }
}
