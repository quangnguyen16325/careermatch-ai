import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { RecruitmentApiError } from "../recruitmentApi";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { WorkspaceLayout } from "../../../components/layout/WorkspaceLayout";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { PageHeader } from "../../../components/ui/PageHeader";
import { EmployerWorkspaceHeader } from "../components/EmployerWorkspaceHeader";
import {
  getApplicantListHref,
  getInterviewWorkspaceHref,
} from "../components/candidateWorkflowLinks";
import {
  BackendCandidateDetailDataSource,
  BackendCandidateWorkflowMutation,
  BackendShortlistMutation,
} from "./candidateDetailDataSource";
import { CandidateDetailDialog } from "./CandidateDetailDialog";
import { isCandidateWorkflowAction } from "./candidateWorkflowActions";
import { RequestSequence } from "./requestSequence";
import type { CandidateDetailRecord, CandidateDetailState, CandidateWorkflowAction } from "./types";

const candidateSourcePromise = Promise.resolve(new BackendCandidateDetailDataSource());
const shortlistMutationPromise = Promise.resolve(new BackendShortlistMutation());
const workflowMutationPromise = Promise.resolve(new BackendCandidateWorkflowMutation());

function CandidateDetailPreviewPage() {
  const ui = useUiCopy();
  const actionParam = new URLSearchParams(window.location.search).get("action");
  const requestedAction: CandidateWorkflowAction | null = isCandidateWorkflowAction(actionParam) ? actionParam : null;
  const requestSequence = useRef(new RequestSequence());
  const [state, setState] = useState<CandidateDetailState>({
    status: "loading",
  });
  const [isOpen, setIsOpen] = useState(true);

  const load = useCallback(async (): Promise<CandidateDetailState | null> => {
    const requestId = requestSequence.current.begin();
    try {
      const source = await candidateSourcePromise;
      const data = await source.get(new URLSearchParams(window.location.search).get("applicationId") || "");
      if (!requestSequence.current.isCurrent(requestId)) return null;
      return data ? { status: "success", data } : { status: "empty" };
    } catch (error) {
      if (!requestSequence.current.isCurrent(requestId)) return null;
      return {
        status: error instanceof RecruitmentApiError && error.status === 401 ? "unauthorized" : error instanceof RecruitmentApiError && error.status === 403 ? "forbidden" : "error",
        message:
          error instanceof Error
            ? error.message
            : "Unable to load candidate details.",
      };
    }
  }, []);

  useEffect(() => {
    const sequence = requestSequence.current;
    void load().then((next) => {
      if (next) setState(next);
    });
    return () => {
      sequence.invalidate();
    };
  }, [load]);

  return (
    <WorkspaceLayout className="space-y-6" header={<EmployerWorkspaceHeader />}>
      <PageHeader
        eyebrow="Employer workspace / Hiring"
        title={ui("Candidate details")}
        description={ui("Review application history, profile and supplied match evidence. Hiring decisions remain human-controlled.")}
      />
      {state.status === "loading" ? (
        <Card role="status">{ui("Loading candidate detail...")}</Card>
      ) : null}
      {state.status === "error" ? (
        <Card role="alert" className="space-y-3">
          <p className="flex items-center gap-2 text-sm text-rose-800">
            <AlertTriangle aria-hidden="true" size={17} />
            {state.message}
          </p>
          <Button
            onClick={() => {
              setState({ status: "loading" });
              void load().then((next) => {
                if (next) setState(next);
              });
            }}
            variant="secondary"
            icon={<RotateCw size={16} />}
          >
            {ui("Retry")}
          </Button>
        </Card>
      ) : null}
      {state.status === "unauthorized" || state.status === "forbidden" ? (
        <Card role="alert">{state.message}</Card>
      ) : null}
      {state.status === "empty" ? (
        <Card>{ui("No candidate detail is available for this application.")}</Card>
      ) : null}
      {state.status === "success" ? (
        <>
          <Card>
            <p className="text-sm text-slate-700">
              {ui("Candidate details are loaded from the authorized Applications API. CV downloads remain unavailable until an application-specific consent and attachment contract exists.")}
            </p>
            <a className="mr-4 text-sm font-semibold text-emerald-800 underline" href={getApplicantListHref(state.data.jobId, new URLSearchParams(window.location.search).get("returnTo"))}>{ui("Back to applicants")}</a>
            {["SHORTLISTED", "INTERVIEW"].includes(state.data.applicationStatus ?? "") ? (
              <a
                className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-emerald-800 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                href={getInterviewWorkspaceHref(state.data.applicationId)}
              >
                {ui("Open interview workspace")}
              </a>
            ) : null}
            <Button className="mt-3" onClick={() => setIsOpen(true)}>
              {ui("Open candidate details")}
            </Button>
          </Card>
          {isOpen ? (
            <CandidateDetailDialog
              candidate={state.data as CandidateDetailRecord}
              initialAction={requestedAction}
              onShortlistChange={async (applicationId, shortlisted) => {
                const mutation = await shortlistMutationPromise;
                const result=await mutation.setShortlisted(applicationId, shortlisted);
                if(result.ok){const refreshed=await load();if(refreshed)setState(refreshed);}
                return result;
              }}
              onWorkflowAction={async (applicationId, currentStatus, action, note) => {
                const mutation = await workflowMutationPromise;
                const result = await mutation.perform(applicationId, currentStatus, action, note);
                if (result.ok) {
                  const refreshed = await load();
                  if (refreshed?.status === "success") {
                    setState(refreshed);
                  } else {
                    return {
                      ...result,
                      refreshWarning:
                        "The decision was saved, but application details could not refresh. Reload before starting another action.",
                    };
                  }
                }
                return result;
              }}
              onClose={() => setIsOpen(false)}
              shortlistEnabled={["SUBMITTED","REVIEWING"].includes(state.data.applicationStatus || "")}
            />
          ) : null}
        </>
      ) : null}
    </WorkspaceLayout>
  );
}

export { CandidateDetailPreviewPage };
