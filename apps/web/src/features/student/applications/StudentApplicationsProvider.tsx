import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ApiError } from "../../../shared/api";
import {
  applyForJob as submitJobApplication,
  canWithdrawApplication,
  getMyApplications,
  withdrawApplication as withdrawJobApplication,
} from "./studentApplicationApi";
import type {
  ApplyForJobOptions,
  StudentApplication,
} from "./studentApplicationApi";
import {
  StudentApplicationsContext,
  type ApplicationFeedback,
  type LoadState,
} from "./studentApplicationsContext";

function errorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === "NETWORK_ERROR")
    return "Could not connect to the application service.";
  if (error instanceof Error && error.message)
    return error.message;
  return "The application service is unavailable. Try again.";
}

function mutationErrorMessage(error: unknown, action: "apply" | "withdraw") {
  if (error instanceof ApiError) {
    if (error.code === "JOB_NOT_ACCEPTING_APPLICATIONS")
      return "This job is no longer accepting applications.";
    if (error.code === "APPLICATION_ALREADY_EXISTS")
      return "An application already exists for this job.";
    if (error.code === "CANNOT_WITHDRAW_ACTIVE_INTERVIEW")
      return "This application has an active or scheduled interview. Decline or cancel the interview before withdrawing.";
    if (error.code === "INVALID_STATE_TRANSITION")
      return "The application status changed and this action is no longer available.";
    if (error.code === "APPLICATION_NOT_FOUND")
      return "This application could not be found.";
    if (error.code === "NETWORK_ERROR")
      return "The request could not be confirmed because the server is unreachable.";
    return error.message || "The application request could not be completed.";
  }
  if (error instanceof Error && error.message)
    return error.message;
  return action === "apply"
    ? "The application could not be submitted."
    : "The application could not be withdrawn.";
}

export function StudentApplicationsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [applications, setApplications] = useState<StudentApplication[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState("");
  const [pendingJobIds, setPendingJobIds] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [uncertainJobIds, setUncertainJobIds] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [closedJobIds, setClosedJobIds] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [feedbackByJobId, setFeedbackByJobId] = useState<
    ReadonlyMap<string, ApplicationFeedback>
  >(new Map());
  const inFlightJobIds = useRef(new Set<string>());
  const loadSequence = useRef(0);

  const refreshApplications = useCallback(async () => {
    const sequence = ++loadSequence.current;
    setLoadState("loading");
    setLoadError("");
    try {
      const current = await getMyApplications();
      if (sequence === loadSequence.current) {
        setApplications(current);
        setUncertainJobIds(new Set());
        setLoadState("ready");
      }
      return sequence === loadSequence.current ? current : null;
    } catch (error: unknown) {
      if (sequence === loadSequence.current) {
        setLoadError(errorMessage(error));
        setLoadState("error");
      }
      return null;
    }
  }, []);

  useEffect(() => {
    const sequence = ++loadSequence.current;
    void getMyApplications()
      .then((current) => {
        if (sequence !== loadSequence.current) return;
        setApplications(current);
        setUncertainJobIds(new Set());
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (sequence !== loadSequence.current) return;
        setLoadError(errorMessage(error));
        setLoadState("error");
      });
    return () => {
      if (sequence === loadSequence.current) loadSequence.current += 1;
    };
  }, []);

  const setFeedback = useCallback(
    (jobId: string, feedback: ApplicationFeedback | null) => {
      setFeedbackByJobId((current) => {
        const next = new Map(current);
        if (feedback) next.set(jobId, feedback);
        else next.delete(jobId);
        return next;
      });
    },
    [],
  );

  const setPending = useCallback((jobId: string, pending: boolean) => {
    setPendingJobIds((current) => {
      const next = new Set(current);
      if (pending) next.add(jobId);
      else next.delete(jobId);
      return next;
    });
  }, []);

  const setUncertain = useCallback((jobId: string, uncertain: boolean) => {
    setUncertainJobIds((current) => {
      const next = new Set(current);
      if (uncertain) next.add(jobId);
      else next.delete(jobId);
      return next;
    });
  }, []);

  const reconcileAfterFailure = useCallback(
    async (jobId: string, error: unknown, action: "apply" | "withdraw") => {
      setUncertain(jobId, true);
      if (
        action === "apply" &&
        error instanceof ApiError &&
        error.code === "JOB_NOT_ACCEPTING_APPLICATIONS"
      ) {
        setClosedJobIds((currentJobs) => new Set(currentJobs).add(jobId));
      }
      const current = await refreshApplications();
      if (!current) {
        setFeedback(jobId, {
          kind: "error",
          message: `${mutationErrorMessage(error, action)} Current application status could not be reloaded. Retry the status check before trying again.`,
        });
        return;
      }

      const application = current.find((item) => item.jobId === jobId);
      if (
        action === "apply" &&
        error instanceof ApiError &&
        error.code === "APPLICATION_ALREADY_EXISTS"
      ) {
        if (application) {
          setFeedback(jobId, {
            kind: "error",
            message: "An application already exists. Its current status has been refreshed.",
          });
        } else {
          setUncertain(jobId, true);
          setFeedback(jobId, {
            kind: "error",
            message: "The server reported an existing application, but its status could not be found. Refresh the status before trying again.",
          });
        }
        return;
      }

      setFeedback(jobId, {
        kind: "error",
        message: `${mutationErrorMessage(error, action)} Current application status has been refreshed.`,
      });
    },
    [refreshApplications, setClosedJobIds, setFeedback, setUncertain],
  );

  const apply = useCallback(
    async (jobId: string, options?: ApplyForJobOptions) => {
      if (
        loadState !== "ready" ||
        uncertainJobIds.has(jobId) ||
        applications.some((application) => application.jobId === jobId) ||
        inFlightJobIds.current.has(jobId)
      )
        return;

      inFlightJobIds.current.add(jobId);
      setPending(jobId, true);
      setFeedback(jobId, null);
      try {
        const application = await submitJobApplication(jobId, options);
        // A GET started before this acknowledgement cannot replace newer state.
        loadSequence.current += 1;
        setLoadState("ready");
        setLoadError("");
        setApplications((current) => [
          ...current.filter((item) => item.jobId !== jobId),
          application,
        ]);
        setClosedJobIds((current) => {
          const next = new Set(current);
          next.delete(jobId);
          return next;
        });
        setFeedback(jobId, {
          kind: "success",
          message: "Application submitted successfully.",
        });
      } catch (error: unknown) {
        await reconcileAfterFailure(jobId, error, "apply");
      } finally {
        inFlightJobIds.current.delete(jobId);
        setPending(jobId, false);
      }
    },
    [
      applications,
      loadState,
      reconcileAfterFailure,
      setFeedback,
      setPending,
      uncertainJobIds,
    ],
  );

  const withdraw = useCallback(
    async (jobId: string) => {
      const application = applications.find((item) => item.jobId === jobId);
      if (
        loadState !== "ready" ||
        !application ||
        !canWithdrawApplication(application.status) ||
        uncertainJobIds.has(jobId) ||
        inFlightJobIds.current.has(jobId)
      )
        return;

      inFlightJobIds.current.add(jobId);
      setPending(jobId, true);
      setFeedback(jobId, null);
      try {
        const updated = await withdrawJobApplication(application);
        loadSequence.current += 1;
        setLoadState("ready");
        setLoadError("");
        setApplications((current) =>
          current.map((item) => (item.jobId === jobId ? updated : item)),
        );
        setFeedback(jobId, {
          kind: "success",
          message: "Application withdrawn successfully.",
        });
      } catch (error: unknown) {
        await reconcileAfterFailure(jobId, error, "withdraw");
      } finally {
        inFlightJobIds.current.delete(jobId);
        setPending(jobId, false);
      }
    },
    [
      applications,
      loadState,
      reconcileAfterFailure,
      setFeedback,
      setPending,
      uncertainJobIds,
    ],
  );

  const applicationsByJobId = useMemo(
    () =>
      new Map(
        applications.map((application) => [application.jobId, application]),
      ),
    [applications],
  );

  const value = useMemo(
    () => ({
      applications,
      applicationsByJobId,
      loadState,
      loadError,
      pendingJobIds,
      uncertainJobIds,
      closedJobIds,
      feedbackByJobId,
      refreshApplications,
      apply,
      withdraw,
    }),
    [
      applications,
      applicationsByJobId,
      loadState,
      loadError,
      pendingJobIds,
      uncertainJobIds,
      closedJobIds,
      feedbackByJobId,
      refreshApplications,
      apply,
      withdraw,
    ],
  );

  return (
    <StudentApplicationsContext.Provider value={value}>
      {children}
    </StudentApplicationsContext.Provider>
  );
}
