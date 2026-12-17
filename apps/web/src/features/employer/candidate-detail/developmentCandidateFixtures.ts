import type { CandidateDetailRecord } from "./types";

/** Synthetic development-only profile. No real candidate or document is represented. */
export const developmentCandidateFixtures: CandidateDetailRecord[] = [
  {
    applicationId: "dev-application-detail-001",
    jobId: "dev-job-backend",
    source: "development-fixture",
    profile: {
      displayName: "Sample Candidate One",
      email: "candidate.one@example.test",
      location: "Development sample location",
      summary:
        "Synthetic profile text for developing the employer candidate detail experience.",
      skills: ["TypeScript", "PostgreSQL", "REST APIs"],
      education: [
        {
          institution: "Sample Institute",
          qualification: "Sample degree",
          period: "2020–2024",
        },
      ],
      experience: [
        {
          employer: "Sample Studio",
          title: "Sample Engineer",
          period: "2024–2026",
          summary: "Synthetic experience entry for UI development.",
        },
      ],
    },
    cv: {
      fileName: "sample-cv.pdf",
      contentType: "application/pdf",
      uploadedAt: "2026-11-18T09:30:00.000Z",
      authorizedUrl: null,
    },
    match: {
      status: "COMPLETED",
      applicationId: "dev-application-001",
      cvId: null,
      cvAnalysisId: null,
      requirementsSource: "STRUCTURED",
      errorCode: null,
      score: 0,
      matchedSkills: ["TypeScript", "PostgreSQL"],
      missingSkills: ["Kubernetes"],
      supportingEvidence: [],
      explanation: "Synthetic match explanation for UI development only.",
      engineVersion: "fixture-v1",
      cvAnalysisProvider: "development-fixture",
      cvAnalysisModel: "synthetic",
      calculatedAt: "2026-11-18T09:31:00.000Z",
    },
    shortlist: { shortlisted: false },
    history: [
      {
        id: "dev-history-001",
        status: "SUBMITTED",
        changedAt: "2026-11-18T09:30:00.000Z",
        actorLabel: "Development fixture",
        reason: "Synthetic event for preview.",
      },
    ],
  },
];
