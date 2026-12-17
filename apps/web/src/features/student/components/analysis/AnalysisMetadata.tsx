import { useUiCopy } from "../../../../shared/i18n/uiCopy";
import { CalendarClock, Cpu, FileCode2, Network } from "lucide-react";
import { useI18n } from "../../../../shared/i18n";
import type { CvAnalysis } from "../../api/analysisApi";

function formatDate(value: string | null, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

type AnalysisMetadataProps = {
  analysis: CvAnalysis;
};

export function AnalysisMetadata({ analysis }: AnalysisMetadataProps) {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const notRecorded = tx("Not recorded", "Chưa ghi nhận");
  const details = [
    { label: tx("Provider", "Nhà cung cấp AI"), value: analysis.provider, icon: Network },
    { label: tx("Model", "Mô hình"), value: analysis.modelVersion ?? analysis.model, icon: Cpu },
    { label: tx("Prompt version", "Phiên bản prompt"), value: analysis.promptVersion, icon: FileCode2 },
    {
      label: analysis.startedAt ? tx("Started", "Bắt đầu") : tx("Requested", "Thời điểm yêu cầu"),
      value: analysis.startedAt
        ? formatDate(analysis.startedAt, notRecorded)
        : formatDate(analysis.createdAt, notRecorded),
      icon: CalendarClock,
    },
  ].filter((detail) => detail.value);

  return (
    <dl className="cm-analysis-metadata" aria-label={ui("Analysis details")}>
      {details.map(({ label, value, icon: Icon }) => (
        <div className="cm-analysis-metadata__item" key={label}>
          <dt><Icon size={14} aria-hidden="true" />{ui(label)}</dt>
          <dd title={value ?? undefined}>{value}</dd>
        </div>
      ))}
      {analysis.parserVersion && (
        <div className="cm-analysis-metadata__item cm-analysis-metadata__item--parser">
          <dt><FileCode2 size={14} aria-hidden="true" />{tx("Parser", "Trình đọc tệp")}</dt>
          <dd title={analysis.parserVersion}>{analysis.parserVersion}</dd>
        </div>
      )}
      {analysis.completedAt && (
        <div className="cm-analysis-metadata__item cm-analysis-metadata__item--completed">
          <dt><CalendarClock size={14} aria-hidden="true" />{tx("Completed", "Hoàn tất")}</dt>
          <dd>{formatDate(analysis.completedAt, notRecorded)}</dd>
        </div>
      )}
    </dl>
  );
}
