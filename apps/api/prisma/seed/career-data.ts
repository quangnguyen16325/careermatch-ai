import { ConfigService } from '@nestjs/config';
import { constants } from 'node:fs';
import { mkdir, open } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Prisma } from '../../src/generated/prisma/client.js';
import { CvStorageService } from '../../src/cvs/cv-storage.service.js';
import type { SeedProfile } from './config.js';
import { createSeedRandom, demoEmail, stableSeedUuid } from './helpers.js';

const JOB_TITLES = [
  'Frontend Developer Intern', 'React Developer', 'Junior Frontend Developer', 'Backend Developer Intern',
  'Node.js Developer', 'NestJS Developer', 'Java Developer', 'Python Developer', 'Fullstack Developer',
  'Flutter Developer', 'Android Developer', 'iOS Developer', 'AI Engineer Intern', 'Machine Learning Engineer',
  'Data Analyst', 'Data Engineer', 'Data Scientist', 'Computer Vision Engineer', 'DevOps Engineer',
  'Cloud Engineer', 'Cybersecurity Analyst', 'QA Engineer', 'Automation Tester', 'UI/UX Designer',
  'Business Analyst', 'Product Designer', 'IT Support Specialist', 'Software Engineer', 'Project Coordinator',
  'Digital Marketing Intern',
] as const;
const LOCATIONS = ['Đà Nẵng', 'Huế', 'Quảng Trị', 'Hà Nội', 'TP. Hồ Chí Minh', 'Quảng Ngãi', 'Cần Thơ', 'Remote'] as const;
const ROLE_SKILLS: Record<string, string[]> = {
  frontend: ['React', 'TypeScript', 'HTML5', 'CSS3', 'Git', 'REST API', 'Accessibility'],
  react: ['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'Vitest', 'Git'],
  backend: ['Node.js', 'NestJS', 'PostgreSQL', 'Prisma', 'Docker', 'REST API', 'Git'],
  node: ['Node.js', 'Express', 'PostgreSQL', 'Redis', 'REST API', 'Docker'],
  java: ['Java', 'Spring Boot', 'PostgreSQL', 'REST API', 'Docker'],
  python: ['Python', 'FastAPI', 'PostgreSQL', 'Pytest', 'Docker', 'Git'],
  fullstack: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'REST API', 'Git'],
  mobile: ['Kotlin', 'Swift', 'React Native', 'Flutter', 'REST API', 'Git'],
  ai: ['Python', 'Machine Learning', 'PyTorch', 'Pandas', 'NumPy', 'FastAPI'],
  data: ['Python', 'SQL', 'Pandas', 'Data Analysis', 'Apache Spark', 'BigQuery'],
  devops: ['Docker', 'Kubernetes', 'Linux', 'CI/CD', 'Terraform', 'AWS', 'Prometheus'],
  security: ['Linux', 'OWASP', 'Cybersecurity', 'Python', 'Networking', 'Git'],
  qa: ['Playwright', 'Vitest', 'Postman', 'Integration Testing', 'E2E Testing', 'Git'],
  design: ['Figma', 'UX Research', 'Wireframing', 'Prototyping', 'Design System', 'Accessibility'],
  business: ['Business Analysis', 'Communication', 'Data Analysis', 'Agile', 'Presentation'],
  marketing: ['Digital Marketing', 'Data Analysis', 'Communication', 'SEO', 'Content Design'],
};
const GOALS = ['Frontend Developer', 'Backend Developer', 'AI Engineer', 'Data Analyst', 'UI/UX Designer', 'Mobile Developer', 'QA Engineer', 'DevOps Engineer'];
const TARGET_JOB_STATUSES = ['PUBLISHED', 'DRAFT', 'PENDING_APPROVAL', 'CLOSED', 'REJECTED'] as const;

function roleKey(value: string): string {
  const text = value.toLocaleLowerCase('en-US');
  if (text.includes('front') || text.includes('react')) return 'frontend';
  if (text.includes('back') || text.includes('nest') || text.includes('node')) return 'backend';
  if (text.includes('java')) return 'java';
  if (text.includes('python')) return 'python';
  if (text.includes('full')) return 'fullstack';
  if (text.includes('mobile') || text.includes('flutter') || text.includes('android') || text.includes('ios')) return 'mobile';
  if (text.includes('ai') || text.includes('machine') || text.includes('computer vision')) return 'ai';
  if (text.includes('data')) return 'data';
  if (text.includes('devops') || text.includes('cloud')) return 'devops';
  if (text.includes('security') || text.includes('cyber')) return 'security';
  if (text.includes('qa') || text.includes('test')) return 'qa';
  if (text.includes('design') || text.includes('ux')) return 'design';
  if (text.includes('business') || text.includes('project')) return 'business';
  if (text.includes('marketing')) return 'marketing';
  return 'fullstack';
}

function demoJobDescription(title: string, companyName: string, location: string): string {
  return `${companyName} is inviting an early-career ${title} to help deliver reliable digital products. The team pairs mentorship with practical ownership so new colleagues can learn through real, reviewable work.\n\nResponsibilities: collaborate with product and engineering teammates, implement scoped improvements, document decisions, and participate in code or design reviews.\n\nRequirements: demonstrate fundamentals for the role, communicate clearly, and be willing to learn. Relevant coursework, portfolio projects, or internship experience are welcome.\n\nBenefits: structured onboarding, mentor check-ins, learning time, and a supportive team environment. Work location: ${location}. This posting is synthetic demo content.`;
}

function pdfText(value: string): string {
  return value.normalize('NFKD').replace(/[^\x20-\x7E]/g, '').replace(/[\\()]/g, '\\$&').slice(0, 90);
}

export function createDemoResumePdf(fullName: string, goal: string): Buffer {
  const lines = [fullName, goal, 'CareerMatch AI synthetic demo resume', 'Education: Fictional university profile', 'Projects: Portfolio project for product demonstration', 'Skills: Role-relevant skills and continuous learning'];
  const commands = ['BT', '/F1 18 Tf', '50 740 Td', `(${pdfText(lines[0]!)} ) Tj`, '/F1 12 Tf'];
  for (const line of lines.slice(1)) commands.push('0 -30 Td', `(${pdfText(line)}) Tj`);
  commands.push('ET');
  const stream = Buffer.from(`${commands.join('\n')}\n`, 'ascii');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream.toString('ascii')}endstream`,
  ];
  const chunks: Buffer[] = [Buffer.from('%PDF-1.4\n', 'ascii')];
  const offsets = [0];
  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(Buffer.concat(chunks).length);
    chunks.push(Buffer.from(`${index + 1} 0 obj\n${objects[index]}\nendobj\n`, 'ascii'));
  }
  const xrefOffset = Buffer.concat(chunks).length;
  const xref = ['xref', `0 ${objects.length + 1}`, '0000000000 65535 f ', ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n `)];
  chunks.push(Buffer.from(`${xref.join('\n')}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`, 'ascii'));
  return Buffer.concat(chunks);
}

async function writeDemoCv(storage: CvStorageService, key: string, bytes: Buffer): Promise<void> {
  try {
    await storage.write(key, bytes);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    if (!(await storage.read(key, bytes.length)).equals(bytes)) throw new Error(`Unexpected content at demo CV storage key ${key}.`);
  }
}

export function targetJobCounts(profile: SeedProfile): Record<'PUBLISHED' | 'DRAFT' | 'PENDING_APPROVAL' | 'CLOSED' | 'REJECTED', number> {
  if (profile.name === 'demo') return { PUBLISHED: 100, DRAFT: 15, PENDING_APPROVAL: 15, CLOSED: 15, REJECTED: 5 };
  const published = Math.floor(profile.jobs * 0.66);
  const draft = Math.floor(profile.jobs * 0.1);
  const pending = Math.floor(profile.jobs * 0.1);
  const closed = Math.floor(profile.jobs * 0.1);
  return { PUBLISHED: published, DRAFT: draft, PENDING_APPROVAL: pending, CLOSED: closed, REJECTED: profile.jobs - published - draft - pending - closed };
}

export type DemoJobStatus = (typeof TARGET_JOB_STATUSES)[number];

export function remainingJobStatusTargets(
  profile: SeedProfile,
  existingCounts: Partial<Record<DemoJobStatus, number>>,
): Record<DemoJobStatus, number> {
  const targets = targetJobCounts(profile);
  return {
    PUBLISHED: Math.max(targets.PUBLISHED - (existingCounts.PUBLISHED ?? 0), 0),
    DRAFT: Math.max(targets.DRAFT - (existingCounts.DRAFT ?? 0), 0),
    PENDING_APPROVAL: Math.max(targets.PENDING_APPROVAL - (existingCounts.PENDING_APPROVAL ?? 0), 0),
    CLOSED: Math.max(targets.CLOSED - (existingCounts.CLOSED ?? 0), 0),
    REJECTED: Math.max(targets.REJECTED - (existingCounts.REJECTED ?? 0), 0),
  };
}

export function buildRemainingJobStatusOrder(
  remaining: Record<DemoJobStatus, number>,
): DemoJobStatus[] {
  return TARGET_JOB_STATUSES.flatMap((status) =>
    Array.from({ length: remaining[status] }, () => status),
  );
}

/** Adds deterministic role-aligned relationships and only fills absent demo targets. */
export async function seedExpandedCareerData(
  tx: Prisma.TransactionClient,
  profile: SeedProfile,
): Promise<{ studentSkills: number; jobs: number; jobSkills: number; savedJobs: number; matches: number; cvs: number; analyses: number; extractedSkills: number }> {
  const empty = { studentSkills: 0, jobs: 0, jobSkills: 0, savedJobs: 0, matches: 0, cvs: 0, analyses: 0, extractedSkills: 0 };
  if (profile.name === 'minimal') return empty;

  const knownStudentEmails = [
    'student.alex@careermatch.local', 'student.baole@careermatch.local',
    ...Array.from({ length: Math.max(profile.users.student - 2, 0) }, (_, index) => demoEmail('student', index + 3)),
  ];
  const students = await tx.studentProfile.findMany({
    where: { user: { email: { in: knownStudentEmails }, status: 'ACTIVE' } },
    select: { id: true, fullName: true, careerGoal: true, user: { select: { email: true } } },
    orderBy: { user: { email: 'asc' } },
  });
  const companies = await tx.company.findMany({
    where: {
      verificationStatus: 'VERIFIED',
      OR: [{ taxCode: '0312345678' }, { taxCode: { startsWith: '99' } }],
    },
    select: { id: true, name: true },
    orderBy: { taxCode: 'asc' },
  });
  const categories = await tx.careerCategory.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });
  const skills = await tx.skill.findMany({ select: { id: true, name: true, normalizedName: true }, orderBy: { normalizedName: 'asc' } });
  if (!companies.length || !categories.length || !students.length) throw new Error('Expanded career seed requires students, verified companies, categories, and skills.');
  const categoryMap = new Map(categories.map((item) => [item.name, item.id]));
  const skillMap = new Map(skills.map((item) => [item.name.toLocaleLowerCase('en-US'), item.id]));
  const skillByRole = (role: string) => (ROLE_SKILLS[role] ?? ROLE_SKILLS.fullstack!).map((name) => skillMap.get(name.toLocaleLowerCase('en-US'))).filter((id): id is string => Boolean(id));
  const currentStatusGroups = await tx.job.groupBy({
    by: ['status'],
    _count: { _all: true },
  });
  const currentStatusCounts: Partial<Record<DemoJobStatus, number>> = {};
  for (const group of currentStatusGroups) {
    switch (group.status) {
      case 'PUBLISHED':
      case 'DRAFT':
      case 'PENDING_APPROVAL':
      case 'CLOSED':
      case 'REJECTED':
        currentStatusCounts[group.status] = group._count._all;
        break;
    }
  }
  const jobStatusOrder = buildRemainingJobStatusOrder(
    remainingJobStatusTargets(profile, currentStatusCounts),
  );
  let jobsCreated = 0;
  let jobSkillsCreated = 0;
  const existingDemoJobs = await tx.job.findMany({
    where: { title: { startsWith: '[DEMO ' } },
    select: { title: true, companyId: true },
  });
  const existingDemoJobKeys = new Set(
    existingDemoJobs.map((job) => `${job.companyId}:${job.title}`),
  );
  let index = 1;

  for (const status of jobStatusOrder) {
    let company = companies[(index - 1) % companies.length]!;
    let title = `[DEMO ${String(index).padStart(3, '0')}] ${JOB_TITLES[(index - 1) % JOB_TITLES.length]}`;
    while (existingDemoJobKeys.has(`${company.id}:${title}`)) {
      index += 1;
      company = companies[(index - 1) % companies.length]!;
      title = `[DEMO ${String(index).padStart(3, '0')}] ${JOB_TITLES[(index - 1) % JOB_TITLES.length]}`;
    }
    const nextTitle = title;
    const role = roleKey(JOB_TITLES[(index - 1) % JOB_TITLES.length]!);
    const location = LOCATIONS[(index - 1) % LOCATIONS.length]!;
    const categoryName = categories[(index - 1) % categories.length]!.name;
    const categoryId = categoryMap.get(categoryName);
    const published = status === 'PUBLISHED' || status === 'CLOSED';
    const requiredSkillIds = skillByRole(role).slice(0, 6);
    const job = await tx.job.create({
      data: {
        id: stableSeedUuid(`job:${company.id}:${index}`),
        companyId: company.id,
        categoryId,
        title: nextTitle,
        description: demoJobDescription(JOB_TITLES[(index - 1) % JOB_TITLES.length]!, company.name, location),
        requirements: `Role fundamentals, thoughtful communication, and a willingness to learn. Skills are aligned to ${role}.`,
        benefits: 'Mentorship, structured onboarding, and dedicated learning time.',
        employmentType: index % 3 === 0 ? 'Internship' : 'Full-time',
        experienceLevel: index % 3 === 0 ? 'Intern' : 'Entry level',
        salary: index % 4 === 0 ? 'Negotiable' : '12,000,000–22,000,000 VND/month',
        location,
        workMode: location === 'Remote' ? 'REMOTE' : index % 3 === 0 ? 'HYBRID' : 'ONSITE',
        status,
        createdAt: new Date(Date.UTC(2025, 11, 1 + (index % 28))),
        publishedAt: published ? new Date(Date.UTC(2026, 0, 1 + (index % 150))) : null,
        skills: { create: requiredSkillIds.map((skillId, skillIndex) => ({ skillId, required: skillIndex < 4, weight: Number((1 - skillIndex * 0.1).toFixed(1)) })) },
      },
      select: { id: true },
    });
    existingDemoJobKeys.add(`${company.id}:${nextTitle}`);
    jobsCreated += 1;
    jobSkillsCreated += requiredSkillIds.length;
    index += 1;
  }

  const studentSkillRows: { studentId: string; skillId: string; level: number; source: string }[] = [];
  const random = createSeedRandom(profile.name === 'demo' ? 701 : 1701);
  for (let index = 0; index < students.length; index += 1) {
    const student = students[index]!;
    const role = roleKey(student.careerGoal || GOALS[index % GOALS.length]!);
    for (const skillId of skillByRole(role).slice(0, 8)) {
      studentSkillRows.push({ studentId: student.id, skillId, level: 2 + Math.floor(random() * 4), source: 'SELF_REPORTED' });
    }
  }
  const studentSkills = studentSkillRows.length
    ? (await tx.studentSkill.createMany({ data: studentSkillRows, skipDuplicates: true })).count
    : 0;

  const publishedJobs = await tx.job.findMany({ where: { status: 'PUBLISHED', title: { startsWith: '[DEMO ' } }, select: { id: true, title: true, skills: { select: { skillId: true } } }, orderBy: { title: 'asc' }, take: Math.min(profile.jobs, 500) });
  const matchRows: Prisma.JobMatchCreateManyInput[] = [];
  const savedRows: Prisma.SavedJobCreateManyInput[] = [];
  for (let studentIndex = 0; studentIndex < students.length; studentIndex += 1) {
    const student = students[studentIndex]!;
    const studentSkillIds = new Set(studentSkillRows.filter((row) => row.studentId === student.id).map((row) => row.skillId));
    const matches = publishedJobs.slice(studentIndex % 5, studentIndex % 5 + 5);
    for (const [matchIndex, job] of matches.entries()) {
      const jobSkillIds = job.skills.map((skill) => skill.skillId);
      const matched = jobSkillIds.filter((skillId) => studentSkillIds.has(skillId));
      const score = Math.round((matched.length / Math.max(jobSkillIds.length, 1)) * 100);
      matchRows.push({
        id: stableSeedUuid(`job-match:${student.id}:${job.id}`),
        studentId: student.id, jobId: job.id, score, skillScore: score,
        semanticScore: Math.min(100, score + 3), matchedSkills: skills.filter((skill) => matched.includes(skill.id)).map((skill) => skill.name),
        missingSkills: skills.filter((skill) => jobSkillIds.includes(skill.id) && !matched.includes(skill.id)).map((skill) => skill.name),
        explanation: `Synthetic demo evidence: ${matched.length} of ${jobSkillIds.length} listed skills overlap. This is seeded sample data, not a live AI assessment.`,
        engineVersion: 'seed-demo-v1',
      });
      if (matchIndex < 3) savedRows.push({ studentId: student.id, jobId: job.id });
    }
  }
  const matches = matchRows.length ? (await tx.jobMatch.createMany({ data: matchRows, skipDuplicates: true })).count : 0;
  const savedJobs = savedRows.length ? (await tx.savedJob.createMany({ data: savedRows, skipDuplicates: true })).count : 0;

  let cvsCreated = 0;
  let analysesCreated = 0;
  let extractedSkillsCreated = 0;
  if (students.length >= 2) {
    const targetCvs = profile.name === 'demo' ? 120 : Math.max(profile.users.student, 1);
    let cvCount = await tx.cv.count({ where: { deletedAt: null } });
    const storage = new CvStorageService(new ConfigService());
    const demoStudents = students.filter((student) => /^student\d+@careermatch\.local$/.test(student.user.email));
    for (let slot = 1; slot <= 2 && cvCount < targetCvs; slot += 1) {
      for (const [index, student] of demoStudents.entries()) {
        if (cvCount >= targetCvs) break;
        const firstKey = stableSeedUuid(`cv:${profile.name}:${student.user.email}:1`);
        const key = stableSeedUuid(`cv:${profile.name}:${student.user.email}:${slot}`);
        const existingForStudent = await tx.cv.findMany({ where: { studentId: student.id, deletedAt: null }, select: { storageKey: true } });
        const hasFirstDemoCv = existingForStudent.some((cv) => cv.storageKey === firstKey);
        const hasOtherCv = existingForStudent.some((cv) => cv.storageKey !== firstKey && cv.storageKey !== key);
        if (hasOtherCv || (slot === 1 && existingForStudent.length > 0) || (slot === 2 && !hasFirstDemoCv)) continue;
        const exists = await tx.cv.findUnique({ where: { storageKey: key }, select: { id: true } });
        if (exists) continue;
        const goal = student.careerGoal || GOALS[index % GOALS.length]!;
        const bytes = createDemoResumePdf(student.fullName, goal);
        await writeDemoCv(storage, key, bytes);
        const cv = await tx.cv.create({
          data: { id: stableSeedUuid(`cv-row:${key}`), studentId: student.id, originalName: `CareerMatch_Demo_${String(index + 1).padStart(3, '0')}_${slot}.pdf`, storageKey: key, mimeType: 'application/pdf', sizeBytes: bytes.length, createdAt: new Date(Date.UTC(2026, 0, 1 + (index % 28))) },
          select: { id: true },
        });
        cvsCreated += 1;
        cvCount += 1;
        const analysisExists = await tx.cvAnalysis.findFirst({ where: { cvId: cv.id, provider: 'seed-demo' }, select: { id: true } });
        let analysisId = analysisExists?.id;
        if (!analysisId) {
          const now = new Date(Date.UTC(2026, 1, 1 + (index % 28)));
          const analysis = await tx.cvAnalysis.create({ data: {
            id: stableSeedUuid(`cv-analysis:${key}`),
            cvId: cv.id, provider: 'seed-demo', model: 'synthetic-fixture', modelVersion: '1', promptVersion: 'demo-fixture-v1', parserVersion: 'fixture-v1',
            status: 'COMPLETED', requestedAt: now, startedAt: now, completedAt: now,
            summary: { generated: true, notice: 'Synthetic demo fixture; not produced by the live AI service.', careerGoal: goal, skills: skillByRole(roleKey(goal)).slice(0, 6) },
          }, select: { id: true } });
          analysisId = analysis.id;
          analysesCreated += 1;
        }
        const extracted = skillByRole(roleKey(goal)).slice(0, 6).map((skillId) => ({ analysisId: analysisId!, skillId, confidence: 0.7, evidence: 'Synthetic demo fixture.' }));
        if (extracted.length) extractedSkillsCreated += (await tx.cvExtractedSkill.createMany({ data: extracted, skipDuplicates: true })).count;
      }
    }
  }

  return { studentSkills, jobs: jobsCreated, jobSkills: jobSkillsCreated, savedJobs, matches, cvs: cvsCreated, analyses: analysesCreated, extractedSkills: extractedSkillsCreated };
}
