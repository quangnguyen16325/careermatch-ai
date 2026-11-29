-- AlterTable
ALTER TABLE "Company"
ADD COLUMN "tagline" TEXT,
ADD COLUMN "address" TEXT,
ADD COLUMN "industry" TEXT,
ADD COLUMN "companySize" TEXT,
ADD COLUMN "foundedYear" INTEGER,
ADD COLUMN "contactEmail" TEXT,
ADD COLUMN "contactPhone" TEXT,
ADD COLUMN "benefits" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "techStack" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "socialLinks" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN "logoStorageKey" TEXT,
ADD COLUMN "logoMimeType" TEXT,
ADD COLUMN "logoSizeBytes" INTEGER,
ADD COLUMN "coverStorageKey" TEXT,
ADD COLUMN "coverMimeType" TEXT,
ADD COLUMN "coverSizeBytes" INTEGER;
