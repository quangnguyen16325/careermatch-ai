import { config } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '../../src/generated/prisma/client.js';
import {
  StartupProjectStatus,
  StartupRequestDirection,
  StartupRequestStatus,
  StartupStage,
} from '../../src/generated/prisma/enums.js';

config({ path: ['../../.env', '.env'] });

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://careermatch:careermatch_local@localhost:5432/careermatch?schema=public';

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

interface SeedProjectSpec {
  title: string;
  tagline: string;
  description: string;
  domain: string;
  stage: StartupStage;
  status: StartupProjectStatus;
  commitmentHoursPerWeek: number;
  workMode: string;
  contactChannel: string;
  roles: {
    title: string;
    description: string;
    slots: number;
    skills: { name: string; required: boolean }[];
  }[];
}

const STARTUP_PROJECTS: SeedProjectSpec[] = [
  {
    title: 'Campus FoodShare',
    tagline: 'Chia sẻ suất ăn dư thừa trong ký túc xá, giảm lãng phí thực phẩm sinh viên',
    description:
      'Ứng dụng kết nối các quán ăn quanh khu đại học và sinh viên để chia sẻ các suất ăn cuối ngày với giá ưu đãi 50-70%, tích hợp bản đồ thời gian thực và hệ thống điểm xanh.',
    domain: 'GreenTech',
    stage: StartupStage.MVP,
    status: StartupProjectStatus.RECRUITING,
    commitmentHoursPerWeek: 10,
    workMode: 'HYBRID',
    contactChannel: 'Discord: foodshare-team#2026',
    roles: [
      {
        title: 'Backend Co-founder',
        description: 'Thiết kế API đặt suất ăn theo thời gian thực và xử lý thông báo.',
        slots: 1,
        skills: [
          { name: 'TypeScript', required: true },
          { name: 'NestJS', required: true },
          { name: 'PostgreSQL', required: true },
          { name: 'Redis', required: false },
        ],
      },
      {
        title: 'Mobile / Frontend Developer',
        description: 'Phát triển giao diện di động mượt mà và tích hợp bản đồ.',
        slots: 2,
        skills: [
          { name: 'React', required: true },
          { name: 'TypeScript', required: true },
          { name: 'JavaScript', required: false },
        ],
      },
    ],
  },
  {
    title: 'StudyMate AI',
    tagline: 'Trợ lý AI tóm tắt bài giảng, sinh flashcard và đề ôn thi theo học phần đại học',
    description:
      'StudyMate AI giúp sinh viên tải slide PDF/DOCX lên để tự động tạo sơ đồ tư duy, bộ câu hỏi trắc nghiệm và lộ trình ôn thi cá nhân hóa trước kỳ thi cuối kỳ.',
    domain: 'EdTech',
    stage: StartupStage.BETA,
    status: StartupProjectStatus.RECRUITING,
    commitmentHoursPerWeek: 12,
    workMode: 'REMOTE',
    contactChannel: 'Telegram: @studymate_founders',
    roles: [
      {
        title: 'AI / NLP Engineer',
        description: 'Tối ưu pipeline trích xuất slide, RAG và đánh giá chất lượng câu hỏi.',
        slots: 1,
        skills: [
          { name: 'Python', required: true },
          { name: 'FastAPI', required: true },
          { name: 'PostgreSQL', required: false },
        ],
      },
      {
        title: 'Full-Stack Web Developer',
        description: 'Xây dựng không gian học tập tương tác và bảng theo dõi tiến độ.',
        slots: 1,
        skills: [
          { name: 'React', required: true },
          { name: 'Node.js', required: true },
          { name: 'TypeScript', required: true },
        ],
      },
    ],
  },
  {
    title: 'DormPay',
    tagline: 'Chia tiền phòng trọ, điện nước và quỹ nhóm minh bạch cho sinh viên ở ghép',
    description:
      'Giải quyết bài toán đau đầu mỗi cuối tháng của sinh viên ở ghép: tự động chia hóa đơn điện nước theo ngày ở, nhắc thanh toán nhẹ nhàng qua VietQR và lưu lịch sử minh bạch.',
    domain: 'FinTech',
    stage: StartupStage.IDEA,
    status: StartupProjectStatus.RECRUITING,
    commitmentHoursPerWeek: 8,
    workMode: 'HYBRID',
    contactChannel: 'Zalo Group: DormPay Builders',
    roles: [
      {
        title: 'Backend Engineer',
        description: 'Xây dựng sổ cái chia tiền chính xác và webhook đối soát giao dịch.',
        slots: 1,
        skills: [
          { name: 'Node.js', required: true },
          { name: 'PostgreSQL', required: true },
          { name: 'Docker', required: false },
        ],
      },
      {
        title: 'Frontend & UX Builder',
        description: 'Thiết kế luồng nhập hóa đơn trong 10 giây, tối ưu cho điện thoại.',
        slots: 1,
        skills: [
          { name: 'React', required: true },
          { name: 'JavaScript', required: true },
        ],
      },
    ],
  },
  {
    title: 'CodePeer Review',
    tagline: 'Nền tảng ghép đôi sinh viên CNTT review code và luyện phỏng vấn thuật toán',
    description:
      'Kết nối sinh viên năm 2-4 theo cặp để thực hành mock interview 1-1, chấm chéo pull request theo rubric thực tế của doanh nghiệp và tích lũy hồ sơ uy tín.',
    domain: 'Developer Tools',
    stage: StartupStage.MVP,
    status: StartupProjectStatus.RECRUITING,
    commitmentHoursPerWeek: 10,
    workMode: 'REMOTE',
    contactChannel: 'Discord: codepeer-core#8812',
    roles: [
      {
        title: 'Systems & Realtime Engineer',
        description: 'Xây dựng phòng live-coding và đồng bộ trạng thái phỏng vấn.',
        slots: 1,
        skills: [
          { name: 'TypeScript', required: true },
          { name: 'Node.js', required: true },
          { name: 'Redis', required: true },
        ],
      },
      {
        title: 'DevOps & Cloud Member',
        description: 'Thiết lập sandbox chạy code an toàn và CI/CD tự động.',
        slots: 1,
        skills: [
          { name: 'Docker', required: true },
          { name: 'Python', required: false },
        ],
      },
    ],
  },
  {
    title: 'MediTrack Campus',
    tagline: 'Chăm sóc sức khỏe tinh thần và kết nối cố vấn tâm lý học đường ẩn danh',
    description:
      'Ứng dụng theo dõi mức độ căng thẳng mùa thi, gợi ý bài tập thư giãn ngắn và đặt lịch trò chuyện ẩn danh với câu lạc bộ tâm lý sinh viên.',
    domain: 'HealthTech',
    stage: StartupStage.IDEA,
    status: StartupProjectStatus.RECRUITING,
    commitmentHoursPerWeek: 6,
    workMode: 'HYBRID',
    contactChannel: 'Email: meditrack.campus@example.edu',
    roles: [
      {
        title: 'Full-Stack Developer',
        description: 'Phát triển nền tảng nhật ký cảm xúc và lịch hẹn bảo mật.',
        slots: 2,
        skills: [
          { name: 'TypeScript', required: true },
          { name: 'React', required: true },
          { name: 'PostgreSQL', required: false },
        ],
      },
    ],
  },
  {
    title: 'UniRide',
    tagline: 'Đi chung xe an toàn giữa ký túc xá và các cơ sở đại học cùng tuyến đường',
    description:
      'Nền tảng ghép chuyến xe máy/ô tô nội bộ chỉ dành cho sinh viên đã xác thực email trường, giúp tiết kiệm 60% chi phí di chuyển hàng ngày.',
    domain: 'Mobility',
    stage: StartupStage.GROWTH,
    status: StartupProjectStatus.IN_PROGRESS,
    commitmentHoursPerWeek: 15,
    workMode: 'HYBRID',
    contactChannel: 'Discord: uniride-ops#4090',
    roles: [
      {
        title: 'Backend Scaling Engineer',
        description: 'Tối ưu thuật toán ghép tuyến đường theo tọa độ và thời gian.',
        slots: 1,
        skills: [
          { name: 'TypeScript', required: true },
          { name: 'NestJS', required: true },
          { name: 'PostgreSQL', required: true },
          { name: 'Docker', required: false },
        ],
      },
    ],
  },
];

const AVAILABILITY_PITCHES = [
  {
    desiredRoles: ['Backend Developer', 'API Engineer'],
    hours: 12,
    pitch:
      'Đam mê xây dựng hệ thống backend sạch với NestJS & PostgreSQL, muốn cùng team đưa MVP ra người dùng thật.',
  },
  {
    desiredRoles: ['Frontend Developer', 'UI/UX'],
    hours: 10,
    pitch:
      'Mạnh về React, TypeScript và tối ưu trải nghiệm người dùng di động. Sẵn sàng tham gia từ giai đoạn ý tưởng.',
  },
  {
    desiredRoles: ['AI / ML Engineer', 'Data Analyst'],
    hours: 10,
    pitch:
      'Có kinh nghiệm với Python, FastAPI và tích hợp LLM/RAG trong đồ án tốt nghiệp. Tìm dự án EdTech hoặc AI.',
  },
  {
    desiredRoles: ['Full-Stack Developer', 'Product Builder'],
    hours: 15,
    pitch:
      'Thích làm sản phẩm từ 0 đến 1, có thể đảm nhận cả React và Node.js. Cam kết nghiêm túc lâu dài.',
  },
  {
    desiredRoles: ['DevOps Engineer', 'Cloud Architect'],
    hours: 8,
    pitch:
      'Quen thuộc Docker, CI/CD GitHub Actions và triển khai AWS EC2. Muốn hỗ trợ hạ tầng cho startup sinh viên.',
  },
];

async function main() {
  console.log('🚀 Seeding Startup Hub sample data (idempotent mode)...');

  const students = await prisma.studentProfile.findMany({
    take: 30,
    orderBy: { createdAt: 'asc' },
    include: {
      user: { select: { email: true } },
      skills: { include: { skill: { select: { name: true } } } },
    },
  });

  if (students.length < 4) {
    console.error('❌ Need at least 4 student profiles in database before seeding Startup Hub.');
    process.exit(1);
  }

  const allSkills = await prisma.skill.findMany({
    select: { id: true, name: true, normalizedName: true },
  });
  const skillByNorm = new Map<string, string>();
  for (const s of allSkills) {
    skillByNorm.set(s.name.toLowerCase(), s.id);
    skillByNorm.set(s.normalizedName.toLowerCase(), s.id);
  }

  let createdProjects = 0;
  const seededProjects: { id: string; founderStudentId: string; firstRoleId: string; title: string }[] = [];

  for (let idx = 0; idx < STARTUP_PROJECTS.length; idx++) {
    const spec = STARTUP_PROJECTS[idx]!;
    const founder = students[idx % Math.min(students.length, 6)]!;

    const existing = await prisma.startupProject.findFirst({
      where: { title: spec.title },
      include: { roles: { select: { id: true } } },
    });

    if (existing) {
      if (existing.roles[0]) {
        seededProjects.push({
          id: existing.id,
          founderStudentId: existing.founderStudentId,
          firstRoleId: existing.roles[0].id,
          title: existing.title,
        });
      }
      continue;
    }

    const project = await prisma.startupProject.create({
      data: {
        founderStudentId: founder.id,
        title: spec.title,
        tagline: spec.tagline,
        description: spec.description,
        domain: spec.domain,
        stage: spec.stage,
        status: spec.status,
        commitmentHoursPerWeek: spec.commitmentHoursPerWeek,
        workMode: spec.workMode,
        contactChannel: spec.contactChannel,
        roles: {
          create: spec.roles.map((role) => {
            const uniqueSkills = new Map<string, boolean>();
            for (const rs of role.skills) {
              const skillId = skillByNorm.get(rs.name.toLowerCase());
              if (skillId && !uniqueSkills.has(skillId)) {
                uniqueSkills.set(skillId, rs.required);
              }
            }
            return {
              title: role.title,
              description: role.description,
              slots: role.slots,
              skills: {
                create: [...uniqueSkills.entries()].map(([skillId, required]) => ({
                  skillId,
                  required,
                })),
              },
            };
          }),
        },
      },
      include: { roles: { select: { id: true } } },
    });

    createdProjects += 1;
    if (project.roles[0]) {
      seededProjects.push({
        id: project.id,
        founderStudentId: project.founderStudentId,
        firstRoleId: project.roles[0].id,
        title: project.title,
      });
    }
  }

  // Seed StartupAvailability for up to 15 students
  const candidatePool = students.slice(0, Math.min(15, students.length));
  let upsertedAvailability = 0;
  for (let i = 0; i < candidatePool.length; i++) {
    const student = candidatePool[i]!;
    const tpl = AVAILABILITY_PITCHES[i % AVAILABILITY_PITCHES.length]!;
    await prisma.startupAvailability.upsert({
      where: { studentId: student.id },
      create: {
        studentId: student.id,
        isOpen: true,
        desiredRoles: tpl.desiredRoles as Prisma.InputJsonValue,
        commitmentHoursPerWeek: tpl.hours,
        pitch: tpl.pitch,
      },
      update: {},
    });
    upsertedAvailability += 1;
  }

  // Seed sample applications & invitations
  let createdRequests = 0;
  for (let i = 0; i < seededProjects.length; i++) {
    const proj = seededProjects[i]!;
    const applicant = students.find((s) => s.id !== proj.founderStudentId && s.id !== students[i]?.id) ?? students[(i + 2) % students.length]!;
    if (applicant.id === proj.founderStudentId) continue;

    const existingReq = await prisma.startupMembershipRequest.findFirst({
      where: { projectId: proj.id, studentId: applicant.id },
    });
    if (existingReq) continue;

    const isInvitation = i % 3 === 2;
    const isAccepted = i % 3 === 1;
    const applicantSkillNames = applicant.skills.map((s) => s.skill.name).slice(0, 4);

    await prisma.startupMembershipRequest.create({
      data: {
        projectId: proj.id,
        roleId: proj.firstRoleId,
        studentId: applicant.id,
        direction: isInvitation
          ? StartupRequestDirection.INVITATION
          : StartupRequestDirection.APPLICATION,
        status: isAccepted
          ? StartupRequestStatus.ACCEPTED
          : StartupRequestStatus.PENDING,
        message: isInvitation
          ? `Rất ấn tượng với hồ sơ kỹ năng của bạn — mời bạn đồng hành xây dựng ${proj.title}!`
          : `Mình rất hứng thú với bài toán của ${proj.title} và có thể cam kết 10h/tuần để build MVP.`,
        matchScore: 76 + ((i * 5) % 20),
        matchedSkills: (applicantSkillNames.length ? applicantSkillNames : ['TypeScript', 'React']) as Prisma.InputJsonValue,
        missingSkills: (i % 2 === 0 ? ['Docker'] : []) as Prisma.InputJsonValue,
      },
    });
    createdRequests += 1;
  }

  const [totalProjects, totalRoles, totalAvail, totalReqs] = await Promise.all([
    prisma.startupProject.count(),
    prisma.startupRole.count(),
    prisma.startupAvailability.count({ where: { isOpen: true } }),
    prisma.startupMembershipRequest.count(),
  ]);

  console.log('✅ Startup Hub seeding completed!');
  console.log({
    createdProjects,
    upsertedAvailability,
    createdRequests,
    totals: {
      startupProjects: totalProjects,
      startupRoles: totalRoles,
      openTeammates: totalAvail,
      membershipRequests: totalReqs,
    },
  });
}

main()
  .catch((err) => {
    console.error('❌ Startup Hub seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
