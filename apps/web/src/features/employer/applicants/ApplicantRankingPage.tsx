import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RotateCw } from "lucide-react";
import { WorkspaceLayout } from "../../../components/layout/WorkspaceLayout";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { PageHeader } from "../../../components/ui/PageHeader";
import { EmployerWorkspaceHeader } from "../components/EmployerWorkspaceHeader";
import { createApplicantDataSource } from "./applicantDataSource";
import type {
  Applicant,
  ApplicantDataState,
  ApplicantListResult,
} from "./types";

const applicantSource = createApplicantDataSource(import.meta.env.DEV);

function ApplicantRankingPage() {
  const [state, setState] = useState<ApplicantDataState<ApplicantListResult>>({
    status: "loading",
  });

  const fetchApplicants = useCallback(async (): Promise<
    ApplicantDataState<ApplicantListResult>
  > => {
    try {
      const result = await applicantSource.listForJob("dev-job-backend");
      if (!result || result.applicants.length === 0) {
        return { status: "empty", source: "development-fixture" };
      }
      return {
        status: "success",
        data: result,
        source: "development-fixture",
      };
    } catch (error) {
      return {
        status: "error",
        message:
          error instanceof Error ? error.message : "Unable to load applicants.",
      };
    }
  }, []);

  const loadApplicants = useCallback(async () => {
    setState({ status: "loading" });
    setState(await fetchApplicants());
  }, [fetchApplicants]);

  useEffect(() => {
    let active = true;
    void fetchApplicants().then((result) => {
      if (active) setState(result);
    });
    return () => {
      active = false;
    };
  }, [fetchApplicants]);

  return (
    <WorkspaceLayout className="space-y-6" header={<EmployerWorkspaceHeader />}>
      <PageHeader
        eyebrow="Employer workspace / Hiring"
        title="Applicants and ranking"
        description="Review applicants for a specific job. Ranking information is shown only when supplied by the selected data source."
      />
      {state.status === "loading" ? (
        <Card role="status">Loading applicant list…</Card>
      ) : null}
      {state.status === "error" ? (
        <Card className="flex flex-col items-start gap-3" role="alert">
          <p className="flex items-center gap-2 text-sm text-rose-800">
            <AlertCircle aria-hidden="true" size={18} />
            {state.message}
          </p>
          <Button
            onClick={() => void loadApplicants()}
            variant="secondary"
            icon={<RotateCw size={16} />}
          >
            Retry
          </Button>
        </Card>
      ) : null}
      {state.status === "empty" ? (
        <Card className="py-12 text-center">
          <h2 className="font-semibold">No applicants for this job</h2>
          <p className="mt-2 text-sm text-slate-600">
            Applicants will appear when submissions are available.
          </p>
        </Card>
      ) : null}
      {state.status === "success" ? (
        <section
          aria-labelledby="applicants-list-heading"
          className="space-y-4"
        >
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <strong>Development preview.</strong> The records and ranking
            details on this page are fixtures, not employer or candidate data
            from the backend.
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Selected job
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-950">
              {state.data.job.title}
            </h2>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="applicants-list-heading"
                className="text-lg font-semibold"
              >
                Applicant list
              </h2>
              <p className="text-sm text-slate-600">
                {state.data.applicants.length} development sample records
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {state.data.applicants.map((applicant) => (
              <ApplicantRow
                applicant={applicant}
                key={applicant.applicationId}
              />
            ))}
          </div>
        </section>
      ) : null}
    </WorkspaceLayout>
  );
}

function ApplicantRow({ applicant }: { applicant: Applicant }) {
  return (
    <Card
      as="article"
      className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <h3 className="truncate font-semibold text-slate-950">
          {applicant.candidateName}
        </h3>
        <p className="mt-1 break-all text-sm text-slate-600">
          {applicant.candidateEmail}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Application {applicant.applicationId} ·{" "}
          {applicant.status.replaceAll("_", " ")}
        </p>
      </div>
      <div className="shrink-0 text-left sm:text-right">
        <p className="text-xs text-slate-500">Match score</p>
        <p className="text-xl font-semibold tabular-nums">
          {applicant.matchScore === null
            ? "Not available"
            : `${applicant.matchScore}%`}
        </p>
        <time
          className="text-xs text-slate-500"
          dateTime={applicant.submittedAt}
        >
          {new Date(applicant.submittedAt).toLocaleDateString()}
        </time>
      </div>
    </Card>
  );
}

export { ApplicantRankingPage };
