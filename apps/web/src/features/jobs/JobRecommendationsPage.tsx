import { useUiCopy } from "../../shared/i18n/uiCopy";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle,
  CircleNotch,
  Lightbulb,
  MapPin,
  ShieldCheck,
  Sparkle,
  Target,
} from "@phosphor-icons/react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { useI18n } from "../../shared/i18n";
import { SavedJobButton } from "./SavedJobButton";
import { CompareJobToggleButton } from "./CompareJobToggleButton";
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
  const ui = useUiCopy();
  const { tx, locale } = useI18n();
  const [advice, setAdvice] = useState<JobFitAdvice | null>(null);
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [adviceError, setAdviceError] = useState("");
  const [adviceOpen, setAdviceOpen] = useState(false);

  const fmt = (value: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);

  const score = job.match.score === null ? null : fmt(job.match.score);
  const skillScore =
    job.match.skillScore === null ? null : fmt(job.match.skillScore);
  const semanticScore =
    job.match.semanticScore !== null ? fmt(job.match.semanticScore) : null;

  const href = jobSearchUrl(
    true,
    { ...EMPTY_JOB_SEARCH_FILTERS, page: 1 },
    job.id,
  );

  async function handleAdviceClick() {
    if (job.match.score === null) {
      setAdviceError(
        tx(
          "AI fit advice is unavailable because no match score could be calculated.",
          "Chưa thể tư vấn vì không tính được điểm phù hợp.",
        ),
      );
      return;
    }
    if (advice) {
      setAdviceOpen((open) => !open);
      return;
    }
    if (aiStatus?.requiresExternalConsent && !consent) {
      onNeedConsent();
      setAdviceError(
        tx(`Enable "Allow external AI coaching (${aiStatus.provider})" above to generate personalized AI fit advice.`, `Hãy bật quyền tư vấn AI (${aiStatus.provider}) ở đầu trang để nhận lời khuyên.`),
      );
      return;
    }
    setAdviceLoading(true);
    setAdviceError("");
    try {
      const result = await requestJobFitAdvice(job.id, consent, locale);
      setAdvice(result);
      setAdviceOpen(true);
    } catch (cause: unknown) {
      setAdviceError(
        tx(cause instanceof Error ? cause.message : "AI fit advice is temporarily unavailable.", "Tạm thời chưa lấy được tư vấn AI. Vui lòng thử lại."),
      );
    } finally {
      setAdviceLoading(false);
    }
  }

  return (
    <Card as="article" interactive className="flex min-w-0 flex-col gap-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <CompanyAvatar
              name={job.company.name}
              logoUrl={job.company.logoUrl}
              size="xs"
            />
            <p className="truncate text-xs font-bold text-indigo-700">
              <span className="inline-flex items-center rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] font-extrabold text-indigo-700">
                #{job.rank}
              </span>{" "}
              {job.company.id ? (
                <a
                  href={companyProfileUrl(job.company.id, true)}
                  className="text-emerald-700 hover:underline"
                >
                  {job.company.name}
                </a>
              ) : (
                <span className="text-emerald-700">{job.company.name}</span>
              )}
            </p>
          </div>
          {job.category && (
            <span className="shrink-0 rounded-full border border-sky-200/80 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
              {job.category.name}
            </span>
          )}
        </div>
        <h2 className="mt-2.5 break-words text-lg font-bold tracking-tight text-slate-950">
          <a className="transition hover:text-indigo-700" href={href}>
            {job.title}
          </a>
        </h2>
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600">
          <MapPin aria-hidden="true" size={14} weight="duotone" className="text-sky-600" />
          {job.location || job.company.location || tx("Location not specified", "Chưa ghi địa điểm")}
          {job.workMode ? ` · ${job.workMode}` : ""}
        </p>
      </div>

      <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/90 via-violet-50/60 to-emerald-50/80 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-900">
            <Sparkle size={14} weight="duotone" className="text-indigo-600" aria-hidden="true" />
            {tx("Hybrid AI Match", "Mức độ phù hợp")}
          </p>
          <p
            aria-label={
              score === null
                ? tx("Match score unavailable", "Chưa có điểm phù hợp")
                : tx(`Advisory match score ${score}%`, `Điểm phù hợp tham khảo ${score}%`)
            }
            className="text-2xl font-extrabold tracking-tight text-indigo-950"
          >
            {score === null ? tx("Not available", "Chưa có") : `${score}%`}
          </p>
        </div>
        {job.match.score !== null ? (
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/90 ring-1 ring-indigo-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500"
              style={{ width: `${Math.min(100, Math.max(4, Math.round(job.match.score)))}%` }}
            />
          </div>
        ) : null}
        <div className="mt-2.5 flex flex-wrap gap-2 text-xs font-semibold">
          {skillScore !== null ? (
            <span className="rounded-lg border border-emerald-200/80 bg-white/90 px-2.5 py-0.5 text-emerald-800">
              {tx("Skills:", "Kỹ năng:")} {skillScore}%
            </span>
          ) : null}
          {semanticScore !== null && (
            <span className="rounded-lg border border-indigo-200/80 bg-white/90 px-2.5 py-0.5 text-indigo-800">
              {tx("Profile fit:", "Độ phù hợp của hồ sơ:")} {semanticScore}%
            </span>
          )}
        </div>
      </div>

      <div className="space-y-3.5">
        <SkillList
          title={tx("Matched skills", "Kỹ năng phù hợp")}
          skills={job.match.matchedSkills}
          emptyText={
            job.match.score === null
              ? tx("No match score is available.", "Chưa có điểm phù hợp.")
              : tx("No matched skills reported.", "Chưa ghi nhận kỹ năng phù hợp.")
          }
          tone="matched"
        />
        <SkillList
          title={
            job.match.requirementsSource === "DESCRIPTION_INFERRED"
              ? tx("Job skills not evidenced in the submitted CV", "Kỹ năng trong mô tả chưa có bằng chứng trong CV đã nộp")
              : job.match.requirementsSource === "NONE"
                ? tx("Job requirements unavailable", "Không có yêu cầu công việc để đối chiếu")
                : tx("Missing required skills", "Kỹ năng cần bổ sung")
          }
          skills={job.match.missingSkills}
          emptyText={
            job.match.requirementsSource === "NONE"
              ? tx("No job requirements were available to compare.", "Không có yêu cầu công việc để so sánh.")
              : tx("All required skills covered!", "Đã đáp ứng đủ kỹ năng yêu cầu!")
          }
          tone="missing"
        />
        {job.match.requirementsSource === "DESCRIPTION_INFERRED" ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
            {tx("Job skills were inferred from the description; this score is an estimate, not employer-tagged requirements.", "Kỹ năng được suy ra từ mô tả công việc; đây là điểm ước tính, không phải yêu cầu được nhà tuyển dụng gắn thẻ.")}
          </p>
        ) : null}
        <p className="break-words text-xs leading-5 text-slate-600">
          {tx(job.match.explanation, `Đã khớp ${job.match.matchedSkills.length} kỹ năng. ${job.match.missingSkills.length ? "Kỹ năng còn thiếu: " + job.match.missingSkills.join(", ") + "." : "Đã đáp ứng đủ kỹ năng yêu cầu."}`)}
        </p>
      </div>

      {adviceError && (
        <p
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900"
        >
          {ui(adviceError)}
        </p>
      )}

      {advice && adviceOpen && (
        <section
          aria-label={tx(`AI fit advice for ${job.title}`, `Tư vấn AI cho vị trí ${job.title}`)}
          className="space-y-3 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-emerald-50/50 p-4 text-xs leading-5 shadow-xs"
        >
          <div className="flex items-center gap-1.5 font-extrabold text-indigo-800">
            <Sparkle size={15} weight="duotone" className="text-indigo-600" aria-hidden="true" />
            <span>{tx("AI Career Coach", "Trợ lý nghề nghiệp AI")} ({advice.provider})</span>
          </div>
          <p className="text-slate-800">{advice.summary}</p>
          {advice.strengths.length > 0 && (
            <div>
              <p className="flex items-center gap-1.5 font-bold text-emerald-800">
                <CheckCircle size={14} weight="duotone" className="text-emerald-600" aria-hidden="true" /> {tx("Why you fit", "Điểm phù hợp")}
              </p>
              <ul className="mt-1 space-y-1 text-slate-700">
                {advice.strengths.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
          )}
          {advice.gaps.length > 0 && (
            <div>
              <p className="flex items-center gap-1.5 font-bold text-amber-900">
                <Target size={14} weight="duotone" className="text-amber-600" aria-hidden="true" /> {tx("Gaps to address", "Điểm cần bổ sung")}
              </p>
              <ul className="mt-1 space-y-1 text-slate-700">
                {advice.gaps.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
          )}
          {advice.actionPlan.length > 0 && (
            <div>
              <p className="flex items-center gap-1.5 font-bold text-indigo-950">
                <Lightbulb size={14} weight="duotone" className="text-indigo-600" aria-hidden="true" /> {tx("Action plan before applying", "Kế hoạch trước khi ứng tuyển")}
              </p>
              <ol className="mt-1 list-decimal space-y-1 pl-4 text-slate-700">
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
          variant={adviceOpen ? "secondary" : "ai"}
          disabled={adviceLoading || job.match.score === null}
          onClick={() => void handleAdviceClick()}
        >
          {adviceLoading ? (
            <>
              <CircleNotch size={15} weight="bold" className="animate-spin" aria-hidden="true" />
              {tx("Thinking…", "Đang phân tích…")}
            </>
          ) : (
            <>
              <Sparkle size={15} weight="duotone" aria-hidden="true" />
              {advice ? (adviceOpen ? tx("Hide AI advice", "Ẩn tư vấn") : tx("Show AI advice", "Xem tư vấn")) : tx("AI Fit Advice", "Tư vấn AI")}
            </>
          )}
        </Button>
        <a className="action-link text-xs" href={href}>
          {tx("Details", "Chi tiết")} <ArrowUpRight aria-hidden="true" size={14} weight="bold" />
        </a>
        <CompareJobToggleButton
          jobId={job.id}
          title={job.title}
          companyName={job.company.name}
        />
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
  const ui = useUiCopy();
  const { tx, locale } = useI18n();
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
      <header className="cm-surface-card flex flex-col gap-4 rounded-[1.375rem] p-5 sm:flex-row sm:items-end sm:justify-between sm:p-7">
        <div>
          <p className="cm-badge cm-badge--ai text-[11px] uppercase tracking-[0.12em]">
            <Sparkle size={13} weight="duotone" aria-hidden="true" />
            {tx("AI Matching Studio", "Trung tâm gợi ý AI")}
          </p>
          <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight text-[var(--cm-ink)]">
            {tx("AI Job Matches", "Việc làm phù hợp từ AI")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--cm-muted)]">
            {tx(
              "Published jobs ranked by hybrid skill coverage and semantic profile fit. Click AI Fit Advice on any role for tailored coaching.",
              "Các vị trí tuyển dụng được xếp hạng kết hợp giữa kỹ năng và mức độ phù hợp ngữ nghĩa hồ sơ. Nhấn Tư vấn AI ở từng vị trí để xem phân tích chi tiết.",
            )}
          </p>
        </div>

        {aiStatus?.requiresExternalConsent && (
          <label
            id="recommendations-ai-consent"
            className={`inline-flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold shadow-2xs transition ${
              consent
                ? "border-[var(--cm-ai-border)] bg-[var(--cm-ai-soft)] text-[var(--cm-ai-strong)]"
                : "border-[var(--cm-amber-border)] bg-[var(--cm-amber-soft)] text-[var(--cm-amber)]"
            }`}
          >
            <input
              type="checkbox"
              className="size-4 accent-indigo-600"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <ShieldCheck size={16} weight="duotone" aria-hidden="true" />
            <span>
              {tx(
                `Allow external AI coaching (${aiStatus.provider})`,
                `Cho phép tư vấn AI (${aiStatus.provider})`,
              )}
            </span>
          </label>
        )}
      </header>

      {busy && (
        <p role="status" className="text-sm font-medium text-[var(--cm-muted)]">
          {tx("Loading recommendations…", "Đang tải danh sách việc làm phù hợp…")}
        </p>
      )}
      {error && (
        <Card>
          <p role="alert" className="font-medium text-[var(--cm-rose)]">
            {ui(error)}
          </p>
          <Button className="mt-4" variant="secondary" onClick={retry}>
            {tx("Try again", "Thử lại")}
          </Button>
        </Card>
      )}
      {!busy && !error && result?.profileStatus === "PROFILE_MISSING" && (
        <Card>
          <h2 className="text-lg font-semibold text-[var(--cm-ink)]">
            {tx(
              "Complete your profile to see AI job matches",
              "Hoàn thiện hồ sơ để nhận gợi ý việc làm bằng AI",
            )}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--cm-muted)]">
            {tx(
              "Add your career profile and confirmed skills — or upload a CV to extract them automatically.",
              "Thêm thông tin hồ sơ và kỹ năng đã xác nhận — hoặc tải CV lên để trích xuất tự động.",
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={() => navTo("/student?section=profile")}>
              {tx("Complete my profile", "Hoàn thiện hồ sơ")} <ArrowUpRight aria-hidden="true" size={15} />
            </Button>
            <Button variant="secondary" onClick={() => navTo("/student?section=cvs")}>
              {tx("Upload & analyze CV", "Tải lên và phân tích CV")}
            </Button>
          </div>
        </Card>
      )}
      {!busy && !error && result?.profileStatus === "SKILLS_MISSING" && (
        <Card>
          <h2 className="text-lg font-semibold text-[#17212c]">
            {tx("Add confirmed skills to unlock AI matches", "Xác nhận kỹ năng để nhận gợi ý việc làm")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#5c6672]">
            {tx("Confirm your skills on your profile or extract them from your CV in one click to rank open jobs.", "Xác nhận kỹ năng trong hồ sơ hoặc trích xuất từ CV để xem các việc làm phù hợp.")}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={() => navTo("/student?section=cvs")}>
              {tx("Extract skills from CV", "Trích xuất kỹ năng từ CV")} <Sparkle aria-hidden="true" size={15} weight="duotone" />
            </Button>
            <Button variant="secondary" onClick={() => navTo("/student?section=profile")}>
              {tx("Update skills manually", "Cập nhật kỹ năng thủ công")}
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
              {tx("No published jobs to compare right now", "Chưa có việc làm để so khớp")}
            </h2>
            <p className="mt-2 text-sm text-[#5c6672]">
              {tx("Check back later or browse jobs directly.", "Bạn có thể quay lại sau hoặc xem danh sách việc làm.")}
            </p>
            <Button className="mt-4" variant="secondary" onClick={() => navTo("/student?section=jobs")}>
              {tx("Find jobs", "Tìm việc")} <ArrowUpRight aria-hidden="true" size={15} />
            </Button>
          </Card>
        )}
      {!busy &&
        !error &&
        result?.profileStatus === "READY" &&
        result.data.length > 0 && (
          <>
            <p role="status" className="text-sm font-medium text-[#5c6672]">
              {tx(`${result.meta.total} published ${result.meta.total === 1 ? "job" : "jobs"} ranked by advisory score`, `${result.meta.total} việc làm được xếp theo mức độ phù hợp`)}
            </p>
            <div className="grid gap-5 md:grid-cols-2">
              {result.data.map((job) => (
                <RecommendationCard
                  key={job.id + locale}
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
                aria-label={tx("Recommendation pages", "Trang việc làm gợi ý")}
                className="flex flex-wrap items-center gap-4 pt-2"
              >
                <Button
                  variant="secondary"
                  disabled={busy || page <= 1}
                  onClick={() => goToPage(page - 1)}
                >
                  {tx("Previous", "Trang trước")}
                </Button>
                <span className="text-sm font-medium text-[#5c6672]">
                  {tx(`Page ${result.meta.page} of ${result.meta.totalPages}`, `Trang ${result.meta.page} / ${result.meta.totalPages}`)}
                </span>
                <Button
                  variant="secondary"
                  disabled={busy || page >= result.meta.totalPages}
                  onClick={() => goToPage(page + 1)}
                >
                  {tx("Next", "Trang sau")}
                </Button>
              </nav>
            )}
          </>
        )}
    </div>
  );
}
