import { createContext, useContext } from "react";
import type {
  ApplyForJobOptions,
  StudentApplication,
} from "./studentApplicationApi";

export type LoadState = "loading" | "ready" | "error";
export type ApplicationFeedback = {
  kind: "success" | "error";
  message: string;
};

export type StudentApplicationsContextValue = {
  applications: StudentApplication[];
  applicationsByJobId: ReadonlyMap<string, StudentApplication>;
  loadState: LoadState;
  loadError: string;
  pendingJobIds: ReadonlySet<string>;
  uncertainJobIds: ReadonlySet<string>;
  closedJobIds: ReadonlySet<string>;
  feedbackByJobId: ReadonlyMap<string, ApplicationFeedback>;
  refreshApplications: () => Promise<StudentApplication[] | null>;
  apply: (jobId: string, options?: ApplyForJobOptions) => Promise<void>;
  withdraw: (jobId: string) => Promise<void>;
};

export const StudentApplicationsContext =
  createContext<StudentApplicationsContextValue | null>(null);

export function useStudentApplications() {
  const context = useContext(StudentApplicationsContext);
  if (!context)
    throw new Error(
      "useStudentApplications must be used within StudentApplicationsProvider.",
    );
  return context;
}
