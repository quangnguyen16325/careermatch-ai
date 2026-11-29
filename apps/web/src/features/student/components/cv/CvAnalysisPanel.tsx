import { useUiCopy } from "../../../../shared/i18n/uiCopy";
import { AlertCircle, CheckCircle2, Clock3, FileSearch, LoaderCircle, RefreshCw, Sparkles, XCircle } from "lucide-react";
import { Button } from "../../../../components/ui/Button";
import { Card } from "../../../../components/ui/Card";
import type { CvAnalysis } from "../../api/analysisApi";

type CvAnalysisPanelProps = {
  analysis: CvAnalysis | null;
  polling: boolean;
  pollError: string;
  onRefresh: () => void;
};

function statusDetails(analysis: CvAnalysis | null, polling: boolean) {
  if (!analysis) return { label: "Checking analysis status…", icon: LoaderCircle, tone: "pending" };
  if (analysis.status === "COMPLETED") return { label: "Analysis completed", icon: CheckCircle2, tone: "complete" };
  if (analysis.status === "FAILED") return { label: "Analysis failed", icon: XCircle, tone: "failed" };
  if (analysis.status === "PROCESSING") return { label: "Analyzing your CV…", icon: LoaderCircle, tone: "processing" };
  return { label: polling ? "Analysis queued…" : "Analysis queued", icon: Clock3, tone: "queued" };
}

export function CvAnalysisPanel({ analysis, polling, pollError, onRefresh }: CvAnalysisPanelProps) {
  const ui = useUiCopy();
  const status = statusDetails(analysis, polling);
  const StatusIcon = status.icon;

  return (
    <Card as="section" padding="lg" className={`cm-cv-analysis cm-cv-analysis--${status.tone}`} aria-labelledby="cv-analysis-heading">
      <header className="cm-cv-analysis__header">
        <span className="cm-cv-analysis__icon"><Sparkles size={20} aria-hidden="true" /></span>
        <div><p className="cm-cv-eyebrow">{ui("Evidence, ready to review")}</p><h2 id="cv-analysis-heading">{ui("CV analysis")}</h2></div>
        <span className={`cm-cv-analysis-status cm-cv-analysis-status--${status.tone}`} role="status" aria-live="polite"><StatusIcon size={15} className={status.tone === "pending" || status.tone === "processing" ? "cm-cv-spin" : ""} aria-hidden="true" />{status.label}</span>
      </header>

      {analysis && <p className="cm-cv-analysis__provider">{ui("Provider:")} {analysis.provider} {ui("· Model:")} {analysis.modelVersion ?? analysis.model}{analysis.provider === "mock" ? ui(" · Local mock output; this does not measure live AI quality.") : ""}</p>}
      {pollError && <div className="cm-cv-analysis-message cm-cv-analysis-message--warning" role="alert"><AlertCircle size={17} aria-hidden="true" /><p>{ui(pollError)}</p></div>}
      {analysis?.status === "FAILED" && <div className="cm-cv-analysis-message cm-cv-analysis-message--error" role="alert"><XCircle size={17} aria-hidden="true" /><p>{ui("The document could not be analyzed (")}{analysis.errorCode}{ui("). Try a readable text-based PDF or DOCX, or try again when the AI service is available.")}</p></div>}

      {(pollError || analysis?.status !== "COMPLETED") && (
        <Button className="cm-cv-analysis-refresh" variant="secondary" onClick={onRefresh}><RefreshCw size={15} aria-hidden="true" /> {ui("Refresh analysis status")}</Button>
      )}

      {analysis?.status === "COMPLETED" && analysis.result && (
        <div className="cm-cv-analysis-results">
          <div className="cm-cv-analysis-review"><FileSearch size={16} aria-hidden="true" /><p>{ui("Review these suggestions before using them. Your confirmed skills and profile have not changed.")}</p></div>
          <section className="cm-cv-extracted-section" aria-labelledby="extracted-skills-heading">
            <div className="cm-cv-extracted-section__heading"><h3 id="extracted-skills-heading">{ui("Extracted skills")}</h3><span>{analysis.result.skills.length}</span></div>
            {analysis.result.skills.length ? (
              <ul className="cm-cv-extracted-skills">
                {analysis.result.skills.map((skill, index) => (
                  <li className="cm-cv-extracted-skill" key={`${skill.name}-${index}`}>
                    <div><p>{skill.name}</p><span>{Math.round(skill.confidence * 100)}{ui("% confidence")}</span></div>
                    <p className="cm-cv-extracted-skill__evidence">“{skill.evidence}”</p>
                  </li>
                ))}
              </ul>
            ) : <p className="cm-cv-analysis-empty">{ui("No supported skills were found in this document.")}</p>}
          </section>

          <div className="cm-cv-analysis-sections">
            {(["education", "experience", "projects", "certificates"] as const).map((section) => analysis.result![section]?.length ? (
              <section className="cm-cv-analysis-extract" key={section}>
                <h3>{section}</h3>
                <ul>{analysis.result![section]!.map((text, index) => <li key={`${section}-${index}`}>{text}</li>)}</ul>
              </section>
            ) : null)}
          </div>
          {analysis.result.careerGoal && <section className="cm-cv-career-goal"><p className="cm-cv-eyebrow">{ui("Career direction")}</p><p>{analysis.result.careerGoal}</p></section>}
        </div>
      )}
    </Card>
  );
}
