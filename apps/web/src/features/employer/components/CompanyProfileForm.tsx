import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Plus, Save, Sparkles, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { FeedbackMessage } from "./FeedbackMessage";
import { CompanyVerificationStatus } from "./CompanyVerificationStatus";
import {
  BENEFIT_SUGGESTIONS,
  COMPANY_SIZE_OPTIONS,
  INDUSTRY_SUGGESTIONS,
  TECH_STACK_SUGGESTIONS,
  getCompanyApiFailurePresentation,
  hasCompanyProfileChanges,
  toCompanyProfileRequest,
  validateCompanyProfileForm,
  type CompanyApiFailure,
  type CompanyApiProfile,
  type CompanyProfileFieldErrors,
  type CompanyProfileFormValues,
  type CreateCompanyRequest,
  type UpdateCompanyRequest,
} from "../companyApi";

type CompanyProfileFormProps = {
  profile: CompanyApiProfile | null;
  mode: "create" | "update";
  saving?: boolean;
  apiFailure?: CompanyApiFailure | null;
  onCancel: () => void;
  onSave: (
    request: CreateCompanyRequest | UpdateCompanyRequest,
    mode: "create" | "update",
  ) => Promise<boolean>;
};

const emptyValues: CompanyProfileFormValues = {
  name: "",
  tagline: "",
  description: "",
  website: "",
  location: "",
  address: "",
  industry: "",
  companySize: "",
  foundedYear: "",
  contactEmail: "",
  contactPhone: "",
  benefits: [],
  techStack: [],
  linkedin: "",
  github: "",
  facebook: "",
  taxCode: "",
};

function getFormValues(
  profile: CompanyApiProfile | null,
): CompanyProfileFormValues {
  if (!profile) return { ...emptyValues, benefits: [], techStack: [] };
  return {
    name: profile.name,
    tagline: profile.tagline ?? "",
    description: profile.description ?? "",
    website: profile.website ?? "",
    location: profile.location ?? "",
    address: profile.address ?? "",
    industry: profile.industry ?? "",
    companySize: profile.companySize ?? "",
    foundedYear: profile.foundedYear ? String(profile.foundedYear) : "",
    contactEmail: profile.contactEmail ?? "",
    contactPhone: profile.contactPhone ?? "",
    benefits: Array.isArray(profile.benefits) ? [...profile.benefits] : [],
    techStack: Array.isArray(profile.techStack) ? [...profile.techStack] : [],
    linkedin: profile.socialLinks?.linkedin ?? "",
    github: profile.socialLinks?.github ?? "",
    facebook: profile.socialLinks?.facebook ?? "",
    taxCode: profile.taxCode ?? "",
  };
}

const inputClass =
  "mt-1.5 min-h-12 w-full rounded-xl border border-slate-300/90 bg-white px-3.5 text-base sm:text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus-visible:border-emerald-600 focus-visible:ring-4 focus-visible:ring-emerald-500/15 disabled:bg-slate-50 disabled:text-slate-500";

function TagChipEditor({
  id,
  label,
  hint,
  placeholder,
  values,
  suggestions,
  maxItems,
  maxLength,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  placeholder: string;
  values: string[];
  suggestions: readonly string[];
  maxItems: number;
  maxLength: number;
  disabled?: boolean;
  onChange: (next: string[]) => void;
}) {
  const ui = useUiCopy();
  const [draft, setDraft] = useState("");

  function addItem(raw: string) {
    const trimmed = raw.trim().slice(0, maxLength);
    if (!trimmed) return;
    if (values.length >= maxItems) return;
    if (
      values.some(
        (existing) => existing.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
      )
    ) {
      setDraft("");
      return;
    }
    onChange([...values, trimmed]);
    setDraft("");
  }

  function removeItem(target: string) {
    onChange(values.filter((item) => item !== target));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      addItem(draft);
    }
  }

  const unusedSuggestions = suggestions.filter(
    (s) =>
      !values.some((v) => v.toLocaleLowerCase() === s.toLocaleLowerCase()),
  );

  return (
    <div className="space-y-2.5 sm:col-span-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label className="text-sm font-semibold text-slate-800" htmlFor={id}>
          {ui(label)}
        </label>
        <span className="text-xs text-slate-500">
          {values.length}/{maxItems}
        </span>
      </div>
      <p className="text-xs text-slate-500">{hint}</p>

      <div className="flex flex-wrap gap-2">
        <input
          id={id}
          name={id}
          type="text"
          className={`${inputClass} mt-0 flex-1 min-w-[200px]`}
          placeholder={placeholder}
          value={draft}
          maxLength={maxLength}
          disabled={disabled || values.length >= maxItems}
          enterKeyHint="done"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <Button
          type="button"
          variant="secondary"
          disabled={disabled || !draft.trim() || values.length >= maxItems}
          onClick={() => addItem(draft)}
          icon={<Plus aria-hidden="true" size={16} />}
        >
          {ui("Add")}
        </Button>
      </div>

      {values.length > 0 && (
        <ul className="flex flex-wrap gap-2 pt-1" aria-label={label}>
          {values.map((item) => (
            <li
              key={item}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/90 py-1 pl-3 pr-2 text-xs font-medium text-emerald-900"
            >
              <span>{item}</span>
              <button
                type="button"
                disabled={disabled}
                aria-label={ui("Remove {0}", item)}
                onClick={() => removeItem(item)}
                className="inline-flex size-5 items-center justify-center rounded-full text-emerald-700 transition hover:bg-emerald-200/70 hover:text-emerald-950"
              >
                <X aria-hidden="true" size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {unusedSuggestions.length > 0 && values.length < maxItems && (
        <div className="pt-1">
          <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Sparkles aria-hidden="true" size={12} className="text-emerald-600" />
            {ui("Quick add suggestions:")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {unusedSuggestions.slice(0, 7).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={disabled}
                onClick={() => addItem(suggestion)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
              >
                + {suggestion}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CompanyProfileForm({
  profile,
  mode,
  saving = false,
  apiFailure = null,
  onCancel,
  onSave,
}: CompanyProfileFormProps) {
  const ui = useUiCopy();
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const initialValues = getFormValues(profile);
  const [form, setForm] = useState<CompanyProfileFormValues>(initialValues);
  const [validationErrors, setValidationErrors] =
    useState<CompanyProfileFieldErrors>({});
  const [dismissedApiFields, setDismissedApiFields] = useState<
    Set<keyof CompanyProfileFormValues>
  >(() => new Set());
  const [dismissedApiValidation, setDismissedApiValidation] = useState(false);

  const isDirty = hasCompanyProfileChanges(form, initialValues);
  const apiFailurePresentation = apiFailure
    ? getCompanyApiFailurePresentation(apiFailure)
    : null;

  function getFieldError(field: keyof CompanyProfileFormValues) {
    return (
      validationErrors[field] ??
      (dismissedApiFields.has(field)
        ? undefined
        : apiFailurePresentation?.fieldErrors[field])
    );
  }

  function updateField<K extends keyof CompanyProfileFormValues>(
    name: K,
    value: CompanyProfileFormValues[K],
  ) {
    setForm((current) => ({ ...current, [name]: value }));
    setValidationErrors((current) => ({ ...current, [name]: undefined }));
    setDismissedApiFields((current) => new Set(current).add(name));
    if (apiFailure?.status === 400) setDismissedApiValidation(true);
  }

  function validateSingleField(field: keyof CompanyProfileFormValues) {
    const allErrors = validateCompanyProfileForm(mode, form);
    setValidationErrors((current) => ({
      ...current,
      [field]: allErrors[field],
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateCompanyProfileForm(mode, form);
    setValidationErrors(nextErrors);
    const firstErrorField = Object.keys(nextErrors)[0] as
      | keyof CompanyProfileFormValues
      | undefined;
    if (firstErrorField) {
      const target = formRef.current?.querySelector<HTMLElement>(
        `[name="${firstErrorField}"]`,
      );
      target?.focus();
      return;
    }
    await onSave(toCompanyProfileRequest(mode, form), mode);
  }

  const fieldId = (name: string) => `${formId}-${name}`;

  return (
    <Card as="div" padding="lg" className="mt-5">
      <form
        ref={formRef}
        aria-busy={saving}
        aria-labelledby={`${formId}-heading`}
        className="space-y-8"
        method="POST"
        noValidate
        onSubmit={handleSubmit}
      >
        {saving ? (
          <FeedbackMessage tone="loading">
            {ui("Saving company profile…")}
          </FeedbackMessage>
        ) : null}
        {apiFailurePresentation && !dismissedApiValidation ? (
          <FeedbackMessage tone="error">
            {apiFailurePresentation.message}
          </FeedbackMessage>
        ) : null}

        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5">
          <div>
            <h3
              id={`${formId}-heading`}
              className="text-lg font-bold tracking-tight text-slate-950"
            >
              {mode === "create"
                ? ui("Create your company profile")
                : ui("Edit company profile")}
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {ui("Complete company details help students understand your culture, tech stack, and benefits before applying.")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {profile ? (
              <CompanyVerificationStatus
                compact
                status={profile.verificationStatus}
              />
            ) : null}
            {isDirty ? (
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                {ui("Unsaved changes")}
              </span>
            ) : null}
          </div>
        </div>

        {/* Section 1: Brand Identity */}
        <fieldset className="space-y-4">
          <legend className="text-sm font-bold uppercase tracking-wider text-emerald-800">
            {ui("1. Brand identity & overview")}
          </legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("name")}
              >
                {ui("Company name")}
                {mode === "create" && (
                  <span aria-hidden="true" className="text-rose-600">
                    {" "}
                    *
                  </span>
                )}
              </label>
              <input
                id={fieldId("name")}
                name="name"
                type="text"
                autoComplete="organization"
                required={mode === "create"}
                minLength={2}
                maxLength={255}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("name"))}
                aria-describedby={
                  getFieldError("name")
                    ? `${fieldId("name")}-error`
                    : `${fieldId("name")}-help`
                }
                className={inputClass}
                placeholder={ui("e.g. TechCorp Vietnam")}
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                onBlur={() => validateSingleField("name")}
              />
              {getFieldError("name") ? (
                <span
                  id={`${fieldId("name")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("name")}
                </span>
              ) : (
                <span
                  id={`${fieldId("name")}-help`}
                  className="mt-1 block text-xs text-slate-500"
                >
                  {ui("Official business name (2–255 characters).")}
                </span>
              )}
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("tagline")}
              >
                {ui("Short tagline")}
              </label>
              <input
                id={fieldId("tagline")}
                name="tagline"
                type="text"
                maxLength={180}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("tagline"))}
                aria-describedby={
                  getFieldError("tagline")
                    ? `${fieldId("tagline")}-error`
                    : `${fieldId("tagline")}-help`
                }
                className={inputClass}
                placeholder={ui("e.g. Building cloud-native fintech for Southeast Asia")}
                value={form.tagline ?? ""}
                onChange={(e) => updateField("tagline", e.target.value)}
                onBlur={() => validateSingleField("tagline")}
              />
              {getFieldError("tagline") ? (
                <span
                  id={`${fieldId("tagline")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("tagline")}
                </span>
              ) : (
                <span
                  id={`${fieldId("tagline")}-help`}
                  className="mt-1 block text-xs text-slate-500"
                >
                  {ui("One-line mission shown right under your company name.")}
                </span>
              )}
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("industry")}
              >
                {ui("Industry")}
              </label>
              <input
                id={fieldId("industry")}
                name="industry"
                type="text"
                list={`${formId}-industry-list`}
                maxLength={120}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("industry"))}
                aria-describedby={
                  getFieldError("industry")
                    ? `${fieldId("industry")}-error`
                    : undefined
                }
                className={inputClass}
                placeholder={ui("e.g. Information Technology & Software")}
                value={form.industry ?? ""}
                onChange={(e) => updateField("industry", e.target.value)}
                onBlur={() => validateSingleField("industry")}
              />
              <datalist id={`${formId}-industry-list`}>
                {INDUSTRY_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              {getFieldError("industry") && (
                <span
                  id={`${fieldId("industry")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("industry")}
                </span>
              )}
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("companySize")}
              >
                {ui("Company size")}
              </label>
              <select
                id={fieldId("companySize")}
                name="companySize"
                disabled={saving}
                aria-invalid={Boolean(getFieldError("companySize"))}
                className={inputClass}
                value={form.companySize ?? ""}
                onChange={(e) => updateField("companySize", e.target.value)}
              >
                <option value="">{ui("Select company size")}</option>
                {COMPANY_SIZE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {ui(option.label)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("foundedYear")}
              >
                {ui("Founded year")}
              </label>
              <input
                id={fieldId("foundedYear")}
                name="foundedYear"
                type="text"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("foundedYear"))}
                aria-describedby={
                  getFieldError("foundedYear")
                    ? `${fieldId("foundedYear")}-error`
                    : undefined
                }
                className={inputClass}
                placeholder={ui("e.g. 2019")}
                value={form.foundedYear ?? ""}
                onChange={(e) => updateField("foundedYear", e.target.value)}
                onBlur={() => validateSingleField("foundedYear")}
              />
              {getFieldError("foundedYear") && (
                <span
                  id={`${fieldId("foundedYear")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("foundedYear")}
                </span>
              )}
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("taxCode")}
              >
                {ui("Tax code (private for verification)")}
              </label>
              <input
                id={fieldId("taxCode")}
                name="taxCode"
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                minLength={6}
                maxLength={50}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("taxCode"))}
                aria-describedby={
                  getFieldError("taxCode")
                    ? `${fieldId("taxCode")}-error`
                    : `${fieldId("taxCode")}-help`
                }
                className={inputClass}
                placeholder={ui("e.g. 0312345678")}
                value={form.taxCode}
                onChange={(e) => updateField("taxCode", e.target.value)}
                onBlur={() => validateSingleField("taxCode")}
              />
              {getFieldError("taxCode") ? (
                <span
                  id={`${fieldId("taxCode")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("taxCode")}
                </span>
              ) : (
                <span
                  id={`${fieldId("taxCode")}-help`}
                  className="mt-1 block text-xs text-slate-500"
                >
                  {ui("Optional (6–50 chars). Only visible to admins for verification, never shown publicly to students.")}
                </span>
              )}
            </div>
          </div>
        </fieldset>

        {/* Section 2: Story, Tech Stack & Perks */}
        <fieldset className="space-y-5 border-t border-slate-100 pt-6">
          <legend className="text-sm font-bold uppercase tracking-wider text-emerald-800">
            {ui("2. Story, tech stack & benefits")}
          </legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("description")}
              >
                {ui("About the company")}
              </label>
              <textarea
                id={fieldId("description")}
                name="description"
                className={`${inputClass} min-h-36 resize-y py-3 leading-6`}
                disabled={saving}
                maxLength={5000}
                aria-invalid={Boolean(getFieldError("description"))}
                aria-describedby={
                  getFieldError("description")
                    ? `${fieldId("description")}-error`
                    : undefined
                }
                placeholder={ui("Tell students about your products, engineering culture, growth opportunities, and what makes your team special...")}
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                onBlur={() => validateSingleField("description")}
              />
              <div className="mt-1 flex items-center justify-between gap-2">
                {getFieldError("description") ? (
                  <span
                    id={`${fieldId("description")}-error`}
                    role="alert"
                    className="text-xs font-medium text-rose-700"
                  >
                    {getFieldError("description")}
                  </span>
                ) : (
                  <span className="text-xs text-slate-500">
                    {ui("Paragraphs and line breaks are preserved on your public page.")}
                  </span>
                )}
                <span className="text-xs text-slate-500">
                  {form.description.length}/5000
                </span>
              </div>
            </div>

            <TagChipEditor
              id={fieldId("techStack")}
              label={ui("Tech stack & tools")}
              hint="Highlight the technologies your team uses every day so tech students can evaluate fit."
              placeholder={ui("e.g. TypeScript, NestJS, Docker...")}
              values={form.techStack ?? []}
              suggestions={TECH_STACK_SUGGESTIONS}
              maxItems={20}
              maxLength={60}
              disabled={saving}
              onChange={(next) => updateField("techStack", next)}
            />

            <TagChipEditor
              id={fieldId("benefits")}
              label={ui("Perks & benefits")}
              hint="Share salary policies, learning support, mentorship, and work-life perks."
              placeholder={ui("e.g. Paid internship with full-time conversion path")}
              values={form.benefits ?? []}
              suggestions={BENEFIT_SUGGESTIONS}
              maxItems={12}
              maxLength={120}
              disabled={saving}
              onChange={(next) => updateField("benefits", next)}
            />
          </div>
        </fieldset>

        {/* Section 3: Location, Contact & Social Links */}
        <fieldset className="space-y-4 border-t border-slate-100 pt-6">
          <legend className="text-sm font-bold uppercase tracking-wider text-emerald-800">
            {ui("3. Location, contact & social links")}
          </legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("location")}
              >
                {ui("City / Region")}
              </label>
              <input
                id={fieldId("location")}
                name="location"
                type="text"
                autoComplete="address-level2"
                maxLength={255}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("location"))}
                className={inputClass}
                placeholder={ui("e.g. Da Nang, Vietnam")}
                value={form.location}
                onChange={(e) => updateField("location", e.target.value)}
                onBlur={() => validateSingleField("location")}
              />
              {getFieldError("location") && (
                <span
                  id={`${fieldId("location")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("location")}
                </span>
              )}
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("website")}
              >
                {ui("Official website")}
              </label>
              <input
                id={fieldId("website")}
                name="website"
                type="url"
                autoComplete="url"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={255}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("website"))}
                className={inputClass}
                placeholder="https://yourcompany.vn"
                value={form.website}
                onChange={(e) => updateField("website", e.target.value)}
                onBlur={() => validateSingleField("website")}
              />
              {getFieldError("website") && (
                <span
                  id={`${fieldId("website")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("website")}
                </span>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("address")}
              >
                {ui("Headquarters / Office address")}
              </label>
              <input
                id={fieldId("address")}
                name="address"
                type="text"
                autoComplete="street-address"
                maxLength={400}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("address"))}
                className={inputClass}
                placeholder={ui("e.g. Floor 8, Software Park No. 2, Hai Chau District, Da Nang")}
                value={form.address ?? ""}
                onChange={(e) => updateField("address", e.target.value)}
                onBlur={() => validateSingleField("address")}
              />
              {getFieldError("address") && (
                <span
                  id={`${fieldId("address")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("address")}
                </span>
              )}
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("contactEmail")}
              >
                {ui("Recruitment email")}
              </label>
              <input
                id={fieldId("contactEmail")}
                name="contactEmail"
                type="email"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={255}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("contactEmail"))}
                aria-describedby={
                  getFieldError("contactEmail")
                    ? `${fieldId("contactEmail")}-error`
                    : undefined
                }
                className={inputClass}
                placeholder="careers@yourcompany.vn"
                value={form.contactEmail ?? ""}
                onChange={(e) => updateField("contactEmail", e.target.value)}
                onBlur={() => validateSingleField("contactEmail")}
              />
              {getFieldError("contactEmail") && (
                <span
                  id={`${fieldId("contactEmail")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("contactEmail")}
                </span>
              )}
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("contactPhone")}
              >
                {ui("Contact phone / HR hotline")}
              </label>
              <input
                id={fieldId("contactPhone")}
                name="contactPhone"
                type="tel"
                autoComplete="tel"
                maxLength={40}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("contactPhone"))}
                className={inputClass}
                placeholder="+84 236 3888 999"
                value={form.contactPhone ?? ""}
                onChange={(e) => updateField("contactPhone", e.target.value)}
                onBlur={() => validateSingleField("contactPhone")}
              />
              {getFieldError("contactPhone") && (
                <span
                  id={`${fieldId("contactPhone")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("contactPhone")}
                </span>
              )}
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("linkedin")}
              >
                {ui("LinkedIn URL")}
              </label>
              <input
                id={fieldId("linkedin")}
                name="linkedin"
                type="url"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={300}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("linkedin"))}
                aria-describedby={
                  getFieldError("linkedin")
                    ? `${fieldId("linkedin")}-error`
                    : undefined
                }
                className={inputClass}
                placeholder="https://linkedin.com/company/..."
                value={form.linkedin ?? ""}
                onChange={(e) => updateField("linkedin", e.target.value)}
                onBlur={() => validateSingleField("linkedin")}
              />
              {getFieldError("linkedin") && (
                <span
                  id={`${fieldId("linkedin")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("linkedin")}
                </span>
              )}
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("github")}
              >
                {ui("GitHub URL")}
              </label>
              <input
                id={fieldId("github")}
                name="github"
                type="url"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={300}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("github"))}
                aria-describedby={
                  getFieldError("github")
                    ? `${fieldId("github")}-error`
                    : undefined
                }
                className={inputClass}
                placeholder="https://github.com/your-org"
                value={form.github ?? ""}
                onChange={(e) => updateField("github", e.target.value)}
                onBlur={() => validateSingleField("github")}
              />
              {getFieldError("github") && (
                <span
                  id={`${fieldId("github")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("github")}
                </span>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor={fieldId("facebook")}
              >
                {ui("Facebook / Fan page URL")}
              </label>
              <input
                id={fieldId("facebook")}
                name="facebook"
                type="url"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={300}
                disabled={saving}
                aria-invalid={Boolean(getFieldError("facebook"))}
                aria-describedby={
                  getFieldError("facebook")
                    ? `${fieldId("facebook")}-error`
                    : undefined
                }
                className={inputClass}
                placeholder="https://facebook.com/yourcompany"
                value={form.facebook ?? ""}
                onChange={(e) => updateField("facebook", e.target.value)}
                onBlur={() => validateSingleField("facebook")}
              />
              {getFieldError("facebook") && (
                <span
                  id={`${fieldId("facebook")}-error`}
                  role="alert"
                  className="mt-1 block text-xs font-medium text-rose-700"
                >
                  {getFieldError("facebook")}
                </span>
              )}
            </div>
          </div>
        </fieldset>

        <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            {mode === "create"
              ? ui("After saving, you can upload your company logo and cover banner.")
              : ui("Changes appear immediately on your public company showcase.")}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button
              className="w-full sm:w-auto"
              onClick={onCancel}
              disabled={saving}
              type="button"
              variant="secondary"
              icon={<X aria-hidden="true" size={16} />}
            >
              {ui("Cancel")}
            </Button>
            <Button
              className="w-full sm:w-auto"
              disabled={saving}
              type="submit"
              icon={<Save aria-hidden="true" size={16} />}
            >
              {saving
                ? ui("Saving…")
                : mode === "create"
                  ? ui("Create company profile")
                  : ui("Save changes")}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}

export { CompanyProfileForm };
