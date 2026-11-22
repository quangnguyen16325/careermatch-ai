import { useEffect, useState } from "react";
import { RefreshCw, Search, Tags } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { PageHeader } from "../../../components/ui/PageHeader";
import { AdminNotice } from "../components/AdminNotice";
import { catalogApi } from "../catalog/catalogApi";
import type { CatalogSkill } from "../catalog/types";

type LoadState = "loading" | "success" | "empty" | "error";

function SkillCatalogPage() {
  const [skills, setSkills] = useState<CatalogSkill[]>([]);
  const [query, setQuery] = useState("");
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  function search(value: string) {
    setQuery(value);
    setLoadState("loading");
    setError("");
  }

  function retry() {
    setLoadState("loading");
    setError("");
    setRetryKey((value) => value + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    let current = true;

    const timer = window.setTimeout(() => {
      void catalogApi
        .listSkills(query, controller.signal)
        .then((result) => {
          if (!current) return;
          setSkills(result);
          setLoadState(result.length ? "success" : "empty");
        })
        .catch((cause: unknown) => {
          if (!current || controller.signal.aborted) return;
          setSkills([]);
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load the skill catalog.",
          );
          setLoadState("error");
        });
    }, 200);

    return () => {
      current = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, retryKey]);

  return (
    <div className="space-y-6">
      <PageHeader
        description="Search the standardized skill catalog. Skills can be added by an administrator; editing and deletion are not available through the current API."
        eyebrow="Catalog administration"
        title="Skills"
      />
      <Card as="div" padding="sm">
        <label className="relative block min-w-0">
          <span className="sr-only">Search skills</span>
          <Search
            aria-hidden="true"
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
            onChange={(event) => search(event.target.value)}
            placeholder="Search skill names"
            type="search"
            value={query}
          />
        </label>
      </Card>
      <div>
        <h2 className="font-semibold text-slate-950">Standardized skills</h2>
        <p aria-live="polite" className="mt-1 text-sm text-slate-500">
          {loadState === "success"
            ? `${skills.length} skills found`
            : loadState === "loading"
              ? "Loading skills…"
              : ""}
        </p>
      </div>
      {loadState === "loading" ? (
        <AdminNotice tone="loading">Loading the skill catalog…</AdminNotice>
      ) : loadState === "error" ? (
        <Card className="space-y-4">
          <AdminNotice tone="error">{error}</AdminNotice>
          <Button
            icon={<RefreshCw aria-hidden="true" size={16} />}
            onClick={retry}
            variant="secondary"
          >
            Retry
          </Button>
        </Card>
      ) : loadState === "empty" ? (
        <Card className="py-12 text-center">
          <Tags aria-hidden="true" className="mx-auto size-10 text-slate-400" />
          <h3 className="mt-4 text-lg font-semibold text-slate-950">
            No skills found
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            Try a different search term.
          </p>
        </Card>
      ) : (
        <Card as="div" padding="sm" className="overflow-hidden">
          <ul
            aria-label="Skill catalog results"
            className="divide-y divide-slate-100"
          >
            {skills.map((skill) => (
              <li
                className="flex min-h-14 items-center justify-between gap-3 px-2 py-3"
                key={skill.id}
              >
                <span className="min-w-0 truncate text-sm font-medium text-slate-900">
                  {skill.name}
                </span>
                <span className="shrink-0 text-xs text-slate-500">
                  Catalog skill
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

export { SkillCatalogPage };
