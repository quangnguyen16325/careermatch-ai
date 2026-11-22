import { listRecruitmentApplications, skillNames } from "../recruitmentApi";
import type { ApplicantStatus } from "./types";
import { getEmployerJob } from "../job-editor/jobApi";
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

export class BackendApplicantDataSource implements ApplicantDataSource {
  async listForJob(jobId: string): Promise<ApplicantListResult> {
    const [job, records] = await Promise.all([getEmployerJob(jobId), listRecruitmentApplications(jobId)]);
    return {job:{id:job.id,title:job.title}, applicants:records.map(record => {
      const match=record.student.matches?.[0];
      return {applicationId:record.id,jobId:record.jobId,candidateName:record.student.fullName,candidateEmail:record.student.user.email,status:record.status as ApplicantStatus,submittedAt:record.submittedAt,
      matchScore:match && Number.isFinite(match.score) ? match.score : null,
      rankingEvidence:match ? {matchedSkills:skillNames(match.matchedSkills),missingSkills:skillNames(match.missingSkills),explanation:match.explanation,engineVersion:match.engineVersion,calculatedAt:match.createdAt} : null};
    })};
  }
}
