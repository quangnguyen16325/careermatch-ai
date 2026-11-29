import type { MatchResult } from '../cvs/cv-analysis-client.js';

export type RecommendationProfileStatus =
  'PROFILE_MISSING' | 'SKILLS_MISSING' | 'READY';

export type RecommendationJob = {
  id: string;
  title: string;
  description: string;
  location: string | null;
  workMode: string | null;
  publishedAt: string | null;
  company: {
    id?: string;
    name: string;
    location: string | null;
    industry?: string | null;
    logoUrl?: string | null;
    verificationStatus?: string;
  };
  category: { id: string; name: string } | null;
  skills: { skill: { id: string; name: string }; required: boolean }[];
};

export type RankedJobRecommendation = RecommendationJob & {
  rank: number;
  match: MatchResult;
};

export type JobRecommendationsPage = {
  data: RankedJobRecommendation[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
  profileStatus: RecommendationProfileStatus;
};
