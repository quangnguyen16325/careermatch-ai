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
