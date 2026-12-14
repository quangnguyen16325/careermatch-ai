import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export const MAX_COMPARE_JOBS = 3;
const COMPARE_STORAGE_KEY = "careermatch:student:compare-jobs";

export type CompareJobSummary = {
  id: string;
  title: string;
  companyName: string;
};

type JobCompareContextValue = {
  selectedJobs: CompareJobSummary[];
  isSelected: (jobId: string) => boolean;
  canAddMore: boolean;
  toggleJob: (job: CompareJobSummary) => void;
  removeJob: (jobId: string) => void;
  clearJobs: () => void;
};

const JobCompareContext = createContext<JobCompareContextValue | null>(null);

function readStoredJobs(): CompareJobSummary[] {
  try {
    const raw = window.sessionStorage.getItem(COMPARE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid: CompareJobSummary[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      if (
        item &&
        typeof item === "object" &&
        typeof (item as CompareJobSummary).id === "string" &&
        typeof (item as CompareJobSummary).title === "string" &&
        typeof (item as CompareJobSummary).companyName === "string" &&
        !seen.has((item as CompareJobSummary).id)
      ) {
        seen.add((item as CompareJobSummary).id);
        valid.push({
          id: (item as CompareJobSummary).id,
          title: (item as CompareJobSummary).title,
          companyName: (item as CompareJobSummary).companyName,
        });
        if (valid.length >= MAX_COMPARE_JOBS) break;
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function JobCompareProvider({ children }: { children: ReactNode }) {
  const [selectedJobs, setSelectedJobs] = useState<CompareJobSummary[]>(() =>
    readStoredJobs(),
  );

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        COMPARE_STORAGE_KEY,
        JSON.stringify(selectedJobs),
      );
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [selectedJobs]);

  const isSelected = useCallback(
    (jobId: string) => selectedJobs.some((job) => job.id === jobId),
    [selectedJobs],
  );

  const toggleJob = useCallback((job: CompareJobSummary) => {
    setSelectedJobs((current) => {
      if (current.some((item) => item.id === job.id)) {
        return current.filter((item) => item.id !== job.id);
      }
      if (current.length >= MAX_COMPARE_JOBS) {
        return current;
      }
      return [...current, job];
    });
  }, []);

  const removeJob = useCallback((jobId: string) => {
    setSelectedJobs((current) => current.filter((item) => item.id !== jobId));
  }, []);

  const clearJobs = useCallback(() => {
    setSelectedJobs([]);
  }, []);

  const value = useMemo<JobCompareContextValue>(
    () => ({
      selectedJobs,
      isSelected,
      canAddMore: selectedJobs.length < MAX_COMPARE_JOBS,
      toggleJob,
      removeJob,
      clearJobs,
    }),
    [selectedJobs, isSelected, toggleJob, removeJob, clearJobs],
  );

  return (
    <JobCompareContext.Provider value={value}>
      {children}
    </JobCompareContext.Provider>
  );
}

export function useJobCompare(): JobCompareContextValue | null {
  return useContext(JobCompareContext);
}
