import { useUiCopy } from "../../../../shared/i18n/uiCopy";
import { CalendarDays, CheckCircle2, Download, Eye, FileText, Sparkles, Trash2 } from "lucide-react";
import type { CvMetadata } from "../../api";
import { Button } from "../../../../components/ui/Button";
import { useI18n } from "../../../../shared/i18n";
import { formatCvDate, formatCvSize, getCvFileKind } from "./cvPresentation";

type CvDocumentCardProps = {
  cv: CvMetadata;
  busy: boolean;
  analyzing: boolean;
  onDownload: () => void;
  onAnalyze: () => void;
  onViewAnalysis?: () => void;
  onDelete: () => void;
};

export function CvDocumentCard({
  cv,
  busy,
  analyzing,
  onDownload,
  onAnalyze,
  onViewAnalysis,
  onDelete,
}: CvDocumentCardProps) {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const kind = getCvFileKind(cv);
  const latest = cv.latestAnalysis ?? null;
  const hasAnalysis = Boolean(latest);
  const isCompleted = latest?.status === "COMPLETED";
  const isInProgress = latest?.status === "QUEUED" || latest?.status === "PROCESSING";

  return (
    <li className="cm-cv-document-item">
      <article className="cm-cv-document-card">
        <span className={`cm-cv-file-icon cm-cv-file-icon--${kind}`} aria-hidden="true">
          <FileText size={21} />
          <span>{kind.toUpperCase()}</span>
        </span>
        <div className="cm-cv-document-card__main">
          <div className="cm-cv-document-card__title-row">
            <h3 title={cv.originalName}>{cv.originalName}</h3>
            {isCompleted ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#b7dccb] bg-[#e9f6ef] px-2.5 py-0.5 text-xs font-semibold text-[#06573f]">
                <CheckCircle2 size={12} aria-hidden="true" />
                {tx(
                  `Analyzed · ${latest.skillCount} ${latest.skillCount === 1 ? "skill" : "skills"}`,
                  `Đã phân tích · ${latest.skillCount} kỹ năng`,
                )}
              </span>
            ) : isInProgress ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                {tx("Analyzing…", "Đang phân tích…")}
              </span>
            ) : (
              <span className="cm-cv-document-status"><span /> {tx("Uploaded", "Đã tải lên")}</span>
            )}
          </div>
          <div className="cm-cv-document-meta">
            <span>{kind.toUpperCase()}</span>
            <span aria-hidden="true">·</span>
            <span>{formatCvSize(cv.sizeBytes)}</span>
            <span aria-hidden="true">·</span>
            <span className="cm-cv-date"><CalendarDays size={13} aria-hidden="true" /> {formatCvDate(cv.createdAt)}</span>
          </div>
          <div className="cm-cv-document-actions">
            {hasAnalysis && onViewAnalysis && (
              <Button size="sm" variant="secondary" disabled={busy} onClick={onViewAnalysis}>
                <Eye size={15} aria-hidden="true" /> {tx("View analysis", "Xem kết quả")}
              </Button>
            )}
            <Button size="sm" disabled={busy || analyzing} onClick={onAnalyze}>
              <Sparkles size={15} aria-hidden="true" />{" "}
              {isCompleted
                ? tx("Re-analyze CV", "Phân tích lại CV")
                : tx("Analyze CV", "Phân tích CV")}
            </Button>
            <Button size="sm" variant="secondary" disabled={busy} onClick={onDownload}>
              <Download size={15} aria-hidden="true" /> {tx("Download", "Tải xuống")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="cm-cv-delete-action"
              disabled={busy}
              aria-label={ui("Delete {0}", cv.originalName)}
              title={ui("Delete {0}", cv.originalName)}
              onClick={onDelete}
            >
              <Trash2 size={15} aria-hidden="true" />
              <span>{tx("Delete", "Xóa")}</span>
            </Button>
          </div>
        </div>
      </article>
    </li>
  );
}
