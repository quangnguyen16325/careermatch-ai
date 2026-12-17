import { useUiCopy } from "../../shared/i18n/uiCopy";
import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { ApiError } from "../../shared/api/apiError";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../shared/i18n";
import { getSavedJobStatus, saveJob, unsaveJob } from "./savedJobsApi";

export function SavedJobButton({
  jobId,
  onSavedChange,
  size = "sm",
}: {
  jobId: string;
  onSavedChange?: (isSaved: boolean) => void;
  size?: "sm" | "md";
}) {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const [isSaved, setIsSaved] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void getSavedJobStatus(jobId, controller.signal)
      .then(({ isSaved: current }) => {
        if (!controller.signal.aborted) setIsSaved(current);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setIsSaved(null);
          setError(
            cause instanceof Error
              ? cause.message
              : "Saved status could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setChecking(false);
      });
    return () => controller.abort();
  }, [jobId]);

  async function refreshStatus() {
    const status = await getSavedJobStatus(jobId);
    setIsSaved(status.isSaved);
    onSavedChange?.(status.isSaved);
    return status.isSaved;
  }

  async function retryStatus() {
    setChecking(true);
    setError("");
    try {
      await refreshStatus();
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Saved status could not be loaded.",
      );
    } finally {
      setChecking(false);
    }
  }

  async function toggleSaved() {
    if (busy || isSaved === null) return;
    const wasSaved = isSaved;
    setBusy(true);
    setError("");
    try {
      if (wasSaved) await unsaveJob(jobId);
      else await saveJob(jobId);
      setIsSaved(!wasSaved);
      onSavedChange?.(!wasSaved);
    } catch (cause: unknown) {
      try {
        if (
          !wasSaved &&
          cause instanceof ApiError &&
          cause.code === "JOB_ALREADY_SAVED"
        ) {
          const current = await refreshStatus();
          if (!current)
            setError(
              "The job was reported as already saved, but that status could not be confirmed.",
            );
        } else if (
          wasSaved &&
          cause instanceof ApiError &&
          cause.status === 404
        ) {
          const current = await refreshStatus();
          if (current)
            setError(
              "The job is still saved; its removal could not be confirmed.",
            );
        } else {
          await refreshStatus();
          setError(
            "The saved-job update could not be confirmed. The current status was reloaded.",
          );
        }
      } catch {
        setError(
          cause instanceof Error
            ? `${cause.message} The saved status could not be reloaded.`
            : "The saved-job update could not be confirmed, and its status could not be reloaded.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-start">
      <Button
        type="button"
        size={size}
        variant={isSaved ? "soft" : "secondary"}
        disabled={checking || busy || isSaved === null}
        onClick={() => void toggleSaved()}
        icon={
          isSaved ? (
            <BookmarkCheck aria-hidden="true" size={15} />
          ) : (
            <Bookmark aria-hidden="true" size={15} />
          )
        }
      >
        {checking
          ? tx("Checking saved status…", "Đang kiểm tra…")
          : isSaved
            ? tx("Remove saved job", "Bỏ lưu")
            : tx("Save job", "Lưu việc")}
      </Button>
      {error && (
        <p className="mt-2 text-xs text-rose-700" role="alert">
          {ui(error)}
        </p>
      )}
      {isSaved === null && !checking && (
        <Button
          className="mt-2"
          size="sm"
          variant="secondary"
          onClick={() => void retryStatus()}
        >
          {tx("Retry saved status", "Thử lại")}
        </Button>
      )}
    </div>
  );
}
