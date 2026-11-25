import { AlertTriangle, FileText, LoaderCircle, Trash2 } from "lucide-react";
import { Button } from "../../../../components/ui/Button";
import { Modal } from "../../../../components/ui/Modal";
import type { CvMetadata } from "../../api";
import { formatCvSize, getCvFileKind } from "./cvPresentation";

type CvDeleteDialogProps = {
  cv: CvMetadata | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function CvDeleteDialog({ cv, deleting, onCancel, onConfirm }: CvDeleteDialogProps) {
  if (!cv) return null;
  const kind = getCvFileKind(cv);

  return (
    <Modal
      role="alertdialog"
      aria-labelledby="cv-delete-title"
      aria-describedby="cv-delete-description"
      onClose={deleting ? () => undefined : onCancel}
      className="cm-cv-delete-dialog"
    >
      <div className="cm-cv-delete-dialog__icon"><AlertTriangle size={22} aria-hidden="true" /></div>
      <p className="cm-cv-eyebrow">Remove document</p>
      <h2 id="cv-delete-title">Delete this CV?</h2>
      <p id="cv-delete-description" className="cm-cv-delete-dialog__copy">This will permanently remove the document and its analysis history from your workspace.</p>
      <div className="cm-cv-delete-file">
        <span className={`cm-cv-file-icon cm-cv-file-icon--${kind}`} aria-hidden="true"><FileText size={19} /><span>{kind.toUpperCase()}</span></span>
        <span className="cm-cv-delete-file__name" title={cv.originalName}>{cv.originalName}</span>
        <span className="cm-cv-delete-file__size">{formatCvSize(cv.sizeBytes)}</span>
      </div>
      <div className="cm-cv-delete-dialog__actions">
        <Button variant="secondary" disabled={deleting} onClick={onCancel}>Keep CV</Button>
        <Button variant="danger" disabled={deleting} onClick={onConfirm}>{deleting ? <><LoaderCircle className="cm-cv-spin" size={16} aria-hidden="true" /> Deleting…</> : <><Trash2 size={16} aria-hidden="true" /> Confirm delete</>}</Button>
      </div>
    </Modal>
  );
}
