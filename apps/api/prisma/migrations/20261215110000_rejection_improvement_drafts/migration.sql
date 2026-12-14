CREATE TYPE "RejectionImprovementType" AS ENUM ('CV', 'STAR', 'COVER_LETTER');
CREATE TYPE "RejectionImprovementTaskStatus" AS ENUM (
    'NOT_STARTED',
    'GENERATING',
    'PREVIEW_READY',
    'APPROVED',
    'COMPLETED',
    'FAILED'
);
CREATE TYPE "RejectionImprovementVersionStatus" AS ENUM (
    'PREVIEW_READY',
    'APPROVED',
    'COMPLETED'
);

CREATE TABLE "RejectionImprovementTask" (
    "id" UUID NOT NULL,
    "analysisId" UUID NOT NULL,
    "taskKey" VARCHAR(32) NOT NULL,
    "type" "RejectionImprovementType" NOT NULL,
    "status" "RejectionImprovementTaskStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "generationVersion" INTEGER NOT NULL DEFAULT 0,
    "currentVersion" INTEGER NOT NULL DEFAULT 0,
    "leaseExpiresAt" TIMESTAMP(3),
    "errorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RejectionImprovementTask_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RejectionImprovementVersion" (
    "id" UUID NOT NULL,
    "taskId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "editedContent" JSONB,
    "status" "RejectionImprovementVersionStatus" NOT NULL DEFAULT 'PREVIEW_READY',
    "approvedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RejectionImprovementVersion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RejectionImprovementTask_analysisId_taskKey_key"
ON "RejectionImprovementTask"("analysisId", "taskKey");
CREATE INDEX "RejectionImprovementTask_status_leaseExpiresAt_idx"
ON "RejectionImprovementTask"("status", "leaseExpiresAt");
CREATE UNIQUE INDEX "RejectionImprovementVersion_taskId_version_key"
ON "RejectionImprovementVersion"("taskId", "version");
CREATE INDEX "RejectionImprovementVersion_taskId_status_idx"
ON "RejectionImprovementVersion"("taskId", "status");

ALTER TABLE "RejectionImprovementTask"
ADD CONSTRAINT "RejectionImprovementTask_analysisId_fkey"
FOREIGN KEY ("analysisId") REFERENCES "RejectionAnalysis"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RejectionImprovementVersion"
ADD CONSTRAINT "RejectionImprovementVersion_taskId_fkey"
FOREIGN KEY ("taskId") REFERENCES "RejectionImprovementTask"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
