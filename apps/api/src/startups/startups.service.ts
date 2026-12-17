import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '../generated/prisma/client.js';
import {
  NotificationType,
  StartupProjectStatus,
  StartupRequestDirection,
  StartupRequestStatus,
  StartupStage,
} from '../generated/prisma/enums.js';
import { DatabaseService } from '../database/database.service.js';
import {
  AnalysisFailure,
  CvAnalysisClient,
  type StartupTeammateFitResult,
} from '../cvs/cv-analysis-client.js';
import { CvStorageService } from '../cvs/cv-storage.service.js';
import type {
  CreateInvitationDto,
  CreateJoinRequestDto,
  CreateStartupProjectDto,
  DecideStartupRequestDto,
  QueryStartupProjectsDto,
  QueryTeammatesDto,
  StartupAiFitDto,
  UpdateStartupAvailabilityDto,
  UpdateStartupProjectDto,
} from './dto/startup.dto.js';

const MAX_ACTIVE_STARTUPS_PER_STUDENT = 3;

function distinctNames(names: string[]): string[] {
  const seen = new Set<string>();
  return names.filter((name) => {
    const key = name.trim().toLocaleLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function computeSimpleSkillFit(
  candidateSkills: string[],
  requiredSkills: string[],
  preferredSkills: string[],
): { score: number; matchedSkills: string[]; missingSkills: string[] } {
  const candidateSet = new Set(
    candidateSkills.map((s) => s.trim().toLocaleLowerCase()),
  );
  const matched: string[] = [];
  const missing: string[] = [];
  let totalWeight = 0;
  let earnedWeight = 0;

  for (const req of requiredSkills) {
    totalWeight += 2;
    if (candidateSet.has(req.trim().toLocaleLowerCase())) {
      earnedWeight += 2;
      matched.push(req);
    } else {
      missing.push(req);
    }
  }
  for (const pref of preferredSkills) {
    totalWeight += 1;
    if (candidateSet.has(pref.trim().toLocaleLowerCase())) {
      earnedWeight += 1;
      matched.push(pref);
    }
  }

  const score =
    totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 75;
  return {
    score,
    matchedSkills: distinctNames(matched),
    missingSkills: distinctNames(missing),
  };
}

function summarizeExperience(profile: {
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
    for (const item of profile.experience.slice(0, 6)) {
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
    for (const item of profile.projects.slice(0, 6)) {
      if (item && typeof item === 'object') {
        const entry = item as Record<string, unknown>;
        const line = [entry.name, entry.description]
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .join(': ');
        if (line) parts.push(line);
      }
    }
  }
  return parts.join('\n').slice(0, 4000);
}

@Injectable()
export class StartupsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly ai: CvAnalysisClient,
    private readonly cvStorage: CvStorageService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  private async requireStudent(userId: string) {
    const profile = await this.db.client.studentProfile.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, email: true } },
        skills: { include: { skill: { select: { id: true, name: true } } } },
      },
    });
    if (!profile) {
      throw new NotFoundException({
        code: 'STUDENT_PROFILE_NOT_FOUND',
        message: 'Complete your student profile before using Startup Hub.',
      });
    }
    return profile;
  }

  private async enqueueNotification(
    tx: Prisma.TransactionClient,
    userId: string,
    type: NotificationType,
    title: string,
    body: string,
    data: Record<string, unknown>,
  ) {
    const notification = await tx.notification.create({
      data: {
        userId,
        type,
        title,
        body,
        data: data as Prisma.InputJsonValue,
        eventKey: `startup:${type}:${randomUUID()}`,
      },
    });
    await tx.notificationOutbox.create({
      data: {
        userId,
        notificationId: notification.id,
        event: 'created',
        payload: {
          id: notification.id,
          type,
          title,
          body,
          data,
          createdAt: notification.createdAt.toISOString(),
        } as Prisma.InputJsonValue,
      },
    });
  }

  async listProjects(userId: string, query: QueryStartupProjectsDto) {
    const viewer = await this.requireStudent(userId);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;
    const skip = (page - 1) * pageSize;

    const where: Prisma.StartupProjectWhereInput = {
      status: { in: [StartupProjectStatus.RECRUITING, StartupProjectStatus.IN_PROGRESS] },
      founderStudentId: { not: viewer.id },
      ...(query.stage ? { stage: query.stage } : {}),
      ...(query.domain
        ? { domain: { contains: query.domain.trim(), mode: 'insensitive' } }
        : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { title: { contains: query.search.trim(), mode: 'insensitive' } },
              { tagline: { contains: query.search.trim(), mode: 'insensitive' } },
              { description: { contains: query.search.trim(), mode: 'insensitive' } },
              { domain: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, projects] = await Promise.all([
      this.db.client.startupProject.count({ where }),
      this.db.client.startupProject.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          founder: { select: { id: true, fullName: true, headline: true, location: true } },
          roles: {
            include: {
              skills: { include: { skill: { select: { id: true, name: true } } } },
            },
          },
          requests: {
            where: { status: StartupRequestStatus.ACCEPTED },
            select: { studentId: true, roleId: true },
          },
        },
      }),
    ]);

    const viewerSkills = viewer.skills.map((s) => s.skill.name);
    const data = projects.map((project) => {
      const isMember =
        project.founderStudentId === viewer.id ||
        project.requests.some((r) => r.studentId === viewer.id);
      const rolesWithFit = project.roles.map((role) => {
        const reqSkills = role.skills.filter((s) => s.required).map((s) => s.skill.name);
        const prefSkills = role.skills.filter((s) => !s.required).map((s) => s.skill.name);
        const fit = computeSimpleSkillFit(viewerSkills, reqSkills, prefSkills);
        const filledSlots = project.requests.filter((r) => r.roleId === role.id).length;
        return {
          id: role.id,
          title: role.title,
          description: role.description,
          slots: role.slots,
          filledSlots,
          skills: role.skills.map((s) => ({
            skillId: s.skillId,
            name: s.skill.name,
            required: s.required,
          })),
          viewerFitScore: fit.score,
          viewerMatchedSkills: fit.matchedSkills,
          viewerMissingSkills: fit.missingSkills,
        };
      });
      const bestFitScore = rolesWithFit.reduce(
        (max, role) => Math.max(max, role.viewerFitScore),
        0,
      );

      return {
        id: project.id,
        title: project.title,
        tagline: project.tagline,
        description: project.description,
        domain: project.domain,
        stage: project.stage,
        status: project.status,
        commitmentHoursPerWeek: project.commitmentHoursPerWeek,
        workMode: project.workMode,
        contactChannel: isMember ? project.contactChannel : null,
        founder: project.founder,
        isFounder: project.founderStudentId === viewer.id,
        isMember,
        memberCount: 1 + project.requests.length,
        bestFitScore,
        roles: rolesWithFit,
        createdAt: project.createdAt.toISOString(),
      };
    });

    return {
      data,
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async listMyProjects(userId: string) {
    const student = await this.requireStudent(userId);
    const projects = await this.db.client.startupProject.findMany({
      where: { founderStudentId: student.id },
      orderBy: { createdAt: 'desc' },
      include: {
        roles: {
          include: {
            skills: { include: { skill: { select: { id: true, name: true } } } },
          },
        },
        requests: {
          include: {
            role: { select: { id: true, title: true } },
            student: {
              select: {
                id: true,
                fullName: true,
                headline: true,
                location: true,
                user: { select: { email: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    return {
      data: projects.map((project) => ({
        id: project.id,
        title: project.title,
        tagline: project.tagline,
        description: project.description,
        domain: project.domain,
        stage: project.stage,
        status: project.status,
        commitmentHoursPerWeek: project.commitmentHoursPerWeek,
        workMode: project.workMode,
        contactChannel: project.contactChannel,
        createdAt: project.createdAt.toISOString(),
        roles: project.roles.map((r) => ({
          id: r.id,
          title: r.title,
          description: r.description,
          slots: r.slots,
          skills: r.skills.map((s) => ({
            skillId: s.skillId,
            name: s.skill.name,
            required: s.required,
          })),
        })),
        requests: project.requests.map((req) => ({
          id: req.id,
          roleId: req.roleId,
          roleTitle: req.role.title,
          direction: req.direction,
          status: req.status,
          message: req.message,
          hasCv: Boolean(req.cvId),
          matchScore: req.matchScore,
          matchedSkills: (req.matchedSkills as string[]) ?? [],
          missingSkills: (req.missingSkills as string[]) ?? [],
          createdAt: req.createdAt.toISOString(),
          student: {
            id: req.student.id,
            fullName: req.student.fullName,
            headline: req.student.headline,
            location: req.student.location,
            // Privacy rule: reveal email only after ACCEPTED
            contactEmail:
              req.status === StartupRequestStatus.ACCEPTED
                ? req.student.user.email
                : null,
          },
        })),
      })),
    };
  }

  async createProject(userId: string, dto: CreateStartupProjectDto) {
    const student = await this.requireStudent(userId);
    const activeCount = await this.db.client.startupProject.count({
      where: {
        founderStudentId: student.id,
        status: {
          in: [StartupProjectStatus.RECRUITING, StartupProjectStatus.IN_PROGRESS],
        },
      },
    });

    if (activeCount >= MAX_ACTIVE_STARTUPS_PER_STUDENT) {
      throw new BadRequestException({
        code: 'STARTUP_PROJECT_LIMIT_REACHED',
        message: `You can have at most ${MAX_ACTIVE_STARTUPS_PER_STUDENT} active startup projects at once.`,
      });
    }

    const allSkillIds = distinctNames(
      dto.roles.flatMap((r) => (r.skills ?? []).map((s) => s.skillId)),
    );
    if (allSkillIds.length > 0) {
      const existing = await this.db.client.skill.findMany({
        where: { id: { in: allSkillIds } },
        select: { id: true },
      });
      if (existing.length !== allSkillIds.length) {
        throw new BadRequestException({
          code: 'INVALID_SKILLS',
          message: 'One or more specified skills do not exist in the catalog.',
        });
      }
    }

    const project = await this.db.client.startupProject.create({
      data: {
        founderStudentId: student.id,
        title: dto.title.trim(),
        tagline: dto.tagline.trim(),
        description: dto.description.trim(),
        domain: dto.domain.trim(),
        stage: dto.stage ?? StartupStage.IDEA,
        status: StartupProjectStatus.RECRUITING,
        commitmentHoursPerWeek: dto.commitmentHoursPerWeek ?? null,
        workMode: dto.workMode?.trim() || null,
        contactChannel: dto.contactChannel?.trim() || null,
        roles: {
          create: dto.roles.map((role) => ({
            title: role.title.trim(),
            description: role.description?.trim() || null,
            slots: role.slots ?? 1,
            skills: {
              create: (role.skills ?? []).map((s) => ({
                skillId: s.skillId,
                required: s.required !== false,
              })),
            },
          })),
        },
      },
      include: {
        roles: {
          include: {
            skills: { include: { skill: { select: { id: true, name: true } } } },
          },
        },
      },
    });

    return project;
  }

  async updateProject(
    userId: string,
    projectId: string,
    dto: UpdateStartupProjectDto,
  ) {
    const student = await this.requireStudent(userId);
    const project = await this.db.client.startupProject.findUnique({
      where: { id: projectId },
    });
    if (!project) {
      throw new NotFoundException({ code: 'STARTUP_PROJECT_NOT_FOUND' });
    }
    if (project.founderStudentId !== student.id) {
      throw new ForbiddenException({ code: 'FORBIDDEN' });
    }

    return this.db.client.startupProject.update({
      where: { id: projectId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.tagline !== undefined ? { tagline: dto.tagline.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.stage !== undefined ? { stage: dto.stage } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.contactChannel !== undefined
          ? { contactChannel: dto.contactChannel.trim() || null }
          : {}),
      },
    });
  }

  async getMyAvailability(userId: string) {
    const student = await this.requireStudent(userId);
    const existing = await this.db.client.startupAvailability.findUnique({
      where: { studentId: student.id },
    });
    return (
      existing ?? {
        isOpen: false,
        desiredRoles: [],
        commitmentHoursPerWeek: null,
        pitch: null,
      }
    );
  }

  async updateMyAvailability(userId: string, dto: UpdateStartupAvailabilityDto) {
    const student = await this.requireStudent(userId);
    return this.db.client.startupAvailability.upsert({
      where: { studentId: student.id },
      create: {
        studentId: student.id,
        isOpen: dto.isOpen,
        desiredRoles: (dto.desiredRoles ?? []) as Prisma.InputJsonValue,
        commitmentHoursPerWeek: dto.commitmentHoursPerWeek ?? null,
        pitch: dto.pitch?.trim() || null,
      },
      update: {
        isOpen: dto.isOpen,
        ...(dto.desiredRoles !== undefined
          ? { desiredRoles: dto.desiredRoles as Prisma.InputJsonValue }
          : {}),
        ...(dto.commitmentHoursPerWeek !== undefined
          ? { commitmentHoursPerWeek: dto.commitmentHoursPerWeek }
          : {}),
        ...(dto.pitch !== undefined ? { pitch: dto.pitch.trim() || null } : {}),
      },
    });
  }

  async listAvailableTeammates(userId: string, query: QueryTeammatesDto) {
    const viewer = await this.requireStudent(userId);

    let roleSkillTargets: { required: string[]; preferred: string[] } | null = null;
    if (query.roleId) {
      const role = await this.db.client.startupRole.findUnique({
        where: { id: query.roleId },
        include: {
          skills: { include: { skill: { select: { name: true } } } },
        },
      });
      if (role) {
        roleSkillTargets = {
          required: role.skills.filter((s) => s.required).map((s) => s.skill.name),
          preferred: role.skills.filter((s) => !s.required).map((s) => s.skill.name),
        };
      }
    }

    const availabilities = await this.db.client.startupAvailability.findMany({
      where: {
        isOpen: true,
        studentId: { not: viewer.id },
        ...(query.search?.trim()
          ? {
              OR: [
                { pitch: { contains: query.search.trim(), mode: 'insensitive' } },
                {
                  student: {
                    fullName: { contains: query.search.trim(), mode: 'insensitive' },
                  },
                },
                {
                  student: {
                    headline: { contains: query.search.trim(), mode: 'insensitive' },
                  },
                },
              ],
            }
          : {}),
      },
      take: 40,
      orderBy: { updatedAt: 'desc' },
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            headline: true,
            location: true,
            careerGoal: true,
            skills: { include: { skill: { select: { name: true } } } },
          },
        },
      },
    });

    // Privacy invariant: NEVER expose email or CV files in public teammate directory
    const data = availabilities.map((entry) => {
      const skillNames = entry.student.skills.map((s) => s.skill.name);
      const fit = roleSkillTargets
        ? computeSimpleSkillFit(
            skillNames,
            roleSkillTargets.required,
            roleSkillTargets.preferred,
          )
        : null;
      return {
        studentId: entry.student.id,
        fullName: entry.student.fullName,
        headline: entry.student.headline,
        location: entry.student.location,
        careerGoal: entry.student.careerGoal,
        skills: skillNames,
        desiredRoles: (entry.desiredRoles as string[]) ?? [],
        commitmentHoursPerWeek: entry.commitmentHoursPerWeek,
        pitch: entry.pitch,
        fitScore: fit?.score ?? null,
        matchedSkills: fit?.matchedSkills ?? [],
        missingSkills: fit?.missingSkills ?? [],
      };
    });

    if (roleSkillTargets) {
      data.sort((a, b) => (b.fitScore ?? 0) - (a.fitScore ?? 0));
    }

    return { data };
  }

  private async computeTeammateFitScore(
    studentId: string,
    role: {
      id: string;
      title: string;
      description: string | null;
      skills: { required: boolean; skill: { name: string } }[];
      project: { id: string; title: string; description: string };
    },
    cvId?: string | null,
  ) {
    const profile = await this.db.client.studentProfile.findUnique({
      where: { id: studentId },
      include: {
        skills: { include: { skill: { select: { name: true } } } },
      },
    });
    if (!profile) {
      return { score: 0, matchedSkills: [] as string[], missingSkills: [] as string[] };
    }

    let cvSkillNames: string[] = [];
    if (cvId) {
      const latestAnalysis = await this.db.client.cvAnalysis.findFirst({
        where: { cvId, status: 'COMPLETED' },
        orderBy: { completedAt: 'desc' },
        include: { skills: { include: { skill: { select: { name: true } } } } },
      });
      if (latestAnalysis) {
        cvSkillNames = latestAnalysis.skills.map((s) => s.skill.name);
      }
    }

    const combinedSkills = distinctNames([
      ...profile.skills.map((s) => s.skill.name),
      ...cvSkillNames,
    ]);
    const requiredSkills = distinctNames(
      role.skills.filter((s) => s.required).map((s) => s.skill.name),
    );
    const preferredSkills = distinctNames(
      role.skills.filter((s) => !s.required).map((s) => s.skill.name),
    );

    if (combinedSkills.length === 0) {
      return computeSimpleSkillFit([], requiredSkills, preferredSkills);
    }

    try {
      const studentExperience = summarizeExperience(profile);
      const jobDescription = [
        role.project.title,
        role.title,
        role.description,
        role.project.description,
      ]
        .filter((v): v is string => Boolean(v && v.trim()))
        .join('\n')
        .slice(0, 4000);
      const match = await this.ai.calculateMatch({
        studentId: profile.id,
        jobId: role.id,
        studentSkills: combinedSkills,
        requiredSkills,
        preferredSkills,
        ...(studentExperience && jobDescription
          ? { studentExperience, jobDescription, includeSemantic: true }
          : {}),
      });
      return {
        score: match.score,
        matchedSkills: match.matchedSkills,
        missingSkills: match.missingSkills,
      };
    } catch {
      return computeSimpleSkillFit(combinedSkills, requiredSkills, preferredSkills);
    }
  }

  async createJoinRequest(
    userId: string,
    projectId: string,
    dto: CreateJoinRequestDto,
  ) {
    const student = await this.requireStudent(userId);
    const project = await this.db.client.startupProject.findUnique({
      where: { id: projectId },
      include: {
        founder: { select: { id: true, userId: true } },
        roles: {
          include: {
            skills: { include: { skill: { select: { name: true } } } },
          },
        },
      },
    });
    if (!project || project.status === StartupProjectStatus.CLOSED) {
      throw new NotFoundException({ code: 'STARTUP_PROJECT_NOT_FOUND' });
    }
    if (project.founderStudentId === student.id) {
      throw new BadRequestException({
        code: 'CANNOT_JOIN_OWN_STARTUP',
        message: 'You are already the founder of this startup project.',
      });
    }
    const role = project.roles.find((r) => r.id === dto.roleId);
    if (!role) {
      throw new NotFoundException({ code: 'STARTUP_ROLE_NOT_FOUND' });
    }

    if (dto.cvId) {
      const ownedCv = await this.db.client.cv.findFirst({
        where: { id: dto.cvId, studentId: student.id, deletedAt: null },
        select: { id: true },
      });
      if (!ownedCv) {
        throw new NotFoundException({ code: 'CV_NOT_FOUND' });
      }
    }

    const duplicate = await this.db.client.startupMembershipRequest.findFirst({
      where: {
        projectId,
        studentId: student.id,
        status: { in: [StartupRequestStatus.PENDING, StartupRequestStatus.ACCEPTED] },
      },
    });
    if (duplicate) {
      throw new ConflictException({
        code: 'STARTUP_REQUEST_EXISTS',
        message: 'You already have an active request or membership in this startup.',
      });
    }

    const fit = await this.computeTeammateFitScore(
      student.id,
      { ...role, project },
      dto.cvId,
    );

    return this.db.client.$transaction(async (tx) => {
      const created = await tx.startupMembershipRequest.create({
        data: {
          projectId,
          roleId: role.id,
          studentId: student.id,
          direction: StartupRequestDirection.APPLICATION,
          status: StartupRequestStatus.PENDING,
          message: dto.message?.trim() || null,
          cvId: dto.cvId ?? null,
          matchScore: fit.score,
          matchedSkills: fit.matchedSkills as Prisma.InputJsonValue,
          missingSkills: fit.missingSkills as Prisma.InputJsonValue,
        },
      });
      await this.enqueueNotification(
        tx,
        project.founder.userId,
        NotificationType.STARTUP_JOIN_REQUESTED,
        `New teammate request for ${project.title}`,
        `${student.fullName} requested to join as ${role.title} (${Math.round(fit.score ?? 0)}% match).`,
        { projectId, requestId: created.id, roleId: role.id },
      );
      return created;
    });
  }

  async createInvitation(
    userId: string,
    projectId: string,
    dto: CreateInvitationDto,
  ) {
    const founder = await this.requireStudent(userId);
    const project = await this.db.client.startupProject.findUnique({
      where: { id: projectId },
      include: {
        roles: {
          include: {
            skills: { include: { skill: { select: { name: true } } } },
          },
        },
      },
    });
    if (!project || project.status === StartupProjectStatus.CLOSED) {
      throw new NotFoundException({ code: 'STARTUP_PROJECT_NOT_FOUND' });
    }
    if (project.founderStudentId !== founder.id) {
      throw new ForbiddenException({ code: 'FORBIDDEN' });
    }
    const role = project.roles.find((r) => r.id === dto.roleId);
    if (!role) {
      throw new NotFoundException({ code: 'STARTUP_ROLE_NOT_FOUND' });
    }

    const availability = await this.db.client.startupAvailability.findUnique({
      where: { studentId: dto.studentId },
      include: { student: { select: { id: true, userId: true, fullName: true } } },
    });
    if (!availability || !availability.isOpen) {
      throw new BadRequestException({
        code: 'TEAMMATE_NOT_AVAILABLE',
        message: 'This student is not currently open to startup invitations.',
      });
    }

    const duplicate = await this.db.client.startupMembershipRequest.findFirst({
      where: {
        projectId,
        studentId: dto.studentId,
        status: { in: [StartupRequestStatus.PENDING, StartupRequestStatus.ACCEPTED] },
      },
    });
    if (duplicate) {
      throw new ConflictException({
        code: 'STARTUP_REQUEST_EXISTS',
        message: 'An active request or invitation already exists for this student.',
      });
    }

    const fit = await this.computeTeammateFitScore(dto.studentId, {
      ...role,
      project,
    });

    return this.db.client.$transaction(async (tx) => {
      const created = await tx.startupMembershipRequest.create({
        data: {
          projectId,
          roleId: role.id,
          studentId: dto.studentId,
          direction: StartupRequestDirection.INVITATION,
          status: StartupRequestStatus.PENDING,
          message: dto.message?.trim() || null,
          matchScore: fit.score,
          matchedSkills: fit.matchedSkills as Prisma.InputJsonValue,
          missingSkills: fit.missingSkills as Prisma.InputJsonValue,
        },
      });
      await this.enqueueNotification(
        tx,
        availability.student.userId,
        NotificationType.STARTUP_INVITATION,
        `Invitation to join ${project.title}`,
        `${founder.fullName} invited you to join ${project.title} as ${role.title}.`,
        { projectId, requestId: created.id, roleId: role.id },
      );
      return created;
    });
  }

  async listMyRequests(userId: string) {
    const student = await this.requireStudent(userId);
    const requests = await this.db.client.startupMembershipRequest.findMany({
      where: { studentId: student.id },
      orderBy: { createdAt: 'desc' },
      include: {
        role: { select: { id: true, title: true } },
        project: {
          select: {
            id: true,
            title: true,
            tagline: true,
            stage: true,
            domain: true,
            contactChannel: true,
            founder: {
              select: {
                fullName: true,
                user: { select: { email: true } },
              },
            },
          },
        },
      },
    });

    return {
      data: requests.map((req) => ({
        id: req.id,
        direction: req.direction,
        status: req.status,
        message: req.message,
        hasCv: Boolean(req.cvId),
        matchScore: req.matchScore,
        matchedSkills: (req.matchedSkills as string[]) ?? [],
        missingSkills: (req.missingSkills as string[]) ?? [],
        role: req.role,
        project: {
          id: req.project.id,
          title: req.project.title,
          tagline: req.project.tagline,
          stage: req.project.stage,
          domain: req.project.domain,
          founderName: req.project.founder.fullName,
          // Privacy rule: reveal contact only after ACCEPTED
          contactChannel:
            req.status === StartupRequestStatus.ACCEPTED
              ? req.project.contactChannel
              : null,
          founderEmail:
            req.status === StartupRequestStatus.ACCEPTED
              ? req.project.founder.user.email
              : null,
        },
        createdAt: req.createdAt.toISOString(),
      })),
    };
  }

  async decideRequest(
    userId: string,
    requestId: string,
    dto: DecideStartupRequestDto,
  ) {
    const actor = await this.requireStudent(userId);
    const req = await this.db.client.startupMembershipRequest.findUnique({
      where: { id: requestId },
      include: {
        role: { select: { title: true } },
        student: { select: { id: true, userId: true, fullName: true } },
        project: {
          select: {
            id: true,
            title: true,
            founderStudentId: true,
            founder: { select: { userId: true, fullName: true } },
          },
        },
      },
    });
    if (!req) {
      throw new NotFoundException({ code: 'STARTUP_REQUEST_NOT_FOUND' });
    }
    if (req.status !== StartupRequestStatus.PENDING) {
      throw new ConflictException({
        code: 'STARTUP_REQUEST_ALREADY_DECIDED',
        message: 'This startup request has already been finalized.',
      });
    }

    const isFounder = req.project.founderStudentId === actor.id;
    const isCandidate = req.studentId === actor.id;

    if (dto.decision === 'WITHDRAWN') {
      const canWithdraw =
        (req.direction === StartupRequestDirection.APPLICATION && isCandidate) ||
        (req.direction === StartupRequestDirection.INVITATION && isFounder);
      if (!canWithdraw) throw new ForbiddenException({ code: 'FORBIDDEN' });
    } else {
      const canDecide =
        (req.direction === StartupRequestDirection.APPLICATION && isFounder) ||
        (req.direction === StartupRequestDirection.INVITATION && isCandidate);
      if (!canDecide) throw new ForbiddenException({ code: 'FORBIDDEN' });
    }

    const nextStatus = dto.decision as StartupRequestStatus;
    const notifyUserId = isFounder ? req.student.userId : req.project.founder.userId;

    return this.db.client.$transaction(async (tx) => {
      const updated = await tx.startupMembershipRequest.update({
        where: { id: requestId },
        data: { status: nextStatus },
      });
      await this.enqueueNotification(
        tx,
        notifyUserId,
        NotificationType.STARTUP_REQUEST_DECIDED,
        `Startup update: ${req.project.title}`,
        `${actor.fullName} marked the ${req.role.title} request as ${nextStatus}.`,
        { projectId: req.project.id, requestId: req.id, status: nextStatus },
      );
      return updated;
    });
  }

  async downloadRequestCv(userId: string, requestId: string) {
    const actor = await this.requireStudent(userId);
    const req = await this.db.client.startupMembershipRequest.findUnique({
      where: { id: requestId },
      include: {
        project: { select: { founderStudentId: true } },
        cv: true,
      },
    });
    if (
      !req ||
      !req.cv ||
      req.cv.deletedAt ||
      req.direction !== StartupRequestDirection.APPLICATION ||
      (req.project.founderStudentId !== actor.id && req.studentId !== actor.id)
    ) {
      throw new NotFoundException({ code: 'RESOURCE_NOT_FOUND' });
    }

    const bytes = await this.cvStorage.read(req.cv.storageKey, req.cv.sizeBytes);
    return {
      bytes,
      mimeType: req.cv.mimeType,
      originalName: req.cv.originalName,
    };
  }

  async getRequestAiFit(
    userId: string,
    requestId: string,
    dto: StartupAiFitDto,
  ): Promise<StartupTeammateFitResult> {
    const provider =
      this.config?.get<string>('CV_ANALYSIS_PROVIDER', 'mock') ?? 'mock';
    const consent = dto.consentToExternalProcessing === true;
    if (provider !== 'mock' && !consent) {
      throw new BadRequestException({
        code: 'AI_CONSENT_REQUIRED',
        message: 'Explicit external processing consent is required.',
      });
    }

    const actor = await this.requireStudent(userId);
    const req = await this.db.client.startupMembershipRequest.findUnique({
      where: { id: requestId },
      include: {
        project: true,
        role: {
          include: {
            skills: { include: { skill: { select: { name: true } } } },
          },
        },
        student: {
          include: {
            skills: { include: { skill: { select: { name: true } } } },
          },
        },
      },
    });

    if (
      !req ||
      (req.project.founderStudentId !== actor.id && req.studentId !== actor.id)
    ) {
      throw new NotFoundException({ code: 'STARTUP_REQUEST_NOT_FOUND' });
    }

    let cvExtractedSkills: string[] = [];
    let cvProjects: string[] = [];
    let cvExperience: string[] = [];
    if (req.cvId) {
      const analysis = await this.db.client.cvAnalysis.findFirst({
        where: { cvId: req.cvId, status: 'COMPLETED' },
        orderBy: { completedAt: 'desc' },
        include: { skills: { include: { skill: { select: { name: true } } } } },
      });
      if (analysis) {
        cvExtractedSkills = analysis.skills.map((s) => s.skill.name);
        const summary = analysis.summary as Record<string, unknown> | null;
        if (summary && Array.isArray(summary.projects)) {
          cvProjects = summary.projects.filter((v): v is string => typeof v === 'string');
        }
        if (summary && Array.isArray(summary.experience)) {
          cvExperience = summary.experience.filter((v): v is string => typeof v === 'string');
        }
      }
    }

    try {
      return await this.ai.adviseStartupFit({
        projectTitle: req.project.title,
        projectStage: req.project.stage,
        projectDomain: req.project.domain,
        projectDescription: req.project.description,
        roleTitle: req.role.title,
        roleDescription: req.role.description,
        requiredSkills: req.role.skills
          .filter((s) => s.required)
          .map((s) => s.skill.name),
        preferredSkills: req.role.skills
          .filter((s) => !s.required)
          .map((s) => s.skill.name),
        candidateHeadline: req.student.headline,
        candidateCareerGoal: req.student.careerGoal,
        candidateSkills: req.student.skills.map((s) => s.skill.name),
        candidateExperienceSummary: summarizeExperience(req.student) || null,
        cvExtractedSkills,
        cvProjects,
        cvExperience,
        matchScore: req.matchScore,
        matchedSkills: (req.matchedSkills as string[]) ?? [],
        missingSkills: (req.missingSkills as string[]) ?? [],
        locale: dto.locale ?? 'en',
        consentToExternalProcessing: consent,
      });
    } catch (error) {
      if (error instanceof AnalysisFailure) {
        throw new ServiceUnavailableException({
          code: error.code,
          message: 'AI teammate fit analysis is temporarily unavailable.',
        });
      }
      throw error;
    }
  }
}
