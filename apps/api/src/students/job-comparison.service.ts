import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JobStatus } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { DatabaseService } from '../database/database.service.js';
import { buildCompanyMediaUrl } from '../companies/companies.service.js';
import {
  AnalysisFailure,
  CvAnalysisClient,
  type JobComparisonResult,
  type MatchResult,
} from '../cvs/cv-analysis-client.js';
import type { CompareJobsAiAdviceDto } from './dto/compare-jobs.dto.js';
import type {
  ComparedJobItem,
  JobComparisonResponse,
} from './job-comparison.contract.js';
import type { RecommendationProfileStatus } from './job-recommendations.contract.js';

const profileSelect = {
  id: true,
  headline: true,
  biography: true,
  careerGoal: true,
  experience: true,
  projects: true,
  skills: {
    select: { skill: { select: { name: true } } },
    orderBy: [{ skill: { name: 'asc' as const } }],
  },
} satisfies Prisma.StudentProfileSelect;

function buildStudentExperienceText(profile: {
  headline?: string | null;
  biography?: string | null;
  careerGoal?: string | null;
  experience?: unknown;
  projects?: unknown;
}): string {
  const parts: string[] = [];
  if (profile.headline?.trim()) parts.push(profile.headline.trim());
  if (profile.careerGoal?.trim()) parts.push(profile.careerGoal.trim());
  if (profile.biography?.trim()) parts.push(profile.biography.trim());
  if (Array.isArray(profile.experience)) {
    for (const item of profile.experience.slice(0, 10)) {
      if (item && typeof item === 'object') {
        const entry = item as Record<string, unknown>;
        const line = [entry.title, entry.employer, entry.description]
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .join(' — ');
        if (line) parts.push(line);
      }
    }
  }
  if (Array.isArray(profile.projects)) {
    for (const item of profile.projects.slice(0, 10)) {
      if (item && typeof item === 'object') {
        const entry = item as Record<string, unknown>;
        const line = [entry.name, entry.description]
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .join(': ');
        if (line) parts.push(line);
      }
    }
  }
  return parts.join('\n').slice(0, 6000);
}

@Injectable()
export class JobComparisonService {
  constructor(
    private readonly db: DatabaseService,
    private readonly ai: CvAnalysisClient,
    @Optional() private readonly config?: ConfigService,
  ) {}

  async compareJobs(
    userId: string,
    jobIds: string[],
  ): Promise<JobComparisonResponse> {
    const { items, profileStatus, hasCareerGoal } = await this.loadComparison(
      userId,
      jobIds,
    );
    return {
      jobs: items,
      profileStatus,
      hasCareerGoal,
    };
  }

  async getComparisonAiAdvice(
    userId: string,
    dto: CompareJobsAiAdviceDto,
  ): Promise<JobComparisonResult> {
    const provider =
      this.config?.get<string>('CV_ANALYSIS_PROVIDER', 'mock') ?? 'mock';
    const consent = dto.consentToExternalProcessing === true;
    if (provider !== 'mock' && !consent) {
      throw new BadRequestException({
        code: 'AI_CONSENT_REQUIRED',
        message: 'Explicit external processing consent is required.',
      });
    }

    const { items, profile, studentSkills, studentExperience } =
      await this.loadComparison(userId, dto.jobIds);

    try {
      return await this.ai.compareJobs({
        studentSkills,
        studentHeadline: profile?.headline ?? null,
        studentCareerGoal: profile?.careerGoal ?? null,
        studentExperienceSummary: studentExperience || null,
        jobs: items.map((job) => ({
          jobId: job.id,
          title: job.title,
          companyName: job.company.name,
          location: job.location,
          workMode: job.workMode,
          employmentType: job.employmentType,
          salary: job.salary,
          experienceLevel: job.experienceLevel,
          description: job.description,
          requirements: job.requirements,
          benefits: job.benefits,
          requiredSkills: this.distinctNames(
            job.skills
              .filter(({ required }) => required)
              .map(({ skill }) => skill.name),
          ),
          preferredSkills: this.distinctNames(
            job.skills
              .filter(({ required }) => !required)
              .map(({ skill }) => skill.name),
          ),
          matchedSkills: job.match?.matchedSkills ?? [],
          missingSkills: job.match?.missingSkills ?? [],
          matchScore: job.match?.score ?? null,
        })),
        locale: dto.locale ?? 'en',
        consentToExternalProcessing: consent,
      });
    } catch (error) {
      if (error instanceof AnalysisFailure) {
        throw new ServiceUnavailableException({
          code: error.code,
          message: 'AI job comparison advice is temporarily unavailable.',
        });
      }
      throw error;
    }
  }

  private async loadComparison(userId: string, jobIds: string[]) {
    const [profile, records] = await Promise.all([
      this.db.client.studentProfile.findUnique({
        where: { userId },
        select: profileSelect,
      }),
      this.db.client.job.findMany({
        where: {
          id: { in: jobIds },
          status: JobStatus.PUBLISHED,
        },
        include: {
          company: {
            select: {
              id: true,
              name: true,
              location: true,
              industry: true,
              logoStorageKey: true,
              verificationStatus: true,
            },
          },
          category: { select: { id: true, name: true } },
          skills: {
            include: { skill: { select: { id: true, name: true } } },
            orderBy: [{ skill: { name: 'asc' } }, { skillId: 'asc' }],
          },
        },
      }),
    ]);

    const byId = new Map(records.map((job) => [job.id, job]));
    if (jobIds.some((id) => !byId.has(id))) {
      throw new NotFoundException({
        code: 'JOB_NOT_FOUND',
        message: 'One or more published jobs were not found.',
      });
    }

    const orderedJobs = jobIds.map((id) => byId.get(id)!);
    const savedRows = profile
      ? await this.db.client.savedJob.findMany({
          where: { studentId: profile.id, jobId: { in: jobIds } },
          select: { jobId: true },
        })
      : [];
    const savedSet = new Set(savedRows.map((row) => row.jobId));

    const studentSkills = profile
      ? this.distinctNames(profile.skills.map(({ skill }) => skill.name))
      : [];
    const profileStatus: RecommendationProfileStatus = !profile
      ? 'PROFILE_MISSING'
      : studentSkills.length === 0
        ? 'SKILLS_MISSING'
        : 'READY';
    const studentExperience = profile ? buildStudentExperienceText(profile) : '';

    let matches = new Map<string, MatchResult | null>();
    if (profile && profileStatus === 'READY') {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const results = await Promise.all(
          orderedJobs.map(async (job) => {
            const jobDescription = [job.title, job.description]
              .filter((part) => part && part.trim())
              .join('\n')
              .slice(0, 6000);
            const includeSemantic =
              studentExperience.length > 0 && jobDescription.length > 0;
            const match = await this.ai.calculateMatch(
              {
                studentId: profile.id,
                jobId: job.id,
                studentSkills,
                requiredSkills: this.distinctNames(
                  job.skills
                    .filter(({ required }) => required)
                    .map(({ skill }) => skill.name),
                ),
                preferredSkills: this.distinctNames(
                  job.skills
                    .filter(({ required }) => !required)
                    .map(({ skill }) => skill.name),
                ),
                ...(includeSemantic
                  ? {
                      studentExperience,
                      jobDescription,
                      includeSemantic: true,
                    }
                  : {}),
              },
              controller.signal,
            );
            return [job.id, match] as const;
          }),
        );
        matches = new Map(results);
      } catch (error) {
        if (error instanceof AnalysisFailure) {
          throw new ServiceUnavailableException({
            code: error.code,
            message: 'Job comparison scoring is temporarily unavailable.',
          });
        }
        throw error;
      } finally {
        clearTimeout(timer);
        controller.abort();
      }
    }

    const items: ComparedJobItem[] = orderedJobs.map((job) => ({
      id: job.id,
      title: job.title,
      description: job.description,
      location: job.location,
      workMode: job.workMode,
      employmentType: job.employmentType,
      salary: job.salary,
      experienceLevel: job.experienceLevel,
      requirements: job.requirements,
      benefits: job.benefits,
      publishedAt: job.publishedAt?.toISOString() ?? null,
      company: {
        id: job.company.id,
        name: job.company.name,
        location: job.company.location,
        industry: job.company.industry,
        verificationStatus: job.company.verificationStatus,
        logoUrl: buildCompanyMediaUrl(
          job.company.id,
          'logo',
          job.company.logoStorageKey,
        ),
      },
      category: job.category,
      skills: job.skills.map(({ skill, required }) => ({ skill, required })),
      match: matches.get(job.id) ?? null,
      isSaved: savedSet.has(job.id),
    }));

    return {
      items,
      profile,
      profileStatus,
      hasCareerGoal: Boolean(profile?.careerGoal?.trim()),
      studentSkills,
      studentExperience,
    };
  }

  private distinctNames(names: string[]): string[] {
    const seen = new Set<string>();
    return names.filter((name) => {
      const normalized = name.trim().toLocaleLowerCase();
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
  }
}
