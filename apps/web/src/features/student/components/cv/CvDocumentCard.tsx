import { CalendarDays, Download, FileText, Sparkles, Trash2 } from "lucide-react";
import type { CvMetadata } from "../../api";
import { Button } from "../../../../components/ui/Button";
import { formatCvDate, formatCvSize, getCvFileKind } from "./cvPresentation";

type CvDocumentCardProps = {
  cv: CvMetadata;
  busy: boolean;
  analyzing: boolean;
  onDownload: () => void;
  onAnalyze: () => void;
  onDelete: () => void;
};

export function CvDocumentCard({ cv, busy, analyzing, onDownload, onAnalyze, onDelete }: CvDocumentCardProps) {
  const kind = getCvFileKind(cv);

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
            <span className="cm-cv-document-status"><span /> Uploaded</span>
          </div>
          <div className="cm-cv-document-meta">
            <span>{kind.toUpperCase()}</span>
            <span aria-hidden="true">·</span>
            <span>{formatCvSize(cv.sizeBytes)}</span>
            <span aria-hidden="true">·</span>
            <span className="cm-cv-date"><CalendarDays size={13} aria-hidden="true" /> {formatCvDate(cv.createdAt)}</span>
          </div>
          <div className="cm-cv-document-actions">
            <Button size="sm" variant="secondary" disabled={busy} onClick={onDownload}><Download size={15} aria-hidden="true" /> Download</Button>
            <Button size="sm" disabled={busy || analyzing} onClick={onAnalyze}><Sparkles size={15} aria-hidden="true" /> Analyze CV</Button>
            <Button size="sm" variant="ghost" className="cm-cv-delete-action" disabled={busy} aria-label="Delete" title={`Delete ${cv.originalName}`} onClick={onDelete}><Trash2 size={15} aria-hidden="true" /><span>Delete</span></Button>
          </div>
        </div>
      </article>
    </li>
  );
}
