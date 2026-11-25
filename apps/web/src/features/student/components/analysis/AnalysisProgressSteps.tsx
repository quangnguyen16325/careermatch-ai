import { Check, Circle, LoaderCircle, X } from "lucide-react";
import type { CvAnalysisStatus } from "../../api/analysisApi";

type AnalysisProgressStepsProps = {
  status: CvAnalysisStatus | null;
};

const steps = [
  { key: "QUEUED", label: "Request received", description: "Your CV is in the secure queue." },
  { key: "PROCESSING", label: "Reviewing content", description: "The analysis worker is reading your document." },
  { key: "COMPLETED", label: "Results ready", description: "Evidence is ready for you to review." },
] as const;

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
  const failed = status === "FAILED";

  return (
    <ol className={`cm-analysis-steps${failed ? " cm-analysis-steps--failed" : ""}`} aria-label="Analysis stages">
      {steps.map((step, index) => {
        const state = stepState(status, index);
        const message = failed && index === 1 ? "This run stopped before completion." : step.description;

        return (
          <li className={`cm-analysis-step cm-analysis-step--${state}`} key={step.key}>
            <span className="cm-analysis-step__marker"><StepIcon state={state} /></span>
            <span className="cm-analysis-step__copy">
              <strong>{failed && index === 1 ? "Analysis stopped" : step.label}</strong>
              <span>{message}</span>
            </span>
            {index < steps.length - 1 && <span className="cm-analysis-step__connector" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}
