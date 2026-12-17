import {
  effectiveMatchStatus,
  listRecruitmentApplicationsPage,
  skillNames,
} from "../recruitmentApi";
import type { ApplicantStatus } from "./types";
import { getEmployerJob } from "../job-editor/jobApi";
import type { ApplicantListResult } from "./types";
import type { ApplicantApiQuery } from "./applicantQuery";

export type ApplicantDataSourceQuery = Omit<ApplicantApiQuery, "jobId"> & {
  loadAllPages?: boolean;
};

export interface ApplicantDataSource {
  listForJob(
    jobId: string,
    query?: ApplicantDataSourceQuery,
    signal?: AbortSignal,
  ): Promise<ApplicantListResult | null>;
}

function evidenceList(
  value: unknown,
): { skill: string; source: string; excerpt: string }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item) ||
      !("skill" in item) ||
      !("source" in item) ||
      !("excerpt" in item) ||
      typeof item.skill !== "string" ||
      typeof item.source !== "string" ||
      typeof item.excerpt !== "string"
    ) {
      return [];
    }
    return [{ skill: item.skill, source: item.source, excerpt: item.excerpt }];
  });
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
  async listForJob(
    jobId: string,
    query: ApplicantDataSourceQuery = {},
    signal?: AbortSignal,
  ): Promise<ApplicantListResult> {
    const [job, firstPage] = await Promise.all([
      getEmployerJob(jobId),
      listRecruitmentApplicationsPage({ jobId, ...query, page: query.page ?? 1 }, signal),
    ]);
    const pages = [firstPage];
    if (query.loadAllPages) {
      for (let page = firstPage.meta.page + 1; page <= firstPage.meta.totalPages; page += 1) {
        pages.push(
          await listRecruitmentApplicationsPage(
            { jobId, ...query, page },
            signal,
          ),
        );
      }
    }
    const records = pages.flatMap((page) => page.data);
    return {
      job: { id: job.id, title: job.title },
      pagination: firstPage.meta,
      applicants: records.map((record) => {
        const match = record.match ?? null;
        const matchStatus = match ? effectiveMatchStatus(match) : "PENDING";
        const matchScore =
          match &&
          matchStatus === "COMPLETED" &&
          typeof match.score === "number" &&
          Number.isFinite(match.score)
            ? match.score
            : null;
        return {
          applicationId: record.id,
          jobId: record.jobId,
          candidateName: record.student.fullName,
          candidateEmail: record.student.user.email,
          status: record.status as ApplicantStatus,
          submittedAt: record.submittedAt,
          matchStatus,
          matchScore,
          rankingEvidence: match
            ? {
                status: effectiveMatchStatus(match),
                applicationId: match.applicationId,
                cvId: match.cvId,
                cvAnalysisId: match.cvAnalysisId,
                requirementsSource: match.requirementsSource,
                errorCode: match.errorCode,
                matchedSkills: skillNames(match.matchedSkills),
                missingSkills: skillNames(match.missingSkills),
                supportingEvidence: evidenceList(match.supportingEvidence),
                explanation: match.explanation,
                engineVersion: match.engineVersion,
                cvAnalysisProvider: match.cvAnalysisProvider,
                cvAnalysisModel: match.cvAnalysisModel,
                calculatedAt: match.updatedAt ?? match.createdAt,
              }
            : null,
        };
      }),
    };
  }
}
