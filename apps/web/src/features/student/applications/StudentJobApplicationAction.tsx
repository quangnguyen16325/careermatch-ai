import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useEffect, useState } from "react";
import { FileText, LoaderCircle, Paperclip, Send, UploadCloud } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Modal } from "../../../components/ui/Modal";
import { useI18n } from "../../../shared/i18n";
import { getMyCvs, type CvMetadata } from "../api";
import { formatCvDate, formatCvSize, getCvFileKind } from "../components/cv/cvPresentation";
import {
  applicationStatusLabel,
  canWithdrawApplication,
  type StudentApplicationStatus,
} from "./studentApplicationApi";
import { useStudentApplications } from "./studentApplicationsContext";

function localizedApplicationStatus(
  status: StudentApplicationStatus,
  tx: (en: string, vi: string) => string,
): string {
  switch (status) {
    case "SUBMITTED":
      return tx(applicationStatusLabel(status), "Đã nộp");
    case "REVIEWING":
      return tx(applicationStatusLabel(status), "Đang xem xét");
    case "SHORTLISTED":
      return tx(applicationStatusLabel(status), "Vào vòng chọn");
    case "INTERVIEW":
      return tx(applicationStatusLabel(status), "Phỏng vấn");
    case "ACCEPTED":
      return tx(applicationStatusLabel(status), "Trúng tuyển");
    case "REJECTED":
      return tx(applicationStatusLabel(status), "Từ chối");
    case "WITHDRAWN":
      return tx(applicationStatusLabel(status), "Đã rút đơn");
    default:
      return applicationStatusLabel(status);
  }
}

function statusPillTone(status: StudentApplicationStatus): string {
  switch (status) {
    case "INTERVIEW":
    case "ACCEPTED":
      return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300";
    case "SHORTLISTED":
    case "REVIEWING":
      return "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300";
    case "REJECTED":
    case "WITHDRAWN":
      return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200";
  }
}

export function StudentJobApplicationAction({
  jobId,
  jobTitle,
}: {
  jobId: string;
  jobTitle: string;
}) {
  const ui = useUiCopy();
  const { tx } = useI18n();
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
      aria-label={ui("{0} application", jobTitle)}
      className="space-y-2"
    >
      {loadState === "loading" && (
        <p role="status" className="text-xs text-[var(--cm-muted)]">
          {tx("Checking application status…", "Đang kiểm tra trạng thái ứng tuyển…")}
        </p>
      )}
      {loadState === "error" && (
        <p className="text-xs text-rose-700">
          {tx("Application status is unavailable.", "Không thể tải trạng thái ứng tuyển.")}
        </p>
      )}
      {loadState === "ready" && isUncertain && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2">
          <p role="status" className="text-xs font-medium text-amber-900">
            {tx(
              "Your current application status could not be confirmed.",
              "Chưa thể xác nhận trạng thái đơn ứng tuyển hiện tại.",
            )}
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refreshApplications()}
          >
            {tx("Refresh status", "Làm mới")}
          </Button>
        </div>
      )}
      {loadState === "ready" && !isUncertain && application && (
        <div className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface-subtle)] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--cm-muted)]">
              <span>{tx("Application status:", "Trạng thái:")}</span>
              <strong
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusPillTone(application.status)}`}
              >
                {localizedApplicationStatus(application.status, tx)}
              </strong>
            </p>
            {canWithdrawApplication(application.status) && (
              <Button
                variant="secondary"
                size="sm"
                disabled={isPending}
                onClick={() => setConfirmingWithdrawal(true)}
              >
                {isPending
                  ? tx("Withdrawing…", "Đang rút đơn…")
                  : tx("Withdraw application", "Rút đơn")}
              </Button>
            )}
          </div>
          {application.cv && (
            <p className="flex items-center gap-1.5 text-xs text-[var(--cm-muted)]">
              <Paperclip size={13} aria-hidden="true" className="shrink-0 text-[var(--cm-accent)]" />
              <span className="truncate">
                {tx("Attached CV:", "CV đính kèm:")}{" "}
                <strong className="text-[var(--cm-ink)]">{application.cv.originalName}</strong>
              </span>
            </p>
          )}
          {application.status === "INTERVIEW" && (
            <p className="text-xs leading-5 text-[var(--cm-muted)]">
              {tx(
                "Applications with an active interview cannot be withdrawn here.",
                "Đơn đang có lịch phỏng vấn không thể rút tại đây.",
              )}
            </p>
          )}
        </div>
      )}
      {loadState === "ready" && !isUncertain && !application && (
        isClosed ? (
          <p className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--cm-muted)]">
            {tx(
              "This job is no longer accepting applications.",
              "Vị trí này đã ngừng nhận hồ sơ.",
            )}
          </p>
        ) : (
          <Button
            size="sm"
            className="w-full justify-center"
            disabled={isPending}
            aria-label={ui("Apply for {0}", jobTitle)}
            onClick={() => setApplyingModalOpen(true)}
            icon={<Send size={14} aria-hidden="true" />}
          >
            {isPending
              ? tx("Submitting…", "Đang gửi đơn…")
              : tx("Apply for this job", "Ứng tuyển ngay")}
          </Button>
        )
      )}
      {feedback && (
        <p
          role={feedback.kind === "error" ? "alert" : "status"}
          className={
            feedback.kind === "error"
              ? "text-xs font-medium text-rose-700"
              : "text-xs font-medium text-emerald-700"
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
          className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-[var(--cm-surface)] p-5 shadow-2xl sm:p-6"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--cm-accent)]">
            {tx("Submit application", "Nộp hồ sơ ứng tuyển")}
          </p>
          <h2
            id={applyDialogTitleId}
            className="mt-1 text-lg font-bold text-[var(--cm-ink)]"
          >
            {tx(`Apply for ${jobTitle}`, `Ứng tuyển: ${jobTitle}`)}
          </h2>
          <p className="mt-1.5 text-sm text-[var(--cm-muted)]">
            {tx(
              "Choose a CV to attach with your career profile. Only the employer for this job will be authorized to view the attached CV.",
              "Chọn CV đính kèm cùng hồ sơ năng lực của bạn. Chỉ nhà tuyển dụng của vị trí này mới được cấp quyền xem CV đính kèm.",
            )}
          </p>

          <fieldset className="mt-4 space-y-2.5">
            <legend className="text-sm font-semibold text-[var(--cm-ink)]">
              {tx("Attach a CV", "Đính kèm CV")}
            </legend>

            {cvsLoading ? (
              <p role="status" className="flex items-center gap-2 py-2 text-sm text-[var(--cm-muted)]">
                <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                {tx("Loading your uploaded CVs…", "Đang tải danh sách CV của bạn…")}
              </p>
            ) : (
              <>
                {cvsError && (
                  <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {ui(cvsError)}
                  </p>
                )}

                {cvs.length > 0 ? (
                  <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                    {cvs.map((cv) => {
                      const kind = getCvFileKind(cv).toUpperCase();
                      const selected = selectedCvId === cv.id;
                      return (
                        <label
                          key={cv.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                            selected
                              ? "border-[var(--cm-accent)] bg-[var(--cm-accent-soft)]"
                              : "border-[var(--cm-border)] bg-[var(--cm-surface)] hover:border-[var(--cm-border-strong)]"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`apply-cv-${jobId}`}
                            value={cv.id}
                            checked={selected}
                            onChange={() => setSelectedCvId(cv.id)}
                            className="mt-0.5 size-4"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-[var(--cm-ink)]">
                              <FileText size={14} className="shrink-0 text-[var(--cm-accent)]" aria-hidden="true" />
                              <span className="truncate">{cv.originalName}</span>
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--cm-muted)]">
                              {kind} · {formatCvSize(cv.sizeBytes)} · {tx("Uploaded", "Tải lên")} {formatCvDate(cv.createdAt)}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[var(--cm-border-strong)] bg-[var(--cm-surface-subtle)] p-3.5 text-xs text-[var(--cm-muted)]">
                    <p className="font-medium text-[var(--cm-ink)]">
                      {tx("No uploaded CVs found.", "Chưa có CV nào được tải lên.")}
                    </p>
                    <p className="mt-1">
                      {tx("You can apply with your profile now, or", "Bạn có thể ứng tuyển bằng hồ sơ ngay, hoặc")}{" "}
                      <a
                        href="/student?section=cvs"
                        className="font-semibold text-[var(--cm-accent)] underline"
                      >
                        {tx("upload a CV first", "tải lên CV trước")}
                      </a>
                      .
                    </p>
                  </div>
                )}

                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${
                    selectedCvId === ""
                      ? "border-[var(--cm-accent)] bg-[var(--cm-accent-soft)] font-medium text-[var(--cm-ink)]"
                      : "border-[var(--cm-border)] bg-[var(--cm-surface)] text-[var(--cm-ink-secondary)] hover:border-[var(--cm-border-strong)]"
                  }`}
                >
                  <input
                    type="radio"
                    name={`apply-cv-${jobId}`}
                    value=""
                    checked={selectedCvId === ""}
                    onChange={() => setSelectedCvId("")}
                    className="size-4"
                  />
                  <span>
                    {tx(
                      "Apply with profile only (no CV attached)",
                      "Chỉ ứng tuyển bằng hồ sơ (không đính kèm CV)",
                    )}
                  </span>
                </label>
              </>
            )}
          </fieldset>

          <div className="mt-4">
            <label
              htmlFor={`cover-letter-${jobId}`}
              className="block text-sm font-semibold text-[var(--cm-ink)]"
            >
              {tx("Cover letter", "Thư giới thiệu")}{" "}
              <span className="font-normal text-[var(--cm-muted)]">
                ({tx("optional", "không bắt buộc")})
              </span>
            </label>
            <textarea
              id={`cover-letter-${jobId}`}
              rows={3}
              maxLength={5000}
              value={coverLetter}
              onChange={(event) => setCoverLetter(event.target.value)}
              placeholder={tx(
                "Briefly share why you're excited about this role…",
                "Chia sẻ ngắn gọn lý do bạn quan tâm đến vị trí này…",
              )}
              className="field mt-1.5 min-h-24 text-sm"
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cm-border)] pt-4">
            <a
              href="/student?section=cvs"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cm-accent)] hover:underline"
            >
              <UploadCloud size={14} aria-hidden="true" />{" "}
              {tx("Manage my CVs", "Quản lý CV của tôi")}
            </a>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                disabled={isPending}
                onClick={() => setApplyingModalOpen(false)}
              >
                {tx("Cancel", "Hủy")}
              </Button>
              <Button
                disabled={isPending || cvsLoading}
                onClick={() => void submitApplication()}
              >
                <Send size={14} aria-hidden="true" />
                {isPending
                  ? tx("Submitting…", "Đang gửi…")
                  : tx("Submit application", "Gửi đơn ứng tuyển")}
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
          className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl bg-[var(--cm-surface)] p-5 shadow-2xl sm:p-6"
        >
          <h2
            id={dialogTitleId}
            className="text-lg font-semibold text-[var(--cm-ink)]"
          >
            {tx("Withdraw application?", "Xác nhận rút đơn ứng tuyển?")}
          </h2>
          <p className="mt-3 text-sm leading-6 text-[var(--cm-muted)]">
            {tx(
              `Withdraw your application for ${jobTitle}? This action cannot be undone.`,
              `Bạn có chắc muốn rút đơn ứng tuyển vị trí ${jobTitle}? Sau khi rút bạn vẫn có thể nộp lại nếu tin còn mở.`,
            )}
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <Button
              variant="secondary"
              disabled={isPending}
              onClick={() => setConfirmingWithdrawal(false)}
            >
              {tx("Keep application", "Giữ lại đơn")}
            </Button>
            <Button
              variant="danger"
              disabled={isPending}
              onClick={() => {
                setConfirmingWithdrawal(false);
                void withdraw(jobId);
              }}
            >
              {tx("Confirm withdrawal", "Xác nhận rút đơn")}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
