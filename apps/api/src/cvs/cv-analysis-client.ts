import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
export class AnalysisFailure extends Error {
  constructor(
    readonly code: string,
    readonly status?: number,
  ) {
    super(code);
  }
}
const allowedErrors = new Set([
  'AI_TIMEOUT',
  'AI_UNAVAILABLE',
  'AI_INVALID_RESPONSE',
  'AI_CONFIGURATION_ERROR',
  'AI_CONSENT_REQUIRED',
  'AI_RATE_LIMITED',
  'AI_BUSY',
  'AI_INVALID_REQUEST',
  'CV_TEXT_UNREADABLE',
  'CV_TEXT_TOO_LONG',
  'CV_DOCUMENT_LIMIT_EXCEEDED',
  'CV_PARSE_TIMEOUT',
  'UNSUPPORTED_CV_TYPE',
  'FILE_TOO_LARGE',
]);
const bad = (): never => {
  throw new AnalysisFailure('AI_INVALID_RESPONSE');
};
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return bad();
  return value as Record<string, unknown>;
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
export interface AnalysisResult {
  provider: string;
  model: string;
  modelVersion: string;
  promptVersion: string | null;
  skills: { name: string; confidence: number; evidence: string }[];
  education: string[];
  projects: string[];
  experience: string[];
  certificates: string[];
  careerGoal: string | null;
}

export interface MatchRequest {
  studentId: string;
  jobId: string;
  studentSkills: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  studentExperience?: string;
  jobDescription?: string;
  includeSemantic?: boolean;
}

export interface MatchResult {
  calculationStatus: 'COMPLETED' | 'UNAVAILABLE';
  requirementsSource: 'STRUCTURED' | 'DESCRIPTION_INFERRED' | 'NONE';
  errorCode: string | null;
  score: number | null;
  skillScore: number | null;
  semanticScore: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  explanation: string;
  engineVersion: string;
  advisoryOnly: true;
}

export interface CvReviewRequest {
  skills: string[];
  education: string[];
  experience: string[];
  projects: string[];
  certificates: string[];
  careerGoal: string | null;
  locale?: 'vi' | 'en';
  consentToExternalProcessing: boolean;
  correlationId?: string;
}

export interface CvReviewResult {
  readinessScore: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  recommendedRoles: string[];
  provider: string;
  model: string;
  advisoryOnly: true;
}

export interface JobFitAdviceRequest {
  studentSkills: string[];
  studentHeadline: string | null;
  studentCareerGoal: string | null;
  studentExperienceSummary: string | null;
  jobTitle: string;
  jobDescription: string;
  requiredSkills: string[];
  preferredSkills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  matchScore: number;
  locale?: 'vi' | 'en';
  consentToExternalProcessing: boolean;
  correlationId?: string;
}

export interface JobFitAdviceResult {
  summary: string;
  strengths: string[];
  gaps: string[];
  actionPlan: string[];
  provider: string;
  model: string;
  advisoryOnly: true;
}

export interface ImprovementSourceProject {
  sourceId: string;
  source: 'PROFILE' | 'SUBMITTED_CV';
  title: string;
  description: string;
  technologies: string[];
}

export interface ImprovementGenerationRequest {
  student: {
    fullName: string;
    headline: string | null;
    careerGoal: string | null;
    confirmedSkills: string[];
    education: string[];
    experience: string[];
    projects: ImprovementSourceProject[];
    certificates: string[];
  };
  submittedCv: {
    skills: string[];
    education: string[];
    experience: string[];
    projects: string[];
    certificates: string[];
    careerGoal: string | null;
  };
  job: {
    title: string;
    companyName: string | null;
    description: string;
    requiredSkills: string[];
    preferredSkills: string[];
  };
  rejectionFeedback: string | null;
  locale: 'vi' | 'en';
  consentToExternalProcessing: boolean;
  correlationId: string;
}

export interface CvImprovementGenerationResult {
  professionalSummary: string;
  projectOrder: string[];
  projectRewrites: { sourceId: string; description: string }[];
  featuredSkills: string[];
  missingInformation: string[];
  provider: string;
  model: string;
  advisoryOnly: true;
}

export interface StarImprovementGenerationResult {
  examples: {
    sourceId: string;
    situation: string;
    task: string;
    action: string;
    result: string;
    missingInformation: string[];
  }[];
  missingInformation: string[];
  provider: string;
  model: string;
  advisoryOnly: true;
}

export interface CoverLetterGenerationResult {
  content: string;
  missingInformation: string[];
  provider: string;
  model: string;
  advisoryOnly: true;
}

export interface ComparableJobPayload {
  jobId: string;
  title: string;
  companyName: string;
  location: string | null;
  workMode: string | null;
  employmentType: string | null;
  salary: string | null;
  experienceLevel: string | null;
  description: string;
  requirements: string | null;
  benefits: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  matchScore: number | null;
}

export interface JobComparisonRequest {
  studentSkills: string[];
  studentHeadline: string | null;
  studentCareerGoal: string | null;
  studentExperienceSummary: string | null;
  jobs: ComparableJobPayload[];
  locale?: 'vi' | 'en';
  consentToExternalProcessing: boolean;
  correlationId?: string;
}

export interface JobComparisonRankItem {
  jobId: string;
  rank: number;
  reason: string;
}

export interface JobComparisonItemAnalysis {
  jobId: string;
  pros: string[];
  cons: string[];
  careerGoalAlignment: string;
}

export interface JobComparisonResult {
  summary: string;
  recommendedOrder: JobComparisonRankItem[];
  jobAnalyses: JobComparisonItemAnalysis[];
  decisionTip: string;
  provider: string;
  model: string;
  advisoryOnly: true;
}

export interface StartupTeammateFitRequest {
  projectTitle: string;
  projectStage: string;
  projectDomain: string;
  projectDescription: string;
  roleTitle: string;
  roleDescription: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  candidateHeadline: string | null;
  candidateCareerGoal: string | null;
  candidateSkills: string[];
  candidateExperienceSummary: string | null;
  cvExtractedSkills: string[];
  cvProjects: string[];
  cvExperience: string[];
  matchScore: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  locale?: 'vi' | 'en';
  consentToExternalProcessing: boolean;
  correlationId?: string;
}

export interface StartupTeammateFitResult {
  summary: string;
  teamValueAdd: string[];
  risksAndGaps: string[];
  interviewQuestions: string[];
  provider: string;
  model: string;
  advisoryOnly: true;
}

@Injectable()
export class CvAnalysisClient {
  private readonly logger = new Logger(CvAnalysisClient.name);
  private readonly base: string;
  constructor(config: ConfigService) {
    const url = new URL(
      config.get<string>('AI_SERVICE_URL', 'http://localhost:8001'),
    );
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !['ai', 'localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== '/'
    )
      throw new Error('Invalid AI service origin');
    this.base = url.origin;
  }
  private async call(
    path: string,
    body: BodyInit,
    type: string,
    limit: number,
    deadline: number,
    parentSignal?: AbortSignal,
  ) {
    const signal = parentSignal
      ? AbortSignal.any([parentSignal, AbortSignal.timeout(deadline)])
      : AbortSignal.timeout(deadline);
    try {
      const response = await fetch(this.base + path, {
        method: 'POST',
        body,
        headers: { 'Content-Type': type },
        redirect: 'error',
        signal,
      });
      if (!response.body) bad();
      const reader = response.body!.getReader();
      const chunks: Uint8Array[] = [];
      let length = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          length += value.length;
          if (length > limit) bad();
          chunks.push(value);
        }
      } finally {
        await reader.cancel().catch(() => {});
      }
      let payload: unknown;
      try {
        payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        return bad();
      }
      const data = object(payload);
      if (!response.ok)
        throw new AnalysisFailure(
          typeof data.error_code === 'string' &&
            allowedErrors.has(data.error_code)
            ? data.error_code
            : 'AI_UNAVAILABLE',
          response.status,
        );
      return data;
    } catch (error) {
      if (error instanceof AnalysisFailure) {
        this.logger.warn(
          `AI request ${path} failed: ${error.code}${error.status ? ` (HTTP ${error.status})` : ''}`,
        );
        throw error;
      }
      const code =
        signal.aborted || (error as Error).name === 'TimeoutError'
          ? 'AI_TIMEOUT'
          : 'AI_UNAVAILABLE';
      this.logger.warn(
        `AI request ${path} failed: ${code} (${error instanceof Error ? error.name : 'unknown error'})`,
      );
      throw new AnalysisFailure(code);
    }
  }
  async extract(bytes: Buffer, mimeType: string) {
    const data = await this.call(
      '/v1/documents/extract',
      new Uint8Array(bytes),
      mimeType,
      512 * 1024,
      25000,
    );
    if (
      typeof data.text !== 'string' ||
      !data.text.trim() ||
      data.text.length > 100000 ||
      typeof data.parser_version !== 'string' ||
      !/^[A-Za-z0-9._-]{1,120}$/.test(data.parser_version)
    )
      bad();
    return {
      text: data.text as string,
      parserVersion: data.parser_version as string,
    };
  }
  async analyze(
    text: string,
    correlationId: string,
    provider: string,
    model: string,
    consent = false,
  ): Promise<AnalysisResult> {
    const data = await this.call(
      '/v1/cv/analyze',
      JSON.stringify({
        text,
        correlation_id: correlationId,
        expected_provider: provider,
        expected_model: model,
        consent_to_external_processing: consent,
      }),
      'application/json',
      256 * 1024,
      50000,
    );
    if (
      data.provider !== provider ||
      data.model !== model ||
      typeof data.model_version !== 'string' ||
      (provider === 'groq'
        ? data.model_version !== model
        : !/^[A-Za-z0-9._:-]{1,120}$/.test(data.model_version)) ||
      data.correlation_id !== correlationId ||
      data.error_code != null
    )
      bad();
    if (
      provider !== 'mock' &&
      (typeof data.prompt_version !== 'string' ||
        !/^[A-Za-z0-9._-]{1,120}$/.test(data.prompt_version))
    )
      bad();
    if (!Array.isArray(data.skills) || data.skills.length > 100) bad();
    const names = new Set<string>();
    const normalize = (value: string) =>
      value.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
    const source = normalize(text);
    const skills = (data.skills as unknown[]).map((value) => {
      const item = object(value);
      if (
        typeof item.name !== 'string' ||
        !item.name.trim() ||
        item.name.length > 120 ||
        typeof item.confidence !== 'number' ||
        !Number.isFinite(item.confidence) ||
        item.confidence < 0 ||
        item.confidence > 1 ||
        typeof item.evidence !== 'string' ||
        !item.evidence.trim() ||
        item.evidence.length > 1000
      )
        return bad();
      const name = normalize(item.name);
      if (names.has(name) || !source.includes(normalize(item.evidence)))
        return bad();
      names.add(name);
      return { name, confidence: item.confidence, evidence: item.evidence };
    });
    const section = (key: string) => {
      const list = data[key];
      if (
        !Array.isArray(list) ||
        list.length > 20 ||
        !list.every(
          (value) =>
            typeof value === 'string' &&
            value.length > 0 &&
            value.length <= 2000,
        )
      )
        return bad();
      return list as string[];
    };
    if (
      data.career_goal != null &&
      (typeof data.career_goal !== 'string' || data.career_goal.length > 2000)
    )
      bad();
    return {
      provider,
      model,
      modelVersion: data.model_version as string,
      promptVersion:
        provider !== 'mock' ? (data.prompt_version as string) : null,
      skills,
      education: section('education'),
      experience: section('experience'),
      projects: section('projects'),
      certificates: section('certificates'),
      careerGoal: (data.career_goal as string | null) ?? null,
    };
  }

  async calculateMatch(
    request: MatchRequest,
    signal?: AbortSignal,
  ): Promise<MatchResult> {
    const body: Record<string, unknown> = {
      student_id: request.studentId,
      job_id: request.jobId,
      student_skills: request.studentSkills,
      required_skills: request.requiredSkills,
      preferred_skills: request.preferredSkills,
      include_semantic: request.includeSemantic === true,
    };
    if (request.jobDescription) body.job_description = request.jobDescription;
    if (request.includeSemantic) {
      if (request.studentExperience)
        body.student_experience = request.studentExperience;
    }
    const data = await this.call(
      '/v1/matches/calculate',
      JSON.stringify(body),
      'application/json',
      32 * 1024,
      10000,
      signal,
    );
    const calculationStatus = data.calculation_status;
    const requirementsSource = data.requirements_source;
    const errorCode = data.error_code;
    const score = data.score;
    const skillScore = data.skill_score;
    const semanticScore = data.semantic_score;
    const matchedSkills = data.matched_skills;
    const missingSkills = data.missing_skills;
    const explanation = data.explanation;
    const engineVersion = data.engine_version;

    const scoreIsValid =
      typeof score === 'number' &&
      Number.isFinite(score) &&
      score >= 0 &&
      score <= 100;
    const skillScoreIsValid =
      typeof skillScore === 'number' &&
      Number.isFinite(skillScore) &&
      skillScore >= 0 &&
      skillScore <= 100;
    const completed =
      calculationStatus === 'COMPLETED' &&
      (requirementsSource === 'STRUCTURED' ||
        requirementsSource === 'DESCRIPTION_INFERRED') &&
      errorCode == null &&
      scoreIsValid &&
      skillScoreIsValid;
    const unavailable =
      calculationStatus === 'UNAVAILABLE' &&
      requirementsSource === 'NONE' &&
      errorCode === 'JOB_REQUIREMENTS_MISSING' &&
      score === null &&
      skillScore === null &&
      semanticScore === null &&
      Array.isArray(matchedSkills) &&
      matchedSkills.length === 0 &&
      Array.isArray(missingSkills) &&
      missingSkills.length === 0;
    if (
      (!completed && !unavailable) ||
      (semanticScore !== null &&
        (typeof semanticScore !== 'number' ||
          !Number.isFinite(semanticScore) ||
          semanticScore < 0 ||
          semanticScore > 100)) ||
      !this.isSkillList(matchedSkills) ||
      !this.isSkillList(missingSkills) ||
      typeof explanation !== 'string' ||
      explanation.trim().length === 0 ||
      explanation.length > 2000 ||
      typeof engineVersion !== 'string' ||
      !/^[A-Za-z0-9._:-]{1,120}$/.test(engineVersion) ||
      data.advisory_only !== true
    ) {
      bad();
    }

    const matched = new Set(
      (matchedSkills as string[]).map((skill) => skill.toLocaleLowerCase()),
    );
    if (
      (missingSkills as string[]).some((skill) =>
        matched.has(skill.toLocaleLowerCase()),
      )
    ) {
      bad();
    }

    return {
      calculationStatus: calculationStatus as MatchResult['calculationStatus'],
      requirementsSource:
        requirementsSource as MatchResult['requirementsSource'],
      errorCode: (errorCode as string | null) ?? null,
      score: score as number | null,
      skillScore: skillScore as number | null,
      semanticScore: semanticScore as number | null,
      matchedSkills: matchedSkills as string[],
      missingSkills: missingSkills as string[],
      explanation: explanation as string,
      engineVersion: engineVersion as string,
      advisoryOnly: true,
    };
  }

  async reviewCv(request: CvReviewRequest): Promise<CvReviewResult> {
    const data = await this.call(
      '/v1/advisor/cv-review',
      JSON.stringify({
        skills: request.skills,
        education: request.education,
        experience: request.experience,
        projects: request.projects,
        certificates: request.certificates,
        career_goal: request.careerGoal,
        locale: request.locale ?? 'en',
        consent_to_external_processing: request.consentToExternalProcessing,
        ...(request.correlationId
          ? { correlation_id: request.correlationId }
          : {}),
      }),
      'application/json',
      64 * 1024,
      35000,
    );
    const readinessScore = data.readiness_score;
    if (
      typeof readinessScore !== 'number' ||
      !Number.isFinite(readinessScore) ||
      readinessScore < 0 ||
      readinessScore > 100 ||
      typeof data.summary !== 'string' ||
      !data.summary.trim() ||
      !this.isTextList(data.strengths, 5) ||
      !this.isTextList(data.improvements, 5) ||
      !this.isTextList(data.recommended_roles, 4) ||
      typeof data.provider !== 'string' ||
      typeof data.model !== 'string' ||
      data.advisory_only !== true
    ) {
      bad();
    }
    return {
      readinessScore: Math.round(readinessScore as number),
      summary: data.summary as string,
      strengths: data.strengths as string[],
      improvements: data.improvements as string[],
      recommendedRoles: data.recommended_roles as string[],
      provider: data.provider as string,
      model: data.model as string,
      advisoryOnly: true,
    };
  }

  async adviseJobFit(
    request: JobFitAdviceRequest,
  ): Promise<JobFitAdviceResult> {
    const data = await this.call(
      '/v1/advisor/job-fit',
      JSON.stringify({
        student_skills: request.studentSkills,
        student_headline: request.studentHeadline,
        student_career_goal: request.studentCareerGoal,
        student_experience_summary: request.studentExperienceSummary,
        job_title: request.jobTitle,
        job_description: request.jobDescription,
        required_skills: request.requiredSkills,
        preferred_skills: request.preferredSkills,
        matched_skills: request.matchedSkills,
        missing_skills: request.missingSkills,
        match_score: request.matchScore,
        locale: request.locale ?? 'en',
        consent_to_external_processing: request.consentToExternalProcessing,
        ...(request.correlationId
          ? { correlation_id: request.correlationId }
          : {}),
      }),
      'application/json',
      64 * 1024,
      35000,
    );
    if (
      typeof data.summary !== 'string' ||
      !data.summary.trim() ||
      !this.isTextList(data.strengths, 4) ||
      !this.isTextList(data.gaps, 4) ||
      !this.isTextList(data.action_plan, 5) ||
      typeof data.provider !== 'string' ||
      typeof data.model !== 'string' ||
      data.advisory_only !== true
    ) {
      bad();
    }
    return {
      summary: data.summary as string,
      strengths: data.strengths as string[],
      gaps: data.gaps as string[],
      actionPlan: data.action_plan as string[],
      provider: data.provider as string,
      model: data.model as string,
      advisoryOnly: true,
    };
  }

  async generateCvImprovement(
    request: ImprovementGenerationRequest,
  ): Promise<CvImprovementGenerationResult> {
    const data = await this.generateImprovementPayload(
      '/v1/advisor/improvement/cv-preview',
      request,
    );
    const projectIds = new Set(
      request.student.projects.map(({ sourceId }) => sourceId),
    );
    const projectOrder = data.project_order;
    const rewrites = data.project_rewrites;
    const sourceSkills = new Set(
      [...request.student.confirmedSkills, ...request.submittedCv.skills].map(
        (skill) => skill.toLocaleLowerCase(),
      ),
    );
    if (
      typeof data.professional_summary !== 'string' ||
      !data.professional_summary.trim() ||
      data.professional_summary.length > 1200 ||
      !Array.isArray(projectOrder) ||
      projectOrder.length > 40 ||
      !projectOrder.every(
        (id) => typeof id === 'string' && projectIds.has(id),
      ) ||
      new Set(projectOrder).size !== projectOrder.length ||
      !Array.isArray(rewrites) ||
      rewrites.length > 40 ||
      !rewrites.every(
        (rewrite) =>
          isRecord(rewrite) &&
          typeof rewrite.source_id === 'string' &&
          projectIds.has(rewrite.source_id) &&
          typeof rewrite.description === 'string' &&
          rewrite.description.trim().length > 0 &&
          rewrite.description.length <= 400,
      ) ||
      new Set(
        (rewrites as Record<string, unknown>[]).map(
          (rewrite) => rewrite.source_id,
        ),
      ).size !== rewrites.length ||
      !this.isTextList(data.featured_skills, 20) ||
      !(data.featured_skills as string[]).every((skill) =>
        sourceSkills.has(skill.toLocaleLowerCase()),
      ) ||
      !this.isTextList(data.missing_information, 8) ||
      typeof data.provider !== 'string' ||
      typeof data.model !== 'string' ||
      data.advisory_only !== true
    ) {
      bad();
    }
    return {
      professionalSummary: data.professional_summary as string,
      projectOrder: projectOrder as string[],
      projectRewrites: (rewrites as Record<string, unknown>[]).map(
        (rewrite) => ({
          sourceId: rewrite.source_id as string,
          description: rewrite.description as string,
        }),
      ),
      featuredSkills: data.featured_skills as string[],
      missingInformation: data.missing_information as string[],
      provider: data.provider as string,
      model: data.model as string,
      advisoryOnly: true,
    };
  }

  async generateStarExamples(
    request: ImprovementGenerationRequest,
  ): Promise<StarImprovementGenerationResult> {
    const data = await this.generateImprovementPayload(
      '/v1/advisor/improvement/star-examples',
      request,
    );
    const projectIds = new Set(
      request.student.projects.map(({ sourceId }) => sourceId),
    );
    const examples = data.examples;
    if (
      !Array.isArray(examples) ||
      examples.length > 3 ||
      !examples.every(
        (example) =>
          isRecord(example) &&
          typeof example.source_id === 'string' &&
          projectIds.has(example.source_id) &&
          ['situation', 'task', 'action', 'result'].every(
            (key) =>
              typeof example[key] === 'string' &&
              (example[key] as string).trim().length > 0 &&
              (example[key] as string).length <= 400,
          ) &&
          this.isTextList(example.missing_information, 5),
      ) ||
      new Set(
        (examples as Record<string, unknown>[]).map(
          (example) => example.source_id,
        ),
      ).size !== examples.length ||
      !this.isTextList(data.missing_information, 8) ||
      typeof data.provider !== 'string' ||
      typeof data.model !== 'string' ||
      data.advisory_only !== true
    ) {
      bad();
    }
    return {
      examples: (examples as Record<string, unknown>[]).map((example) => ({
        sourceId: example.source_id as string,
        situation: example.situation as string,
        task: example.task as string,
        action: example.action as string,
        result: example.result as string,
        missingInformation: example.missing_information as string[],
      })),
      missingInformation: data.missing_information as string[],
      provider: data.provider as string,
      model: data.model as string,
      advisoryOnly: true,
    };
  }

  async generateCoverLetter(
    request: ImprovementGenerationRequest,
  ): Promise<CoverLetterGenerationResult> {
    const data = await this.generateImprovementPayload(
      '/v1/advisor/improvement/cover-letter',
      request,
    );
    if (
      typeof data.content !== 'string' ||
      !data.content.trim() ||
      data.content.length > 5000 ||
      !this.isTextList(data.missing_information, 8) ||
      typeof data.provider !== 'string' ||
      typeof data.model !== 'string' ||
      data.advisory_only !== true
    ) {
      bad();
    }
    return {
      content: data.content as string,
      missingInformation: data.missing_information as string[],
      provider: data.provider as string,
      model: data.model as string,
      advisoryOnly: true,
    };
  }

  async compareJobs(request: JobComparisonRequest): Promise<JobComparisonResult> {
    const data = await this.call(
      '/v1/advisor/compare-jobs',
      JSON.stringify({
        student_skills: request.studentSkills,
        student_headline: request.studentHeadline,
        student_career_goal: request.studentCareerGoal,
        student_experience_summary: request.studentExperienceSummary,
        jobs: request.jobs.map((job) => ({
          job_id: job.jobId,
          title: job.title,
          company_name: job.companyName,
          location: job.location,
          work_mode: job.workMode,
          employment_type: job.employmentType,
          salary: job.salary,
          experience_level: job.experienceLevel,
          description: job.description,
          requirements: job.requirements,
          benefits: job.benefits,
          required_skills: job.requiredSkills,
          preferred_skills: job.preferredSkills,
          matched_skills: job.matchedSkills,
          missing_skills: job.missingSkills,
          match_score: job.matchScore,
        })),
        locale: request.locale ?? 'en',
        consent_to_external_processing: request.consentToExternalProcessing,
        ...(request.correlationId ? { correlation_id: request.correlationId } : {}),
      }),
      'application/json',
      64 * 1024,
      35000,
    );

    const expectedIds = new Set(request.jobs.map((job) => job.jobId));
    const rawOrder = data.recommended_order;
    const rawAnalyses = data.job_analyses;

    if (
      typeof data.summary !== 'string' ||
      !data.summary.trim() ||
      typeof data.decision_tip !== 'string' ||
      !data.decision_tip.trim() ||
      typeof data.provider !== 'string' ||
      typeof data.model !== 'string' ||
      data.advisory_only !== true ||
      !Array.isArray(rawOrder) ||
      rawOrder.length !== request.jobs.length ||
      !Array.isArray(rawAnalyses) ||
      rawAnalyses.length !== request.jobs.length
    ) {
      bad();
    }

    const recommendedOrder: JobComparisonRankItem[] = (rawOrder as unknown[]).map(
      (entry) => {
        const item = object(entry);
        if (
          typeof item.job_id !== 'string' ||
          !expectedIds.has(item.job_id) ||
          typeof item.rank !== 'number' ||
          !Number.isInteger(item.rank) ||
          item.rank < 1 ||
          item.rank > request.jobs.length ||
          typeof item.reason !== 'string' ||
          !item.reason.trim()
        ) {
          bad();
        }
        return {
          jobId: item.job_id as string,
          rank: item.rank as number,
          reason: item.reason as string,
        };
      },
    );

    const jobAnalyses: JobComparisonItemAnalysis[] = (
      rawAnalyses as unknown[]
    ).map((entry) => {
      const item = object(entry);
      if (
        typeof item.job_id !== 'string' ||
        !expectedIds.has(item.job_id) ||
        !this.isTextList(item.pros, 3) ||
        (item.pros as string[]).length === 0 ||
        !this.isTextList(item.cons, 3) ||
        (item.cons as string[]).length === 0 ||
        typeof item.career_goal_alignment !== 'string' ||
        !item.career_goal_alignment.trim()
      ) {
        bad();
      }
      return {
        jobId: item.job_id as string,
        pros: item.pros as string[],
        cons: item.cons as string[],
        careerGoalAlignment: item.career_goal_alignment as string,
      };
    });

    const uniqueOrderIds = new Set(recommendedOrder.map((item) => item.jobId));
    const uniqueRanks = new Set(recommendedOrder.map((item) => item.rank));
    const uniqueAnalysisIds = new Set(jobAnalyses.map((item) => item.jobId));
    if (
      uniqueOrderIds.size !== request.jobs.length ||
      uniqueRanks.size !== request.jobs.length ||
      uniqueAnalysisIds.size !== request.jobs.length
    ) {
      bad();
    }

    recommendedOrder.sort((a, b) => a.rank - b.rank);

    return {
      summary: data.summary as string,
      recommendedOrder,
      jobAnalyses,
      decisionTip: data.decision_tip as string,
      provider: data.provider as string,
      model: data.model as string,
      advisoryOnly: true,
    };
  }

  private async generateImprovementPayload(
    path: string,
    request: ImprovementGenerationRequest,
  ) {
    return this.call(
      path,
      JSON.stringify({
        student: {
          full_name: request.student.fullName,
          headline: request.student.headline,
          career_goal: request.student.careerGoal,
          confirmed_skills: request.student.confirmedSkills,
          education: request.student.education,
          experience: request.student.experience,
          projects: request.student.projects.map((project) => ({
            source_id: project.sourceId,
            source: project.source,
            title: project.title,
            description: project.description,
            technologies: project.technologies,
          })),
          certificates: request.student.certificates,
        },
        submitted_cv: {
          skills: request.submittedCv.skills,
          education: request.submittedCv.education,
          experience: request.submittedCv.experience,
          projects: request.submittedCv.projects,
          certificates: request.submittedCv.certificates,
          career_goal: request.submittedCv.careerGoal,
        },
        job: {
          title: request.job.title,
          company_name: request.job.companyName,
          description: request.job.description,
          required_skills: request.job.requiredSkills,
          preferred_skills: request.job.preferredSkills,
        },
        rejection_feedback: request.rejectionFeedback,
        locale: request.locale,
        consent_to_external_processing: request.consentToExternalProcessing,
        correlation_id: request.correlationId,
      }),
      'application/json',
      128 * 1024,
      50000,
    );
  }

  async adviseStartupFit(
    request: StartupTeammateFitRequest,
  ): Promise<StartupTeammateFitResult> {
    const data = await this.call(
      '/v1/advisor/startup-fit',
      JSON.stringify({
        project_title: request.projectTitle,
        project_stage: request.projectStage,
        project_domain: request.projectDomain,
        project_description: request.projectDescription,
        role_title: request.roleTitle,
        role_description: request.roleDescription,
        required_skills: request.requiredSkills,
        preferred_skills: request.preferredSkills,
        candidate_headline: request.candidateHeadline,
        candidate_career_goal: request.candidateCareerGoal,
        candidate_skills: request.candidateSkills,
        candidate_experience_summary: request.candidateExperienceSummary,
        cv_extracted_skills: request.cvExtractedSkills,
        cv_projects: request.cvProjects,
        cv_experience: request.cvExperience,
        match_score: request.matchScore,
        matched_skills: request.matchedSkills,
        missing_skills: request.missingSkills,
        locale: request.locale ?? 'en',
        consent_to_external_processing: request.consentToExternalProcessing,
        ...(request.correlationId
          ? { correlation_id: request.correlationId }
          : {}),
      }),
      'application/json',
      64 * 1024,
      35000,
    );

    if (
      typeof data.summary !== 'string' ||
      !data.summary.trim() ||
      !this.isTextList(data.team_value_add, 3) ||
      (data.team_value_add as string[]).length === 0 ||
      !this.isTextList(data.risks_and_gaps, 3) ||
      (data.risks_and_gaps as string[]).length === 0 ||
      !this.isTextList(data.interview_questions, 3) ||
      (data.interview_questions as string[]).length < 2 ||
      typeof data.provider !== 'string' ||
      typeof data.model !== 'string' ||
      data.advisory_only !== true
    ) {
      bad();
    }

    return {
      summary: data.summary as string,
      teamValueAdd: data.team_value_add as string[],
      risksAndGaps: data.risks_and_gaps as string[],
      interviewQuestions: data.interview_questions as string[],
      provider: data.provider as string,
      model: data.model as string,
      advisoryOnly: true,
    };
  }

  private isTextList(value: unknown, maxItems: number): value is string[] {
    return (
      Array.isArray(value) &&
      value.length <= maxItems &&
      value.every(
        (item) =>
          typeof item === 'string' &&
          item.trim().length > 0 &&
          item.length <= 500,
      )
    );
  }

  private isSkillList(value: unknown): value is string[] {
    return (
      Array.isArray(value) &&
      value.length <= 100 &&
      value.every(
        (skill) =>
          typeof skill === 'string' &&
          skill.trim().length > 0 &&
          skill.length <= 120,
      ) &&
      new Set(value.map((skill) => skill.toLocaleLowerCase())).size ===
        value.length
    );
  }
}
