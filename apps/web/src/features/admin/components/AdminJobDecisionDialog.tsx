import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useState } from "react";
import { Modal } from "../../../components/ui/Modal";
import { Button } from "../../../components/ui/Button";
import { validateAdminJobRejectionReason } from "../job-moderation/moderationRules";
import type {
  AdminJobAction,
  AdminModerationJob,
} from "../job-moderation/types";

type AdminJobDecisionDialogProps = {
  job: AdminModerationJob;
  action: AdminJobAction;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (reason?: string) => void;
};

const ACTION_DETAILS: Record<
  AdminJobAction,
  { label: string; next: string; tone: "primary" | "danger" | "secondary" }
> = {
  approve: { label: "Approve and publish", next: "Published", tone: "primary" },
  reject: { label: "Reject listing", next: "Rejected", tone: "danger" },
  close: { label: "Close listing", next: "Closed", tone: "secondary" },
};

function AdminJobDecisionDialog({
  job,
  action,
  pending,
  error,
  onClose,
  onConfirm,
}: AdminJobDecisionDialogProps) {
  const ui = useUiCopy();
  const [reason, setReason] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const details = ACTION_DETAILS[action];

  function confirm() {
    if (action === "reject") {
      const validation = validateAdminJobRejectionReason(reason);
      if (!validation.valid) {
        setValidationError(validation.message);
        return;
      }
      onConfirm(validation.value);
      return;
    }
    onConfirm();
  }

  return (
    <Modal
      aria-labelledby="admin-job-decision-title"
      aria-modal="true"
      className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl backdrop:bg-slate-950/50 sm:p-6"
      onClose={() => {
        if (!pending) onClose();
      }}
      role="alertdialog"
    >
      <h2
        className="text-lg font-semibold text-slate-950"
        id="admin-job-decision-title"
      >
        {ui("Confirm job decision")}
      </h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        {ui("Change")} <span className="font-semibold text-slate-800">{job.title}</span>{" "}
        {ui("at")} {job.company.name} {ui("from")} {job.status.replaceAll("_", " ")} {ui("to")}{" "}
        {details.next}?
      </p>
      {action === "reject" ? (
        <label
          className="mt-4 block text-sm font-medium text-slate-700"
          htmlFor="admin-job-rejection-reason"
        >
          {ui("Rejection reason")} <span className="text-rose-700">{ui("(required)")}</span>
          <textarea
            aria-describedby={
              validationError
                ? "admin-job-reason-error"
                : "admin-job-reason-help"
            }
            aria-invalid={Boolean(validationError)}
            className={`mt-1.5 min-h-28 w-full resize-y rounded-xl border px-3 py-2 text-sm outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/10 ${validationError ? "border-rose-500" : "border-slate-200 focus-visible:border-emerald-600"}`}
            disabled={pending}
            id="admin-job-rejection-reason"
            onChange={(event) => {
              setReason(event.target.value);
              setValidationError(null);
            }}
            value={reason}
          />
          <span
            className="mt-1 block text-xs text-slate-500"
            id="admin-job-reason-help"
          >
            {ui("Enter 10–1000 characters after trimming.")}
          </span>
          {validationError ? (
            <span
              className="mt-1 block text-xs text-rose-700"
              id="admin-job-reason-error"
            >
              {ui(validationError)}
            </span>
          ) : null}
        </label>
      ) : null}
      {error ? (
        <p
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          role="alert"
        >
          {ui(error)}
        </p>
      ) : null}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button disabled={pending} onClick={onClose} variant="secondary">
          {ui("Cancel")}
        </Button>
        <Button disabled={pending} onClick={confirm} variant={details.tone}>
          {pending ? ui("Saving decision…") : details.label}
        </Button>
      </div>
    </Modal>
  );
}

export { AdminJobDecisionDialog };
