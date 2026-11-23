ALTER TABLE "StudentProfile"
  ADD COLUMN "education" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "experience" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "projects" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "StudentProfile"
  ADD CONSTRAINT "StudentProfile_education_array" CHECK (jsonb_typeof("education") = 'array'),
  ADD CONSTRAINT "StudentProfile_experience_array" CHECK (jsonb_typeof("experience") = 'array'),
  ADD CONSTRAINT "StudentProfile_projects_array" CHECK (jsonb_typeof("projects") = 'array'),
  ADD CONSTRAINT "StudentProfile_version_nonnegative" CHECK ("version" >= 0);
