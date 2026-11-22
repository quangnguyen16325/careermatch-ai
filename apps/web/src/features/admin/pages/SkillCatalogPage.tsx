import { useEffect, useState, type FormEvent } from "react";
import { Plus, RefreshCw, Search, Tags } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { Modal } from "../../../components/ui/Modal";
import { PageHeader } from "../../../components/ui/PageHeader";
import { AdminNotice } from "../components/AdminNotice";
import { catalogApi, CatalogRequestError } from "../catalog/catalogApi";
import type { CatalogSkill } from "../catalog/types";
import { validateSkillInput } from "../catalog/validation";

type LoadState = "loading" | "success" | "empty" | "error";

function SkillCatalogPage() {
  const [skills, setSkills] = useState<CatalogSkill[]>([]);
  const [query, setQuery] = useState("");
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [nameError, setNameError] = useState("");
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState("");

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

  async function createSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;
    const validation = validateSkillInput({ name: newName });
    if (validation.name) {
      setNameError(validation.name);
      return;
    }
    setNameError("");
    setCreateError("");
    setCreating(true);
    try {
      const created = await catalogApi.createSkill({ name: newName.trim() });
      setCreateOpen(false);
      setNewName("");
      setNotice(`Skill “${created.name}” created.`);
      setLoadState("loading");
      setRetryKey((value) => value + 1);
    } catch (cause) {
      setCreateError(
        cause instanceof CatalogRequestError
          ? cause.message
          : "Could not create the skill. Try again.",
      );
    } finally {
      setCreating(false);
    }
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
        actions={
          <Button
            icon={<Plus aria-hidden="true" size={16} />}
            onClick={() => {
              setCreateOpen(true);
              setCreateError("");
              setNameError("");
            }}
          >
            Add skill
          </Button>
        }
      />
      {notice ? <AdminNotice tone="success">{notice}</AdminNotice> : null}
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
      {createOpen ? (
        <Modal
          aria-labelledby="create-skill-title"
          onClose={() => {
            if (!creating) setCreateOpen(false);
          }}
          className="max-h-[92vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          role="dialog"
        >
          <h2
            className="text-lg font-semibold text-slate-950"
            id="create-skill-title"
          >
            Add a skill
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Skill names must be unique in the catalog.
          </p>
          <form className="mt-5 space-y-4" onSubmit={createSkill}>
            <div>
              <label
                className="text-sm font-medium text-slate-800"
                htmlFor="catalog-skill-name"
              >
                Skill name
              </label>
              <input
                aria-describedby={
                  nameError ? "catalog-skill-name-error" : undefined
                }
                aria-invalid={Boolean(nameError)}
                autoFocus
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                id="catalog-skill-name"
                maxLength={100}
                onChange={(event) => {
                  setNewName(event.target.value);
                  setNameError("");
                  setCreateError("");
                }}
                value={newName}
              />
              {nameError ? (
                <p
                  className="mt-1 text-sm text-rose-700"
                  id="catalog-skill-name-error"
                  role="alert"
                >
                  {nameError}
                </p>
              ) : null}
            </div>
            {createError ? (
              <AdminNotice tone="error">{createError}</AdminNotice>
            ) : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                disabled={creating}
                onClick={() => setCreateOpen(false)}
                variant="secondary"
              >
                Cancel
              </Button>
              <Button disabled={creating} type="submit">
                {creating ? "Creating…" : "Create skill"}
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}

export { SkillCatalogPage };
