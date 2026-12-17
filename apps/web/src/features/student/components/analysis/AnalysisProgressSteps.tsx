import { useUiCopy } from "../../../../shared/i18n/uiCopy";
import { Check, Circle, LoaderCircle, X } from "lucide-react";
import { useI18n } from "../../../../shared/i18n";
import type { CvAnalysisStatus } from "../../api/analysisApi";

type AnalysisProgressStepsProps = {
  status: CvAnalysisStatus | null;
};

function stepState(status: CvAnalysisStatus | null, index: number) {
  if (status === "FAILED") return index === 0 ? "complete" : index === 1 ? "failed" : "upcoming";
  if (!status) return "upcoming";
  const current = status === "QUEUED" ? 0 : status === "PROCESSING" ? 1 : 2;
  if (index < current) return "complete";
  if (index > current) return "upcoming";
  return status === "COMPLETED" ? "complete" : "current";
}

function StepIcon({ state }: { state: string }) {
  if (state === "complete") return <Check size={15} aria-hidden="true" />;
  if (state === "current") return <LoaderCircle size={15} aria-hidden="true" className="cm-analysis-spin" />;
  if (state === "failed") return <X size={15} aria-hidden="true" />;
  return <Circle size={14} aria-hidden="true" />;
}

export function AnalysisProgressSteps({ status }: AnalysisProgressStepsProps) {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const failed = status === "FAILED";
  const steps = [
    {
      key: "QUEUED",
      label: tx("Request received", "Đã tiếp nhận yêu cầu"),
      description: tx("Your CV is in the secure queue.", "CV của bạn đã vào hàng đợi bảo mật."),
    },
    {
      key: "PROCESSING",
      label: tx("Reviewing content", "Đang đọc nội dung"),
      description: tx("The analysis worker is reading your document.", "Hệ thống AI đang phân tích tài liệu của bạn."),
    },
    {
      key: "COMPLETED",
      label: tx("Results ready", "Kết quả sẵn sàng"),
      description: tx("Evidence is ready for you to review.", "Dữ liệu trích xuất đã sẵn sàng để kiểm tra."),
    },
  ] as const;

  return (
    <ol className={`cm-analysis-steps${failed ? " cm-analysis-steps--failed" : ""}`} aria-label={ui("Analysis stages")}>
      {steps.map((step, index) => {
        const state = stepState(status, index);
        const message =
          failed && index === 1
            ? tx("This run stopped before completion.", "Lượt phân tích này đã dừng trước khi hoàn tất.")
            : step.description;

        return (
          <li className={`cm-analysis-step cm-analysis-step--${state}`} key={step.key}>
            <span className="cm-analysis-step__marker"><StepIcon state={state} /></span>
            <span className="cm-analysis-step__copy">
              <strong>{failed && index === 1 ? tx("Analysis stopped", "Phân tích bị dừng") : step.label}</strong>
              <span>{message}</span>
            </span>
            {index < steps.length - 1 && <span className="cm-analysis-step__connector" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}
