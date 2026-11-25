import { CheckCircle2, CircleHelp, LoaderCircle, XCircle } from "lucide-react";
import type { CvAnalysisStatus } from "../../api/analysisApi";

export type StatusPresentation = {
  title: string;
  detail: string;
  tone: "queued" | "processing" | "complete" | "failed" | "unknown";
  icon: typeof CircleHelp;
};

export function getAnalysisStatusPresentation(status: CvAnalysisStatus | null): StatusPresentation {
  switch (status) {
    case "QUEUED":
      return { title: "Waiting for analysis", detail: "Your request is safely queued for a worker.", tone: "queued", icon: CircleHelp };
    case "PROCESSING":
      return { title: "Analysis in progress", detail: "We are extracting document evidence. Exact completion progress is not provided by the service.", tone: "processing", icon: LoaderCircle };
    case "COMPLETED":
      return { title: "Analysis completed", detail: "Your results are ready to review.", tone: "complete", icon: CheckCircle2 };
    case "FAILED":
      return { title: "Analysis could not finish", detail: "Your CV and saved profile remain unchanged.", tone: "failed", icon: XCircle };
    default:
      return { title: "Analysis status unavailable", detail: "Refresh the status to check the latest result.", tone: "unknown", icon: CircleHelp };
  }
}
