import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useRef, useState, type ChangeEvent } from "react";
import {
  Briefcase,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Code2,
  ExternalLink,
  Gift,
  Globe2,
  ImagePlus,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Shield,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { PageHeader } from "../../../components/ui/PageHeader";
import {
  CompanyAvatar,
  CompanyCoverBanner,
  CompanyVerifiedBadge,
} from "../../companies/CompanyBrandElements";
import {
  COMPANY_SIZE_OPTIONS,
  computeCompanyProfileCompleteness,
  getCompanyApiFailurePresentation,
  normalizeExternalHref,
  type CompanyApiFailure,
  type CompanyApiProfile,
  type CreateCompanyRequest,
  type UpdateCompanyRequest,
} from "../companyApi";
import { CompanyProfileForm } from "./CompanyProfileForm";
import { CompanyVerificationStatus } from "./CompanyVerificationStatus";
import { FeedbackMessage } from "./FeedbackMessage";

type CompanyProfileSectionProps = {
  initialProfile: CompanyApiProfile | null;
  loading?: boolean;
  error?: string;
  apiFailure?: CompanyApiFailure | null;
  saving?: boolean;
  mediaBusy?: "logo" | "cover" | null;
  onRetry?: () => void;
  onSave: (
    request: CreateCompanyRequest | UpdateCompanyRequest,
    mode: "create" | "update",
  ) => Promise<boolean>;
  onUploadMedia?: (kind: "logo" | "cover", file: File) => Promise<boolean>;
  onDeleteMedia?: (kind: "logo" | "cover") => Promise<boolean>;
};

function formatCompanySize(size?: string | null): string | null {
  if (!size) return null;
  const matched = COMPANY_SIZE_OPTIONS.find((opt) => opt.value === size);
  return matched ? matched.label : size;
}

function CompanyProfileSection({
  error,
  apiFailure = null,
  saving = false,
  mediaBusy = null,
  initialProfile,
  loading = false,
  onRetry,
  onSave,
  onUploadMedia,
  onDeleteMedia,
}: CompanyProfileSectionProps) {
  const ui = useUiCopy();
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");
  const logoInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const apiFailurePresentation = apiFailure
    ? getCompanyApiFailurePresentation(apiFailure)
    : null;

  async function saveProfile(
    request: CreateCompanyRequest | UpdateCompanyRequest,
    mode: "create" | "update",
  ): Promise<boolean> {
    const saved = await onSave(request, mode);
    if (!saved) return false;
    setEditing(false);
    setNotice("Company profile saved successfully.");
    return true;
  }

  async function handleFileSelected(
    kind: "logo" | "cover",
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !onUploadMedia) return;
    setNotice("");
    const ok = await onUploadMedia(kind, file);
    if (ok) {
      setNotice(
        kind === "logo"
          ? "Company logo updated."
          : "Company cover banner updated.",
      );
    }
  }

  async function handleRemoveMedia(kind: "logo" | "cover") {
    if (!onDeleteMedia) return;
    setNotice("");
    const ok = await onDeleteMedia(kind);
    if (ok) {
      setNotice(
        kind === "logo"
          ? "Company logo removed."
          : "Company cover banner removed.",
      );
    }
  }

  const completeness = initialProfile
    ? computeCompanyProfileCompleteness(initialProfile)
    : null;
  const websiteHref = normalizeExternalHref(initialProfile?.website);
  const socialLinks = initialProfile?.socialLinks ?? {};
  const hasSocials = Boolean(
    socialLinks.linkedin || socialLinks.github || socialLinks.facebook,
  );

  return (
    <section
      aria-busy={loading || saving || Boolean(mediaBusy)}
      aria-labelledby="company-profile-heading"
      className="space-y-5"
    >
      <PageHeader
        actions={
          !editing && initialProfile ? (
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/jobs?companyId=${encodeURIComponent(initialProfile.id)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50/60 hover:text-emerald-800"
              >
                <ExternalLink aria-hidden="true" size={15} />
                {ui("Preview as student")}
              </a>
              <Button
                onClick={() => {
                  setEditing(true);
                  setNotice("");
                }}
                icon={<Pencil aria-hidden="true" size={16} />}
              >
                {ui("Edit profile")}
              </Button>
            </div>
          ) : undefined
        }
        description={ui("Build a standout employer brand with logo, banner, culture, tech stack, and perks visible to students.")}
        eyebrow="Employer workspace"
        title={ui("Company profile")}
      />
      <h2 className="sr-only" id="company-profile-heading">
        {ui("Company profile details")}
      </h2>

      {notice ? (
        <FeedbackMessage tone="success">{notice}</FeedbackMessage>
      ) : null}
      {error ? <FeedbackMessage tone="error">{ui(error)}</FeedbackMessage> : null}
      {!editing && apiFailurePresentation ? (
        <FeedbackMessage tone="error">
          {apiFailurePresentation.message}
        </FeedbackMessage>
      ) : null}
      {loading ? (
        <FeedbackMessage tone="loading">
          {ui("Loading company profile…")}
        </FeedbackMessage>
      ) : null}

      {!loading && !error && editing ? (
        <CompanyProfileForm
          apiFailure={apiFailure}
          saving={saving}
          mode={initialProfile ? "update" : "create"}
          onCancel={() => setEditing(false)}
          onSave={saveProfile}
          profile={initialProfile}
        />
      ) : null}

      {!loading && !error && initialProfile && !editing ? (
        <div className="space-y-5">
          {/* Hidden file inputs for Logo & Cover upload */}
          <input
            ref={logoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-label={ui("Upload company logo")}
            onChange={(e) => void handleFileSelected("logo", e)}
          />
          <input
            ref={coverInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-label={ui("Upload company cover banner")}
            onChange={(e) => void handleFileSelected("cover", e)}
          />

          {/* Brand Hero Showcase Card */}
          <Card padding="none" className="overflow-hidden">
            <CompanyCoverBanner
              name={initialProfile.name}
              coverUrl={initialProfile.coverUrl}
              priority
              className="h-40 sm:h-52"
            >
              {onUploadMedia && (
                <div className="absolute right-3 top-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(mediaBusy)}
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-slate-950/65 px-3 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-slate-950/85 disabled:opacity-60"
                  >
                    <ImagePlus aria-hidden="true" size={14} />
                    {mediaBusy === "cover"
                      ? ui("Uploading…")
                      : initialProfile.coverUrl
                        ? ui("Change cover")
                        : ui("Upload cover")}
                  </button>
                  {initialProfile.coverUrl && onDeleteMedia && (
                    <button
                      type="button"
                      disabled={Boolean(mediaBusy)}
                      aria-label={ui("Remove cover banner")}
                      onClick={() => void handleRemoveMedia("cover")}
                      className="inline-flex size-9 items-center justify-center rounded-lg bg-slate-950/65 text-white backdrop-blur-xs transition hover:bg-rose-600 disabled:opacity-60"
                    >
                      <Trash2 aria-hidden="true" size={14} />
                    </button>
                  )}
                </div>
              )}
            </CompanyCoverBanner>

            <div className="relative px-5 pb-6 pt-4 sm:px-7">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                  <div className="relative z-10 -mt-14 w-fit sm:-mt-16">
                    <CompanyAvatar
                      name={initialProfile.name}
                      logoUrl={initialProfile.logoUrl}
                      size="xl"
                      priority
                      className="shadow-md ring-4 ring-white"
                    />
                    {onUploadMedia && (
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={Boolean(mediaBusy)}
                          onClick={() => logoInputRef.current?.click()}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:text-emerald-800 disabled:opacity-60"
                        >
                          <Camera aria-hidden="true" size={13} />
                          {mediaBusy === "logo" ? ui("Saving…") : "Logo"}
                        </button>
                        {initialProfile.logoUrl && onDeleteMedia && (
                          <button
                            type="button"
                            disabled={Boolean(mediaBusy)}
                            aria-label={ui("Remove logo")}
                            onClick={() => void handleRemoveMedia("logo")}
                            className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
                          >
                            <Trash2 aria-hidden="true" size={13} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 pb-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="break-words text-2xl font-bold tracking-tight text-slate-950">
                        {initialProfile.name}
                      </h3>
                      <CompanyVerifiedBadge
                        status={initialProfile.verificationStatus}
                      />
                    </div>
                    {initialProfile.tagline ? (
                      <p className="mt-1 text-sm font-medium text-slate-600">
                        {initialProfile.tagline}
                      </p>
                    ) : (
                      <p className="mt-1 text-sm italic text-slate-400">
                        {ui("Add a tagline to make a strong first impression on candidates.")}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* At-a-glance meta chips */}
              <div className="mt-5 flex flex-wrap gap-2.5 border-t border-slate-100 pt-4 text-xs font-medium text-slate-700">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
                  <Briefcase
                    aria-hidden="true"
                    size={13}
                    className="text-emerald-700"
                  />
                  {initialProfile.industry || ui("Industry not set")}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
                  <Users
                    aria-hidden="true"
                    size={13}
                    className="text-emerald-700"
                  />
                  {formatCompanySize(initialProfile.companySize) ||
                    ui("Company size not set")}
                </span>
                {initialProfile.foundedYear && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
                    <Calendar
                      aria-hidden="true"
                      size={13}
                      className="text-emerald-700"
                    />
                    {ui("Founded")} {initialProfile.foundedYear}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
                  <MapPin
                    aria-hidden="true"
                    size={13}
                    className="text-emerald-700"
                  />
                  {initialProfile.location || ui("Location not set")}
                </span>
              </div>
            </div>
          </Card>

          {/* 2-Column Content Grid */}
          <div className="grid gap-5 lg:grid-cols-3">
            {/* Main Column */}
            <div className="space-y-5 lg:col-span-2">
              <Card>
                <h4 className="text-base font-bold text-slate-950">
                  {ui("About the company")}
                </h4>
                {initialProfile.description ? (
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
                    {initialProfile.description}
                  </p>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    {ui("No company story added yet. Tell students about your mission, team, and products.")}
                  </p>
                )}
              </Card>

              <Card>
                <div className="flex items-center gap-2.5">
                  <span className="cm-icon-badge cm-icon-badge--amber size-8 rounded-xl" aria-hidden="true">
                    <Gift size={17} />
                  </span>
                  <h4 className="text-base font-bold text-slate-950">
                    {ui("Perks & benefits")}
                  </h4>
                </div>
                {initialProfile.benefits &&
                initialProfile.benefits.length > 0 ? (
                  <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {initialProfile.benefits.map((benefit) => (
                      <li
                        key={benefit}
                        className="flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/40 px-3.5 py-2.5 text-sm text-slate-800"
                      >
                        <CheckCircle2
                          aria-hidden="true"
                          size={16}
                          className="mt-0.5 shrink-0 text-emerald-600"
                        />
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    {ui("Add perks & benefits (e.g., mentorship, flexible hours, salary bonuses) to boost student applications.")}
                  </p>
                )}
              </Card>

              <Card>
                <div className="flex items-center gap-2.5">
                  <span className="cm-icon-badge cm-icon-badge--violet size-8 rounded-xl" aria-hidden="true">
                    <Code2 size={17} />
                  </span>
                  <h4 className="text-base font-bold text-slate-950">
                    {ui("Tech stack & tools")}
                  </h4>
                </div>
                {initialProfile.techStack &&
                initialProfile.techStack.length > 0 ? (
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {initialProfile.techStack.map((tech) => (
                      <li
                        key={tech}
                        className="rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3 py-1 text-xs font-bold text-indigo-900"
                      >
                        {tech}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    {ui("List your main programming languages, frameworks, and tools.")}
                  </p>
                )}
              </Card>
            </div>

            {/* Sidebar Column */}
            <div className="space-y-5">
              {completeness && (
                <Card>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-950">
                      {ui("Profile strength")}
                    </h4>
                    <span className="text-sm font-bold text-emerald-700">
                      {completeness.percent}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={completeness.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={ui("Company profile completeness")}
                    className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 transition-all duration-300"
                      style={{ width: `${completeness.percent}%` }}
                    />
                  </div>
                  {completeness.missing.length > 0 ? (
                    <p className="mt-3 text-xs leading-5 text-slate-600">
                      {ui("Complete to attract more applicants:")}{" "}
                      <span className="font-medium text-slate-800">
                        {completeness.missing.slice(0, 4).join(", ")}
                        {completeness.missing.length > 4 ? "…" : ""}
                      </span>
                    </p>
                  ) : (
                    <p className="mt-3 text-xs font-medium text-emerald-800">
                      {ui("Great job! Your company showcase is 100% complete.")}
                    </p>
                  )}
                </Card>
              )}

              <Card className="space-y-4">
                <h4 className="text-sm font-bold text-slate-950">
                  {ui("Verification & compliance")}
                </h4>
                <CompanyVerificationStatus
                  status={initialProfile.verificationStatus}
                />
                <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <Shield aria-hidden="true" size={12} />
                    {ui("Tax code (private)")}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {initialProfile.taxCode || ui("Not provided")}
                  </p>
                </div>
              </Card>

              <Card className="space-y-3.5">
                <h4 className="text-sm font-bold text-slate-950">
                  {ui("Contact & office")}
                </h4>
                <dl className="space-y-3 text-sm">
                  <div className="flex items-start gap-2.5">
                    <Globe2
                      aria-hidden="true"
                      size={16}
                      className="mt-0.5 shrink-0 text-slate-400"
                    />
                    <div className="min-w-0">
                      <dt className="text-xs text-slate-500">{ui("Website")}</dt>
                      <dd className="break-all font-medium text-slate-800">
                        {websiteHref && initialProfile.website ? (
                          <a
                            href={websiteHref}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-700 underline decoration-emerald-200 underline-offset-2 hover:text-emerald-800"
                          >
                            {initialProfile.website}
                          </a>
                        ) : (
                          ui("Not provided")
                        )}
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Mail
                      aria-hidden="true"
                      size={16}
                      className="mt-0.5 shrink-0 text-slate-400"
                    />
                    <div className="min-w-0">
                      <dt className="text-xs text-slate-500">
                        {ui("Recruitment email")}
                      </dt>
                      <dd className="break-all font-medium text-slate-800">
                        {initialProfile.contactEmail || ui("Not provided")}
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Phone
                      aria-hidden="true"
                      size={16}
                      className="mt-0.5 shrink-0 text-slate-400"
                    />
                    <div className="min-w-0">
                      <dt className="text-xs text-slate-500">Hotline</dt>
                      <dd className="font-medium text-slate-800">
                        {initialProfile.contactPhone || ui("Not provided")}
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <MapPin
                      aria-hidden="true"
                      size={16}
                      className="mt-0.5 shrink-0 text-slate-400"
                    />
                    <div className="min-w-0">
                      <dt className="text-xs text-slate-500">{ui("Office address")}</dt>
                      <dd className="break-words font-medium text-slate-800">
                        {initialProfile.address ||
                          initialProfile.location ||
                          ui("Not provided")}
                      </dd>
                    </div>
                  </div>
                </dl>

                {hasSocials && (
                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    {socialLinks.linkedin && (
                      <a
                        href={socialLinks.linkedin}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-800"
                      >
                        LinkedIn <ExternalLink aria-hidden="true" size={11} />
                      </a>
                    )}
                    {socialLinks.github && (
                      <a
                        href={socialLinks.github}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-800"
                      >
                        GitHub <ExternalLink aria-hidden="true" size={11} />
                      </a>
                    )}
                    {socialLinks.facebook && (
                      <a
                        href={socialLinks.facebook}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-800"
                      >
                        Facebook <ExternalLink aria-hidden="true" size={11} />
                      </a>
                    )}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      ) : null}

      {!loading && !error && !initialProfile && !editing ? (
        <Card className="py-12 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Building2 className="size-7" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-xl font-bold text-slate-950">
            {ui("Set up your company profile")}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
            {ui("Showcase your brand, engineering culture, tech stack, and perks so students feel confident applying to your roles.")}
          </p>
          <Button
            className="mt-6"
            onClick={() => {
              setEditing(true);
              setNotice("");
            }}
            icon={<Pencil aria-hidden="true" size={16} />}
          >
            {ui("Create company profile")}
          </Button>
        </Card>
      ) : null}

      {!loading && error && onRetry ? (
        <Button
          className="w-full sm:w-auto"
          onClick={onRetry}
          variant="secondary"
        >
          {ui("Retry loading")}
        </Button>
      ) : null}
    </section>
  );
}

export { CompanyProfileSection };
