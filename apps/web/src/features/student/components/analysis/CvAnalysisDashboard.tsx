import { useUiCopy } from "../../../../shared/i18n/uiCopy";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpenCheck,
  BriefcaseBusiness,
  CheckCircle2,
  Compass,
  FileSearch,
  FolderKanban,
  Lightbulb,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { Button } from "../../../../components/ui/Button";
import { Card } from "../../../../components/ui/Card";
import { useI18n } from "../../../../shared/i18n";
import type { CvAnalysis, CvReviewResult } from "../../api/analysisApi";
import { AnalysisMetadata } from "./AnalysisMetadata";
import { AnalysisProgressSteps } from "./AnalysisProgressSteps";
import { ExtractedSkillsPanel } from "./ExtractedSkillsPanel";
import { getAnalysisStatusPresentation } from "./analysisPresentation";

type CvAnalysisDashboardProps = {
  analysis: CvAnalysis | null;
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onRetryAnalysis: () => void;
  confirmedSkillIds?: ReadonlySet<string>;
  onApplySkills?: (skillIds: string[]) => Promise<void>;
  applyingSkills?: boolean;
  applySkillsMessage?: string;
  applySkillsError?: string;
  onApplyCareerGoal?: (goal: string) => Promise<void>;
  applyingGoal?: boolean;
  applyGoalMessage?: string;
  cvReview?: CvReviewResult | null;
  reviewLoading?: boolean;
  reviewError?: string;
  onRequestReview?: () => void;
  onExploreMatches?: () => void;
};

const resultSections = [
  { key: "experience", titleEn: "Experience", titleVi: "Kinh nghiệm làm việc", descEn: "Roles and responsibilities mentioned in the CV.", descVi: "Các vị trí và trách nhiệm được nêu trong CV.", icon: BriefcaseBusiness },
  { key: "education", titleEn: "Education", titleVi: "Học vấn", descEn: "Education details returned by the analysis.", descVi: "Thông tin học vấn được trích xuất từ CV.", icon: BookOpenCheck },
  { key: "projects", titleEn: "Projects", titleVi: "Dự án tiêu biểu", descEn: "Projects identified in the document.", descVi: "Các dự án được nhận diện trong tài liệu.", icon: FolderKanban },
  { key: "certificates", titleEn: "Certificates", titleVi: "Chứng chỉ", descEn: "Certifications and credentials identified.", descVi: "Chứng chỉ và bằng cấp được trích xuất.", icon: BadgeCheck },
] as const;

function AnalysisSkeleton() {
  const ui = useUiCopy();
  const { tx } = useI18n();
  return (
    <Card as="section" padding="lg" className="cm-analysis-dashboard cm-analysis-dashboard--loading" aria-labelledby="cv-analysis-title" aria-busy="true">
      <div className="cm-analysis-dashboard__heading">
        <span className="cm-analysis-dashboard__glyph"><Sparkles size={20} aria-hidden="true" /></span>
        <div>
          <p className="cm-analysis-overline">{tx("Career document intelligence", "Phân tích hồ sơ bằng AI")}</p>
          <h2 id="cv-analysis-title">{tx("CV analysis", "Phân tích CV")}</h2>
        </div>
      </div>
      <div className="cm-analysis-skeleton" role="status" aria-label={ui("Loading analysis result")}>
        <span className="cm-analysis-skeleton__line cm-analysis-skeleton__line--long" />
        <span className="cm-analysis-skeleton__line cm-analysis-skeleton__line--short" />
        <span className="cm-analysis-skeleton__stage" />
        <span className="cm-analysis-skeleton__stage" />
        <span className="cm-analysis-skeleton__stage" />
      </div>
    </Card>
  );
}

function AnalysisLoadError({ error, onRefresh }: { error: string; onRefresh: () => void }) {
  const ui = useUiCopy();
  const { tx } = useI18n();
  return (
    <Card as="section" padding="lg" className="cm-analysis-dashboard cm-analysis-dashboard--error" aria-labelledby="cv-analysis-title">
      <div className="cm-analysis-load-error" role="alert">
        <span className="cm-analysis-load-error__icon"><AlertTriangle size={20} aria-hidden="true" /></span>
        <div className="cm-analysis-load-error__content">
          <p className="cm-analysis-overline">{tx("Status check needs attention", "Cần kiểm tra trạng thái")}</p>
          <h2 id="cv-analysis-title">{tx("We could not load this analysis", "Không thể tải kết quả phân tích")}</h2>
          <p>{ui(error)}</p>
          <p className="cm-analysis-load-error__hint">{tx("Check your connection or sign-in, then refresh. This only checks the existing request.", "Kiểm tra kết nối hoặc phiên đăng nhập rồi nhấn làm mới.")}</p>
          <Button variant="secondary" onClick={onRefresh}><RefreshCw size={15} aria-hidden="true" /> {tx("Refresh analysis status", "Làm mới trạng thái")}</Button>
        </div>
      </div>
    </Card>
  );
}

function AiCvReviewCard({
  review,
  loading,
  error,
  onRequestReview,
  onExploreMatches,
}: {
  review: CvReviewResult | null;
  loading: boolean;
  error: string;
  onRequestReview?: () => void;
  onExploreMatches?: () => void;
}) {
  const ui = useUiCopy();
  const { tx } = useI18n();
  return (
    <section
      aria-labelledby="ai-cv-review-title"
      className="rounded-2xl border border-[#cfe6da] bg-gradient-to-br from-[#f3faf6] via-white to-[#f6fafc] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#dff2e8] text-[#06573f]">
            <Lightbulb size={19} aria-hidden="true" />
          </span>
          <div>
            <p className="cm-analysis-overline">{tx("AI Career Coach", "Trợ lý nghề nghiệp AI")}</p>
            <h3 id="ai-cv-review-title" className="text-lg font-bold text-[#17212c]">
              {tx("AI CV Quality Review & Role Suggestions", "Đánh giá chất lượng CV & Gợi ý vị trí")}
            </h3>
            <p className="mt-1 text-sm text-[#5c6672]">
              {tx(
                "Get an objective readiness score, concrete improvement tips, and recommended roles based on your extracted CV.",
                "Nhận điểm sẵn sàng khách quan, gợi ý cải thiện cụ thể và các vị trí phù hợp từ nội dung CV của bạn.",
              )}
            </p>
          </div>
        </div>
        {onRequestReview && (
          <Button
            size="sm"
            variant={review ? "secondary" : "primary"}
            disabled={loading}
            onClick={onRequestReview}
          >
            {loading ? (
              <>
                <LoaderCircle size={15} className="cm-analysis-spin" aria-hidden="true" />
                {tx("Reviewing CV…", "Đang đánh giá CV…")}
              </>
            ) : (
              <>
                <Sparkles size={15} aria-hidden="true" />
                {review
                  ? tx("Refresh AI review", "Đánh giá lại")
                  : tx("Generate AI CV review", "Nhận đánh giá CV từ AI")}
              </>
            )}
          </Button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {ui(error)}
        </p>
      )}

      {review && (
        <div className="mt-5 space-y-5 border-t border-[#d8eae0] pt-5">
          <div className="flex flex-col gap-4 rounded-xl border border-[#d6e9df] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#007c5a]">
                {tx("Overall CV impression", "Nhận xét tổng quan")}
              </p>
              <p className="mt-1.5 text-sm leading-6 text-[#17212c]">{review.summary}</p>
            </div>
            <div className="flex shrink-0 flex-col items-center justify-center rounded-xl bg-[#eef7f3] px-5 py-3 text-center">
              <span className="text-3xl font-bold text-[#06573f]">{review.readinessScore}</span>
              <span className="text-xs font-semibold text-[#315d4d]">{tx("/ 100 readiness", "/ 100 độ sẵn sàng")}</span>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#dce6ee] bg-white p-4">
              <h4 className="flex items-center gap-2 text-sm font-bold text-[#06573f]">
                <CheckCircle2 size={16} aria-hidden="true" /> {tx("Key strengths", "Điểm mạnh nổi bật")}
              </h4>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#334155]">
                {review.strengths.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#007c5a]" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4">
              <h4 className="flex items-center gap-2 text-sm font-bold text-amber-900">
                <Lightbulb size={16} aria-hidden="true" /> {tx("Actionable improvements", "Gợi ý cải thiện")}
              </h4>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#334155]">
                {review.improvements.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-600" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {review.recommendedRoles.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dce6ee] bg-white px-4 py-3.5">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#5c6672]">
                  <Compass size={13} aria-hidden="true" /> {tx("Recommended target roles", "Vị trí gợi ý phù hợp")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {review.recommendedRoles.map((role) => (
                    <span
                      key={role}
                      className="rounded-full border border-[#cfe6da] bg-[#eef7f3] px-3 py-1 text-xs font-semibold text-[#06573f]"
                    >
                      {role}
                    </span>
                  ))}
                </div>
              </div>
              {onExploreMatches && (
                <Button size="sm" variant="secondary" onClick={onExploreMatches}>
                  {tx("See AI job matches", "Xem việc làm phù hợp AI")} <ArrowRight size={14} aria-hidden="true" />
                </Button>
              )}
            </div>
          )}

          <p className="text-xs text-[#64748b]">
            {tx(
              `Advisory AI review generated by ${review.provider} (${review.model}) — reference guidance only.`,
              `Đánh giá AI tham khảo bởi ${review.provider} (${review.model}) — chỉ mang tính chất tư vấn.`,
            )}
          </p>
        </div>
      )}
    </section>
  );
}

function AnalysisResults({
  analysis,
  confirmedSkillIds,
  onApplySkills,
  applyingSkills,
  applySkillsMessage,
  applySkillsError,
  onApplyCareerGoal,
  applyingGoal,
  applyGoalMessage,
  cvReview,
  reviewLoading,
  reviewError,
  onRequestReview,
  onExploreMatches,
}: {
  analysis: CvAnalysis;
  confirmedSkillIds?: ReadonlySet<string>;
  onApplySkills?: (skillIds: string[]) => Promise<void>;
  applyingSkills?: boolean;
  applySkillsMessage?: string;
  applySkillsError?: string;
  onApplyCareerGoal?: (goal: string) => Promise<void>;
  applyingGoal?: boolean;
  applyGoalMessage?: string;
  cvReview?: CvReviewResult | null;
  reviewLoading?: boolean;
  reviewError?: string;
  onRequestReview?: () => void;
  onExploreMatches?: () => void;
}) {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const result = analysis.result;
  if (!result) {
    return (
      <div className="cm-analysis-empty cm-analysis-empty--result" role="status">
        <span><FileSearch size={21} aria-hidden="true" /></span>
        <div>
          <h3>{tx("No structured result was returned", "Không có dữ liệu cấu trúc trả về")}</h3>
          <p>{tx("The service completed the request without a result payload. Your saved profile was not changed.", "Dịch vụ đã hoàn tất nhưng không trả về dữ liệu trích xuất. Hồ sơ của bạn không bị thay đổi.")}</p>
        </div>
      </div>
    );
  }

  const hasSections = resultSections.some(({ key }) => result[key].length > 0);

  return (
    <div className="cm-analysis-results">
      <AiCvReviewCard
        review={cvReview ?? null}
        loading={reviewLoading ?? false}
        error={reviewError ?? ""}
        onRequestReview={onRequestReview}
        onExploreMatches={onExploreMatches}
      />

      <ExtractedSkillsPanel
        skills={result.skills}
        catalogSkills={analysis.catalogSkills}
        confirmedSkillIds={confirmedSkillIds}
        onApplySkills={onApplySkills}
        applyingSkills={applyingSkills}
        applyMessage={applySkillsMessage}
        applyError={applySkillsError}
      />

      {hasSections || result.careerGoal ? (
        <div className="cm-analysis-facts">
          <div className="cm-analysis-subheading">
            <div>
              <p className="cm-analysis-overline">{tx("Other document evidence", "Thông tin khác từ tài liệu")}</p>
              <h3>{tx("What the analysis found", "Nội dung AI trích xuất được")}</h3>
            </div>
            <span><ArrowUpRight size={15} aria-hidden="true" /> {tx("Suggestions", "Gợi ý")}</span>
          </div>
          <div className="cm-analysis-facts__grid">
            {resultSections.map(({ key, titleEn, titleVi, descEn, descVi, icon: Icon }) => {
              const entries = result[key];
              if (!entries.length) return null;
              return (
                <section className="cm-analysis-fact-card" key={key} aria-labelledby={`analysis-${key}-title`}>
                  <header><span><Icon size={16} aria-hidden="true" /></span><div><h4 id={`analysis-${key}-title`}>{tx(titleEn, titleVi)}</h4><p>{tx(descEn, descVi)}</p></div><b>{entries.length}</b></header>
                  <ul>{entries.map((entry, index) => <li key={`${key}-${index}`}>{entry}</li>)}</ul>
                </section>
              );
            })}
            {result.careerGoal && (
              <section className="cm-analysis-career-goal" aria-labelledby="analysis-career-goal-title">
                <span><Sparkles size={16} aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <p className="cm-analysis-overline">{tx("Career direction", "Định hướng nghề nghiệp")}</p>
                  <h4 id="analysis-career-goal-title">{tx("Career goal mentioned", "Mục tiêu nghề nghiệp trong CV")}</h4>
                  <p>{result.careerGoal}</p>
                  {onApplyCareerGoal && (
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={applyingGoal}
                        onClick={() => void onApplyCareerGoal(result.careerGoal!)}
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        {applyingGoal
                          ? tx("Updating…", "Đang cập nhật…")
                          : tx("Use as my Career Goal", "Dùng làm mục tiêu nghề nghiệp")}
                      </Button>
                      {applyGoalMessage && (
                        <span role="status" className="text-xs font-semibold text-[#06573f]">
                          {ui(applyGoalMessage)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      ) : (
        <p className="cm-analysis-no-sections">{tx("No additional education, experience, project, certificate, or career-goal details were returned.", "Không tìm thấy thêm chi tiết về học vấn, kinh nghiệm, dự án, chứng chỉ hoặc mục tiêu nghề nghiệp.")}</p>
      )}
    </div>
  );
}

export function CvAnalysisDashboard({
  analysis,
  loading,
  error,
  onRefresh,
  onRetryAnalysis,
  confirmedSkillIds,
  onApplySkills,
  applyingSkills,
  applySkillsMessage,
  applySkillsError,
  onApplyCareerGoal,
  applyingGoal,
  applyGoalMessage,
  cvReview,
  reviewLoading,
  reviewError,
  onRequestReview,
  onExploreMatches,
}: CvAnalysisDashboardProps) {
  const ui = useUiCopy();
  const { tx } = useI18n();
  if (loading && !analysis) return <AnalysisSkeleton />;
  if (!analysis && error) return <AnalysisLoadError error={error} onRefresh={onRefresh} />;
  if (!analysis) return <AnalysisLoadError error={tx("No analysis details are available yet.", "Chưa có dữ liệu phân tích nào.")} onRefresh={onRefresh} />;

  const status = getAnalysisStatusPresentation(analysis.status, tx);
  const StatusIcon = status.icon;

  return (
    <Card as="section" padding="lg" className={`cm-analysis-dashboard cm-analysis-dashboard--${status.tone}`} aria-labelledby="cv-analysis-title">
      <header className="cm-analysis-dashboard__header">
        <div className="cm-analysis-dashboard__heading">
          <span className="cm-analysis-dashboard__glyph"><Sparkles size={20} aria-hidden="true" /></span>
          <div>
            <p className="cm-analysis-overline">{tx("Career document intelligence", "Phân tích hồ sơ bằng AI")}</p>
            <h2 id="cv-analysis-title">{tx("CV analysis", "Phân tích CV")}</h2>
          </div>
        </div>
        <div className={`cm-analysis-status-badge cm-analysis-status-badge--${status.tone}`} role="status" aria-live="polite">
          <StatusIcon size={16} aria-hidden="true" className={status.tone === "processing" ? "cm-analysis-spin" : ""} />
          <span>{status.title}</span>
        </div>
      </header>

      <div className="cm-analysis-status-copy">
        <h3>{status.detail}</h3>
        {analysis.status === "PROCESSING" && (
          <p>{tx("Analyzing document text and extracting verified skill evidence…", "Đang đọc nội dung văn bản và trích xuất kỹ năng có dẫn chứng…")}</p>
        )}
      </div>
      {error && (
        <div className="cm-analysis-refresh-error" role="alert">
          <AlertTriangle size={16} aria-hidden="true" />
          <p>{ui(error)} {tx("The last known analysis status is still shown below.", "Trạng thái gần nhất vẫn đang hiển thị bên dưới.")}</p>
          <Button size="sm" variant="secondary" onClick={onRefresh}><RefreshCw size={14} aria-hidden="true" /> {tx("Try again", "Thử lại")}</Button>
        </div>
      )}
      <AnalysisProgressSteps status={analysis.status} />

      {analysis.status === "PROCESSING" && (
        <div className="cm-analysis-activity" role="progressbar" aria-valuetext="CV analysis is running; exact progress is unavailable.">
          <span className="cm-analysis-activity__bar" />
        </div>
      )}

      {analysis.status === "FAILED" && (
        <div className="cm-analysis-failure" role="alert">
          <span><AlertTriangle size={19} aria-hidden="true" /></span>
          <div>
            <h3>{tx("This analysis stopped without changing your CV or profile.", "Lượt phân tích này đã dừng và không làm thay đổi CV hay hồ sơ của bạn.")}</h3>
            <p>
              {analysis.errorCode
                ? tx(`Service reason: ${analysis.errorCode}. `, `Mã lỗi dịch vụ: ${analysis.errorCode}. `)
                : ""}
              {analysis.errorCode === "AI_INVALID_RESPONSE" ? tx(
                "Your CV was read, but the AI result could not be verified. Start a new analysis using the same file.",
                "Hệ thống đã đọc được CV nhưng chưa xác minh được kết quả AI trả về. Bạn có thể phân tích lại ngay với tệp này.",
              ) : tx(
                "Use a readable, text-based PDF or DOCX and check that the analysis service is available before starting another run.",
                "Hãy dùng tệp PDF/DOCX có văn bản rõ ràng và thử chạy phân tích lại sau giây lát.",
              )}
            </p>
          </div>
          <Button variant="secondary" onClick={onRetryAnalysis}><RotateCcw size={15} aria-hidden="true" /> {tx("Start a new analysis", "Phân tích lại")}</Button>
        </div>
      )}

      {(analysis.status === "QUEUED" || analysis.status === "PROCESSING") && (
        <div className="cm-analysis-running-note" role="status">
          <LoaderCircle size={16} aria-hidden="true" className="cm-analysis-spin" />
          <p>
            {analysis.status === "QUEUED"
              ? tx("The request is saved and waiting for a worker.", "Yêu cầu đã được lưu và đang chờ hệ thống xử lý.")
              : tx("The worker is processing your document.", "Hệ thống AI đang phân tích CV của bạn.")}{" "}
            {tx("You can safely refresh this status.", "Bạn có thể nhấn làm mới trạng thái bất kỳ lúc nào.")}
          </p>
        </div>
      )}

      {analysis.status === "COMPLETED" && (
        <AnalysisResults
          analysis={analysis}
          confirmedSkillIds={confirmedSkillIds}
          onApplySkills={onApplySkills}
          applyingSkills={applyingSkills}
          applySkillsMessage={applySkillsMessage}
          applySkillsError={applySkillsError}
          onApplyCareerGoal={onApplyCareerGoal}
          applyingGoal={applyingGoal}
          applyGoalMessage={applyGoalMessage}
          cvReview={cvReview}
          reviewLoading={reviewLoading}
          reviewError={reviewError}
          onRequestReview={onRequestReview}
          onExploreMatches={onExploreMatches}
        />
      )}
      {analysis.provider === "mock" && (
        <p className="cm-analysis-mock-note" role="note">
          {tx(
            "Local mock output — useful for integration checks, but it does not measure live AI quality.",
            "Kết quả mô phỏng cục bộ — dùng để kiểm thử tích hợp, không phản ánh chất lượng AI thực tế.",
          )}
        </p>
      )}
      <AnalysisMetadata analysis={analysis} />

      <footer className="cm-analysis-dashboard__footer">
        <p><span className="cm-analysis-privacy-mark"><BadgeCheck size={14} aria-hidden="true" /></span> {tx("Your CV stays in your private Student workspace.", "CV luôn được lưu trữ riêng tư trong không gian Sinh viên của bạn.")}</p>
        <Button variant="secondary" onClick={onRefresh}><RefreshCw size={15} aria-hidden="true" /> {tx("Refresh status", "Làm mới trạng thái")}</Button>
      </footer>
    </Card>
  );
}
