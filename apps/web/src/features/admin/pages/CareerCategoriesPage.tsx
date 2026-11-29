import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, Shapes } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { PageHeader } from "../../../components/ui/PageHeader";
import { AdminNotice } from "../components/AdminNotice";
import { CareerCategoryActions } from "../components/CareerCategoryActions";
import { catalogApi } from "../catalog/catalogApi";
import { filterCategories } from "../catalog/catalogUtils";
import type { CareerCategory } from "../catalog/types";

type LoadState = "loading" | "success" | "empty" | "error";

function CareerCategoriesPage() {
  const ui = useUiCopy();
  const [categories, setCategories] = useState<CareerCategory[]>([]);
  const [query, setQuery] = useState("");
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let current = true;
    void catalogApi
      .listCategories(controller.signal)
      .then((result) => {
        if (!current) return;
        setCategories(result);
        setLoadState(result.length ? "success" : "empty");
      })
      .catch((cause: unknown) => {
        if (!current || controller.signal.aborted) return;
        setCategories([]);
        setError(
          cause instanceof Error ? cause.message : "Could not load categories.",
        );
        setLoadState("error");
      });
    return () => {
      current = false;
      controller.abort();
    };
  }, [retryKey]);

  const filtered = useMemo(
    () => filterCategories(categories, query),
    [categories, query],
  );

  function retry() {
    setLoadState("loading");
    setError("");
    setRetryKey((value) => value + 1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <CareerCategoryActions
            onSaved={(saved) => {
              setCategories((current) => [...current, saved]);
              setLoadState("success");
              setNotice(`Category “${saved.name}” created.`);
            }}
          />
        }
        description={ui("Browse and search the career categories available to job listings.")}
        eyebrow="Catalog administration"
        title={ui("Career categories")}
      />
      {notice ? <AdminNotice tone="success">{notice}</AdminNotice> : null}
      <Card as="div" padding="sm">
        <label className="relative block min-w-0">
          <span className="sr-only">{ui("Search career categories")}</span>
          <Search
            aria-hidden="true"
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
            onChange={(event) => setQuery(event.target.value)}
            placeholder={ui("Search categories")}
            type="search"
            value={query}
          />
        </label>
      </Card>
      <div>
        <h2 className="font-semibold text-slate-950">{ui("Career categories")}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {loadState === "success"
            ? ui("{0} of {1} categories", filtered.length, categories.length)
            : loadState === "loading"
              ? ui("Loading categories…")
              : ""}
        </p>
      </div>
      {loadState === "loading" ? (
        <AdminNotice tone="loading">{ui("Loading career categories…")}</AdminNotice>
      ) : loadState === "error" ? (
        <Card className="space-y-4">
          <AdminNotice tone="error">{ui(error)}</AdminNotice>
          <Button
            icon={<RefreshCw aria-hidden="true" size={16} />}
            onClick={retry}
            variant="secondary"
          >
            {ui("Retry")}
          </Button>
        </Card>
      ) : !filtered.length ? (
        <Card className="py-12 text-center">
          <Shapes
            aria-hidden="true"
            className="mx-auto size-10 text-slate-400"
          />
          <h3 className="mt-4 text-lg font-semibold text-slate-950">
            {categories.length
              ? ui("No categories match your search")
              : ui("No career categories")}
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            {categories.length
              ? ui("Try a different search term.")
              : ui("There are no categories in the catalog yet.")}
          </p>
        </Card>
      ) : (
        <Card as="div" padding="sm" className="overflow-hidden">
          <ul
            aria-label={ui("Career category results")}
            className="divide-y divide-slate-100"
          >
            {filtered.map((category) => (
              <li
                className="flex flex-col gap-2 px-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                key={category.id}
              >
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-slate-950">
                    {category.name}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {category.description || ui("No description")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <span className="mr-auto text-xs text-slate-500 sm:mr-2">
                    {category._count?.jobs ?? 0} {ui("linked jobs")}
                  </span>
                  <CareerCategoryActions
                    category={category}
                    onDeleted={(deleted) => {
                      setCategories((current) =>
                        current.filter((item) => item.id !== deleted.id),
                      );
                      setNotice(`Category “${deleted.name}” deleted.`);
                    }}
                    onSaved={(saved) => {
                      setCategories((current) =>
                        current.map((item) =>
                          item.id === saved.id ? saved : item,
                        ),
                      );
                      setNotice(`Category “${saved.name}” updated.`);
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

export { CareerCategoriesPage };
