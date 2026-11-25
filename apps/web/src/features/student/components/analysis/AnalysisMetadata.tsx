import { CalendarClock, Cpu, FileCode2, Network } from "lucide-react";
import type { CvAnalysis } from "../../api/analysisApi";

function formatDate(value: string | null) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

type AnalysisMetadataProps = {
  analysis: CvAnalysis;
};

export function AnalysisMetadata({ analysis }: AnalysisMetadataProps) {
  const details = [
    { label: "Provider", value: analysis.provider, icon: Network },
    { label: "Model", value: analysis.modelVersion ?? analysis.model, icon: Cpu },
    { label: "Prompt version", value: analysis.promptVersion, icon: FileCode2 },
    { label: analysis.startedAt ? "Started" : "Requested", value: analysis.startedAt ? formatDate(analysis.startedAt) : formatDate(analysis.createdAt), icon: CalendarClock },
  ].filter((detail) => detail.value);

  return (
    <dl className="cm-analysis-metadata" aria-label="Analysis details">
      {details.map(({ label, value, icon: Icon }) => (
        <div className="cm-analysis-metadata__item" key={label}>
          <dt><Icon size={14} aria-hidden="true" />{label}</dt>
          <dd title={value ?? undefined}>{value}</dd>
        </div>
      ))}
      {analysis.parserVersion && (
        <div className="cm-analysis-metadata__item cm-analysis-metadata__item--parser">
          <dt><FileCode2 size={14} aria-hidden="true" />Parser</dt>
          <dd title={analysis.parserVersion}>{analysis.parserVersion}</dd>
        </div>
      )}
      {analysis.completedAt && (
        <div className="cm-analysis-metadata__item cm-analysis-metadata__item--completed">
          <dt><CalendarClock size={14} aria-hidden="true" />Completed</dt>
          <dd>{formatDate(analysis.completedAt)}</dd>
        </div>
      )}
    </dl>
  );
}
