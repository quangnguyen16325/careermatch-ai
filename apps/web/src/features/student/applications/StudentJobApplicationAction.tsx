import { useEffect, useState } from "react";
import { FileText, LoaderCircle, Paperclip, Send, UploadCloud } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Modal } from "../../../components/ui/Modal";
import { getMyCvs, type CvMetadata } from "../api";
import { formatCvDate, formatCvSize, getCvFileKind } from "../components/cv/cvPresentation";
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
  const [applyingModalOpen, setApplyingModalOpen] = useState(false);
  const [cvs, setCvs] = useState<CvMetadata[]>([]);
  const [cvsLoading, setCvsLoading] = useState(false);
  const [cvsError, setCvsError] = useState("");
  const [selectedCvId, setSelectedCvId] = useState<string>("");
  const [coverLetter, setCoverLetter] = useState("");

  const application = applicationsByJobId.get(jobId);
  const isPending = pendingJobIds.has(jobId);
  const isUncertain = uncertainJobIds.has(jobId);
  const isClosed = closedJobIds.has(jobId);
  const feedback = feedbackByJobId.get(jobId);
  const dialogTitleId = `withdraw-application-${application?.id ?? jobId}`;
  const applyDialogTitleId = `apply-job-${jobId}`;

  useEffect(() => {
    if (!applyingModalOpen) return;
    let active = true;
    setCvsLoading(true);
    setCvsError("");
    void getMyCvs(1, 20)
      .then((res) => {
        if (!active) return;
        setCvs(res.items);
        if (res.items.length > 0) {
          setSelectedCvId((current) =>
            res.items.some((item) => item.id === current)
              ? current
              : res.items[0].id,
          );
        } else {
          setSelectedCvId("");
        }
      })
      .catch(() => {
        if (!active) return;
        setCvsError("Could not load your uploaded CVs. You can still apply with your profile.");
      })
      .finally(() => {
        if (active) setCvsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyingModalOpen]);

  async function submitApplication() {
    setApplyingModalOpen(false);
    await apply(jobId, {
      cvId: selectedCvId || null,
      coverLetter: coverLetter.trim() || null,
    });
    setCoverLetter("");
  }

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
          {application.cv && (
            <p className="flex items-center gap-1.5 text-xs text-slate-600">
              <Paperclip size={13} aria-hidden="true" className="text-emerald-700" />
              <span>Attached CV: <strong>{application.cv.originalName}</strong></span>
            </p>
          )}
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
            onClick={() => setApplyingModalOpen(true)}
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

      {applyingModalOpen && (
        <Modal
          role="dialog"
          aria-modal="true"
          aria-labelledby={applyDialogTitleId}
          onClose={() => {
            if (!isPending) setApplyingModalOpen(false);
          }}
          className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Submit application
          </p>
          <h2
            id={applyDialogTitleId}
            className="mt-1 text-lg font-bold text-slate-950"
          >
            Apply for {jobTitle}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Choose a CV to attach with your career profile. Only the employer for this job will be authorized to view the attached CV.
          </p>

          <fieldset className="mt-4 space-y-2.5">
            <legend className="text-sm font-semibold text-slate-900">
              Attach a CV
            </legend>

            {cvsLoading ? (
              <p role="status" className="flex items-center gap-2 text-sm text-slate-600 py-2">
                <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                Loading your uploaded CVs…
              </p>
            ) : (
              <>
                {cvsError && (
                  <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {cvsError}
                  </p>
                )}

                {cvs.length > 0 ? (
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {cvs.map((cv) => {
                      const kind = getCvFileKind(cv).toUpperCase();
                      const selected = selectedCvId === cv.id;
                      return (
                        <label
                          key={cv.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                            selected
                              ? "border-emerald-600 bg-emerald-50/70"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`apply-cv-${jobId}`}
                            value={cv.id}
                            checked={selected}
                            onChange={() => setSelectedCvId(cv.id)}
                            className="mt-0.5 size-4 accent-emerald-700"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-slate-900">
                              <FileText size={14} className="shrink-0 text-emerald-700" aria-hidden="true" />
                              <span className="truncate">{cv.originalName}</span>
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {kind} · {formatCvSize(cv.sizeBytes)} · Uploaded {formatCvDate(cv.createdAt)}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5 text-xs text-slate-600">
                    <p className="font-medium text-slate-800">No uploaded CVs found.</p>
                    <p className="mt-1">
                      You can apply with your profile now, or{" "}
                      <a
                        href="/student?section=cvs"
                        className="font-semibold text-emerald-700 underline"
                      >
                        upload a CV first
                      </a>
                      .
                    </p>
                  </div>
                )}

                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${
                    selectedCvId === ""
                      ? "border-emerald-600 bg-emerald-50/70 font-medium text-slate-900"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name={`apply-cv-${jobId}`}
                    value=""
                    checked={selectedCvId === ""}
                    onChange={() => setSelectedCvId("")}
                    className="size-4 accent-emerald-700"
                  />
                  <span>Apply with profile only (no CV attached)</span>
                </label>
              </>
            )}
          </fieldset>

          <div className="mt-4">
            <label
              htmlFor={`cover-letter-${jobId}`}
              className="block text-sm font-semibold text-slate-900"
            >
              Cover letter <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea
              id={`cover-letter-${jobId}`}
              rows={3}
              maxLength={5000}
              value={coverLetter}
              onChange={(event) => setCoverLetter(event.target.value)}
              placeholder="Briefly share why you're excited about this role…"
              className="field mt-1.5 min-h-24 text-sm"
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <a
              href="/student?section=cvs"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
            >
              <UploadCloud size={14} aria-hidden="true" /> Manage my CVs
            </a>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                disabled={isPending}
                onClick={() => setApplyingModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                disabled={isPending || cvsLoading}
                onClick={() => void submitApplication()}
              >
                <Send size={14} aria-hidden="true" />
                {isPending ? "Submitting…" : "Submit application"}
              </Button>
            </div>
          </div>
        </Modal>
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
