import { API_BASE_URL } from "../../shared/api/apiConfig";
import type { CompanySocialLinks } from "../employer/companyApi";

export type PublicCompanyJob = {
  id: string;
  title: string;
  description: string;
  location: string | null;
  workMode: string | null;
  employmentType?: string | null;
  experienceLevel?: string | null;
  publishedAt: string | null;
  category?: { id: string; name: string } | null;
  skills: { required: boolean; skill: { id: string; name: string } }[];
};

export type PublicCompanyProfile = {
  id: string;
  name: string;
  tagline?: string | null;
  description: string | null;
  website: string | null;
  location: string | null;
  address?: string | null;
  industry?: string | null;
  companySize?: string | null;
  foundedYear?: number | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  benefits?: string[];
  techStack?: string[];
  socialLinks?: CompanySocialLinks;
  logoUrl?: string | null;
  coverUrl?: string | null;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  verifiedAt?: string | null;
  createdAt: string;
  jobs?: PublicCompanyJob[];
  openJobsCount?: number;
};

export function companyProfileUrl(
  companyId: string,
  student = false,
): string {
  const params = new URLSearchParams();
  if (student) params.set("section", "jobs");
  params.set("companyId", companyId);
  return `${student ? "/student" : "/jobs"}?${params.toString()}`;
}

export async function getPublicCompanyProfile(
  companyId: string,
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<PublicCompanyProfile> {
  let response: Response;
  try {
    response = await fetcher(
      `${API_BASE_URL}/companies/${encodeURIComponent(companyId)}`,
      { cache: "no-store", signal },
    );
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(
      "Could not load company profile. Check your connection and try again.",
    );
  }

  if (!response.ok) {
    throw new Error(
      response.status === 404
        ? "This company profile is not available."
        : "Could not load company profile. Please try again.",
    );
  }

  return response.json() as Promise<PublicCompanyProfile>;
}
