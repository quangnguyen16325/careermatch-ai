import { API_BASE_URL } from "../../shared/api/apiConfig";
export type PublicJob = {
  id: string;
  title: string;
  description: string;
  location: string | null;
  workMode: string;
  employmentType?: string | null;
  salary?: string | null;
  requirements?: string | null;
  benefits?: string | null;
  publishedAt?: string | null;
  experienceLevel: string | null;
  company: {
    id?: string;
    name: string;
    tagline?: string | null;
    location: string | null;
    description?: string | null;
    industry?: string | null;
    companySize?: string | null;
    foundedYear?: number | null;
    website?: string | null;
    logoUrl?: string | null;
    verificationStatus?: string;
  };
  category?: { id: string; name: string } | null;
  skills: { skill: { id: string; name: string }; required: boolean }[];
};

export type PublicJobCategory = { id: string; name: string };
export type PublicJobSkill = { id: string; name: string };
export type PublicJobFilters = {
  categories: PublicJobCategory[];
  skills: PublicJobSkill[];
};

export type JobPage = {
  data: PublicJob[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};

async function publicRequest<T>(
  path: string,
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<T> {
  const isJobRequest =
    path === "/jobs" || path.startsWith("/jobs?") || path.startsWith("/jobs/");
  let response: Response;
  try {
    response = await fetcher(`${API_BASE_URL}${path}`, {
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(
      isJobRequest
        ? "Jobs could not be loaded. Check your connection and try again."
        : "Job filters could not be loaded. Check your connection and try again.",
    );
  }
  if (!response.ok)
    throw new Error(
      response.status === 404 && path.startsWith("/jobs/")
        ? "This job is no longer available."
        : isJobRequest
          ? "Jobs could not be loaded. Check your connection and try again."
          : "Job filters could not be loaded. Check your connection and try again.",
    );
  return response.json() as Promise<T>;
}

export async function publicJobsRequest<T>(
  path: string,
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<T> {
  const endpoint = `/jobs${path}`;
  return publicRequest<T>(endpoint, signal, fetcher);
}

export async function publicJobFiltersRequest(
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<PublicJobFilters> {
  const [categories, skills] = await Promise.all([
    publicRequest<PublicJobCategory[]>("/categories", signal, fetcher),
    publicRequest<PublicJobSkill[]>("/skills?limit=100", signal, fetcher),
  ]);
  return { categories, skills };
}
