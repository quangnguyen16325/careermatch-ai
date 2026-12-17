CREATE TYPE "JobMatchStatus" AS ENUM (
    'PROCESSING',
    'COMPLETED',
    'UNAVAILABLE',
    'FAILED',
    'STALE'
);

CREATE TYPE "JobMatchRequirementsSource" AS ENUM (
    'STRUCTURED',
    'DESCRIPTION_INFERRED',
    'NONE'
);

ALTER TABLE "JobMatch"
    ALTER COLUMN "score" DROP NOT NULL,
    ALTER COLUMN "skillScore" DROP NOT NULL,
    ALTER COLUMN "explanation" DROP NOT NULL,
    ADD COLUMN "applicationId" UUID,
    ADD COLUMN "cvId" UUID,
    ADD COLUMN "cvAnalysisId" UUID,
    ADD COLUMN "cvAnalysisProvider" TEXT,
    ADD COLUMN "cvAnalysisModel" TEXT,
    ADD COLUMN "status" "JobMatchStatus" NOT NULL DEFAULT 'STALE',
    ADD COLUMN "requirementsSource" "JobMatchRequirementsSource",
    ADD COLUMN "supportingEvidence" JSONB NOT NULL DEFAULT '[]',
    ADD COLUMN "errorCode" TEXT,
    ADD COLUMN "processingToken" UUID,
    ADD COLUMN "attemptCount" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

WITH ranked_matches AS (
    SELECT
        match."id" AS "matchId",
        application."id" AS "applicationId",
        application."cvId" AS "cvId",
        ROW_NUMBER() OVER (
            PARTITION BY application."id"
            ORDER BY match."createdAt" DESC, match."id"
        ) AS "rank"
    FROM "JobMatch" AS match
    INNER JOIN "Application" AS application
        ON application."studentId" = match."studentId"
       AND application."jobId" = match."jobId"
)
UPDATE "JobMatch" AS match
SET
    "applicationId" = ranked."applicationId",
    "cvId" = ranked."cvId",
    "score" = NULL,
    "skillScore" = NULL,
    "semanticScore" = NULL,
    "matchedSkills" = '[]',
    "missingSkills" = '[]',
    "explanation" = NULL
FROM ranked_matches AS ranked
WHERE match."id" = ranked."matchId"
  AND ranked."rank" = 1;

DROP INDEX "JobMatch_studentId_jobId_engineVersion_key";
CREATE UNIQUE INDEX "JobMatch_applicationId_key" ON "JobMatch"("applicationId");
CREATE INDEX "JobMatch_status_updatedAt_idx" ON "JobMatch"("status", "updatedAt");

ALTER TABLE "JobMatch"
    ADD CONSTRAINT "JobMatch_applicationId_fkey"
        FOREIGN KEY ("applicationId") REFERENCES "Application"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "JobMatch_cvId_fkey"
        FOREIGN KEY ("cvId") REFERENCES "Cv"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "JobMatch_cvAnalysisId_fkey"
        FOREIGN KEY ("cvAnalysisId") REFERENCES "CvAnalysis"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
