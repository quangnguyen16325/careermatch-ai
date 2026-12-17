import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { Sparkle } from "@phosphor-icons/react";
import { Card } from "../../../components/ui/Card";
import type { CandidateMatchExplanation } from "./types";
import { getMatchScoreLabel } from "./matchExplanationView";

function MatchExplanationCard({
  match,
}: {
  match: CandidateMatchExplanation | null;
}) {
  const ui = useUiCopy();
  const projectEvidence =
    match?.supportingEvidence.filter((item) => item.source === "PROJECT") ?? [];
  const experienceEvidence =
    match?.supportingEvidence.filter((item) => item.source === "EXPERIENCE") ??
    [];
  const errorCode = match?.errorCode;
  const visibleErrorCode =
    errorCode && /^[A-Z0-9_]{1,64}$/.test(errorCode) ? errorCode : null;
  if (!match) {
    return (
      <Card>
        <h3 className="flex items-center gap-2 font-bold text-slate-900">
          <span className="cm-icon-badge cm-icon-badge--violet size-7 rounded-lg" aria-hidden="true">
            <Sparkle size={15} weight="duotone" />
          </span>
          {ui("Match explanation")}
        </h3>
        <p className="mt-2 text-sm text-slate-600">
          {ui("Match calculation pending")}
        </p>
      </Card>
    );
  }

  return (
    <Card
      aria-labelledby="match-explanation-heading"
      className="border-indigo-200/80 bg-gradient-to-br from-indigo-50/55 via-white to-emerald-50/40"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            className="flex items-center gap-2 font-bold text-slate-950"
            id="match-explanation-heading"
          >
            <span className="cm-icon-badge cm-icon-badge--violet size-7 rounded-lg" aria-hidden="true">
              <Sparkle size={15} weight="duotone" />
            </span>
            {ui("Match explanation")}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {ui("Display only; no score is calculated in this frontend.")}
          </p>
        </div>
        <p className="rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-violet-50 px-3.5 py-2 text-sm font-extrabold text-indigo-900 shadow-2xs">
          {match.status === "COMPLETED"
            ? getMatchScoreLabel(match.score)
            : ui(
                match.status === "PROCESSING"
                  ? "Match calculation in progress"
                  : match.status === "FAILED"
                    ? "Match calculation failed"
                    : match.status === "STALE"
                      ? "Match recalculation required"
                      : match.status === "PENDING"
                        ? "Match calculation pending"
                        : match.status === "SOURCE_UNAVAILABLE"
                          ? "Submitted CV analysis unavailable"
                          : match.status === "INSUFFICIENT_EVIDENCE"
                            ? "CV analysis contains insufficient skill evidence"
                      : "Match score unavailable",
              )}
        </p>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <SkillList title={ui("Matched skills")} values={match.matchedSkills} tone="matched" />
        <SkillList title={ui("Missing skills")} values={match.missingSkills} tone="missing" />
      </div>
      <p className="mt-4 text-sm leading-6 text-slate-700">
        {match.explanation ?? ui("No explanation was provided.")}
      </p>
      {match.requirementsSource === "DESCRIPTION_INFERRED" ? (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
          {ui("Job skills were inferred from the description; this score is an estimate, not employer-tagged requirements.")}
        </p>
      ) : null}
      <section className="mt-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          {ui("Project relevance evidence")}
        </h4>
        {projectEvidence.length ? (
          <ul className="mt-2 space-y-2 text-sm leading-5 text-slate-700">
            {projectEvidence.map((item, index) => (
              <li key={`${item.skill}-${index}`}>
                <strong>{item.skill}:</strong> {item.excerpt}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-slate-500">
            {ui(
              match.status === "FAILED"
                ? "Project evidence could not be linked because matching failed."
                : match.status === "SOURCE_UNAVAILABLE"
                  ? "Project evidence is unavailable because the submitted CV analysis is unavailable."
                  : match.status === "INSUFFICIENT_EVIDENCE"
                    ? "Project evidence could not be linked because skill evidence is insufficient."
                    : match.status === "PROCESSING" || match.status === "PENDING"
                      ? "Project evidence will appear after the match calculation completes."
                      : "No project evidence was linked from the submitted CV analysis.",
            )}
          </p>
        )}
        <p className="mt-2 text-xs text-slate-500">
          {ui("Project and experience evidence is context only and is not scored separately.")}
        </p>
      </section>
      {experienceEvidence.length ? (
        <section className="mt-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            {ui("Experience evidence")}
          </h4>
          <ul className="mt-2 space-y-2 text-sm leading-5 text-slate-700">
            {experienceEvidence.map((item, index) => (
              <li key={`${item.skill}-${index}`}>
                <strong>{item.skill}:</strong> {item.excerpt}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="mt-3 text-xs font-medium text-slate-500">
        {match.engineVersion
          ? ui("Engine {0}", match.engineVersion)
          : ui("Engine version unavailable")}
        {match.calculatedAt
          ? ui(" · Calculated {0}", new Date(match.calculatedAt).toLocaleString())
          : ui(" · Calculation time unavailable")}
      </p>
      <p className="mt-1 text-xs text-slate-500">
        {match.cvAnalysisProvider
          ? ui(
              "CV extraction source: {0} ({1})",
              match.cvAnalysisProvider,
              match.cvAnalysisModel ?? ui("Model unavailable"),
            )
          : ui("CV extraction source unavailable")}
      </p>
      {visibleErrorCode ? (
        <p className="mt-1 text-xs text-rose-700">
          {ui("Calculation error: {0}", visibleErrorCode)}
        </p>
      ) : null}
      {match.cvId || match.cvAnalysisId ? (
        <p className="mt-1 break-all text-xs text-slate-500">
          {match.cvId ? ui("Submitted CV version: {0}", match.cvId) : null}
          {match.cvId && match.cvAnalysisId ? " · " : null}
          {match.cvAnalysisId
            ? ui("CV analysis reference: {0}", match.cvAnalysisId)
            : null}
        </p>
      ) : null}
      <p className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/90 p-3 text-xs leading-5 text-amber-950">
        {ui("Match scores and explanations support human review. They do not automatically decide hiring outcomes.")}
      </p>
    </Card>
  );
}

function SkillList({
  title,
  values,
  tone,
}: {
  title: string;
  values: string[];
  tone: "matched" | "missing";
}) {
  const ui = useUiCopy();
  const chipClass =
    tone === "matched"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : "border-amber-200 bg-amber-50 text-amber-900";
  return (
    <div>
      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
        {title}
      </h4>
      {values.length ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {values.map((value) => (
            <li
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${chipClass}`}
              key={value}
            >
              {value}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-slate-500">{ui("None supplied.")}</p>
      )}
    </div>
  );
}

export { MatchExplanationCard };
