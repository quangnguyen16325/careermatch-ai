import type { CvMetadata } from "../../api";

export type CvFileKind = "pdf" | "docx";

export function getCvFileKind(cv: Pick<CvMetadata, "originalName" | "mimeType">): CvFileKind {
  return cv.mimeType === "application/pdf" || cv.originalName.toLowerCase().endsWith(".pdf")
    ? "pdf"
    : "docx";
}

export function formatCvSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatCvDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function makeCvDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
