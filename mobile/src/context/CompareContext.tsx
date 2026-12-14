import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

export const MAX_COMPARE_JOBS = 3;

export interface CompareJobItem {
  id: string;
  title: string;
  companyName: string;
}

export function toggleCompareSelection(
  current: CompareJobItem[],
  job: CompareJobItem,
): CompareJobItem[] {
  if (current.some((item) => item.id === job.id)) {
    return current.filter((item) => item.id !== job.id);
  }
  if (current.length >= MAX_COMPARE_JOBS) {
    return current;
  }
  return [...current, job];
}

interface CompareContextValue {
  selectedJobs: CompareJobItem[];
  isSelected: (jobId: string) => boolean;
  canAddMore: boolean;
  toggleJob: (job: CompareJobItem) => void;
  removeJob: (jobId: string) => void;
  clearJobs: () => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [selectedJobs, setSelectedJobs] = useState<CompareJobItem[]>([]);

  const isSelected = useCallback(
    (jobId: string) => selectedJobs.some((item) => item.id === jobId),
    [selectedJobs],
  );

  const toggleJob = useCallback((job: CompareJobItem) => {
    setSelectedJobs((prev) => toggleCompareSelection(prev, job));
  }, []);

  const removeJob = useCallback((jobId: string) => {
    setSelectedJobs((prev) => prev.filter((item) => item.id !== jobId));
  }, []);

  const clearJobs = useCallback(() => {
    setSelectedJobs([]);
  }, []);

  const value = useMemo<CompareContextValue>(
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
    <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
  );
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error("useCompare must be used inside CompareProvider");
  return ctx;
}
