ALTER TABLE "CvAnalysis"
 ADD COLUMN "promptVersion" TEXT,
 ADD COLUMN "parserVersion" TEXT,
 ADD COLUMN "requestedAt" TIMESTAMP(3),
 ADD COLUMN "externalConsentAt" TIMESTAMP(3),
 ADD COLUMN "startedAt" TIMESTAMP(3),
 ADD COLUMN "leaseExpiresAt" TIMESTAMP(3),
 ADD COLUMN "processingToken" UUID;
-- Fail migration on pre-existing active duplicates: operator review required, no silent data rewrite.
CREATE UNIQUE INDEX "CvAnalysis_one_active_cv" ON "CvAnalysis" ("cvId")
 WHERE "status" IN ('QUEUED', 'PROCESSING');
CREATE INDEX "CvAnalysis_status_requestedAt_idx" ON "CvAnalysis" ("status", "requestedAt");
