import type { ApplicantListResult } from "./types";

/** Development-only sample data. Never used as a production fallback. */
export const developmentApplicantFixtures: ApplicantListResult[] = [
  {
    job: {
      id: "dev-job-backend",
      title: "Backend Engineer (development sample)",
    },
    applicants: [
      {
        applicationId: "dev-application-001",
        jobId: "dev-job-backend",
        candidateName: "Linh Nguyen",
        candidateEmail: "linh@example.test",
        status: "SUBMITTED",
        submittedAt: "2026-11-18T09:30:00.000Z",
        matchStatus: "COMPLETED",
        matchScore: 91,
        rankingEvidence: {
          status: "COMPLETED",
          applicationId: "dev-application-001",
          cvId: null,
          cvAnalysisId: null,
          requirementsSource: "STRUCTURED",
          errorCode: null,
          matchedSkills: ["TypeScript", "PostgreSQL", "REST APIs"],
          missingSkills: ["Kubernetes"],
          supportingEvidence: [],
          explanation:
            "Sample ranking explanation for interface development only.",
          engineVersion: "fixture-v1",
          cvAnalysisProvider: "development-fixture",
          cvAnalysisModel: "synthetic",
          calculatedAt: "2026-11-18T09:31:00.000Z",
        },
      },
      {
        applicationId: "dev-application-002",
        jobId: "dev-job-backend",
        candidateName: "Minh Tran",
        candidateEmail: "minh@example.test",
        status: "REVIEWING",
        submittedAt: "2026-11-16T14:15:00.000Z",
        matchStatus: "COMPLETED",
        matchScore: 76,
        rankingEvidence: {
          status: "COMPLETED",
          applicationId: "dev-application-002",
          cvId: null,
          cvAnalysisId: null,
          requirementsSource: "STRUCTURED",
          errorCode: null,
          matchedSkills: ["TypeScript", "REST APIs"],
          missingSkills: ["PostgreSQL", "Kubernetes"],
          supportingEvidence: [],
          explanation:
            "Sample ranking explanation for interface development only.",
          engineVersion: "fixture-v1",
          cvAnalysisProvider: "development-fixture",
          cvAnalysisModel: "synthetic",
          calculatedAt: "2026-11-16T14:16:00.000Z",
        },
      },
      {
        applicationId: "dev-application-003",
        jobId: "dev-job-backend",
        candidateName: "An Pham",
        candidateEmail: "an@example.test",
        status: "SUBMITTED",
        submittedAt: "2026-11-14T08:00:00.000Z",
        matchStatus: "PENDING",
        matchScore: null,
        rankingEvidence: null,
      },
    ],
  },
];
