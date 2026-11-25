import { useEffect, useState } from "react";
import { ArrowUpRight, MapPin } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { SavedJobButton } from "./SavedJobButton";
import { EMPTY_JOB_SEARCH_FILTERS, jobSearchUrl } from "./jobSearchState";
import {
  getJobRecommendations,
  type JobRecommendationsPage as RecommendationsResult,
  type RecommendedJob,
} from "./recommendationsApi";

function SkillList({
  title,
  skills,
  emptyText,
}: {
  title: string;
  skills: string[];
  emptyText: string;
}) {
  return (
    <section>
      <h4 className="text-sm font-semibold text-[#17212c]">{title}</h4>
      {skills.length ? (
        <ul className="mt-2 flex flex-wrap gap-2">
          {skills.map((skill) => (
            <li
              key={skill}
              className="rounded-full border border-[#d6e4de] bg-[#f3f8f5] px-3 py-1 text-xs font-medium text-[#315d4d]"
            >
              {skill}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-[#5c6672]">{emptyText}</p>
      )}
    </section>
  );
}

function RecommendationCard({ job }: { job: RecommendedJob }) {
  const score = new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 1,
  }).format(job.match.score);
  const href = jobSearchUrl(
    true,
    { ...EMPTY_JOB_SEARCH_FILTERS, page: 1 },
    job.id,
  );

  return (
    <Card as="article" className="flex min-w-0 flex-col gap-5">
      <div>
        <p className="text-xs font-semibold text-[#007c5a]">
          Rank #{job.rank} · {job.company.name}
        </p>
        <h3 className="mt-2 break-words text-xl font-semibold tracking-tight text-[#17212c]">
          <a className="transition hover:text-[#007c5a]" href={href}>
            {job.title}
          </a>
        </h3>
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-[#5c6672]">
          <MapPin aria-hidden="true" size={14} />
          {job.location || job.company.location || "Location not specified"}
          {job.workMode ? ` · ${job.workMode}` : ""}
        </p>
      </div>

      <div className="rounded-xl border border-[#cfe6da] bg-[#f1f8f4] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-semibold text-[#315d4d]">
            Advisory match score
          </p>
          <p
            aria-label={`Advisory match score ${score}%`}
            className="text-2xl font-bold text-[#06573f]"
          >
            {score}%
          </p>
        </div>
        <p className="mt-1 text-xs text-[#5c6672]">
          Reference information only — not a hiring decision or employment
          guarantee.
        </p>
      </div>

      <div className="space-y-4">
        <SkillList
          title="Matched skills"
          skills={job.match.matchedSkills}
          emptyText="No matched skills were reported."
        />
        <SkillList
          title="Missing required skills"
          skills={job.match.missingSkills}
          emptyText="No required skill gaps were reported."
        />
        <section>
          <h4 className="text-sm font-semibold text-[#17212c]">
            Match explanation
          </h4>
          <p className="mt-2 break-words text-sm leading-6 text-[#5c6672]">
            {job.match.explanation}
          </p>
        </section>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
        <a className="action-link" href={href}>
          View job details <ArrowUpRight aria-hidden="true" size={15} />
        </a>
        <SavedJobButton jobId={job.id} />
      </div>
    </Card>
  );
}

export function JobRecommendationsPage() {
  const [page, setPage] = useState(() => {
    const requested = Number(new URLSearchParams(location.search).get("page"));
    return Number.isInteger(requested) && requested > 0 ? requested : 1;
  });
  const [result, setResult] = useState<RecommendationsResult | null>(null);
  const [loadedPage, setLoadedPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const busy = loadedPage !== page || loadedPage === 0;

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

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[#007c5a]">
          Based on your confirmed skills
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#17212c]">
          Recommended jobs
        </h2>
        <p className="mt-3 max-w-3xl leading-7 text-[#5c6672]">
          Jobs are ranked by an advisory comparison of your confirmed skills
          with published job requirements. Scores are references only: they do
          not predict employment, guarantee an outcome, or make hiring
          decisions.
        </p>
      </div>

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
          <h3 className="text-lg font-semibold text-[#17212c]">
            Complete your profile to see recommendations
          </h3>
          <p className="mt-2 text-sm leading-6 text-[#5c6672]">
            Add your career profile and confirmed skills before comparing
            yourself with published jobs.
          </p>
          <a className="action-link mt-4" href="/student?section=profile">
            Complete my profile <ArrowUpRight aria-hidden="true" size={15} />
          </a>
        </Card>
      )}
      {!busy && !error && result?.profileStatus === "SKILLS_MISSING" && (
        <Card>
          <h3 className="text-lg font-semibold text-[#17212c]">
            Add confirmed skills to get recommendations
          </h3>
          <p className="mt-2 text-sm leading-6 text-[#5c6672]">
            Recommendations use skills you have confirmed on your profile.
            Adding relevant skills makes the comparison more informative.
          </p>
          <a className="action-link mt-4" href="/student?section=profile">
            Update my skills <ArrowUpRight aria-hidden="true" size={15} />
          </a>
        </Card>
      )}
      {!busy &&
        !error &&
        result?.profileStatus === "READY" &&
        result.data.length === 0 && (
          <Card>
            <h3 className="text-lg font-semibold text-[#17212c]">
              No published jobs to compare right now
            </h3>
            <p className="mt-2 text-sm text-[#5c6672]">
              Check back later or browse jobs directly.
            </p>
            <a className="action-link mt-4" href="/student?section=jobs">
              Find jobs <ArrowUpRight aria-hidden="true" size={15} />
            </a>
          </Card>
        )}
      {!busy &&
        !error &&
        result?.profileStatus === "READY" &&
        result.data.length > 0 && (
          <>
            <p role="status" className="text-sm font-medium text-[#5c6672]">
              {result.meta.total} published{" "}
              {result.meta.total === 1 ? "job" : "jobs"} ranked by advisory
              score
            </p>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {result.data.map((job) => (
                <RecommendationCard key={job.id} job={job} />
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
