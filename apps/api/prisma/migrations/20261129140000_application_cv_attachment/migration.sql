-- AlterTable
ALTER TABLE "Application" ADD COLUMN "cvId" UUID;

-- CreateIndex
CREATE INDEX "Application_cvId_idx" ON "Application"("cvId");

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE SET NULL ON UPDATE CASCADE;
