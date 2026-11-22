import { developmentApplicantFixtures } from "./mockApplicantFixtures";
import type { ApplicantListResult } from "./types";

export interface ApplicantDataSource {
  listForJob(jobId: string): Promise<ApplicantListResult | null>;
}

export class DevelopmentFixtureApplicantDataSource implements ApplicantDataSource {
  async listForJob(jobId: string) {
    return (
      developmentApplicantFixtures.find((result) => result.job.id === jobId) ??
      null
    );
  }
}

export class UnavailableApplicantDataSource implements ApplicantDataSource {
  async listForJob(_jobId: string): Promise<ApplicantListResult> {
    throw new Error("Applicant data is not connected to a backend API yet.");
  }
}

export function createApplicantDataSource(
  isDevelopment: boolean,
): ApplicantDataSource {
  return isDevelopment
    ? new DevelopmentFixtureApplicantDataSource()
    : new UnavailableApplicantDataSource();
}
