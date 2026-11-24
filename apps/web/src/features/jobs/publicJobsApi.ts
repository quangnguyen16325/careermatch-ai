import { API_BASE_URL } from "../../shared/api/apiConfig";
export type PublicJob = {
  id: string;
  title: string;
  description: string;
  location: string | null;
  workMode: string;
  employmentType: string;
  experienceLevel: string | null;
  company: {
    name: string;
    location: string | null;
    description?: string | null;
  };
  skills: { skill: { id: string; name: string }; isRequired: boolean }[];
};
export type JobPage = {
  data: PublicJob[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};
export async function publicJobsRequest<T>(
  path: string,
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<T> {
  let response: Response;
  try {
    response = await fetcher(`${API_BASE_URL}/jobs${path}`, {
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(
      "Jobs could not be loaded. Check your connection and try again.",
    );
  }
  if (!response.ok)
    throw new Error(
      response.status === 404
        ? "This job is no longer available."
        : "Jobs could not be loaded. Check your connection and try again.",
    );
  return response.json() as Promise<T>;
}
