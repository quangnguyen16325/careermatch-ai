ALTER TABLE "StudentProfile"
ADD COLUMN "avatarStorageKey" TEXT,
ADD COLUMN "avatarMimeType" TEXT,
ADD COLUMN "avatarSizeBytes" INTEGER,
ADD COLUMN "coverStorageKey" TEXT,
ADD COLUMN "coverMimeType" TEXT,
ADD COLUMN "coverSizeBytes" INTEGER;
