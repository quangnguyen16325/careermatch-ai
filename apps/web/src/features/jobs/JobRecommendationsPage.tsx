import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Lightbulb,
  LoaderCircle,
  MapPin,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { SavedJobButton } from "./SavedJobButton";
import { EMPTY_JOB_SEARCH_FILTERS, jobSearchUrl } from "./jobSearchState";
import { CompanyAvatar } from "../companies/CompanyBrandElements";
import { companyProfileUrl } from "../companies/publicCompanyApi";
import {
  getJobRecommendations,
  requestJobFitAdvice,
  type JobFitAdvice,
  type JobRecommendationsPage as RecommendationsResult,
  type RecommendedJob,
} from "./recommendationsApi";
import { getAiStatus, type AiEngineStatus } from "../student/api/analysisApi";

const CONSENT_STORAGE_KEY = "careermatch:student:ai-external-consent";

function readStoredConsent(): boolean {
  try {
    return window.sessionStorage.getItem(CONSENT_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function SkillList({
  title,
  skills,
  emptyText,
  tone,
}: {
  title: string;
  skills: string[];
  emptyText: string;
  tone: "matched" | "missing";
}) {
  const pillStyle =
    tone === "matched"
      ? "border-[#cfe6da] bg-[#f1f8f4] text-[#06573f]"
      : "border-amber-200 bg-amber-50 text-amber-900";

  return (
    <section>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5c6672]">
        {title}
      </h3>
      {skills.length ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {skills.map((skill) => (
            <li
              key={skill}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${pillStyle}`}
            >
              {skill}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-xs text-[#64748b]">{emptyText}</p>
      )}
    </section>
  );
}

function RecommendationCard({
  job,
  aiStatus,
  consent,
  onNeedConsent,
}: {
  job: RecommendedJob;
  aiStatus: AiEngineStatus | null;
  consent: boolean;
  onNeedConsent: () => void;
}) {
  const [advice, setAdvice] = useState<JobFitAdvice | null>(null);
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [adviceError, setAdviceError] = useState("");
  const [adviceOpen, setAdviceOpen] = useState(false);

  const fmt = (value: number) =>
    new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value);

  const score = fmt(job.match.score);
  const skillScore = fmt(job.match.skillScore);
  const semanticScore =
    job.match.semanticScore !== null ? fmt(job.match.semanticScore) : null;

  const href = jobSearchUrl(
    true,
    { ...EMPTY_JOB_SEARCH_FILTERS, page: 1 },
    job.id,
  );

  async function handleAdviceClick() {
    if (advice) {
      setAdviceOpen((open) => !open);
      return;
    }
    if (aiStatus?.requiresExternalConsent && !consent) {
      onNeedConsent();
      setAdviceError(
        `Enable "Allow external AI coaching (${aiStatus.provider})" above to generate personalized AI fit advice.`,
      );
      return;
    }
    setAdviceLoading(true);
    setAdviceError("");
    try {
      const result = await requestJobFitAdvice(job.id, consent);
      setAdvice(result);
      setAdviceOpen(true);
    } catch (cause: unknown) {
      setAdviceError(
        cause instanceof Error
          ? cause.message
          : "AI fit advice is temporarily unavailable.",
      );
    } finally {
      setAdviceLoading(false);
    }
  }

  return (
    <Card as="article" className="flex min-w-0 flex-col gap-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <CompanyAvatar
              name={job.company.name}
              logoUrl={job.company.logoUrl}
              size="xs"
            />
            <p className="truncate text-xs font-semibold text-[#007c5a]">
              Rank #{job.rank} ·{" "}
              {job.company.id ? (
                <a
                  href={companyProfileUrl(job.company.id, true)}
                  className="hover:underline"
                >
                  {job.company.name}
                </a>
              ) : (
                job.company.name
              )}
            </p>
          </div>
          {job.category && (
            <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              {job.category.name}
            </span>
          )}
        </div>
        <h2 className="mt-2 break-words text-lg font-bold tracking-tight text-[#17212c]">
          <a className="transition hover:text-[#007c5a]" href={href}>
            {job.title}
          </a>
        </h2>
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-[#5c6672]">
          <MapPin aria-hidden="true" size={13} />
          {job.location || job.company.location || "Location not specified"}
          {job.workMode ? ` · ${job.workMode}` : ""}
        </p>
      </div>

      <div className="rounded-xl border border-[#cfe6da] bg-[#f1f8f4] p-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#315d4d]">
            Advisory match
          </p>
          <p
            aria-label={`Advisory match score ${score}%`}
            className="text-2xl font-bold text-[#06573f]"
          >
            {score}%
          </p>
        </div>
        <div className="mt-2 flex flex-wrap gap-2 text-xs font-medium text-[#315d4d]">
          <span className="rounded-md bg-white/80 px-2 py-0.5">
            Skills: {skillScore}%
          </span>
          {semanticScore !== null && (
            <span className="rounded-md bg-white/80 px-2 py-0.5">
              Profile fit: {semanticScore}%
            </span>
          )}
        </div>
      </div>

      <div className="space-y-3.5">
        <SkillList
          title="Matched skills"
          skills={job.match.matchedSkills}
          emptyText="No matched skills reported."
          tone="matched"
        />
        <SkillList
          title="Missing required skills"
          skills={job.match.missingSkills}
          emptyText="All required skills covered!"
          tone="missing"
        />
        <p className="break-words text-xs leading-5 text-[#5c6672]">
          {job.match.explanation}
        </p>
      </div>

      {adviceError && (
        <p
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          {adviceError}
        </p>
      )}

      {advice && adviceOpen && (
        <section
          aria-label={`AI fit advice for ${job.title}`}
          className="space-y-3 rounded-xl border border-[#c7e3d6] bg-white p-3.5 text-xs leading-5"
        >
          <div className="flex items-center gap-1.5 font-bold text-[#06573f]">
            <Sparkles size={14} aria-hidden="true" />
            <span>AI Career Coach ({advice.provider})</span>
          </div>
          <p className="text-[#17212c]">{advice.summary}</p>
          {advice.strengths.length > 0 && (
            <div>
              <p className="flex items-center gap-1 font-semibold text-[#06573f]">
                <CheckCircle2 size={13} aria-hidden="true" /> Why you fit
              </p>
              <ul className="mt-1 space-y-1 text-[#334155]">
                {advice.strengths.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
          )}
          {advice.gaps.length > 0 && (
            <div>
              <p className="flex items-center gap-1 font-semibold text-amber-900">
                <Target size={13} aria-hidden="true" /> Gaps to address
              </p>
              <ul className="mt-1 space-y-1 text-[#334155]">
                {advice.gaps.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
          )}
          {advice.actionPlan.length > 0 && (
            <div>
              <p className="flex items-center gap-1 font-semibold text-[#17212c]">
                <Lightbulb size={13} aria-hidden="true" /> Action plan before applying
              </p>
              <ol className="mt-1 list-decimal space-y-1 pl-4 text-[#334155]">
                {advice.actionPlan.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
        <Button
          size="sm"
          variant={adviceOpen ? "secondary" : "primary"}
          disabled={adviceLoading}
          onClick={() => void handleAdviceClick()}
        >
          {adviceLoading ? (
            <>
              <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
              Thinking…
            </>
          ) : (
            <>
              <Sparkles size={14} aria-hidden="true" />
              {advice ? (adviceOpen ? "Hide AI advice" : "Show AI advice") : "AI Fit Advice"}
            </>
          )}
        </Button>
        <a className="action-link text-xs" href={href}>
          Details <ArrowUpRight aria-hidden="true" size={14} />
        </a>
        <SavedJobButton jobId={job.id} />
      </div>
    </Card>
  );
}

export function JobRecommendationsPage({
  onNavigate,
}: {
  onNavigate?: (href: string) => void;
}) {
  const [page, setPage] = useState(() => {
    const requested = Number(new URLSearchParams(location.search).get("page"));
    return Number.isInteger(requested) && requested > 0 ? requested : 1;
  });
  const [result, setResult] = useState<RecommendationsResult | null>(null);
  const [aiStatus, setAiStatus] = useState<AiEngineStatus | null>(null);
  const [consent, setConsentState] = useState<boolean>(readStoredConsent);
  const [loadedPage, setLoadedPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const busy = loadedPage !== page || loadedPage === 0;

  const setConsent = useCallback((next: boolean) => {
    setConsentState(next);
    try {
      window.sessionStorage.setItem(CONSENT_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    void getAiStatus()
      .then((status) => {
        if (active) setAiStatus(status);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void getJobRecommendations(page, 9, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, response.meta.totalPages);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setResult(response);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Recommendations could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedPage(page);
      });
    return () => controller.abort();
  }, [page, attempt]);

  function retry() {
    setError("");
    setLoadedPage(0);
    setAttempt((value) => value + 1);
  }

  function goToPage(nextPage: number) {
    setError("");
    setPage(nextPage);
    const query = new URLSearchParams(location.search);
    if (nextPage === 1) query.delete("page");
    else query.set("page", String(nextPage));
    history.replaceState(null, "", `${location.pathname}?${query.toString()}`);
  }

  function navTo(href: string) {
    if (onNavigate) onNavigate(href);
    else window.location.assign(href);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 rounded-2xl border border-[#d9e3ec] bg-white p-5 shadow-xs sm:flex-row sm:items-end sm:justify-between sm:p-7">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#007c5a]">
            Career workspace / AI Job Matches
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#17212c]">
            AI Job Matches
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#5c6672]">
            Published jobs ranked by hybrid skill coverage and profile fit. Click{" "}
            <strong>AI Fit Advice</strong> on any role for tailored preparation tips.
          </p>
        </div>

        {aiStatus?.requiresExternalConsent && (
          <label
            id="recommendations-ai-consent"
            className={`inline-flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              consent
                ? "border-[#b7dccb] bg-[#eef7f3] text-[#06573f]"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            <input
              type="checkbox"
              className="size-4 accent-[#007c5a]"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Allow external AI coaching ({aiStatus.provider})</span>
          </label>
        )}
      </header>

      {busy && (
        <p role="status" className="text-sm font-medium text-[#5c6672]">
          Loading recommendations…
        </p>
      )}
      {error && (
        <Card>
          <p role="alert" className="font-medium text-rose-800">
            {error}
          </p>
          <Button className="mt-4" variant="secondary" onClick={retry}>
            Try again
          </Button>
        </Card>
      )}
      {!busy && !error && result?.profileStatus === "PROFILE_MISSING" && (
        <Card>
          <h2 className="text-lg font-semibold text-[#17212c]">
            Complete your profile to see AI job matches
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#5c6672]">
            Add your career profile and confirmed skills — or upload a CV to extract them automatically.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={() => navTo("/student?section=profile")}>
              Complete my profile <ArrowUpRight aria-hidden="true" size={15} />
            </Button>
            <Button variant="secondary" onClick={() => navTo("/student?section=cvs")}>
              Upload &amp; analyze CV
            </Button>
          </div>
        </Card>
      )}
      {!busy && !error && result?.profileStatus === "SKILLS_MISSING" && (
        <Card>
          <h2 className="text-lg font-semibold text-[#17212c]">
            Add confirmed skills to unlock AI matches
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#5c6672]">
            Confirm your skills on your profile or extract them from your CV in one click to rank open jobs.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={() => navTo("/student?section=cvs")}>
              Extract skills from CV <Sparkles aria-hidden="true" size={15} />
            </Button>
            <Button variant="secondary" onClick={() => navTo("/student?section=profile")}>
              Update skills manually
            </Button>
          </div>
        </Card>
      )}
      {!busy &&
        !error &&
        result?.profileStatus === "READY" &&
        result.data.length === 0 && (
          <Card>
            <h2 className="text-lg font-semibold text-[#17212c]">
              No published jobs to compare right now
            </h2>
            <p className="mt-2 text-sm text-[#5c6672]">
              Check back later or browse jobs directly.
            </p>
            <Button className="mt-4" variant="secondary" onClick={() => navTo("/student?section=jobs")}>
              Find jobs <ArrowUpRight aria-hidden="true" size={15} />
            </Button>
          </Card>
        )}
      {!busy &&
        !error &&
        result?.profileStatus === "READY" &&
        result.data.length > 0 && (
          <>
            <p role="status" className="text-sm font-medium text-[#5c6672]">
              {result.meta.total} published{" "}
              {result.meta.total === 1 ? "job" : "jobs"} ranked by advisory score
            </p>
            <div className="grid gap-5 md:grid-cols-2">
              {result.data.map((job) => (
                <RecommendationCard
                  key={job.id}
                  job={job}
                  aiStatus={aiStatus}
                  consent={consent}
                  onNeedConsent={() => {
                    document
                      .getElementById("recommendations-ai-consent")
                      ?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                />
              ))}
            </div>
            {result.meta.totalPages > 1 && (
              <nav
                aria-label="Recommendation pages"
                className="flex flex-wrap items-center gap-4 pt-2"
              >
                <Button
                  variant="secondary"
                  disabled={busy || page <= 1}
                  onClick={() => goToPage(page - 1)}
                >
                  Previous
                </Button>
                <span className="text-sm font-medium text-[#5c6672]">
                  Page {result.meta.page} of {result.meta.totalPages}
                </span>
                <Button
                  variant="secondary"
                  disabled={busy || page >= result.meta.totalPages}
                  onClick={() => goToPage(page + 1)}
                >
                  Next
                </Button>
              </nav>
            )}
          </>
        )}
    </div>
  );
}
