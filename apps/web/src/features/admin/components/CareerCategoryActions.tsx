import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Modal } from "../../../components/ui/Modal";
import { AdminNotice } from "./AdminNotice";
import { catalogApi, CatalogRequestError } from "../catalog/catalogApi";
import type {
  CareerCategory,
  CreateCategoryInput,
  UpdateCategoryInput,
} from "../catalog/types";
import { validateCategoryInput } from "../catalog/validation";

type CareerCategoryActionsProps = {
  category?: CareerCategory;
  onSaved: (category: CareerCategory) => void;
  onDeleted?: (category: CareerCategory) => void;
};

function CareerCategoryActions({
  category,
  onDeleted,
  onSaved,
}: CareerCategoryActionsProps) {
  const ui = useUiCopy();
  const [editorOpen, setEditorOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    description?: string;
  }>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function openEditor() {
    setName(category?.name ?? "");
    setDescription(category?.description ?? "");
    setFieldErrors({});
    setError("");
    setEditorOpen(true);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const input: CreateCategoryInput | UpdateCategoryInput = category
      ? {
          name: name.trim(),
          description: description.trim() ? description.trim() : null,
        }
      : {
          name: name.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
        };
    const validation = validateCategoryInput(input, Boolean(category));
    setFieldErrors(validation);
    setError("");
    if (Object.keys(validation).length) return;

    setSaving(true);
    try {
      const saved = category
        ? await catalogApi.updateCategory(category.id, input)
        : await catalogApi.createCategory(input as CreateCategoryInput);
      onSaved({
        ...category,
        ...saved,
        _count: saved._count ?? category?._count,
      });
      setEditorOpen(false);
    } catch (cause) {
      setError(
        cause instanceof CatalogRequestError
          ? cause.message
          : "Could not save the category. Try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!category || !onDeleted || saving) return;
    setSaving(true);
    setError("");
    try {
      await catalogApi.deleteCategory(category.id);
      onDeleted(category);
      setDeleteOpen(false);
    } catch (cause) {
      setError(
        cause instanceof CatalogRequestError
          ? cause.message
          : "Could not delete the category. Try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {category ? (
        <div className="flex shrink-0 gap-2">
          <Button
            aria-label={ui("Edit {0}", category.name)}
            icon={<Pencil aria-hidden="true" size={15} />}
            onClick={openEditor}
            size="sm"
            variant="secondary"
          >
            {ui("Edit")}
          </Button>
          <Button
            aria-label={ui("Delete {0}", category.name)}
            disabled={(category._count?.jobs ?? 0) > 0}
            icon={<Trash2 aria-hidden="true" size={15} />}
            onClick={() => {
              setError("");
              setDeleteOpen(true);
            }}
            size="sm"
            title={
              (category._count?.jobs ?? 0) > 0
                ? ui("Categories linked to jobs cannot be deleted.")
                : undefined
            }
            variant="danger"
          >
            {ui("Delete")}
          </Button>
        </div>
      ) : (
        <Button
          icon={<Plus aria-hidden="true" size={16} />}
          onClick={openEditor}
        >
          {ui("Add category")}
        </Button>
      )}

      {editorOpen ? (
        <Modal
          aria-labelledby="career-category-editor-title"
          onClose={() => {
            if (!saving) setEditorOpen(false);
          }}
          className="max-h-[92vh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          role="dialog"
        >
          <h2
            className="text-lg font-semibold text-slate-950"
            id="career-category-editor-title"
          >
            {category ? ui("Edit career category") : ui("Add career category")}
          </h2>
          <form className="mt-5 space-y-4" onSubmit={save}>
            <div>
              <label
                className="text-sm font-medium text-slate-800"
                htmlFor="career-category-name"
              >
                {ui("Name")}
              </label>
              <input
                aria-describedby={
                  fieldErrors.name ? "career-category-name-error" : undefined
                }
                aria-invalid={Boolean(fieldErrors.name)}
                autoFocus
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                id="career-category-name"
                maxLength={100}
                onChange={(event) => {
                  setName(event.target.value);
                  setFieldErrors((errors) => ({ ...errors, name: undefined }));
                  setError("");
                }}
                value={name}
              />
              {fieldErrors.name ? (
                <p
                  className="mt-1 text-sm text-rose-700"
                  id="career-category-name-error"
                  role="alert"
                >
                  {fieldErrors.name}
                </p>
              ) : null}
            </div>
            <div>
              <label
                className="text-sm font-medium text-slate-800"
                htmlFor="career-category-description"
              >
                {ui("Description")}{" "}
                <span className="font-normal text-slate-500">
                  {ui("(optional, up to 500 characters)")}
                </span>
              </label>
              <textarea
                aria-describedby={
                  fieldErrors.description
                    ? "career-category-description-error"
                    : undefined
                }
                aria-invalid={Boolean(fieldErrors.description)}
                className="mt-1 min-h-28 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                id="career-category-description"
                maxLength={500}
                onChange={(event) => {
                  setDescription(event.target.value);
                  setFieldErrors((errors) => ({
                    ...errors,
                    description: undefined,
                  }));
                  setError("");
                }}
                value={description}
              />
              {fieldErrors.description ? (
                <p
                  className="mt-1 text-sm text-rose-700"
                  id="career-category-description-error"
                  role="alert"
                >
                  {fieldErrors.description}
                </p>
              ) : null}
            </div>
            {error ? <AdminNotice tone="error">{ui(error)}</AdminNotice> : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                disabled={saving}
                onClick={() => setEditorOpen(false)}
                variant="secondary"
              >
                {ui("Cancel")}
              </Button>
              <Button disabled={saving} type="submit">
                {saving
                  ? ui("Saving…")
                  : category
                    ? ui("Save changes")
                    : ui("Create category")}
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {deleteOpen && category ? (
        <Modal
          aria-describedby="career-category-delete-description"
          aria-labelledby="career-category-delete-title"
          onClose={() => {
            if (!saving) setDeleteOpen(false);
          }}
          className="max-h-[92vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          role="alertdialog"
        >
          <h2
            className="text-lg font-semibold text-slate-950"
            id="career-category-delete-title"
          >
            {ui("Delete")} {category.name}?
          </h2>
          <p
            className="mt-2 text-sm leading-6 text-slate-600"
            id="career-category-delete-description"
          >
            {ui("This removes the category. Categories linked to existing jobs cannot be deleted.")}
          </p>
          {error ? (
            <div className="mt-4">
              <AdminNotice tone="error">{ui(error)}</AdminNotice>
            </div>
          ) : null}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              disabled={saving}
              onClick={() => setDeleteOpen(false)}
              variant="secondary"
            >
              {ui("Cancel")}
            </Button>
            <Button
              disabled={saving}
              onClick={() => void remove()}
              variant="danger"
            >
              {saving ? ui("Deleting…") : ui("Delete category")}
            </Button>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

export { CareerCategoryActions };
