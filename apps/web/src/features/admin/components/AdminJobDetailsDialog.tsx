import { X } from "lucide-react";
import { Modal } from "../../../components/ui/Modal";
import { Button } from "../../../components/ui/Button";
import {
  StatusBadge,
  type StatusTone,
} from "../../../components/ui/StatusBadge";
import type {
  AdminJobAction,
  AdminJobStatus,
  AdminModerationJob,
} from "../job-moderation/types";
import { getAdminJobActions } from "../job-moderation/moderationRules";

type AdminJobDetailsDialogProps = {
  job: AdminModerationJob;
  onClose: () => void;
  onAction: (action: AdminJobAction) => void;
};

function AdminJobDetailsDialog({
  job,
  onClose,
  onAction,
}: AdminJobDetailsDialogProps) {
  const actions = getAdminJobActions(job.status);
  return (
    <Modal
      aria-labelledby="admin-job-details-title"
      aria-modal="true"
      className="max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl backdrop:bg-slate-950/50 sm:p-7"
      onClose={onClose}
      role="dialog"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <JobStatusBadge status={job.status} />
            <span className="text-xs text-slate-500">
              Created {formatDate(job.createdAt)}
            </span>
          </div>
          <h2
            className="mt-3 text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl"
            id="admin-job-details-title"
          >
            {job.title}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{job.company.name}</p>
        </div>
        <Button
          aria-label="Close job details"
          className="shrink-0"
          onClick={onClose}
          variant="ghost"
        >
          <X aria-hidden="true" size={18} />
        </Button>
      </div>
      <dl className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
        <Detail label="Location" value={job.location || "Not provided"} />
        <Detail label="Work mode" value={job.workMode || "Not provided"} />
        <Detail
          label="Career category"
          value={job.category?.name || "Not provided"}
        />
        <Detail
          label="Company verification"
          value={job.company.verificationStatus}
        />
        <Detail label="Applications" value={String(job._count.applications)} />
        <Detail
          label="Published"
          value={
            job.publishedAt ? formatDate(job.publishedAt) : "Not published"
          }
        />
      </dl>
      <section className="mt-5">
        <h3 className="text-sm font-semibold text-slate-900">
          Job description
        </h3>
        <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
          {job.description}
        </p>
      </section>
      <section className="mt-5">
        <h3 className="text-sm font-semibold text-slate-900">
          Skills ({job.skills.length})
        </h3>
        {job.skills.length ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {job.skills.map(({ skillId, required, skill }) => (
              <li
                className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-700"
                key={skillId}
              >
                {skill.name}
                {required ? " · Required" : " · Optional"}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-500">No skills provided.</p>
        )}
      </section>
      <div className="mt-7 flex justify-end border-t border-slate-100 pt-4">
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button onClick={onClose} variant="secondary">
            Close details
          </Button>
          {actions.includes("close") ? (
            <Button onClick={() => onAction("close")} variant="secondary">
              Close listing
            </Button>
          ) : null}
          {actions.includes("reject") ? (
            <Button onClick={() => onAction("reject")} variant="danger">
              Reject
            </Button>
          ) : null}
          {actions.includes("approve") ? (
            <Button onClick={() => onAction("approve")}>
              Approve and publish
            </Button>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 break-words font-medium text-slate-800">{value}</dd>
    </div>
  );
}

function JobStatusBadge({ status }: { status: AdminJobStatus }) {
  const tone: StatusTone =
    status === "PUBLISHED"
      ? "success"
      : status === "PENDING_APPROVAL"
        ? "warning"
        : status === "REJECTED"
          ? "danger"
          : "neutral";
  const label: Record<AdminJobStatus, string> = {
    DRAFT: "Draft",
    PENDING_APPROVAL: "Pending approval",
    PUBLISHED: "Published",
    REJECTED: "Rejected",
    CLOSED: "Closed",
  };
  return <StatusBadge tone={tone}>{label[status]}</StatusBadge>;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(date);
}

export { AdminJobDetailsDialog };
