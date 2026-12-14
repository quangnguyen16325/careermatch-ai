ALTER TYPE "ApplicationStatus" ADD VALUE IF NOT EXISTS 'DECLINED';

CREATE TABLE "RejectionAnalysis" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "cvAnalysisId" UUID,
    "status" "CvAnalysisStatus" NOT NULL DEFAULT 'QUEUED',
    "locale" TEXT NOT NULL DEFAULT 'en',
    "consentToExternalProcessing" BOOLEAN NOT NULL DEFAULT false,
    "result" JSONB,
    "progress" JSONB,
    "errorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RejectionAnalysis_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RejectionAnalysis_applicationId_key" ON "RejectionAnalysis"("applicationId");
ALTER TABLE "RejectionAnalysis"
ADD CONSTRAINT "RejectionAnalysis_applicationId_fkey"
FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RejectionAnalysis"
ADD CONSTRAINT "RejectionAnalysis_cvId_fkey"
FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RejectionAnalysis"
ADD CONSTRAINT "RejectionAnalysis_cvAnalysisId_fkey"
FOREIGN KEY ("cvAnalysisId") REFERENCES "CvAnalysis"("id") ON DELETE SET NULL ON UPDATE CASCADE;
