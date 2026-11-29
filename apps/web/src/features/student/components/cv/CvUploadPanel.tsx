import { useUiCopy } from "../../../../shared/i18n/uiCopy";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { ArrowUpFromLine, FileUp, FolderOpen, LockKeyhole } from "lucide-react";
import { Button } from "../../../../components/ui/Button";
import { Card } from "../../../../components/ui/Card";
import { useI18n } from "../../../../shared/i18n";
import { validateCvUpload } from "../../api/analysisApi";
import type { CvUploadProgress as UploadProgress } from "../../api";
import { CvUploadProgress } from "./CvUploadProgress";

type CvUploadPanelProps = {
  file: File | null;
  onFileChange: (file: File | null) => void;
  onUpload: (event: FormEvent<HTMLFormElement>) => void;
  uploading: boolean;
  progress: UploadProgress | null;
  uploadError: string;
  consent?: boolean;
  onConsentChange?: (consent: boolean) => void;
  onRetry: () => void;
};

export function CvUploadPanel({
  file,
  onFileChange,
  onUpload,
  uploading,
  progress,
  uploadError,
  onRetry,
}: CvUploadPanelProps) {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const validationError = file ? validateCvUpload(file) : null;

  useEffect(() => {
    if (!file && inputRef.current) inputRef.current.value = "";
  }, [file]);

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    onFileChange(event.target.files?.[0] ?? null);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (uploading) return;
    const selected = event.dataTransfer.files.item(0);
    if (selected) onFileChange(selected);
  }

  return (
    <Card as="section" padding="lg" className="cm-cv-upload-card" aria-labelledby="cv-upload-heading">
      <div className="cm-cv-section-header">
        <div className="cm-cv-section-header__icon"><FileUp size={19} aria-hidden="true" /></div>
        <div>
          <p className="cm-cv-eyebrow">{tx("Private document storage", "Lưu trữ tài liệu riêng tư")}</p>
          <h2 id="cv-upload-heading">{tx("Upload your CV", "Tải lên CV của bạn")}</h2>
          <p>{tx("Keep your experience in one place, ready to review and use.", "Lưu giữ hồ sơ kinh nghiệm tại một nơi, sẵn sàng phân tích AI và ứng tuyển.")}</p>
        </div>
      </div>

      <form className="cm-cv-upload-form" onSubmit={onUpload}>
        <div
          className={`cm-cv-dropzone${dragging ? " is-dragging" : ""}${file ? " has-file" : ""}${validationError ? " has-error" : ""}`}
          onDragEnter={(event) => { event.preventDefault(); if (!uploading) setDragging(true); }}
          onDragOver={(event) => { event.preventDefault(); if (!uploading) setDragging(true); }}
          onDragLeave={(event) => { if (event.currentTarget === event.target) setDragging(false); }}
          onDrop={handleDrop}
          role="group"
          aria-label={ui("CV upload drop zone")}
          aria-busy={uploading}
        >
          <input
            ref={inputRef}
            className="cm-cv-visually-hidden"
            id="cv-file"
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            disabled={uploading}
            onChange={pickFile}
          />
          <label htmlFor="cv-file" className="cm-cv-visually-hidden">{ui("CV document")}</label>
          {!file ? (
            <div className="cm-cv-dropzone__prompt">
              <span className="cm-cv-upload-illustration"><ArrowUpFromLine size={23} aria-hidden="true" /></span>
              <div>
                <p className="cm-cv-dropzone__title">{tx("Drag and drop your CV here", "Kéo thả tệp CV vào đây")}</p>
                <p className="cm-cv-dropzone__subtitle">{tx("or choose a document from your device", "hoặc chọn tệp từ thiết bị của bạn")}</p>
              </div>
              <Button type="button" variant="secondary" size="md" disabled={uploading} onClick={() => inputRef.current?.click()}>
                <FolderOpen size={16} aria-hidden="true" /> {tx("Browse files", "Chọn tệp")}
              </Button>
              <span className="cm-cv-supported-formats">{tx("PDF or DOCX", "PDF hoặc DOCX")} <span aria-hidden="true">·</span> {tx("up to 10 MiB", "tối đa 10 MiB")}</span>
            </div>
          ) : (
            <div className="cm-cv-selected-file">
              <div className="cm-cv-selected-file__label"><span>{tx("Selected document", "Tài liệu đã chọn")}</span><button type="button" className="cm-cv-inline-action" disabled={uploading} onClick={() => inputRef.current?.click()}>{tx("Replace file", "Đổi tệp khác")}</button></div>
              <CvUploadProgress
                file={file}
                uploading={uploading}
                percentage={progress?.percentage ?? null}
                error={validationError ?? uploadError}
                onRemove={() => onFileChange(null)}
                onRetry={validationError ? undefined : onRetry}
              />
            </div>
          )}
        </div>

        {validationError && <p className="cm-cv-validation-error" role="alert">{ui(validationError)}</p>}

        <div className="cm-cv-upload-footer">
          <div className="cm-cv-privacy-note">
            <span className="cm-cv-privacy-note__icon"><LockKeyhole size={15} aria-hidden="true" /></span>
            <p><strong>{tx("Your CV stays private.", "CV của bạn luôn riêng tư.")}</strong><span>{tx("Only you can view or manage your uploaded documents.", "Chỉ bạn mới có quyền xem và quản lý tài liệu đã tải lên.")}</span></p>
          </div>
          <Button type="submit" size="lg" className="cm-cv-upload-button" disabled={!file || uploading}>
            {uploading ? <><span className="cm-cv-button-spinner" aria-hidden="true" /> {tx("Uploading CV…", "Đang tải lên…")}</> : <><ArrowUpFromLine size={17} aria-hidden="true" /> {tx("Upload CV", "Tải lên CV")}</>}
          </Button>
        </div>
      </form>
    </Card>
  );
}
