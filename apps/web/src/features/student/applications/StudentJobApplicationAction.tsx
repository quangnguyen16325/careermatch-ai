import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { Modal } from "../../../components/ui/Modal";
import {
  applicationStatusLabel,
  canWithdrawApplication,
} from "./studentApplicationApi";
import { useStudentApplications } from "./studentApplicationsContext";

export function StudentJobApplicationAction({
  jobId,
  jobTitle,
}: {
  jobId: string;
  jobTitle: string;
}) {
  const {
    applicationsByJobId,
    loadState,
    pendingJobIds,
    uncertainJobIds,
    closedJobIds,
    feedbackByJobId,
    refreshApplications,
    apply,
    withdraw,
  } = useStudentApplications();
  const [confirmingWithdrawal, setConfirmingWithdrawal] = useState(false);
  const application = applicationsByJobId.get(jobId);
  const isPending = pendingJobIds.has(jobId);
  const isUncertain = uncertainJobIds.has(jobId);
  const isClosed = closedJobIds.has(jobId);
  const feedback = feedbackByJobId.get(jobId);
  const dialogTitleId = `withdraw-application-${application?.id ?? jobId}`;

  return (
    <div
      role="group"
      aria-label={`${jobTitle} application`}
      className="mt-4 space-y-2"
    >
      {loadState === "loading" && (
        <p role="status" className="text-sm text-slate-600">
          Checking application status…
        </p>
      )}
      {loadState === "error" && (
        <p className="text-sm text-rose-800">
          Application status is unavailable.
        </p>
      )}
      {loadState === "ready" && isUncertain && (
        <div className="space-y-2">
          <p role="status" className="text-sm text-amber-800">
            Your current application status could not be confirmed.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refreshApplications()}
          >
            Refresh status
          </Button>
        </div>
      )}
      {loadState === "ready" && !isUncertain && application && (
        <>
          <p className="text-sm text-slate-700">
            Application status:{" "}
            <strong>{applicationStatusLabel(application.status)}</strong>
          </p>
          {canWithdrawApplication(application.status) && (
            <Button
              variant="secondary"
              size="sm"
              disabled={isPending}
              onClick={() => setConfirmingWithdrawal(true)}
            >
              {isPending ? "Withdrawing…" : "Withdraw application"}
            </Button>
          )}
          {application.status === "INTERVIEW" && (
            <p className="text-sm text-slate-600">
              Applications with an active interview cannot be withdrawn here.
            </p>
          )}
        </>
      )}
      {loadState === "ready" && !isUncertain && !application && (
        isClosed ? (
          <p className="text-sm font-medium text-slate-600">
            This job is no longer accepting applications.
          </p>
        ) : (
          <Button
            size="sm"
            disabled={isPending}
            aria-label={`Apply for ${jobTitle}`}
            onClick={() => void apply(jobId)}
          >
            {isPending ? "Submitting…" : "Apply for this job"}
          </Button>
        )
      )}
      {feedback && (
        <p
          role={feedback.kind === "error" ? "alert" : "status"}
          className={
            feedback.kind === "error"
              ? "text-sm font-medium text-rose-800"
              : "text-sm font-medium text-emerald-800"
          }
        >
          {feedback.message}
        </p>
      )}
      {confirmingWithdrawal && application && (
        <Modal
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={dialogTitleId}
          onClose={() => {
            if (!isPending) setConfirmingWithdrawal(false);
          }}
          className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
        >
          <h2
            id={dialogTitleId}
            className="text-lg font-semibold text-slate-950"
          >
            Withdraw application?
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Withdraw your application for {jobTitle}? This action cannot be
            undone.
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <Button
              variant="secondary"
              disabled={isPending}
              onClick={() => setConfirmingWithdrawal(false)}
            >
              Keep application
            </Button>
            <Button
              variant="danger"
              disabled={isPending}
              onClick={() => {
                setConfirmingWithdrawal(false);
                void withdraw(jobId);
              }}
            >
              Confirm withdrawal
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
