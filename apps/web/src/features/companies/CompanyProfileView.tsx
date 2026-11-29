import { useUiCopy } from "../../shared/i18n/uiCopy";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Code2,
  ExternalLink,
  Gift,
  Globe2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import {
  COMPANY_SIZE_OPTIONS,
  normalizeExternalHref,
} from "../employer/companyApi";
import { EMPTY_JOB_SEARCH_FILTERS, jobSearchUrl } from "../jobs/jobSearchState";
import { SavedJobButton } from "../jobs/SavedJobButton";
import { StudentJobApplicationAction } from "../student/applications/StudentJobApplicationAction";
import {
  CompanyAvatar,
  CompanyCoverBanner,
  CompanyVerifiedBadge,
} from "./CompanyBrandElements";
import {
  getPublicCompanyProfile,
  type PublicCompanyProfile,
} from "./publicCompanyApi";

function formatCompanySize(size?: string | null): string | null {
  if (!size) return null;
  const matched = COMPANY_SIZE_OPTIONS.find((opt) => opt.value === size);
  return matched ? matched.label : size;
}

function formatWorkMode(mode?: string | null): string {
  if (!mode) return "";
  if (mode === "ONSITE") return "On-site";
  if (mode === "HYBRID") return "Hybrid";
  if (mode === "REMOTE") return "Remote";
  return mode;
}

export function CompanyProfileView({
  companyId,
  student = false,
  backHref,
  onOpenJob,
}: {
  companyId: string;
  student?: boolean;
  backHref: string;
  onOpenJob?: (jobId: string) => void;
}) {
  const ui = useUiCopy();
  const [company, setCompany] = useState<PublicCompanyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void getPublicCompanyProfile(companyId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setCompany(data);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load company profile.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [companyId, attempt]);

  if (loading) {
    return (
      <div className="space-y-5">
        <a className="action-link" href={backHref}>
          <ArrowLeft aria-hidden="true" size={16} />
          {ui("Back to jobs")}
        </a>
        <Card padding="lg">
          <p role="status" className="text-sm font-medium text-slate-600">
            {ui("Loading company profile…")}
          </p>
        </Card>
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="space-y-5">
        <a className="action-link" href={backHref}>
          <ArrowLeft aria-hidden="true" size={16} />
          {ui("Back to jobs")}
        </a>
        <Card padding="lg">
          <p role="alert" className="font-semibold text-rose-800">
            {error || ui("Company profile not found.")}
          </p>
          <Button
            className="mt-4"
            variant="secondary"
            onClick={() => setAttempt((n) => n + 1)}
          >
            {ui("Try again")}
          </Button>
        </Card>
      </div>
    );
  }

  const openJobs = company.jobs ?? [];
  const openJobsCount = company.openJobsCount ?? openJobs.length;
  const websiteHref = normalizeExternalHref(company.website);
  const socialLinks = company.socialLinks ?? {};
  const hasSocials = Boolean(
    socialLinks.linkedin || socialLinks.github || socialLinks.facebook,
  );
  const benefits = Array.isArray(company.benefits) ? company.benefits : [];
  const techStack = Array.isArray(company.techStack) ? company.techStack : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a className="action-link" href={backHref}>
          <ArrowLeft aria-hidden="true" size={16} />
          {ui("Back to jobs")}
        </a>
        {openJobsCount > 0 && (
          <a
            href="#company-open-positions"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
          >
            <Briefcase aria-hidden="true" size={13} />
            {openJobsCount} {ui("open")} {openJobsCount === 1 ? ui("position") : ui("positions")}
          </a>
        )}
      </div>

      {/* Hero Showcase Card */}
      <Card padding="none" className="overflow-hidden">
        <CompanyCoverBanner
          name={company.name}
          coverUrl={company.coverUrl}
          priority
          className="h-44 sm:h-56"
        />
        <div className="relative px-5 pb-6 pt-4 sm:px-8 sm:pb-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="relative z-10 -mt-14 w-fit sm:-mt-16">
                <CompanyAvatar
                  name={company.name}
                  logoUrl={company.logoUrl}
                  size="xl"
                  priority
                  className="shadow-md ring-4 ring-white"
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="break-words text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                    {company.name}
                  </h2>
                  <CompanyVerifiedBadge status={company.verificationStatus} />
                </div>
                {company.tagline && (
                  <p className="mt-1.5 max-w-2xl text-sm font-medium leading-6 text-slate-600 sm:text-base">
                    {company.tagline}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {websiteHref && (
                <a
                  href={websiteHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-800"
                >
                  <Globe2 aria-hidden="true" size={15} />
                  {ui("Visit website")}
                  <ExternalLink aria-hidden="true" size={13} />
                </a>
              )}
              {openJobsCount > 0 && (
                <a
                  href="#company-open-positions"
                  className="cm-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition"
                >
                  <Briefcase aria-hidden="true" size={15} />
                  {ui("Explore")} {openJobsCount} {ui("open")}{" "}
                  {openJobsCount === 1 ? ui("job") : ui("jobs")}
                </a>
              )}
            </div>
          </div>

          {/* At-a-glance facts strip */}
          <dl className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-start gap-3 rounded-2xl border border-indigo-100 bg-gradient-to-br from-white to-indigo-50/70 px-3.5 py-3">
              <span className="cm-icon-badge cm-icon-badge--violet size-9 rounded-xl" aria-hidden="true">
                <Building2 size={17} />
              </span>
              <div className="min-w-0">
                <dt className="text-[11px] font-bold uppercase tracking-wide text-indigo-700/80">
                  {ui("Industry")}
                </dt>
                <dd className="mt-0.5 truncate text-sm font-bold text-slate-900">
                  {company.industry || ui("General")}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-sky-100 bg-gradient-to-br from-white to-sky-50/70 px-3.5 py-3">
              <span className="cm-icon-badge cm-icon-badge--sky size-9 rounded-xl" aria-hidden="true">
                <Users size={17} />
              </span>
              <div className="min-w-0">
                <dt className="text-[11px] font-bold uppercase tracking-wide text-sky-700/80">
                  {ui("Company size")}
                </dt>
                <dd className="mt-0.5 truncate text-sm font-bold text-slate-900">
                  {formatCompanySize(company.companySize) || ui("Not specified")}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-amber-100 bg-gradient-to-br from-white to-amber-50/70 px-3.5 py-3">
              <span className="cm-icon-badge cm-icon-badge--amber size-9 rounded-xl" aria-hidden="true">
                <Calendar size={17} />
              </span>
              <div className="min-w-0">
                <dt className="text-[11px] font-bold uppercase tracking-wide text-amber-800/80">
                  {ui("Founded")}
                </dt>
                <dd className="mt-0.5 text-sm font-bold text-slate-900">
                  {company.foundedYear ? String(company.foundedYear) : "—"}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-emerald-100 bg-gradient-to-br from-white to-emerald-50/70 px-3.5 py-3">
              <span className="cm-icon-badge cm-icon-badge--emerald size-9 rounded-xl" aria-hidden="true">
                <MapPin size={17} />
              </span>
              <div className="min-w-0">
                <dt className="text-[11px] font-bold uppercase tracking-wide text-emerald-800/80">
                  {ui("Location")}
                </dt>
                <dd className="mt-0.5 truncate text-sm font-bold text-slate-900">
                  {company.location || ui("Not specified")}
                </dd>
              </div>
            </div>
          </dl>
        </div>
      </Card>

      {/* Main 2-Column Layout */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Column */}
        <div className="space-y-6 lg:col-span-2">
          {/* About */}
          <Card padding="lg">
            <h3 className="text-lg font-bold tracking-tight text-slate-950">
              {ui("About")} {company.name}
            </h3>
            {company.description ? (
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-700 sm:text-[15px]">
                {company.description}
              </p>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                {ui("This employer has not added a company story yet.")}
              </p>
            )}
          </Card>

          {/* Perks & Benefits */}
          {benefits.length > 0 && (
            <Card padding="lg">
              <div className="flex items-center gap-2">
                <Gift
                  aria-hidden="true"
                  size={19}
                  className="text-emerald-700"
                />
                <h3 className="text-lg font-bold tracking-tight text-slate-950">
                  {ui("Why you&apos;ll love working here")}
                </h3>
              </div>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {benefits.map((benefit) => (
                  <li
                    key={benefit}
                    className="flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/45 px-4 py-3 text-sm font-medium text-slate-800"
                  >
                    <CheckCircle2
                      aria-hidden="true"
                      size={17}
                      className="mt-0.5 shrink-0 text-emerald-600"
                    />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* Tech Stack */}
          {techStack.length > 0 && (
            <Card padding="lg">
              <div className="flex items-center gap-2">
                <Code2
                  aria-hidden="true"
                  size={19}
                  className="text-emerald-700"
                />
                <h3 className="text-lg font-bold tracking-tight text-slate-950">
                  {ui("Tech stack & tools")}
                </h3>
              </div>
              <ul className="mt-4 flex flex-wrap gap-2">
                {techStack.map((tech) => (
                  <li
                    key={tech}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    {tech}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* Open Positions */}
          <section
            id="company-open-positions"
            aria-labelledby="open-positions-heading"
            className="space-y-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3
                id="open-positions-heading"
                className="text-lg font-bold tracking-tight text-slate-950"
              >
                {ui("Open positions (")}{openJobsCount})
              </h3>
              <p className="text-xs text-slate-500">
                {ui("All roles are verified and reviewed directly by the employer.")}
              </p>
            </div>

            {openJobs.length === 0 ? (
              <Card>
                <p className="text-sm text-slate-600">
                  {company.name} {ui("currently has no published openings. Check back soon!")}
                </p>
              </Card>
            ) : (
              <div className="space-y-4">
                {openJobs.map((job) => {
                  const jobHref = jobSearchUrl(
                    student,
                    { ...EMPTY_JOB_SEARCH_FILTERS, page: 1 },
                    job.id,
                  );
                  return (
                    <Card
                      key={job.id}
                      as="article"
                      className="space-y-3.5 transition hover:border-emerald-300"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h4 className="text-lg font-bold tracking-tight text-slate-950">
                            <a
                              href={jobHref}
                              onClick={(e) => {
                                if (!onOpenJob) return;
                                e.preventDefault();
                                onOpenJob(job.id);
                              }}
                              className="transition hover:text-emerald-700"
                            >
                              {job.title}
                            </a>
                          </h4>
                          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <MapPin aria-hidden="true" size={13} />
                              {job.location ||
                                company.location ||
                                ui("Location flexible")}
                            </span>
                            {job.workMode && (
                              <>
                                <span>·</span>
                                <span>{formatWorkMode(job.workMode)}</span>
                              </>
                            )}
                            {job.employmentType && (
                              <>
                                <span>·</span>
                                <span>{job.employmentType}</span>
                              </>
                            )}
                          </p>
                        </div>
                        {job.category?.name && (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            {job.category.name}
                          </span>
                        )}
                      </div>

                      <p className="line-clamp-2 text-sm leading-6 text-slate-600">
                        {job.description}
                      </p>

                      {job.skills.length > 0 && (
                        <ul className="flex flex-wrap gap-1.5">
                          {job.skills.slice(0, 6).map(({ skill, required }) => (
                            <li
                              key={skill.id}
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                required
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              {skill.name}
                            </li>
                          ))}
                        </ul>
                      )}

                      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                        <a
                          href={jobHref}
                          onClick={(e) => {
                            if (!onOpenJob) return;
                            e.preventDefault();
                            onOpenJob(job.id);
                          }}
                          className="action-link"
                        >
                          {ui("View job details")}
                          <span className="sr-only"> {ui("for")} {job.title}</span>
                          <ArrowUpRight aria-hidden="true" size={15} />
                        </a>
                        {student && (
                          <div className="flex flex-wrap items-center gap-2.5">
                            <SavedJobButton jobId={job.id} />
                            <StudentJobApplicationAction
                              jobId={job.id}
                              jobTitle={job.title}
                            />
                          </div>
                        )}
                      </footer>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Sticky Sidebar */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <Card className="space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              {ui("Contact & office")}
            </h3>
            <dl className="space-y-3.5 text-sm">
              {websiteHref && company.website && (
                <div className="flex items-start gap-2.5">
                  <Globe2
                    aria-hidden="true"
                    size={16}
                    className="mt-0.5 shrink-0 text-emerald-700"
                  />
                  <div className="min-w-0">
                    <dt className="text-xs text-slate-500">{ui("Website")}</dt>
                    <dd className="break-all font-medium">
                      <a
                        href={websiteHref}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-700 underline decoration-emerald-200 underline-offset-2 hover:text-emerald-800"
                      >
                        {company.website}
                      </a>
                    </dd>
                  </div>
                </div>
              )}

              {company.contactEmail && (
                <div className="flex items-start gap-2.5">
                  <Mail
                    aria-hidden="true"
                    size={16}
                    className="mt-0.5 shrink-0 text-emerald-700"
                  />
                  <div className="min-w-0">
                    <dt className="text-xs text-slate-500">
                      {ui("Recruitment email")}
                    </dt>
                    <dd className="break-all font-medium">
                      <a
                        href={`mailto:${company.contactEmail}`}
                        className="text-slate-800 hover:text-emerald-700 hover:underline"
                      >
                        {company.contactEmail}
                      </a>
                    </dd>
                  </div>
                </div>
              )}

              {company.contactPhone && (
                <div className="flex items-start gap-2.5">
                  <Phone
                    aria-hidden="true"
                    size={16}
                    className="mt-0.5 shrink-0 text-emerald-700"
                  />
                  <div className="min-w-0">
                    <dt className="text-xs text-slate-500">{ui("HR hotline")}</dt>
                    <dd className="font-medium">
                      <a
                        href={`tel:${company.contactPhone}`}
                        className="text-slate-800 hover:text-emerald-700 hover:underline"
                      >
                        {company.contactPhone}
                      </a>
                    </dd>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2.5">
                <MapPin
                  aria-hidden="true"
                  size={16}
                  className="mt-0.5 shrink-0 text-emerald-700"
                />
                <div className="min-w-0">
                  <dt className="text-xs text-slate-500">{ui("Office address")}</dt>
                  <dd className="break-words font-medium text-slate-800">
                    {company.address || company.location || ui("Not specified")}
                  </dd>
                </div>
              </div>
            </dl>

            {hasSocials && (
              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3.5">
                {socialLinks.linkedin && (
                  <a
                    href={socialLinks.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-800"
                  >
                    LinkedIn <ExternalLink aria-hidden="true" size={11} />
                  </a>
                )}
                {socialLinks.github && (
                  <a
                    href={socialLinks.github}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-800"
                  >
                    GitHub <ExternalLink aria-hidden="true" size={11} />
                  </a>
                )}
                {socialLinks.facebook && (
                  <a
                    href={socialLinks.facebook}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-800"
                  >
                    Facebook <ExternalLink aria-hidden="true" size={11} />
                  </a>
                )}
              </div>
            )}
          </Card>

          <Card className="border-emerald-100 bg-emerald-50/40">
            <div className="flex items-start gap-3">
              <ShieldCheck
                aria-hidden="true"
                size={20}
                className="mt-0.5 shrink-0 text-emerald-700"
              />
              <div className="space-y-1 text-xs leading-5 text-slate-700">
                <p className="font-bold text-emerald-950">
                  {company.verificationStatus === "VERIFIED"
                    ? ui("Verified Employer on CareerMatch AI")
                    : ui("Employer Verification")}
                </p>
                <p>
                  {company.verificationStatus === "VERIFIED"
                    ? ui("This company's business identity has been reviewed by CareerMatch administrators. Every hiring decision is made by real recruiters.")
                    : ui("This company profile is currently pending administrator verification.")}
                </p>
              </div>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
