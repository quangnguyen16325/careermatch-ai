import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { JobStatus } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { DatabaseService } from '../database/database.service.js';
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
  skills: {
    select: { skill: { select: { name: true } } },
    orderBy: [{ skill: { name: 'asc' as const } }],
  },
} satisfies Prisma.StudentProfileSelect;

@Injectable()
export class JobRecommendationsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly ai: CvAnalysisClient,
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
        company: { select: { name: true, location: true } },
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

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      for (let offset = 0; offset < jobs.length; offset += 4) {
        if (controller.signal.aborted) throw new AnalysisFailure('AI_TIMEOUT');
        const batch = jobs.slice(offset, offset + 4);
        const results = await Promise.all(
          batch.map(async (job) => ({
            job,
            match: await this.ai.calculateMatch({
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
            }, controller.signal),
          })),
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
        right.match.score - left.match.score ||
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
        company: job.company,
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
