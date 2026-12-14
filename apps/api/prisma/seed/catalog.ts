import type { Prisma } from '../../src/generated/prisma/client.js';
import type { SeedProfile } from './config.js';
import { demoEmail, stableSeedUuid } from './helpers.js';

export const DEMO_CATEGORIES = [
  'Software Development', 'Frontend Development', 'Backend Development', 'Mobile Development',
  'Artificial Intelligence', 'Data Science', 'Cybersecurity', 'Cloud Computing', 'DevOps',
  'UI/UX Design', 'Business Analysis', 'Digital Marketing', 'Quality Assurance', 'Product Management',
  'Human Resources', 'Finance', 'Accounting', 'Sales', 'Graphic Design', 'Network Engineering',
] as const;

export const DEMO_SKILLS = [
  'JavaScript', 'TypeScript', 'Python', 'Java', 'C', 'C++', 'C#', 'Go', 'Rust', 'Kotlin', 'Swift', 'PHP', 'Dart', 'SQL',
  'React', 'Vue.js', 'Angular', 'Next.js', 'HTML5', 'CSS3', 'Tailwind CSS', 'Bootstrap', 'Redux', 'Zustand', 'Vite', 'Accessibility',
  'Node.js', 'Express', 'NestJS', 'Spring Boot', 'Django', 'FastAPI', 'Laravel', 'ASP.NET Core', 'REST API', 'GraphQL', 'WebSocket', 'Microservices',
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'SQLite', 'Prisma', 'TypeORM', 'SQL Server', 'pgvector',
  'Machine Learning', 'Deep Learning', 'TensorFlow', 'PyTorch', 'Scikit-learn', 'Pandas', 'NumPy', 'OpenCV', 'NLP', 'Computer Vision', 'Data Analysis', 'Data Visualization', 'LLM', 'Prompt Engineering', 'RAG',
  'Docker', 'Kubernetes', 'Git', 'GitHub Actions', 'GitLab CI', 'Jenkins', 'AWS', 'Azure', 'Google Cloud', 'Linux', 'Nginx', 'Terraform', 'CI/CD',
  'Vitest', 'Jest', 'Playwright', 'Cypress', 'Selenium', 'Postman', 'Unit Testing', 'Integration Testing', 'E2E Testing',
  'Figma', 'Adobe Photoshop', 'Illustrator', 'UI Design', 'UX Research', 'Wireframing', 'Prototyping', 'Design System',
  'Communication', 'Teamwork', 'Problem Solving', 'Leadership', 'Time Management', 'Critical Thinking', 'Presentation', 'Project Management', 'Agile', 'Scrum',
  'English', 'Korean', 'Japanese', 'Chinese', 'Elasticsearch', 'RabbitMQ', 'Kafka', 'Sentry', 'Prometheus', 'Grafana',
  'Sass', 'Less', 'Svelte', 'Astro', 'Remix', 'Nuxt', 'Gatsby', 'Storybook', 'Webpack', 'Rollup', 'Babel', 'ESLint',
  'Prettier', 'TanStack Query', 'React Native', 'Ionic', 'Unity', 'Unreal Engine', 'Electron', 'Tauri', 'Web Components', 'PWA',
  'Hono', 'Koa', 'Fastify', 'Flask', 'Ruby on Rails', 'Phoenix Framework', 'gRPC', 'OpenAPI', 'OAuth 2.0', 'JWT',
  'MariaDB', 'DynamoDB', 'Cassandra', 'CouchDB', 'Neo4j', 'Supabase', 'Firebase', 'PlanetScale', 'Snowflake', 'BigQuery',
  'Apache Spark', 'Apache Airflow', 'dbt', 'Hadoop', 'Jupyter', 'Matplotlib', 'Seaborn', 'XGBoost', 'Hugging Face', 'LangChain',
  'LlamaIndex', 'ONNX', 'MLflow', 'Weights & Biases', 'Feature Engineering', 'Statistical Analysis', 'A/B Testing', 'ETL', 'Data Modeling', 'Time Series Analysis',
  'Helm', 'Argo CD', 'Ansible', 'Puppet', 'Chef', 'Pulumi', 'CloudFormation', 'Azure DevOps', 'Google Kubernetes Engine', 'Amazon ECS',
  'OpenTelemetry', 'ELK Stack', 'Datadog', 'New Relic', 'Vault', 'Consul', 'Istio', 'Envoy', 'Bash', 'PowerShell',
  'Testing Library', 'MSW', 'Supertest', 'k6', 'JMeter', 'Appium', 'Cucumber', 'BDD', 'TDD', 'Contract Testing',
  'Framer', 'Sketch', 'InVision', 'Miro', 'User Testing', 'Information Architecture', 'Interaction Design', 'Design Tokens', 'Content Design', 'Accessibility Testing',
  'Negotiation', 'Mentoring', 'Conflict Resolution', 'Stakeholder Management', 'Business Writing', 'Customer Discovery', 'Product Strategy', 'Roadmapping', 'Facilitation', 'Public Speaking',
  'French', 'German', 'Spanish', 'Mandarin Chinese', 'Service Mesh', 'Serverless', 'Edge Computing', 'Blockchain', 'Smart Contracts',
] as const;

const VIETNAMESE_NAMES = [
  'Nguyễn Minh Anh', 'Trần Quốc Bảo', 'Lê Hoàng Nam', 'Phạm Ngọc Linh', 'Võ Thanh Tùng',
  'Nguyễn Khánh Vy', 'Đặng Minh Khang', 'Bùi Phương Thảo', 'Hoàng Gia Hân', 'Đỗ Tuấn Kiệt',
  'Phan Hải Yến', 'Vũ Đức Minh', 'Huỳnh Nhật Quang', 'Ngô Thùy Dương', 'Dương Thành Đạt',
  'Lý Mai Phương', 'Trương Anh Khoa', 'Đinh Ngọc Hà', 'Cao Minh Triết', 'Tạ Thanh Trúc',
] as const;

const UNIVERSITIES = [
  'Đại học Công nghệ Thông tin và Truyền thông Việt – Hàn', 'Đại học Bách khoa Đà Nẵng',
  'Đại học Kinh tế Đà Nẵng', 'Đại học Sư phạm Kỹ thuật Đà Nẵng', 'Đại học Duy Tân',
  'Đại học FPT', 'Đại học Huế', 'Đại học Bách khoa Hà Nội', 'Đại học Công nghệ Thông tin TP.HCM',
] as const;

const COMPANY_NAMES = [
  'TechCorp Vietnam', 'Innovate Solutions', 'Da Nang Digital', 'NextGen Software', 'GreenByte Technologies',
  'CloudNova', 'DataVision AI', 'FutureSoft', 'PixelCraft Studio', 'SmartCode Solutions', 'SecureNet Technologies',
  'BlueOcean Digital', 'DevBridge', 'CareerLink Technologies', 'CodeWave', 'AI Horizon', 'VietCloud Systems',
  'NovaMobile', 'Insight Analytics', 'QuantumSoft', 'BrightPath Solutions', 'Digital Frontier', 'Central Tech Hub',
  'OceanByte', 'TalentWorks Vietnam', 'Sunrise Software', 'Mekong Data Labs', 'Lotus Product Studio',
  'Riverstone Technology', 'Pioneer Cloud Works', 'Silverline Digital', 'Cedar AI Systems', 'Skyward Networks',
  'Lantern UX Lab', 'Vertex Engineering', 'BluePeak Security', 'OpenRoad Mobility', 'Cobalt Analytics',
  'Horizon QA Partners', 'Evergreen DevOps', 'Beacon Business Systems', 'Sapphire Apps', 'Mosaic Commerce Tech',
  'Redwood Platform Group', 'Delta Innovation House', 'Golden Bridge Software', 'MapleStack', 'Coral Reef Digital',
  'Northstar Computing', 'Brightseed Technology', 'Fieldstone Systems', 'Amberwave AI', 'Cloud Harbor Studio',
  'Keystone Product Labs', 'Violet Circuit', 'Atlas Web Works', 'Rainforest Data', 'Whitecap Technologies',
  'Ironwood Software', 'Moonlit Mobile', 'Sundial Digital', 'Blue Lantern Systems', 'TerraNova Tech',
  'Crescent Codeworks', 'Orchid Cloud', 'Summit Product Engineering', 'Harborlight Analytics', 'Lighthouse Security',
  'Windward Applications', 'Granite Innovation', 'Jade River Technology', 'Copperleaf Studio', 'Daybreak Systems',
  'Silver Fern Digital', 'Clearwater Computing', 'Pinecone AI', 'Highland Networks', 'Starling Software',
  'Westlake Product Group', 'Cloudberry Labs', 'Red Clay Technology', 'OpenSky Engineering', 'Bluebird Systems',
] as const;

const INDUSTRIES = ['Software', 'AI & Data', 'Cloud Services', 'Cybersecurity', 'Digital Product', 'Education Technology'] as const;
const LOCATIONS = ['Đà Nẵng', 'Huế', 'Quảng Trị', 'Hà Nội', 'TP. Hồ Chí Minh', 'Quảng Ngãi', 'Cần Thơ', 'Remote'] as const;
const POSITIONS = ['HR Manager', 'Talent Acquisition Specialist', 'Technical Recruiter', 'Recruitment Lead', 'Human Resources Executive', 'Engineering Manager', 'Talent Partner'] as const;
const GRADUATION_YEARS = [2026, 2027, 2028, 2029] as const;
const CAREER_GOALS = ['Frontend Developer', 'Backend Developer', 'AI Engineer', 'Data Analyst', 'UI/UX Designer', 'Mobile Developer', 'QA Engineer', 'DevOps Engineer'] as const;

function normalized(value: string): string {
  return value.trim().toLocaleLowerCase('en-US');
}

export function buildCareerCategoryCreateData(
  name: string,
): Prisma.CareerCategoryCreateInput {
  return {
    id: stableSeedUuid(`category:${name}`),
    name,
    description: `${name} roles and career opportunities.`,
  } satisfies Prisma.CareerCategoryCreateInput;
}

export function selectCareerCategoriesToCreate(
  existingNames: readonly string[],
  targetTotal: number,
): string[] {
  const existing = new Set(existingNames);
  const remaining = Math.max(targetTotal - existing.size, 0);
  return DEMO_CATEGORIES.filter((name) => !existing.has(name)).slice(
    0,
    remaining,
  );
}

export type SeedIdentitySummary = {
  students: number;
  employers: number;
  admins: number;
  companies: number;
  categories: number;
  skills: number;
};

export function demoStudentAccountStatus(index: number): 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED' {
  if (index % 29 === 0) return 'SUSPENDED';
  if (index % 17 === 0) return 'PENDING_VERIFICATION';
  return 'ACTIVE';
}

/** Adds only absent demo identities and catalog records; existing records are never updated. */
export async function seedExpandedCatalogAndUsers(
  tx: Prisma.TransactionClient,
  profile: SeedProfile,
  passwordHash: string,
): Promise<SeedIdentitySummary> {
  if (profile.name === 'minimal') return { students: 0, employers: 0, admins: 0, companies: 0, categories: 0, skills: 0 };

  let categories = 0;
  const existingCategories = await tx.careerCategory.findMany({
    select: { name: true },
  });
  for (const name of selectCareerCategoriesToCreate(
    existingCategories.map((category) => category.name),
    profile.categories,
  )) {
    await tx.careerCategory.create({ data: buildCareerCategoryCreateData(name) });
    categories += 1;
  }

  let skills = 0;
  for (const name of DEMO_SKILLS.slice(0, profile.skills)) {
    const normalizedName = normalized(name);
    const exists = await tx.skill.findFirst({
      where: { OR: [{ normalizedName }, { name }] },
      select: { id: true },
    });
    if (!exists) {
      await tx.skill.create({ data: { id: stableSeedUuid(`skill:${normalizedName}`), name, normalizedName } });
      skills += 1;
    }
  }

  const generatedCompanyCount = Math.max(profile.companies - 2, 0);
  let companiesCreated = 0;
  for (let index = 1; index <= generatedCompanyCount; index += 1) {
    const name = COMPANY_NAMES[(index - 1) % COMPANY_NAMES.length]!;
    const taxCode = String(9900000000 + index);
    const existing = await tx.company.findUnique({ where: { taxCode }, select: { id: true } });
    if (existing) continue;
    await tx.company.create({
      data: {
        id: stableSeedUuid(`company:${taxCode}`),
        name: `${name} ${String(index).padStart(2, '0')}`,
        description: `${name} is a fictional demo organization building practical digital products and technology services.`,
        website: `https://company-${String(index).padStart(3, '0')}.careermatch.local`,
        location: LOCATIONS[(index - 1) % LOCATIONS.length]!,
        industry: INDUSTRIES[(index - 1) % INDUSTRIES.length]!,
        companySize: ['11-50', '51-200', '201-500', '500+'][(index - 1) % 4]!,
        contactEmail: `contact${String(index).padStart(3, '0')}@careermatch.local`,
        taxCode,
        verificationStatus: index % 7 === 0 ? 'REJECTED' : index % 4 === 0 ? 'PENDING' : 'VERIFIED',
        verifiedAt: index % 7 === 0 || index % 4 === 0 ? null : new Date('2026-01-01T00:00:00.000Z'),
        createdAt: new Date('2025-12-01T00:00:00.000Z'),
      },
    });
    companiesCreated += 1;
  }
  const companies = await tx.company.findMany({
    where: { OR: [{ taxCode: '0312345678' }, { taxCode: '0109876543' }, { taxCode: { startsWith: '99' } }] },
    select: { id: true, taxCode: true },
    orderBy: { taxCode: 'asc' },
  });
  const companyIds = companies.map((company) => company.id);

  let students = 0;
  let employers = 0;
  let admins = 0;

  for (let index = 3; index <= profile.users.student; index += 1) {
    const email = demoEmail('student', index);
    const existing = await tx.user.findUnique({ where: { email }, include: { student: true } });
    if (existing) {
      if (existing.role !== 'STUDENT') throw new Error(`Seed identity ${email} exists with an incompatible role.`);
      if (!existing.student) await tx.studentProfile.create({ data: { id: stableSeedUuid(`student:${email}`), userId: existing.id, fullName: VIETNAMESE_NAMES[(index - 1) % VIETNAMESE_NAMES.length]!, createdAt: new Date('2026-01-01T00:00:00.000Z') } });
      continue;
    }
    const goal = CAREER_GOALS[(index - 1) % CAREER_GOALS.length]!;
    const accountStatus = demoStudentAccountStatus(index);
    await tx.user.create({
      data: {
        id: stableSeedUuid(`user:${email}`),
        email, passwordHash, role: 'STUDENT', status: accountStatus,
        emailVerified: accountStatus === 'PENDING_VERIFICATION' ? null : new Date('2026-01-01T00:00:00.000Z'),
        createdAt: new Date('2025-12-15T00:00:00.000Z'),
        student: { create: {
          id: stableSeedUuid(`student:${email}`),
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          fullName: VIETNAMESE_NAMES[(index - 1) % VIETNAMESE_NAMES.length]!,
          headline: `${goal} student · ${UNIVERSITIES[(index - 1) % UNIVERSITIES.length]}`,
          biography: `Fictional student profile focused on ${goal.toLowerCase()} with coursework, team projects, and practical learning goals.`,
          careerGoal: goal,
          location: LOCATIONS[(index - 1) % LOCATIONS.length]!,
          graduationYear: GRADUATION_YEARS[(index - 1) % GRADUATION_YEARS.length]!,
          education: [{ institution: UNIVERSITIES[(index - 1) % UNIVERSITIES.length]!, program: goal, expectedGraduationYear: GRADUATION_YEARS[(index - 1) % GRADUATION_YEARS.length]! }],
          experience: index % 3 === 0 ? [{ role: 'Software Engineering Intern', organization: 'Campus Demo Lab', summary: 'Built and tested a small team product.' }] : [],
          projects: index % 2 === 0 ? [{ name: `${goal} portfolio project`, summary: 'A fictional project created for product demonstrations.' }] : [],
        } },
      },
    });
    students += 1;
  }

  for (let index = 3; index <= profile.users.employer; index += 1) {
    const email = demoEmail('employer', index);
    const existing = await tx.user.findUnique({ where: { email }, include: { employer: true } });
    if (existing) {
      if (existing.role !== 'EMPLOYER') throw new Error(`Seed identity ${email} exists with an incompatible role.`);
      if (!existing.employer) await tx.employerProfile.create({ data: { id: stableSeedUuid(`employer:${email}`), userId: existing.id, fullName: VIETNAMESE_NAMES[(index - 1) % VIETNAMESE_NAMES.length]!, companyId: companyIds[(index - 1) % companyIds.length] ?? null, createdAt: new Date('2026-01-01T00:00:00.000Z') } });
      continue;
    }
    const companyId = companyIds[(index - 1) % companyIds.length];
    await tx.user.create({
      data: {
        id: stableSeedUuid(`user:${email}`),
        email, passwordHash, role: 'EMPLOYER', status: 'ACTIVE', emailVerified: new Date('2026-01-01T00:00:00.000Z'), createdAt: new Date('2025-12-15T00:00:00.000Z'),
        employer: { create: {
          id: stableSeedUuid(`employer:${email}`),
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          fullName: VIETNAMESE_NAMES[(index - 1) % VIETNAMESE_NAMES.length]!,
          position: POSITIONS[(index - 1) % POSITIONS.length]!,
          companyId,
        } },
      },
    });
    employers += 1;
  }

  for (let index = 2; index <= profile.users.admin; index += 1) {
    const email = demoEmail('admin', index);
    const existing = await tx.user.findUnique({ where: { email }, select: { id: true, role: true } });
    if (existing) {
      if (existing.role !== 'ADMIN') throw new Error(`Seed identity ${email} exists with an incompatible role.`);
      continue;
    }
    await tx.user.create({ data: { id: stableSeedUuid(`user:${email}`), email, passwordHash, role: 'ADMIN', status: 'ACTIVE', emailVerified: new Date('2026-01-01T00:00:00.000Z'), createdAt: new Date('2025-12-15T00:00:00.000Z') } });
    admins += 1;
  }

  return { students, employers, admins, companies: companiesCreated, categories, skills };
}
