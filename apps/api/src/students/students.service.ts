import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { DatabaseService } from '../database/database.service.js';
import type {
  CreateProfileDto,
  ProfileFieldsDto,
  ReplaceSkillsDto,
  UpdateProfileDto,
} from './dto/profile.dto.js';

const select = {
  avatarStorageKey: true,
  coverStorageKey: true,
  id: true,
  fullName: true,
  headline: true,
  biography: true,
  careerGoal: true,
  location: true,
  graduationYear: true,
  education: true,
  experience: true,
  projects: true,
  version: true,
  createdAt: true,
  updatedAt: true,
  skills: {
    select: {
      skillId: true,
      level: true,
      source: true,
      skill: { select: { name: true } },
    },
    orderBy: [{ skill: { name: 'asc' as const } }, { skillId: 'asc' as const }],
  },
} satisfies Prisma.StudentProfileSelect;
const invalid = (message: string): never => {
  throw new BadRequestException({ code: 'VALIDATION_ERROR', message });
};
@Injectable()
export class StudentsService {
  constructor(private readonly db: DatabaseService) {}
  private fields(dto: ProfileFieldsDto): Prisma.StudentProfileUpdateInput {
    const data: Prisma.StudentProfileUpdateInput = {};
    for (const key of [
      'fullName',
      'headline',
      'biography',
      'careerGoal',
      'location',
      'graduationYear',
    ] as const) {
      if (dto[key] !== undefined) Object.assign(data, { [key]: dto[key] });
    }
    for (const key of ['education', 'experience', 'projects'] as const) {
      if (dto[key] === undefined) continue;
      if (key !== 'projects')
        for (const entry of dto[key] as {
          startDate: string;
          endDate?: string | null;
        }[]) {
          if (entry.endDate && entry.endDate < entry.startDate)
            invalid('End date must not precede start date.');
        }
      // DTOs contain only validated fields. Convert nested instances to plain JSON.
      data[key] = JSON.parse(JSON.stringify(dto[key])) as Prisma.InputJsonValue;
    }
    return data;
  }
  async getProfile(
    userId: string,
    client: Prisma.TransactionClient = this.db.client,
  ) {
    const profile = await client.studentProfile.findUnique({
      where: { userId },
      select,
    });
    if (!profile) throw new NotFoundException({ code: 'RESOURCE_NOT_FOUND' });
    const { avatarStorageKey, coverStorageKey, ...details } = profile;
    return {
      ...details,
      avatarUrl: avatarStorageKey ? `/students/me/profile/media/avatar?v=${profile.version}` : null,
      coverUrl: coverStorageKey ? `/students/me/profile/media/cover?v=${profile.version}` : null,
      skills: profile.skills.map(({ skill, ...entry }) => ({
        ...entry,
        name: skill.name,
      })),
    };
  }
  async createProfile(userId: string, dto: CreateProfileDto) {
    const fields = this.fields(dto);
    try {
      return await this.db.client.$transaction(async (tx) => {
        const profile = await tx.studentProfile.create({
          data: {
            ...fields,
            fullName: dto.fullName,
            userId,
          } as Prisma.StudentProfileUncheckedCreateInput,
          select: { id: true },
        });
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: 'STUDENT_PROFILE_CREATED',
            entity: 'StudentProfile',
            entityId: profile.id,
          },
        });
        return this.getProfile(userId, tx);
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002')
        throw new ConflictException({ code: 'PROFILE_ALREADY_EXISTS' });
      throw error;
    }
  }
  private async claim(
    userId: string,
    version: number,
    data: Prisma.StudentProfileUpdateManyMutationInput,
    tx: Prisma.TransactionClient,
  ) {
    const updated = await tx.studentProfile.updateMany({
      where: { userId, version },
      data: { ...data, version: { increment: 1 } },
    });
    if (!updated.count) {
      if (
        !(await tx.studentProfile.findUnique({
          where: { userId },
          select: { id: true },
        }))
      )
        throw new NotFoundException({ code: 'RESOURCE_NOT_FOUND' });
      throw new ConflictException({
        code: 'PROFILE_VERSION_CONFLICT',
        message:
          'The profile changed. Reload and review your edits before saving again.',
      });
    }
  }
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const data = this.fields(dto);
    if (!Object.keys(data).length)
      invalid('Provide at least one editable profile field.');
    return this.db.client.$transaction(async (tx) => {
      await this.claim(
        userId,
        dto.expectedVersion,
        data as Prisma.StudentProfileUpdateManyMutationInput,
        tx,
      );
      const profile = await this.getProfile(userId, tx);
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'STUDENT_PROFILE_UPDATED',
          entity: 'StudentProfile',
          entityId: profile.id,
          metadata: { fields: Object.keys(data), version: profile.version },
        },
      });
      return profile;
    });
  }
  async replaceSkills(userId: string, dto: ReplaceSkillsDto) {
    try {
      return await this.db.client.$transaction(async (tx) => {
        // Serialize skill replacement with profile edits, including empty selections.
        await this.claim(userId, dto.expectedVersion, {}, tx);
        const ids = dto.skills.map((item) => item.skillId.toLowerCase());
        if (new Set(ids).size !== ids.length)
          invalid('Duplicate skills are not allowed.');
        const found = await tx.skill.count({ where: { id: { in: ids } } });
        if (found !== ids.length)
          invalid(
            'One or more selected skills no longer exist. Reload the catalog.',
          );
        const owner = await tx.studentProfile.findUniqueOrThrow({
          where: { userId },
          select: { id: true },
        });
        await tx.studentSkill.deleteMany({ where: { studentId: owner.id } });
        if (dto.skills.length)
          await tx.studentSkill.createMany({
            data: dto.skills.map((item) => ({
              studentId: owner.id,
              skillId: item.skillId.toLowerCase(),
              level: item.level ?? null,
              source: 'MANUAL',
            })),
          });
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: 'STUDENT_SKILLS_REPLACED',
            entity: 'StudentProfile',
            entityId: owner.id,
            metadata: { count: ids.length },
          },
        });
        return this.getProfile(userId, tx);
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2003')
        invalid('A selected skill is no longer available. Reload the catalog.');
      throw error;
    }
  }
}
