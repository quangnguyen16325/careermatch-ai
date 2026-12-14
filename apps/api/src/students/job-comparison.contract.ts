import type { MatchResult } from '../cvs/cv-analysis-client.js';
import type { RecommendationProfileStatus } from './job-recommendations.contract.js';

export interface ComparedJobItem {
  id: string;
  title: string;
  description: string;
  location: string | null;
  workMode: string | null;
  employmentType: string | null;
  salary: string | null;
  experienceLevel: string | null;
  requirements: string | null;
  benefits: string | null;
  publishedAt: string | null;
  company: {
    id: string;
    name: string;
    location: string | null;
    industry: string | null;
    logoUrl: string | null;
    verificationStatus: string;
  };
  category: { id: string; name: string } | null;
  skills: { skill: { id: string; name: string }; required: boolean }[];
  match: MatchResult | null;
  isSaved: boolean;
}

export interface JobComparisonResponse {
  jobs: ComparedJobItem[];
  profileStatus: RecommendationProfileStatus;
  hasCareerGoal: boolean;
}
