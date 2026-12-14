-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'STARTUP_JOIN_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'STARTUP_INVITATION';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'STARTUP_REQUEST_DECIDED';

-- CreateEnum
CREATE TYPE "StartupStage" AS ENUM ('IDEA', 'MVP', 'BETA', 'GROWTH');

-- CreateEnum
CREATE TYPE "StartupProjectStatus" AS ENUM ('RECRUITING', 'IN_PROGRESS', 'CLOSED');

-- CreateEnum
CREATE TYPE "StartupRequestDirection" AS ENUM ('APPLICATION', 'INVITATION');

-- CreateEnum
CREATE TYPE "StartupRequestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "StartupProject" (
    "id" UUID NOT NULL,
    "founderStudentId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "tagline" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "stage" "StartupStage" NOT NULL DEFAULT 'IDEA',
    "status" "StartupProjectStatus" NOT NULL DEFAULT 'RECRUITING',
    "commitmentHoursPerWeek" INTEGER,
    "workMode" TEXT,
    "contactChannel" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StartupProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StartupRole" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "slots" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StartupRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StartupRoleSkill" (
    "roleId" UUID NOT NULL,
    "skillId" UUID NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "StartupRoleSkill_pkey" PRIMARY KEY ("roleId","skillId")
);

-- CreateTable
CREATE TABLE "StartupMembershipRequest" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "direction" "StartupRequestDirection" NOT NULL,
    "status" "StartupRequestStatus" NOT NULL DEFAULT 'PENDING',
    "message" TEXT,
    "cvId" UUID,
    "matchScore" DOUBLE PRECISION,
    "matchedSkills" JSONB NOT NULL DEFAULT '[]',
    "missingSkills" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StartupMembershipRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StartupAvailability" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "isOpen" BOOLEAN NOT NULL DEFAULT false,
    "desiredRoles" JSONB NOT NULL DEFAULT '[]',
    "commitmentHoursPerWeek" INTEGER,
    "pitch" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StartupAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StartupProject_status_createdAt_idx" ON "StartupProject"("status", "createdAt");

-- CreateIndex
CREATE INDEX "StartupProject_founderStudentId_status_idx" ON "StartupProject"("founderStudentId", "status");

-- CreateIndex
CREATE INDEX "StartupRole_projectId_idx" ON "StartupRole"("projectId");

-- CreateIndex
CREATE INDEX "StartupMembershipRequest_projectId_status_idx" ON "StartupMembershipRequest"("projectId", "status");

-- CreateIndex
CREATE INDEX "StartupMembershipRequest_studentId_status_idx" ON "StartupMembershipRequest"("studentId", "status");

-- CreateIndex
CREATE INDEX "StartupMembershipRequest_projectId_roleId_studentId_idx" ON "StartupMembershipRequest"("projectId", "roleId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "StartupAvailability_studentId_key" ON "StartupAvailability"("studentId");

-- CreateIndex
CREATE INDEX "StartupAvailability_isOpen_updatedAt_idx" ON "StartupAvailability"("isOpen", "updatedAt");

-- AddForeignKey
ALTER TABLE "StartupProject" ADD CONSTRAINT "StartupProject_founderStudentId_fkey" FOREIGN KEY ("founderStudentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StartupRole" ADD CONSTRAINT "StartupRole_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "StartupProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StartupRoleSkill" ADD CONSTRAINT "StartupRoleSkill_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "StartupRole"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StartupRoleSkill" ADD CONSTRAINT "StartupRoleSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StartupMembershipRequest" ADD CONSTRAINT "StartupMembershipRequest_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "StartupProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StartupMembershipRequest" ADD CONSTRAINT "StartupMembershipRequest_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "StartupRole"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StartupMembershipRequest" ADD CONSTRAINT "StartupMembershipRequest_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StartupMembershipRequest" ADD CONSTRAINT "StartupMembershipRequest_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StartupAvailability" ADD CONSTRAINT "StartupAvailability_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
