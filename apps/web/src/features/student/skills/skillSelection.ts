import type { StudentSkill } from "../api";

export const MAX_STUDENT_SKILLS = 100;

export type SkillSelectionResult = {
  skills: StudentSkill[];
  error: string | null;
};

function sameId(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase();
}

export function isSkillSelected(
  skills: readonly StudentSkill[],
  skillId: string,
): boolean {
  return skills.some((skill) => sameId(skill.skillId, skillId));
}

export function validateSkillSelection(
  skills: readonly StudentSkill[],
): string | null {
  if (skills.length > MAX_STUDENT_SKILLS) {
    return `Choose no more than ${MAX_STUDENT_SKILLS} skills.`;
  }

  const seen = new Set<string>();
  for (const skill of skills) {
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(skill.skillId)) {
      return "A selected skill is invalid. Remove it and choose it from the catalog.";
    }
    const id = skill.skillId.toLowerCase();
    if (seen.has(id)) return "A skill can only be added once.";
    seen.add(id);
    if (
      skill.level !== null &&
      (!Number.isInteger(skill.level) || skill.level < 1 || skill.level > 5)
    ) {
      return "Skill level must be not specified or an integer from 1 to 5.";
    }
  }

  return null;
}

export function normalizeSkillSelection(
  skills: readonly StudentSkill[],
): StudentSkill[] {
  const seen = new Set<string>();
  return skills.reduce<StudentSkill[]>((normalized, skill) => {
    const id = skill.skillId.toLowerCase();
    if (!seen.has(id)) {
      seen.add(id);
      normalized.push({ ...skill });
    }
    return normalized;
  }, []);
}

export function addSkill(
  skills: readonly StudentSkill[],
  skill: StudentSkill,
): SkillSelectionResult {
  if (isSkillSelected(skills, skill.skillId)) {
    return { skills: [...skills], error: "That skill is already in your list." };
  }
  if (skills.length >= MAX_STUDENT_SKILLS) {
    return {
      skills: [...skills],
      error: `You can add up to ${MAX_STUDENT_SKILLS} skills.`,
    };
  }
  const next = [...skills, { ...skill }];
  return { skills: next, error: validateSkillSelection(next) };
}

export function removeSkill(
  skills: readonly StudentSkill[],
  skillId: string,
): StudentSkill[] {
  return skills.filter((skill) => !sameId(skill.skillId, skillId));
}

export function updateSkillLevel(
  skills: readonly StudentSkill[],
  skillId: string,
  level: number | null,
): SkillSelectionResult {
  if (
    level !== null &&
    (!Number.isInteger(level) || level < 1 || level > 5)
  ) {
    return {
      skills: [...skills],
      error: "Skill level must be not specified or an integer from 1 to 5.",
    };
  }

  const next = skills.map((skill) =>
    sameId(skill.skillId, skillId) ? { ...skill, level } : { ...skill },
  );
  return { skills: next, error: validateSkillSelection(next) };
}

export function sameSkillSelection(
  left: readonly StudentSkill[],
  right: readonly StudentSkill[],
): boolean {
  return (
    left.length === right.length &&
    left.every((skill, index) =>
      sameId(skill.skillId, right[index].skillId) &&
      skill.level === right[index].level,
    )
  );
}
