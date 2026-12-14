import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle,
  CircleNotch,
  EnvelopeSimple,
  FileText,
  PaperPlaneTilt,
  Plus,
  RocketLaunch,
  ShieldCheck,
  Sparkle,
  UsersThree,
} from "@phosphor-icons/react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { useI18n } from "../../shared/i18n";
import { getAiStatus, type AiEngineStatus } from "../student/api/analysisApi";
import {
  createStartupInvitation,
  createStartupJoinRequest,
  createStartupProject,
  decideStartupRequest,
  exploreStartupProjects,
  getMyStartupAvailability,
  listAvailableTeammates,
  listMyStartupProjects,
  listMyStartupRequests,
  listOwnedCvsForStartup,
  requestStartupAiFit,
  updateMyStartupAvailability,
  updateStartupProjectStatus,
  type AvailableTeammate,
  type ExploreStartupProject,
  type MyStartupProject,
  type MyStartupRequest,
  type StartupAiFitAdvice,
  type StartupAvailability,
  type StartupStage,
} from "./startupApi";

type HubTab = "explore" | "teammates" | "my-projects" | "requests";

const STAGES: readonly ("ALL" | StartupStage)[] = [
  "ALL",
  "IDEA",
  "MVP",
  "BETA",
  "GROWTH",
];

const CONSENT_STORAGE_KEY = "careermatch:student:ai-external-consent";

function readConsent(): boolean {
  try {
    return window.sessionStorage.getItem(CONSENT_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function StartupHubPage() {
  const { tx, locale } = useI18n();
  const [tab, setTab] = useState<HubTab>("explore");
  const [aiStatus, setAiStatus] = useState<AiEngineStatus | null>(null);
  const [consent, setConsent] = useState<boolean>(readConsent);

  // Explore state
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState<"ALL" | StartupStage>("ALL");
  const [projects, setProjects] = useState<ExploreStartupProject[]>([]);
  const [myCvs, setMyCvs] = useState<{ id: string; originalName: string }[]>([]);
  const [joinTarget, setJoinTarget] = useState<{
    projectId: string;
    projectTitle: string;
    roleId: string;
    roleTitle: string;
  } | null>(null);
  const [joinMessage, setJoinMessage] = useState("");
  const [joinCvId, setJoinCvId] = useState("");

  // Teammates state
  const [teammateSearch, setTeammateSearch] = useState("");
  const [selectedRoleForMatch, setSelectedRoleForMatch] = useState("");
  const [teammates, setTeammates] = useState<AvailableTeammate[]>([]);

  // Founder state
  const [myProjects, setMyProjects] = useState<MyStartupProject[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newTagline, setNewTagline] = useState("");
  const [newDomain, setNewDomain] = useState("EdTech");
  const [newStage, setNewStage] = useState<StartupStage>("IDEA");
  const [newDescription, setNewDescription] = useState("");
  const [newHours, setNewHours] = useState("10");
  const [newContact, setNewContact] = useState("");
  const [newRoleTitle, setNewRoleTitle] = useState("");
  const [newRoleDesc, setNewRoleDesc] = useState("");

  // Requests & availability state
  const [myRequests, setMyRequests] = useState<MyStartupRequest[]>([]);
  const [availability, setAvailability] = useState<StartupAvailability>({
    isOpen: false,
    desiredRoles: [],
    commitmentHoursPerWeek: 10,
    pitch: "",
  });
  const [desiredRolesInput, setDesiredRolesInput] = useState("");

  // AI Fit state
  const [aiFitByRequest, setAiFitByRequest] = useState<
    Record<string, StartupAiFitAdvice>
  >({});
  const [aiFitBusyId, setAiFitBusyId] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void getAiStatus()
      .then((status) => setAiStatus(status))
      .catch(() => setAiStatus(null));
    void listOwnedCvsForStartup()
      .then((res) => {
        setMyCvs(res.data);
        if (res.data[0]) setJoinCvId(res.data[0].id);
      })
      .catch(() => {});
  }, []);

  const refreshActiveTab = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (tab === "explore") {
        const res = await exploreStartupProjects({ search, stage, page: 1 });
        setProjects(res.data);
      } else if (tab === "teammates") {
        const [myRes, tmRes] = await Promise.all([
          listMyStartupProjects(),
          listAvailableTeammates({
            search: teammateSearch,
            roleId: selectedRoleForMatch || undefined,
          }),
        ]);
        setMyProjects(myRes.data);
        setTeammates(tmRes.data);
      } else if (tab === "my-projects") {
        const res = await listMyStartupProjects();
        setMyProjects(res.data);
      } else {
        const [reqRes, availRes] = await Promise.all([
          listMyStartupRequests(),
          getMyStartupAvailability(),
        ]);
        setMyRequests(reqRes.data);
        setAvailability(availRes);
        setDesiredRolesInput((availRes.desiredRoles ?? []).join(", "));
      }
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : tx("Failed to load Startup Hub data.", "Không thể tải dữ liệu Startup Hub."),
      );
    } finally {
      setLoading(false);
    }
  }, [tab, search, stage, teammateSearch, selectedRoleForMatch, tx]);

  useEffect(() => {
    void refreshActiveTab();
  }, [refreshActiveTab]);

  function handleConsentToggle(checked: boolean) {
    setConsent(checked);
    try {
      window.sessionStorage.setItem(CONSENT_STORAGE_KEY, String(checked));
    } catch {
      // Ignore storage errors
    }
  }

  async function handleCreateProject() {
    if (!newTitle.trim() || !newTagline.trim() || newDescription.trim().length < 20 || !newRoleTitle.trim()) {
      setError(
        tx(
          "Please fill title, tagline, description (20+ chars), and at least 1 open role.",
          "Vui lòng nhập tên dự án, mô tả ngắn, mô tả chi tiết (từ 20 ký tự) và ít nhất 1 vị trí cần tuyển.",
        ),
      );
      return;
    }
    setError("");
    setFeedback("");
    try {
      await createStartupProject({
        title: newTitle.trim(),
        tagline: newTagline.trim(),
        description: newDescription.trim(),
        domain: newDomain.trim() || "Tech",
        stage: newStage,
        commitmentHoursPerWeek: Number.parseInt(newHours, 10) || 10,
        contactChannel: newContact.trim() || undefined,
        roles: [
          {
            title: newRoleTitle.trim(),
            description: newRoleDesc.trim() || undefined,
            slots: 1,
          },
        ],
      });
      setShowCreateForm(false);
      setNewTitle("");
      setNewTagline("");
      setNewDescription("");
      setNewRoleTitle("");
      setNewRoleDesc("");
      setFeedback(tx("Startup project published!", "Đã đăng dự án Startup thành công!"));
      await refreshActiveTab();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Could not create project.");
    }
  }

  async function handleSubmitJoinRequest() {
    if (!joinTarget) return;
    setError("");
    setFeedback("");
    try {
      await createStartupJoinRequest(joinTarget.projectId, {
        roleId: joinTarget.roleId,
        message: joinMessage.trim() || undefined,
        cvId: joinCvId || undefined,
      });
      setFeedback(
        tx(
          `Join request sent to ${joinTarget.projectTitle}!`,
          `Đã gửi yêu cầu tham gia dự án ${joinTarget.projectTitle}!`,
        ),
      );
      setJoinTarget(null);
      setJoinMessage("");
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Could not send join request.");
    }
  }

  async function handleRunAiFit(requestId: string) {
    if (aiStatus?.requiresExternalConsent && !consent) {
      setError(
        tx(
          `Enable external AI consent (${aiStatus.provider}) above first.`,
          `Hãy bật đồng ý xử lý AI bên ngoài (${aiStatus.provider}) ở phía trên trước.`,
        ),
      );
      return;
    }
    setAiFitBusyId(requestId);
    setError("");
    try {
      const result = await requestStartupAiFit(requestId, consent, locale);
      setAiFitByRequest((prev) => ({ ...prev, [requestId]: result }));
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "AI analysis unavailable.");
    } finally {
      setAiFitBusyId(null);
    }
  }

  async function handleSaveAvailability() {
    setError("");
    setFeedback("");
    const roles = desiredRolesInput
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean)
      .slice(0, 5);
    try {
      const updated = await updateMyStartupAvailability({
        isOpen: availability.isOpen,
        desiredRoles: roles,
        commitmentHoursPerWeek: availability.commitmentHoursPerWeek ?? 10,
        pitch: availability.pitch ?? "",
      });
      setAvailability(updated);
      setFeedback(
        tx(
          "Startup availability saved!",
          "Đã lưu trạng thái sẵn sàng tham gia Startup!",
        ),
      );
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Could not save availability.");
    }
  }

  const allMyRoles = myProjects.flatMap((p) =>
    p.roles.map((r) => ({
      projectId: p.id,
      projectTitle: p.title,
      roleId: r.id,
      roleTitle: r.title,
    })),
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="cm-badge cm-badge--success text-[11px] uppercase tracking-[0.12em]">
            <RocketLaunch size={13} weight="duotone" aria-hidden="true" />
            {tx("Student Startup Hub", "Startup Hub Sinh viên")}
          </p>
          <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight text-[var(--cm-ink)]">
            {tx(
              "Build startups & find AI-matched co-founders",
              "Kết nối đồng đội khởi nghiệp có AI đánh giá độ phù hợp",
            )}
          </h1>
          <p className="mt-2 max-w-2xl leading-7 text-[var(--cm-muted)]">
            {tx(
              "Pitch your startup idea, recruit teammates by skills & CV analysis, or mark yourself open to join a student startup team.",
              "Đăng ý tưởng khởi nghiệp, tuyển đồng đội bằng phân tích CV & kỹ năng AI, hoặc bật trạng thái sẵn sàng tham gia dự án khởi nghiệp.",
            )}
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--cm-border)] pb-3">
        {(
          [
            ["explore", tx("Explore Projects", "Khám phá dự án")],
            ["teammates", tx("Find Teammates", "Tìm đồng đội")],
            ["my-projects", tx("My Projects", "Dự án của tôi")],
            ["requests", tx("Requests & Invites", "Yêu cầu & Lời mời")],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            size="sm"
            variant={tab === id ? "primary" : "secondary"}
            onClick={() => {
              setFeedback("");
              setError("");
              setTab(id);
            }}
          >
            {label}
          </Button>
        ))}
      </div>

      {aiStatus?.requiresExternalConsent && (
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)] px-3.5 py-2.5 text-xs text-[var(--cm-ink)]">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => handleConsentToggle(e.target.checked)}
            className="h-4 w-4 accent-indigo-600"
          />
          <ShieldCheck size={16} weight="duotone" className="text-emerald-600" />
          <span>
            {tx(
              `Allow external AI teammate analysis (${aiStatus.provider}) using minimized profile & parsed CV highlights.`,
              `Cho phép xử lý AI bên ngoài (${aiStatus.provider}) để phân tích độ phù hợp đồng đội từ hồ sơ và CV.`,
            )}
          </span>
        </label>
      )}

      {error && (
        <Card role="alert" className="border-red-200 bg-red-50/80 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </Card>
      )}
      {feedback && (
        <Card className="border-emerald-200 bg-emerald-50/80 text-sm font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          {feedback}
        </Card>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-sm text-[var(--cm-muted)]">
          <CircleNotch size={18} className="animate-spin" />
          {tx("Loading…", "Đang tải…")}
        </div>
      )}

      {/* TAB 1: EXPLORE PROJECTS */}
      {tab === "explore" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tx("Search startup ideas, domain…", "Tìm ý tưởng, lĩnh vực startup…")}
              className="w-full max-w-sm rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)] px-3.5 py-2 text-sm text-[var(--cm-ink)]"
            />
            <div className="flex flex-wrap gap-1.5">
              {STAGES.map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={stage === st ? "primary" : "secondary"}
                  onClick={() => setStage(st)}
                >
                  {st}
                </Button>
              ))}
            </div>
          </div>

          {joinTarget && (
            <Card className="space-y-3 border-indigo-200 bg-indigo-50/50 dark:border-indigo-900/60 dark:bg-indigo-950/30">
              <h3 className="text-sm font-extrabold text-[var(--cm-ink)]">
                {tx(
                  `Apply to "${joinTarget.projectTitle}" — ${joinTarget.roleTitle}`,
                  `Xin tham gia "${joinTarget.projectTitle}" — vị trí ${joinTarget.roleTitle}`,
                )}
              </h3>
              {myCvs.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--cm-muted)]">
                    {tx("Attach CV (shared privately with Founder for AI fit analysis):", "Đính kèm CV (chỉ Founder dự án này xem được & dùng cho AI đánh giá):")}
                  </label>
                  <select
                    value={joinCvId}
                    onChange={(e) => setJoinCvId(e.target.value)}
                    className="w-full rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)] px-3 py-2 text-xs text-[var(--cm-ink)]"
                  >
                    <option value="">{tx("No CV attached", "Không đính kèm CV")}</option>
                    {myCvs.map((cv) => (
                      <option key={cv.id} value={cv.id}>
                        {cv.originalName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <textarea
                value={joinMessage}
                onChange={(e) => setJoinMessage(e.target.value)}
                rows={3}
                placeholder={tx("Introduce yourself and why this startup excites you…", "Giới thiệu ngắn về bạn và lý do muốn đồng hành cùng dự án…")}
                className="w-full rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)] px-3 py-2 text-sm text-[var(--cm-ink)]"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={() => void handleSubmitJoinRequest()}>
                  <PaperPlaneTilt size={14} weight="duotone" />
                  {tx("Send Join Request", "Gửi yêu cầu tham gia")}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setJoinTarget(null)}>
                  {tx("Cancel", "Hủy")}
                </Button>
              </div>
            </Card>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((project) => (
              <Card key={project.id} className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
                      {project.stage} · {project.domain}
                    </span>
                    <h2 className="mt-1.5 text-lg font-extrabold text-[var(--cm-ink)]">
                      {project.title}
                    </h2>
                    <p className="text-xs font-medium text-[var(--cm-muted)]">
                      {project.tagline}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-indigo-50 px-2 py-1 text-xs font-extrabold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200">
                    {project.bestFitScore}% {tx("fit", "khớp")}
                  </span>
                </div>

                <p className="line-clamp-3 text-xs leading-5 text-[var(--cm-ink)]">
                  {project.description}
                </p>

                <p className="text-xs text-[var(--cm-muted)]">
                  Founder: <strong className="text-[var(--cm-ink)]">{project.founder.fullName}</strong> ·{" "}
                  {project.memberCount} {tx("member(s)", "thành viên")}
                  {project.commitmentHoursPerWeek ? ` · ${project.commitmentHoursPerWeek}h/wk` : ""}
                </p>

                {project.contactChannel && (
                  <p className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <EnvelopeSimple size={14} className="mr-1 inline" />
                    {tx("Team contact:", "Liên hệ nhóm:")} {project.contactChannel}
                  </p>
                )}

                <div className="space-y-2 border-t border-[var(--cm-border)] pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--cm-muted)]">
                    {tx("Open Teammate Roles", "Vị trí đang tuyển đồng đội")}
                  </p>
                  {project.roles.map((role) => (
                    <div
                      key={role.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)]/50 p-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[var(--cm-ink)]">
                          {role.title}{" "}
                          <span className="font-normal text-[var(--cm-muted)]">
                            ({role.viewerFitScore ?? 0}% {tx("fit", "khớp")})
                          </span>
                        </p>
                        {role.skills.length > 0 && (
                          <p className="mt-0.5 text-[11px] text-[var(--cm-muted)]">
                            {role.skills.map((s) => s.name).join(", ")}
                          </p>
                        )}
                      </div>
                      {!project.isFounder && !project.isMember && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            setJoinTarget({
                              projectId: project.id,
                              projectTitle: project.title,
                              roleId: role.id,
                              roleTitle: role.title,
                            })
                          }
                        >
                          {tx("Apply", "Xin tham gia")}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: FIND TEAMMATES */}
      {tab === "teammates" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={teammateSearch}
              onChange={(e) => setTeammateSearch(e.target.value)}
              placeholder={tx("Search teammates by name or pitch…", "Tìm đồng đội theo tên, giới thiệu…")}
              className="w-full max-w-xs rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)] px-3.5 py-2 text-sm text-[var(--cm-ink)]"
            />
            {allMyRoles.length > 0 && (
              <select
                value={selectedRoleForMatch}
                onChange={(e) => setSelectedRoleForMatch(e.target.value)}
                className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)] px-3 py-2 text-xs text-[var(--cm-ink)]"
              >
                <option value="">{tx("Select your project role to score fit & invite…", "Chọn vị trí dự án của bạn để chấm điểm & mời…")}</option>
                {allMyRoles.map((r) => (
                  <option key={r.roleId} value={r.roleId}>
                    {r.projectTitle} — {r.roleTitle}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {teammates.map((tm) => {
              const targetRole = allMyRoles.find(
                (r) => r.roleId === selectedRoleForMatch,
              );
              return (
                <Card key={tm.studentId} className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-extrabold text-[var(--cm-ink)]">
                        {tm.fullName}
                      </h3>
                      <p className="text-xs text-[var(--cm-muted)]">
                        {tm.headline || tx("Student Builder", "Sinh viên khởi nghiệp")}
                        {tm.commitmentHoursPerWeek ? ` · ${tm.commitmentHoursPerWeek}h/wk` : ""}
                      </p>
                    </div>
                    {tm.fitScore !== null && (
                      <span className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-extrabold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200">
                        {tm.fitScore}% {tx("fit", "khớp")}
                      </span>
                    )}
                  </div>
                  {tm.pitch && (
                    <p className="text-xs leading-5 text-[var(--cm-ink)]">{tm.pitch}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {tm.skills.slice(0, 8).map((s) => (
                      <span
                        key={s}
                        className="rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--cm-ink)]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  {targetRole ? (
                    <Button
                      size="sm"
                      onClick={() => {
                        void createStartupInvitation(targetRole.projectId, {
                          roleId: targetRole.roleId,
                          studentId: tm.studentId,
                          message: `Inviting you to join ${targetRole.projectTitle} as ${targetRole.roleTitle}!`,
                        })
                          .then(() =>
                            setFeedback(
                              tx(
                                `Invitation sent to ${tm.fullName}!`,
                                `Đã gửi lời mời tới ${tm.fullName}!`,
                              ),
                            ),
                          )
                          .catch((cause: unknown) =>
                            setError(cause instanceof Error ? cause.message : "Invite failed."),
                          );
                      }}
                    >
                      <UsersThree size={14} weight="duotone" />
                      {tx(`Invite as ${targetRole.roleTitle}`, `Mời vào vị trí ${targetRole.roleTitle}`)}
                    </Button>
                  ) : (
                    <p className="text-[11px] text-[var(--cm-muted)]">
                      {tx(
                        "Create a project and pick a role above to send invitations.",
                        "Tạo dự án và chọn 1 vị trí ở trên để gửi lời mời đồng đội.",
                      )}
                    </p>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: MY PROJECTS (FOUNDER) */}
      {tab === "my-projects" && (
        <div className="space-y-4">
          <Button size="sm" onClick={() => setShowCreateForm((v) => !v)}>
            <Plus size={14} weight="bold" />
            {showCreateForm
              ? tx("Close Form", "Đóng biểu mẫu")
              : tx("Launch New Startup Project", "Đăng dự án Startup mới")}
          </Button>

          {showCreateForm && (
            <Card className="space-y-3">
              <h3 className="text-base font-extrabold text-[var(--cm-ink)]">
                {tx("Create Startup Project (max 3 active)", "Tạo dự án Startup mới (tối đa 3 dự án đang mở)")}
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={tx("Project title *", "Tên dự án *")}
                  className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2 text-sm text-[var(--cm-ink)]"
                />
                <input
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder={tx("Domain (e.g. EdTech, AI, FinTech) *", "Lĩnh vực (VD: EdTech, AI) *")}
                  className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2 text-sm text-[var(--cm-ink)]"
                />
                <input
                  value={newTagline}
                  onChange={(e) => setNewTagline(e.target.value)}
                  placeholder={tx("One-line pitch / tagline *", "Câu giới thiệu ngắn *")}
                  className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2 text-sm text-[var(--cm-ink)] md:col-span-2"
                />
                <textarea
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  rows={3}
                  placeholder={tx("Detailed problem & vision (min 20 chars) *", "Mô tả bài toán & tầm nhìn (tối thiểu 20 ký tự) *")}
                  className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2 text-sm text-[var(--cm-ink)] md:col-span-2"
                />
                <select
                  value={newStage}
                  onChange={(e) => setNewStage(e.target.value as StartupStage)}
                  className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2 text-sm text-[var(--cm-ink)]"
                >
                  <option value="IDEA">IDEA</option>
                  <option value="MVP">MVP</option>
                  <option value="BETA">BETA</option>
                  <option value="GROWTH">GROWTH</option>
                </select>
                <input
                  value={newHours}
                  onChange={(e) => setNewHours(e.target.value)}
                  type="number"
                  placeholder={tx("Hours / week", "Giờ / tuần")}
                  className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2 text-sm text-[var(--cm-ink)]"
                />
                <input
                  value={newContact}
                  onChange={(e) => setNewContact(e.target.value)}
                  placeholder={tx("Private team contact (revealed only after ACCEPTED)", "Kênh liên hệ nhóm (chỉ hiện sau khi duyệt ACCEPTED)")}
                  className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2 text-sm text-[var(--cm-ink)] md:col-span-2"
                />
                <input
                  value={newRoleTitle}
                  onChange={(e) => setNewRoleTitle(e.target.value)}
                  placeholder={tx("First open role title (e.g. Frontend Co-founder) *", "Vị trí cần tuyển đầu tiên (VD: Backend Co-founder) *")}
                  className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2 text-sm text-[var(--cm-ink)]"
                />
                <input
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  placeholder={tx("Role responsibilities (optional)", "Mô tả trách nhiệm vai trò (tùy chọn)")}
                  className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2 text-sm text-[var(--cm-ink)]"
                />
              </div>
              <Button size="sm" onClick={() => void handleCreateProject()}>
                {tx("Publish Project", "Xuất bản dự án")}
              </Button>
            </Card>
          )}

          {myProjects.map((project) => (
            <Card key={project.id} className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-[var(--cm-ink)]">
                    {project.title}
                  </h2>
                  <p className="text-xs text-[var(--cm-muted)]">
                    {project.stage} · {project.domain} · {project.status}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {(["RECRUITING", "IN_PROGRESS", "CLOSED"] as const).map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant={project.status === st ? "primary" : "secondary"}
                      onClick={() => {
                        void updateStartupProjectStatus(project.id, st).then(() =>
                          refreshActiveTab(),
                        );
                      }}
                    >
                      {st}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 border-t border-[var(--cm-border)] pt-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cm-muted)]">
                  {tx("Teammate Requests & Members", "Ứng viên & Thành viên nhóm")} ({project.requests.length})
                </h3>
                {project.requests.map((req) => {
                  const aiAdvice = aiFitByRequest[req.id];
                  return (
                    <div
                      key={req.id}
                      className="space-y-2.5 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)]/60 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-[var(--cm-ink)]">
                            {req.student.fullName} — {req.roleTitle}{" "}
                            <span className="text-[var(--cm-muted)]">({req.direction})</span>
                          </p>
                          {req.student.contactEmail && (
                            <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                              <CheckCircle size={13} className="mr-1 inline" />
                              {req.student.contactEmail}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {req.matchScore !== null && (
                            <span className="rounded-md bg-indigo-100 px-2 py-0.5 font-extrabold text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200">
                              {Math.round(req.matchScore)}% {tx("fit", "khớp")}
                            </span>
                          )}
                          <span className="rounded-md border border-[var(--cm-border)] px-2 py-0.5 font-bold">
                            {req.status}
                          </span>
                        </div>
                      </div>

                      {req.message && <p className="text-[var(--cm-ink)]">{req.message}</p>}

                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="ai"
                          disabled={aiFitBusyId === req.id}
                          onClick={() => void handleRunAiFit(req.id)}
                        >
                          <Sparkle size={14} weight="duotone" />
                          {aiFitBusyId === req.id
                            ? tx("Analyzing CV…", "Đang phân tích CV…")
                            : tx("AI Teammate Fit", "AI Phân tích CV & độ hợp")}
                        </Button>
                        {req.hasCv && (
                          <a
                            href={`/api/v1/startups/requests/${req.id}/cv/download`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--cm-border)] px-2.5 py-1.5 font-semibold text-[var(--cm-ink)] hover:bg-[var(--cm-surface)]"
                          >
                            <FileText size={14} />
                            {tx("Attached CV", "CV đính kèm")}
                          </a>
                        )}
                        {req.status === "PENDING" && req.direction === "APPLICATION" && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => {
                                void decideStartupRequest(req.id, "ACCEPTED").then(() =>
                                  refreshActiveTab(),
                                );
                              }}
                            >
                              {tx("Accept", "Chấp nhận")}
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                void decideStartupRequest(req.id, "REJECTED").then(() =>
                                  refreshActiveTab(),
                                );
                              }}
                            >
                              {tx("Reject", "Từ chối")}
                            </Button>
                          </>
                        )}
                      </div>

                      {aiAdvice && (
                        <div className="space-y-1.5 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 dark:border-indigo-900/60 dark:bg-indigo-950/30">
                          <p className="font-bold text-indigo-800 dark:text-indigo-200">
                            {tx("AI Teammate Evaluation", "Đánh giá độ phù hợp từ AI")} ({aiAdvice.provider})
                          </p>
                          <p className="text-[var(--cm-ink)]">{aiAdvice.summary}</p>
                          <p className="font-bold text-emerald-700 dark:text-emerald-300">
                            {tx("Team value-add:", "Giá trị bổ trợ cho nhóm:")}
                          </p>
                          {aiAdvice.teamValueAdd.map((item, idx) => (
                            <p key={idx}>• {item}</p>
                          ))}
                          <p className="font-bold text-amber-800 dark:text-amber-300">
                            {tx("Risks & gaps:", "Rủi ro & khoảng trống:")}
                          </p>
                          {aiAdvice.risksAndGaps.map((item, idx) => (
                            <p key={idx}>• {item}</p>
                          ))}
                          <p className="font-bold text-indigo-800 dark:text-indigo-200">
                            {tx("Suggested questions to ask:", "Câu hỏi gợi ý trao đổi:")}
                          </p>
                          {aiAdvice.interviewQuestions.map((q, idx) => (
                            <p key={idx}>• {q}</p>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* TAB 4: REQUESTS, INVITES & MY AVAILABILITY */}
      {tab === "requests" && (
        <div className="space-y-5">
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[var(--cm-ink)]">
                  {tx("Open to Join a Startup", "Trạng thái Sẵn sàng tham gia Startup")}
                </h2>
                <p className="text-xs text-[var(--cm-muted)]">
                  {tx(
                    "Founders can discover your skills & invite you (your CV and email stay hidden until accepted).",
                    "Founder có thể tìm thấy kỹ năng của bạn để gửi lời mời (CV & email luôn ẩn cho tới khi bạn chấp nhận).",
                  )}
                </p>
              </div>
              <input
                type="checkbox"
                checked={availability.isOpen}
                onChange={(e) =>
                  setAvailability((prev) => ({ ...prev, isOpen: e.target.checked }))
                }
                className="h-5 w-5 accent-teal-600"
              />
            </div>
            <input
              value={desiredRolesInput}
              onChange={(e) => setDesiredRolesInput(e.target.value)}
              placeholder={tx("Desired roles (comma-separated, e.g. Backend Dev, UI/UX)", "Vai trò mong muốn (ngăn cách dấu phẩy, VD: Backend Dev, UI/UX)")}
              className="w-full rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2 text-sm text-[var(--cm-ink)]"
            />
            <textarea
              value={availability.pitch ?? ""}
              onChange={(e) =>
                setAvailability((prev) => ({ ...prev, pitch: e.target.value }))
              }
              rows={2}
              placeholder={tx("Short pitch to startup founders…", "Lời tự giới thiệu ngắn gửi các Founder…")}
              className="w-full rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2 text-sm text-[var(--cm-ink)]"
            />
            <Button size="sm" onClick={() => void handleSaveAvailability()}>
              {tx("Save Availability", "Lưu trạng thái tìm nhóm")}
            </Button>
          </Card>

          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-[var(--cm-ink)]">
              {tx("Your Applications & Received Invitations", "Đơn đã gửi & Lời mời nhận được")} ({myRequests.length})
            </h2>
            {myRequests.map((req) => (
              <Card key={req.id} className="space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-[var(--cm-ink)]">
                    {req.project.title} — {req.role.title}
                  </p>
                  <span className="rounded-md border border-[var(--cm-border)] px-2 py-0.5 font-bold">
                    {req.direction} · {req.status}
                  </span>
                </div>
                <p className="text-[var(--cm-muted)]">
                  Founder: {req.project.founderName} · {req.project.stage} · {req.project.domain}
                </p>
                {(req.project.contactChannel || req.project.founderEmail) && (
                  <p className="rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                    {tx("Unlocked Founder Contact:", "Thông tin liên hệ Founder:")}{" "}
                    {[req.project.founderEmail, req.project.contactChannel]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {req.status === "PENDING" && req.direction === "INVITATION" && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => {
                          void decideStartupRequest(req.id, "ACCEPTED").then(() =>
                            refreshActiveTab(),
                          );
                        }}
                      >
                        {tx("Accept Invite", "Chấp nhận lời mời")}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          void decideStartupRequest(req.id, "REJECTED").then(() =>
                            refreshActiveTab(),
                          );
                        }}
                      >
                        {tx("Decline", "Từ chối")}
                      </Button>
                    </>
                  )}
                  {req.status === "PENDING" && req.direction === "APPLICATION" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        void decideStartupRequest(req.id, "WITHDRAWN").then(() =>
                          refreshActiveTab(),
                        );
                      }}
                    >
                      {tx("Withdraw", "Rút yêu cầu")}
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
