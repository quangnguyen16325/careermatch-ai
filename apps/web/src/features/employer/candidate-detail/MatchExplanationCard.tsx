import { Sparkles } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import type { CandidateMatchExplanation } from "./types";
import { getMatchScoreLabel } from "./matchExplanationView";

function MatchExplanationCard({
  match,
}: {
  match: CandidateMatchExplanation | null;
}) {
  if (!match) {
    return (
      <Card>
        <h3 className="font-semibold">Match explanation</h3>
        <p className="mt-2 text-sm text-slate-600">
          No match score or explanation was provided by this data source.
        </p>
      </Card>
    );
  }

  return (
    <Card aria-labelledby="match-explanation-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            className="flex items-center gap-2 font-semibold"
            id="match-explanation-heading"
          >
            <Sparkles aria-hidden="true" size={17} />
            Match explanation
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Display only; no score is calculated in this frontend.
          </p>
        </div>
        <p className="rounded-lg bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-900">
          {getMatchScoreLabel(match.score)}
        </p>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <SkillList title="Matched skills" values={match.matchedSkills} />
        <SkillList title="Missing skills" values={match.missingSkills} />
      </div>
      <p className="mt-4 text-sm leading-6 text-slate-700">
        {match.explanation ?? "No explanation was provided."}
      </p>
      <p className="mt-3 text-xs text-slate-500">
        {match.engineVersion
          ? `Engine ${match.engineVersion}`
          : "Engine version unavailable"}
        {match.calculatedAt
          ? ` · Calculated ${new Date(match.calculatedAt).toLocaleString()}`
          : " · Calculation time unavailable"}
      </p>
      <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-950">
        Development preview: any score and evidence shown here are synthetic
        fixture values, not backend ranking results.
      </p>
    </Card>
  );
}

function SkillList({ title, values }: { title: string; values: string[] }) {
  return (
    <div>
      <h4 className="text-sm font-medium text-slate-800">{title}</h4>
      {values.length ? (
        <ul className="mt-2 flex flex-wrap gap-2">
          {values.map((value) => (
            <li
              className="rounded-full bg-slate-100 px-3 py-1.5 text-xs text-slate-700"
              key={value}
            >
              {value}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-slate-500">None supplied.</p>
      )}
    </div>
  );
}

export { MatchExplanationCard };
