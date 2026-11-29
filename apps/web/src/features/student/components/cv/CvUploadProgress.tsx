import { useUiCopy } from "../../../../shared/i18n/uiCopy";
import { Check, FileText, LoaderCircle, TriangleAlert } from "lucide-react";
import { formatCvSize, getCvFileKind } from "./cvPresentation";

type CvUploadProgressProps = {
  file: File;
  uploading: boolean;
  percentage: number | null;
  error?: string;
  onRemove: () => void;
  onRetry?: () => void;
};

export function CvUploadProgress({
  file,
  uploading,
  percentage,
  error,
  onRemove,
  onRetry,
}: CvUploadProgressProps) {
  const ui = useUiCopy();
  const kind = getCvFileKind({ originalName: file.name, mimeType: file.type });

  return (
    <div className={`cm-cv-file-preview${error ? " cm-cv-file-preview--error" : ""}`} aria-live="polite">
      <span className={`cm-cv-file-icon cm-cv-file-icon--${kind}`} aria-hidden="true">
        <FileText size={20} />
        <span>{kind.toUpperCase()}</span>
      </span>
      <div className="cm-cv-file-preview__details">
        <div className="cm-cv-file-preview__topline">
          <span className="cm-cv-file-preview__name" title={file.name}>{file.name}</span>
          <span className="cm-cv-file-preview__size">{formatCvSize(file.size)}</span>
        </div>
        {uploading ? (
          <>
            <div className="cm-cv-progress-track" role="progressbar" aria-label={ui("Uploading {0}", file.name)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage ?? undefined}>
              <span className={percentage === null ? "cm-cv-progress-bar cm-cv-progress-bar--indeterminate" : "cm-cv-progress-bar"} style={percentage === null ? undefined : { width: `${percentage}%` }} />
            </div>
            <span className="cm-cv-file-preview__status"><LoaderCircle size={14} className="cm-cv-spin" aria-hidden="true" /> {ui("Uploading")}{percentage === null ? ui(" your CV") : ` · ${percentage}%`}</span>
          </>
        ) : error ? (
          <div className="cm-cv-file-preview__error-row">
            <span><TriangleAlert size={14} aria-hidden="true" /> {ui(error)}</span>
            {onRetry && <button type="button" className="cm-cv-inline-action" onClick={onRetry}>{ui("Try again")}</button>}
          </div>
        ) : (
          <span className="cm-cv-file-preview__status cm-cv-file-preview__status--ready"><Check size={14} aria-hidden="true" /> {ui("Ready to upload")}</span>
        )}
      </div>
      {!uploading && <button type="button" className="cm-cv-icon-button" aria-label={ui("Remove {0}", file.name)} onClick={onRemove}><span aria-hidden="true">×</span></button>}
    </div>
  );
}
