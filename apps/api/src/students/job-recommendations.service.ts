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
} from '../cvs/cv-analysis-client.js';
import type { QueryRecommendationsDto } from './dto/query-recommendations.dto.js';
import type {
  JobRecommendationsPage,
  RankedJobRecommendation,
  RecommendationProfileStatus,
} from './job-recommendations.contract.js';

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
export class JobRecommendationsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly ai: CvAnalysisClient,
    @Optional() private readonly config?: ConfigService,
  ) {}

  async getRecommendations(
    userId: string,
    query: QueryRecommendationsDto,
  ): Promise<JobRecommendationsPage> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const profile = await this.db.client.studentProfile.findUnique({
      where: { userId },
      select: profileSelect,
    });

    if (!profile) {
      return this.emptyPage(page, pageSize, 'PROFILE_MISSING');
    }

    const studentSkills = this.distinctNames(
      profile.skills.map(({ skill }) => skill.name),
    );
    if (studentSkills.length === 0) {
      return this.emptyPage(page, pageSize, 'SKILLS_MISSING');
    }

    const records = await this.db.client.job.findMany({
      where: { status: JobStatus.PUBLISHED },
      take: 101,
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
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
    });
    // Fail closed rather than silently ranking only a truncated catalog.
    if (records.length > 100) {
      throw new ServiceUnavailableException({
        code: 'RECOMMENDATIONS_CAPACITY_EXCEEDED',
        message: 'Recommendations are temporarily unavailable for this catalog size.',
      });
    }
    const jobs = [
      ...new Map(
        records
          .filter((job) => job.status === JobStatus.PUBLISHED)
          .map((job) => [job.id, job]),
      ).values(),
    ];
    const start = (page - 1) * pageSize;
    if (start >= jobs.length) {
      return { data: [], meta: { page, pageSize, total: jobs.length,
        totalPages: Math.ceil(jobs.length / pageSize) }, profileStatus: 'READY' };
    }
    const scored: {
      job: (typeof jobs)[number];
      match: Awaited<ReturnType<CvAnalysisClient['calculateMatch']>>;
    }[] = [];

    const studentExperience = buildStudentExperienceText(profile);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      for (let offset = 0; offset < jobs.length; offset += 4) {
        if (controller.signal.aborted) throw new AnalysisFailure('AI_TIMEOUT');
        const batch = jobs.slice(offset, offset + 4);
        const results = await Promise.all(
          batch.map(async (job) => {
            const jobDescription = [job.title, job.description, job.requirements]
              .filter((part) => part && part.trim())
              .join('\n')
              .slice(0, 6000);
            const includeSemantic =
              studentExperience.length > 0 && jobDescription.length > 0;
            return {
              job,
              match: await this.ai.calculateMatch(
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
                  jobDescription,
                  ...(includeSemantic
                    ? {
                        studentExperience,
                        includeSemantic: true,
                      }
                    : {}),
                },
                controller.signal,
              ),
            };
          }),
        );
        scored.push(...results);
      }
    } catch (error) {
      if (error instanceof AnalysisFailure) {
        throw new ServiceUnavailableException({
          code: error.code,
          message: 'Recommendations are temporarily unavailable.',
        });
      }
      throw error;
    } finally {
      clearTimeout(timer);
      controller.abort();
    }

    scored.sort(
      (left, right) =>
        (right.match.score ?? -1) - (left.match.score ?? -1) ||
        (right.job.publishedAt?.getTime() ?? 0) -
          (left.job.publishedAt?.getTime() ?? 0) ||
        left.job.id.localeCompare(right.job.id),
    );

    const total = scored.length;
    const data: RankedJobRecommendation[] = scored
      .slice(start, start + pageSize)
      .map(({ job, match }, index) => ({
        id: job.id,
        title: job.title,
        description: job.description,
        location: job.location,
        workMode: job.workMode,
        publishedAt: job.publishedAt?.toISOString() ?? null,
        company:
          'logoStorageKey' in job.company
            ? {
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
              }
            : job.company,
        category: job.category,
        skills: job.skills.map(({ skill, required }) => ({
          skill,
          required,
        })),
        rank: start + index + 1,
        match,
      }));

    return {
      data,
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
      profileStatus: 'READY',
    };
  }

  async getJobFitAdvice(userId: string, jobId: string, consent: boolean, locale: 'vi' | 'en' = 'en') {
    const provider = this.config?.get<string>('CV_ANALYSIS_PROVIDER', 'mock') ?? 'mock';
    if (provider !== 'mock' && !consent) {
      throw new BadRequestException({
        code: 'AI_CONSENT_REQUIRED',
        message: 'Explicit external processing consent is required.',
      });
    }
    const profile = await this.db.client.studentProfile.findUnique({
      where: { userId },
      select: profileSelect,
    });
    if (!profile) {
      throw new NotFoundException({
        code: 'STUDENT_PROFILE_NOT_FOUND',
        message: 'Complete your student profile before requesting AI job fit advice.',
      });
    }
    const job = await this.db.client.job.findFirst({
      where: { id: jobId, status: JobStatus.PUBLISHED },
      include: {
        skills: {
          include: { skill: { select: { name: true } } },
        },
      },
    });
    if (!job) {
      throw new NotFoundException({
        code: 'JOB_NOT_FOUND',
        message: 'Published job not found.',
      });
    }

    const studentSkills = this.distinctNames(
      profile.skills.map(({ skill }) => skill.name),
    );
    const requiredSkills = this.distinctNames(
      job.skills.filter(({ required }) => required).map(({ skill }) => skill.name),
    );
    const preferredSkills = this.distinctNames(
      job.skills.filter(({ required }) => !required).map(({ skill }) => skill.name),
    );
    const studentExperience = buildStudentExperienceText(profile);
    const jobDescription = [job.title, job.description]
      .filter((part) => part && part.trim())
      .join('\n')
      .slice(0, 6000);
    const includeSemantic =
      studentExperience.length > 0 && jobDescription.length > 0;

    try {
      const match = await this.ai.calculateMatch({
        studentId: profile.id,
        jobId: job.id,
        studentSkills,
        requiredSkills,
        preferredSkills,
        jobDescription,
        ...(includeSemantic
          ? { studentExperience, includeSemantic: true }
          : {}),
      });
      if (match.score === null) {
        throw new BadRequestException({
          code: 'JOB_REQUIREMENTS_MISSING',
          message: 'No match score is available because job skills are missing.',
        });
      }
      return await this.ai.adviseJobFit({
        studentSkills,
        studentHeadline: profile.headline ?? null,
        studentCareerGoal: profile.careerGoal ?? null,
        studentExperienceSummary: studentExperience || null,
        jobTitle: job.title,
        jobDescription: [job.title, job.description, job.requirements]
          .filter((part) => part && part.trim())
          .join('\n')
          .slice(0, 100000),
        requiredSkills,
        preferredSkills,
        matchedSkills: match.matchedSkills,
        missingSkills: match.missingSkills,
        matchScore: match.score,
        consentToExternalProcessing: consent,
        locale,
      });
    } catch (error) {
      if (error instanceof AnalysisFailure) {
        throw new ServiceUnavailableException({
          code: error.code,
          message: 'AI job fit advice is temporarily unavailable.',
        });
      }
      throw error;
    }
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

  private emptyPage(
    page: number,
    pageSize: number,
    profileStatus: Exclude<RecommendationProfileStatus, 'READY'>,
  ): JobRecommendationsPage {
    return {
      data: [],
      meta: { page, pageSize, total: 0, totalPages: 0 },
      profileStatus,
    };
  }
}
