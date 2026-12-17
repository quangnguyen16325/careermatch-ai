import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import {
  CreateInvitationDto,
  CreateJoinRequestDto,
  QueryTeammatesDto,
  StartupRoleSkillDto,
} from './startup.dto.js';

const uuid4 = '11111111-1111-4111-8111-111111111111';
const uuid5 = '22222222-2222-5222-8222-222222222222';

describe('Startup UUID validation', () => {
  it.each([uuid4, uuid5])('accepts valid UUIDs for existing records: %s', async (id) => {
    const invitation = Object.assign(new CreateInvitationDto(), { studentId: id, roleId: id });
    const join = Object.assign(new CreateJoinRequestDto(), { roleId: id, cvId: id });
    const query = Object.assign(new QueryTeammatesDto(), { projectId: id, roleId: id });
    const skill = Object.assign(new StartupRoleSkillDto(), { skillId: id });
    for (const dto of [invitation, join, query, skill]) {
      expect(await validate(dto)).toEqual([]);
    }
  });

  it('rejects malformed identifiers', async () => {
    const invitation = Object.assign(new CreateInvitationDto(), { studentId: 'not-a-uuid', roleId: uuid4 });
    expect((await validate(invitation)).map((error) => error.property)).toContain('studentId');
  });
});
