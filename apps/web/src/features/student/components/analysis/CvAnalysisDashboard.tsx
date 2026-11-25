import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  BookOpenCheck,
  BriefcaseBusiness,
  FileSearch,
  FolderKanban,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { Button } from "../../../../components/ui/Button";
import { Card } from "../../../../components/ui/Card";
import type { CvAnalysis } from "../../api/analysisApi";
import { AnalysisMetadata } from "./AnalysisMetadata";
import { AnalysisProgressSteps } from "./AnalysisProgressSteps";
import { ExtractedSkillsPanel } from "./ExtractedSkillsPanel";
import { getAnalysisStatusPresentation } from "./analysisPresentation";

type CvAnalysisDashboardProps = {
  analysis: CvAnalysis | null;
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onRetryAnalysis: () => void;
};

const resultSections = [
  { key: "experience", title: "Experience", description: "Roles and responsibilities mentioned in the CV.", icon: BriefcaseBusiness },
  { key: "education", title: "Education", description: "Education details returned by the analysis.", icon: BookOpenCheck },
  { key: "projects", title: "Projects", description: "Projects identified in the document.", icon: FolderKanban },
  { key: "certificates", title: "Certificates", description: "Certifications and credentials identified.", icon: BadgeCheck },
] as const;

function AnalysisSkeleton() {
  return (
    <Card as="section" padding="lg" className="cm-analysis-dashboard cm-analysis-dashboard--loading" aria-labelledby="cv-analysis-title" aria-busy="true">
      <div className="cm-analysis-dashboard__heading">
        <span className="cm-analysis-dashboard__glyph"><Sparkles size={20} aria-hidden="true" /></span>
        <div><p className="cm-analysis-overline">Career document intelligence</p><h2 id="cv-analysis-title">CV analysis</h2></div>
      </div>
      <div className="cm-analysis-skeleton" role="status" aria-label="Loading analysis result">
        <span className="cm-analysis-skeleton__line cm-analysis-skeleton__line--long" />
        <span className="cm-analysis-skeleton__line cm-analysis-skeleton__line--short" />
        <span className="cm-analysis-skeleton__stage" />
        <span className="cm-analysis-skeleton__stage" />
        <span className="cm-analysis-skeleton__stage" />
      </div>
    </Card>
  );
}

function AnalysisLoadError({ error, onRefresh }: { error: string; onRefresh: () => void }) {
  return (
    <Card as="section" padding="lg" className="cm-analysis-dashboard cm-analysis-dashboard--error" aria-labelledby="cv-analysis-title">
      <div className="cm-analysis-load-error" role="alert">
        <span className="cm-analysis-load-error__icon"><AlertTriangle size={20} aria-hidden="true" /></span>
        <div className="cm-analysis-load-error__content">
          <p className="cm-analysis-overline">Status check needs attention</p>
          <h2 id="cv-analysis-title">We could not load this analysis</h2>
          <p>{error}</p>
          <p className="cm-analysis-load-error__hint">Check your connection or sign-in, then refresh. This only checks the existing request.</p>
          <Button variant="secondary" onClick={onRefresh}><RefreshCw size={15} aria-hidden="true" /> Refresh analysis status</Button>
        </div>
      </div>
    </Card>
  );
}

function AnalysisResults({ analysis }: { analysis: CvAnalysis }) {
  const result = analysis.result;
  if (!result) {
    return (
      <div className="cm-analysis-empty cm-analysis-empty--result" role="status">
        <span><FileSearch size={21} aria-hidden="true" /></span>
        <div><h3>No structured result was returned</h3><p>The service completed the request without a result payload. Your saved profile was not changed.</p></div>
      </div>
    );
  }

  const hasSections = resultSections.some(({ key }) => result[key].length > 0);

  return (
    <div className="cm-analysis-results">
      <div className="cm-analysis-results__advisory">
        <span><FileSearch size={16} aria-hidden="true" /></span>
        <p>Review the evidence below before using it. Analysis suggestions never update your confirmed profile automatically.</p>
      </div>
      <ExtractedSkillsPanel skills={result.skills} catalogSkills={analysis.catalogSkills} />

      {hasSections || result.careerGoal ? (
        <div className="cm-analysis-facts">
          <div className="cm-analysis-subheading">
            <div><p className="cm-analysis-overline">Other document evidence</p><h3>What the analysis found</h3></div>
            <span><ArrowUpRight size={15} aria-hidden="true" /> Suggestions</span>
          </div>
          <div className="cm-analysis-facts__grid">
            {resultSections.map(({ key, title, description, icon: Icon }) => {
              const entries = result[key];
              if (!entries.length) return null;
              return (
                <section className="cm-analysis-fact-card" key={key} aria-labelledby={`analysis-${key}-title`}>
                  <header><span><Icon size={16} aria-hidden="true" /></span><div><h4 id={`analysis-${key}-title`}>{title}</h4><p>{description}</p></div><b>{entries.length}</b></header>
                  <ul>{entries.map((entry, index) => <li key={`${key}-${index}`}>{entry}</li>)}</ul>
                </section>
              );
            })}
            {result.careerGoal && (
              <section className="cm-analysis-career-goal" aria-labelledby="analysis-career-goal-title">
                <span><Sparkles size={16} aria-hidden="true" /></span>
                <div><p className="cm-analysis-overline">Career direction</p><h4 id="analysis-career-goal-title">Career goal mentioned</h4><p>{result.careerGoal}</p></div>
              </section>
            )}
          </div>
        </div>
      ) : (
        <p className="cm-analysis-no-sections">No additional education, experience, project, certificate, or career-goal details were returned.</p>
      )}
    </div>
  );
}

export function CvAnalysisDashboard({ analysis, loading, error, onRefresh, onRetryAnalysis }: CvAnalysisDashboardProps) {
  if (loading && !analysis) return <AnalysisSkeleton />;
  if (!analysis && error) return <AnalysisLoadError error={error} onRefresh={onRefresh} />;
  if (!analysis) return <AnalysisLoadError error="No analysis details are available yet." onRefresh={onRefresh} />;

  const status = getAnalysisStatusPresentation(analysis.status);
  const StatusIcon = status.icon;

  return (
    <Card as="section" padding="lg" className={`cm-analysis-dashboard cm-analysis-dashboard--${status.tone}`} aria-labelledby="cv-analysis-title">
      <header className="cm-analysis-dashboard__header">
        <div className="cm-analysis-dashboard__heading">
          <span className="cm-analysis-dashboard__glyph"><Sparkles size={20} aria-hidden="true" /></span>
          <div><p className="cm-analysis-overline">Career document intelligence</p><h2 id="cv-analysis-title">CV analysis</h2></div>
        </div>
        <div className={`cm-analysis-status-badge cm-analysis-status-badge--${status.tone}`} role="status" aria-live="polite">
          <StatusIcon size={16} aria-hidden="true" className={status.tone === "processing" ? "cm-analysis-spin" : ""} />
          <span>{status.title}</span>
        </div>
      </header>

      <div className="cm-analysis-status-copy"><h3>{status.detail}</h3>{analysis.status === "PROCESSING" && <p>Progress percentages are not available for this job, so the indicator reflects activity only.</p>}</div>
      {error && <div className="cm-analysis-refresh-error" role="alert"><AlertTriangle size={16} aria-hidden="true" /><p>{error} The last known analysis status is still shown below.</p><Button size="sm" variant="secondary" onClick={onRefresh}><RefreshCw size={14} aria-hidden="true" /> Try again</Button></div>}
      <AnalysisProgressSteps status={analysis.status} />

      {analysis.status === "PROCESSING" && (
        <div className="cm-analysis-activity" role="progressbar" aria-valuetext="CV analysis is running; exact progress is unavailable.">
          <span className="cm-analysis-activity__bar" />
        </div>
      )}

      {analysis.status === "FAILED" && (
        <div className="cm-analysis-failure" role="alert">
          <span><AlertTriangle size={19} aria-hidden="true" /></span>
          <div><h3>This analysis stopped without changing your CV or profile.</h3><p>{analysis.errorCode ? `Service reason: ${analysis.errorCode}. ` : ""}Use a readable, text-based PDF or DOCX and check that the analysis service is available before starting another run.</p></div>
          <Button variant="secondary" onClick={onRetryAnalysis}><RotateCcw size={15} aria-hidden="true" /> Start a new analysis</Button>
        </div>
      )}

      {(analysis.status === "QUEUED" || analysis.status === "PROCESSING") && (
        <div className="cm-analysis-running-note" role="status"><LoaderCircle size={16} aria-hidden="true" className="cm-analysis-spin" /><p>{analysis.status === "QUEUED" ? "The request is saved and waiting for a worker." : "The worker is processing your document."} You can safely refresh this status.</p></div>
      )}

      {analysis.status === "COMPLETED" && <AnalysisResults analysis={analysis} />}
      {analysis.provider === "mock" && <p className="cm-analysis-mock-note" role="note">Local mock output — useful for integration checks, but it does not measure live AI quality.</p>}
      <AnalysisMetadata analysis={analysis} />

      <footer className="cm-analysis-dashboard__footer">
        <p><span className="cm-analysis-privacy-mark"><BadgeCheck size={14} aria-hidden="true" /></span> Your CV stays in your private Student workspace.</p>
        <Button variant="secondary" onClick={onRefresh}><RefreshCw size={15} aria-hidden="true" /> Refresh status</Button>
      </footer>
    </Card>
  );
}
