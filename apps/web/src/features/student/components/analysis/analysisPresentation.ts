import { CheckCircle2, CircleHelp, LoaderCircle, XCircle } from "lucide-react";
import type { CvAnalysisStatus } from "../../api/analysisApi";

export type StatusPresentation = {
  title: string;
  detail: string;
  tone: "queued" | "processing" | "complete" | "failed" | "unknown";
  icon: typeof CircleHelp;
};

type TxFn = (en: string, vi: string) => string;
const defaultTx: TxFn = (en) => en;

export type AnalysisFailurePresentation = {
  detail: string;
  canRetry: boolean;
};

export function getAnalysisFailurePresentation(
  errorCode: string | null,
  tx: TxFn = defaultTx,
): AnalysisFailurePresentation {
  switch (errorCode) {
    case "CV_FILE_NOT_FOUND":
      return {
        detail: tx(
          "The CV file is missing from storage. Upload the CV again before analyzing it.",
          "Không tìm thấy tệp CV trong bộ nhớ. Vui lòng tải CV lên lại trước khi phân tích.",
        ),
        canRetry: false,
      };
    case "CV_FILE_INTEGRITY_ERROR":
      return {
        detail: tx(
          "The stored CV could not be verified. Upload the CV again before analyzing it.",
          "Không thể xác minh tệp CV đã lưu. Vui lòng tải CV lên lại trước khi phân tích.",
        ),
        canRetry: false,
      };
    case "CV_STORAGE_ACCESS_FAILED":
      return {
        detail: tx(
          "The stored CV could not be opened. Your CV and profile are unchanged; try again after storage access is restored.",
          "Không thể mở CV đã lưu. CV và hồ sơ của bạn không thay đổi; hãy thử lại khi bộ nhớ hoạt động.",
        ),
        canRetry: true,
      };
    case "CV_STORAGE_UNAVAILABLE":
      return {
        detail: tx(
          "CV storage is temporarily unavailable. Your uploaded CV remains saved; try again later without uploading it again.",
          "Bộ nhớ CV tạm thời không khả dụng. CV của bạn vẫn được lưu; hãy thử lại sau mà không cần tải lên lại.",
        ),
        canRetry: true,
      };
    case "AI_UNAVAILABLE":
    case "AI_TIMEOUT":
    case "AI_BUSY":
    case "AI_RATE_LIMITED":
      return {
        detail: tx(
          "The AI analysis service is temporarily unavailable. Your uploaded CV remains saved; try again later.",
          "Dịch vụ phân tích AI tạm thời không khả dụng. CV của bạn vẫn được lưu; hãy thử lại sau.",
        ),
        canRetry: true,
      };
    case "AI_INVALID_RESPONSE":
      return {
        detail: tx(
          "Your CV was read, but the AI result could not be verified. Start a new analysis using the same file.",
          "Hệ thống đã đọc được CV nhưng chưa xác minh được kết quả AI trả về. Bạn có thể phân tích lại với tệp này.",
        ),
        canRetry: true,
      };
    case "CV_TEXT_UNREADABLE":
    case "CV_TEXT_EXTRACTION_FAILED":
    case "CV_PDF_PARSE_FAILED":
      return {
        detail: tx(
          "Text could not be extracted from this document. Use a text-based PDF with selectable text or a DOCX file.",
          "Không thể trích xuất văn bản từ tài liệu. Hãy dùng PDF có thể chọn văn bản hoặc tệp DOCX.",
        ),
        canRetry: false,
      };
    case "CV_TEXT_TOO_LONG":
    case "CV_DOCUMENT_LIMIT_EXCEEDED":
    case "FILE_TOO_LARGE":
    case "UNSUPPORTED_CV_TYPE":
      return {
        detail: tx(
          "This document exceeds the supported format or size limits. Choose a supported PDF or DOCX file within the upload limit.",
          "Tài liệu vượt quá giới hạn định dạng hoặc dung lượng. Hãy chọn PDF hoặc DOCX trong giới hạn tải lên.",
        ),
        canRetry: false,
      };
    default:
      return {
        detail: tx(
          "This analysis stopped without changing your CV or profile. Review the service reason before retrying.",
          "Lượt phân tích đã dừng mà không thay đổi CV hay hồ sơ. Hãy kiểm tra nguyên nhân trước khi thử lại.",
        ),
        canRetry: true,
      };
  }
}

export function getAnalysisStatusPresentation(
  status: CvAnalysisStatus | null,
  tx: TxFn = defaultTx,
): StatusPresentation {
  switch (status) {
    case "QUEUED":
      return {
        title: tx("Waiting for analysis", "Đang chờ phân tích"),
        detail: tx("Your request is safely queued for a worker.", "Yêu cầu của bạn đã được xếp hàng chờ hệ thống xử lý."),
        tone: "queued",
        icon: CircleHelp,
      };
    case "PROCESSING":
      return {
        title: tx("Analysis in progress", "Đang phân tích CV"),
        detail: tx("We are extracting document evidence. Exact completion progress is not provided by the service.", "Hệ thống đang đọc nội dung và trích xuất kỹ năng từ CV của bạn."),
        tone: "processing",
        icon: LoaderCircle,
      };
    case "COMPLETED":
      return {
        title: tx("Analysis completed", "Phân tích hoàn tất"),
        detail: tx("Your results are ready to review.", "Kết quả phân tích đã sẵn sàng để bạn xem và xác nhận."),
        tone: "complete",
        icon: CheckCircle2,
      };
    case "FAILED":
      return {
        title: tx("Analysis could not finish", "Phân tích không thể hoàn tất"),
        detail: tx("Your CV and saved profile remain unchanged.", "CV và hồ sơ đã lưu của bạn không bị thay đổi."),
        tone: "failed",
        icon: XCircle,
      };
    default:
      return {
        title: tx("Analysis status unavailable", "Chưa có trạng thái phân tích"),
        detail: tx("Refresh the status to check the latest result.", "Nhấn làm mới để kiểm tra kết quả mới nhất."),
        tone: "unknown",
        icon: CircleHelp,
      };
  }
}
