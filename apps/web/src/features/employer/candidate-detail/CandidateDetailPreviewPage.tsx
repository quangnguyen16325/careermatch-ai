import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { WorkspaceLayout } from "../../../components/layout/WorkspaceLayout";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { PageHeader } from "../../../components/ui/PageHeader";
import { EmployerWorkspaceHeader } from "../components/EmployerWorkspaceHeader";
import {
  UnavailableCandidateDetailDataSource,
  UnavailableShortlistMutation,
} from "./candidateDetailDataSource";
import { CandidateDetailDialog } from "./CandidateDetailDialog";
import { RequestSequence } from "./requestSequence";
import type { CandidateDetailRecord, CandidateDetailState } from "./types";

const candidateSourcePromise = import.meta.env.DEV
  ? import("./developmentCandidateDetailDataSource").then(
      (module) => module.developmentCandidateDetailDataSource,
    )
  : Promise.resolve(new UnavailableCandidateDetailDataSource());

const shortlistMutationPromise = import.meta.env.DEV
  ? import("./developmentShortlistMutation").then(
      (module) => module.developmentShortlistMutation,
    )
  : Promise.resolve(new UnavailableShortlistMutation());

function CandidateDetailPreviewPage() {
  const requestSequence = useRef(new RequestSequence());
  const [state, setState] = useState<CandidateDetailState>({
    status: "loading",
  });
  const [isOpen, setIsOpen] = useState(true);

  const load = useCallback(async (): Promise<CandidateDetailState | null> => {
    const requestId = requestSequence.current.begin();
    try {
      const source = await candidateSourcePromise;
      const data = await source.get("dev-application-detail-001");
      if (!requestSequence.current.isCurrent(requestId)) return null;
      return data ? { status: "success", data } : { status: "empty" };
    } catch (error) {
      if (!requestSequence.current.isCurrent(requestId)) return null;
      return {
        status: "error",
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
        eyebrow="Employer workspace / Development preview"
        title="Candidate detail preview"
        description="A standalone detail preview while the Applicant List integration is pending CM-074 and backend APIs."
      />
      {state.status === "loading" ? (
        <Card role="status">Loading candidate detail...</Card>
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
            Retry
          </Button>
        </Card>
      ) : null}
      {state.status === "unauthorized" || state.status === "forbidden" ? (
        <Card role="alert">{state.message}</Card>
      ) : null}
      {state.status === "empty" ? (
        <Card>No candidate detail is available for this application.</Card>
      ) : null}
      {state.status === "success" ? (
        <>
          <Card>
            <p className="text-sm text-slate-700">
              Candidate details are shown in a preview dialog.
            </p>
            <Button className="mt-3" onClick={() => setIsOpen(true)}>
              Open candidate details
            </Button>
          </Card>
          {isOpen ? (
            <CandidateDetailDialog
              candidate={state.data as CandidateDetailRecord}
              onShortlistChange={async (applicationId, shortlisted) => {
                const mutation = await shortlistMutationPromise;
                return mutation.setShortlisted(applicationId, shortlisted);
              }}
              onClose={() => setIsOpen(false)}
              shortlistEnabled={import.meta.env.DEV}
            />
          ) : null}
        </>
      ) : null}
    </WorkspaceLayout>
  );
}

export { CandidateDetailPreviewPage };
