import { useCallback, useEffect, useRef, useState } from "react";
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
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../shared/i18n";
import { ApiError } from "../../shared/api/apiError";
import { getAiStatus, type AiEngineStatus } from "../student/api/analysisApi";
import { makeCvDownload } from "../student/components/cv/cvPresentation";
import {
  createStartupInvitation,
  createStartupJoinRequest,
  createStartupProject,
  decideStartupRequest,
  downloadStartupRequestCv,
  exploreStartupProjects,
  getMyStartupAvailability,
  listAvailableTeammates,
  listMyStartupProjects,
  listMyStartupRequests,
  listOwnedCvsForStartup,
  requestStartupAiFit,
  updateMyStartupAvailability,
  updateStartupProject,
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
  const [projectPage, setProjectPage] = useState(1);
  const [projectTotalPages, setProjectTotalPages] = useState(0);
  const requestSequence = useRef(0);
  const mutationInFlight = useRef(false);
  const [mutationBusy, setMutationBusy] = useState(false);
  const [myCvs, setMyCvs] = useState<{ id: string; originalName: string }[]>([]);
  const [cvsLoading, setCvsLoading] = useState(false);
  const [cvsError, setCvsError] = useState(false);
  const cvsRequestSequence = useRef(0);
  const [joinTarget, setJoinTarget] = useState<{
    projectId: string;
    projectTitle: string;
    roleId: string;
    roleTitle: string;
  } | null>(null);
  const [joinMessage, setJoinMessage] = useState("");
  const [joinCvId, setJoinCvId] = useState("");
  const [joinError, setJoinError] = useState("");

  // Teammates state
  const [teammateSearch, setTeammateSearch] = useState("");
  const [selectedRoleForMatch, setSelectedRoleForMatch] = useState("");
  const [teammates, setTeammates] = useState<AvailableTeammate[]>([]);
  const [inviteNotice, setInviteNotice] = useState<{ studentId: string; roleId: string; message: string; error: boolean } | null>(null);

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
  const [editingProject, setEditingProject] = useState<{
    id: string;
    title: string;
    tagline: string;
    description: string;
    stage: StartupStage;
    contactChannel: string;
  } | null>(null);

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
  }, []);

  const loadMyCvs = useCallback(async () => {
    const sequence = ++cvsRequestSequence.current;
    setCvsLoading(true);
    setCvsError(false);
    try {
      const res = await listOwnedCvsForStartup();
      if (!Array.isArray(res.items)) throw new Error("Invalid CV list response");
      if (sequence === cvsRequestSequence.current) setMyCvs(res.items);
    } catch {
      if (sequence === cvsRequestSequence.current) setCvsError(true);
    } finally {
      if (sequence === cvsRequestSequence.current) setCvsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMyCvs();
    return () => { cvsRequestSequence.current += 1; };
  }, [loadMyCvs]);

  const refreshActiveTab = useCallback(async () => {
    const sequence = ++requestSequence.current;
    setLoading(true);
    setError("");
    try {
      if (tab === "explore") {
        const res = await exploreStartupProjects({ search, stage, page: projectPage });
        if (sequence !== requestSequence.current) return;
        if (projectPage > 1 && projectPage > Math.max(1, res.meta.totalPages)) {
          setProjectPage(Math.max(1, res.meta.totalPages));
          return;
        }
        setProjects(res.data);
        setProjectTotalPages(res.meta.totalPages);
      } else if (tab === "teammates") {
        const [myRes, tmRes] = await Promise.all([
          listMyStartupProjects(),
          listAvailableTeammates({
            search: teammateSearch,
            roleId: selectedRoleForMatch || undefined,
          }),
        ]);
        if (sequence !== requestSequence.current) return;
        setMyProjects(myRes.data);
        setTeammates(tmRes.data);
      } else if (tab === "my-projects") {
        const res = await listMyStartupProjects();
        if (sequence !== requestSequence.current) return;
        setMyProjects(res.data);
      } else {
        const [reqRes, availRes] = await Promise.all([
          listMyStartupRequests(),
          getMyStartupAvailability(),
        ]);
        if (sequence !== requestSequence.current) return;
        setMyRequests(reqRes.data);
        setAvailability(availRes);
        setDesiredRolesInput((availRes.desiredRoles ?? []).join(", "));
      }
    } catch (cause: unknown) {
      if (sequence !== requestSequence.current) return;
      setError(
        cause instanceof Error
          ? cause.message
          : tx("Failed to load Startup Hub data.", "Không thể tải dữ liệu Startup Hub."),
      );
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  }, [tab, search, stage, projectPage, teammateSearch, selectedRoleForMatch, tx]);

  useEffect(() => {
    void refreshActiveTab();
    return () => { requestSequence.current += 1; };
  }, [refreshActiveTab]);

  async function runMutation(action: () => Promise<unknown>, success: string) {
    if (mutationInFlight.current) return;
    mutationInFlight.current = true;
    setMutationBusy(true);
    setError("");
    setFeedback("");
    try {
      await action();
      setFeedback(success);
      await refreshActiveTab();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : tx("Action failed.", "Không thể thực hiện thao tác."));
    } finally {
      mutationInFlight.current = false;
      setMutationBusy(false);
    }
  }

  function handleConsentToggle(checked: boolean) {
    setConsent(checked);
    try {
      window.sessionStorage.setItem(CONSENT_STORAGE_KEY, String(checked));
    } catch {
      // Ignore storage errors
    }
  }

  async function handleSaveProject() {
    if (!editingProject || mutationInFlight.current) return;
    const { id, title, tagline, description, stage, contactChannel } = editingProject;
    const cleanTitle = title.trim();
    const cleanTagline = tagline.trim();
    const cleanDescription = description.trim();
    const cleanContact = contactChannel.trim();
    if (cleanTitle.length < 3 || cleanTitle.length > 140 || cleanTagline.length < 5 || cleanTagline.length > 220 || cleanDescription.length < 20 || cleanDescription.length > 4000 || cleanContact.length > 240) {
      setError(tx("Check the project fields and their length limits.", "Vui lòng kiểm tra nội dung và độ dài các trường dự án."));
      return;
    }
    mutationInFlight.current = true;
    setMutationBusy(true);
    setError("");
    setFeedback("");
    try {
      await updateStartupProject(id, { title: cleanTitle, tagline: cleanTagline, description: cleanDescription, stage, contactChannel: cleanContact });
      setEditingProject(null);
      setFeedback(tx("Project updated.", "Đã cập nhật dự án."));
      await refreshActiveTab();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : tx("Could not update project.", "Không thể cập nhật dự án."));
    } finally {
      mutationInFlight.current = false;
      setMutationBusy(false);
    }
  }

  async function handleCreateProject() {
    if (mutationInFlight.current) return;
    const hours = Number(newHours);
    if (newTitle.trim().length < 3 || newTitle.trim().length > 140 || newTagline.trim().length < 5 || newTagline.trim().length > 220 || newDescription.trim().length < 20 || newDescription.trim().length > 4000 || newDomain.trim().length < 2 || newDomain.trim().length > 80 || newRoleTitle.trim().length < 2 || newRoleTitle.trim().length > 120 || newRoleDesc.trim().length > 1500 || newContact.trim().length > 240 || !Number.isInteger(hours) || hours < 1 || hours > 60) {
      setError(
        tx(
          "Check project title (3–140), tagline (5–220), description (20–4000), domain (2–80), role (2–120), and hours (1–60).",
          "Kiểm tra tên dự án (3–140), mô tả ngắn (5–220), mô tả chi tiết (20–4000), lĩnh vực (2–80), vị trí (2–120) và số giờ (1–60).",
        ),
      );
      return;
    }
    setError("");
    setFeedback("");
    mutationInFlight.current = true;
    setMutationBusy(true);
    try {
      await createStartupProject({
        title: newTitle.trim(),
        tagline: newTagline.trim(),
        description: newDescription.trim(),
        domain: newDomain.trim(),
        stage: newStage,
        commitmentHoursPerWeek: hours,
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
    } finally {
      mutationInFlight.current = false;
      setMutationBusy(false);
    }
  }

  async function handleSubmitJoinRequest() {
    if (!joinTarget || mutationInFlight.current) return;
    mutationInFlight.current = true;
    setMutationBusy(true);
    setJoinError("");
    setFeedback("");
    try {
      await createStartupJoinRequest(joinTarget.projectId, {
        roleId: joinTarget.roleId,
        message: joinMessage.trim() || undefined,
        cvId: joinCvId || undefined,
      });
      setFeedback(
        tx(
          `Join request sent to ${joinTarget.projectTitle}. Track it under Requests & Invites.`,
          `Đã gửi yêu cầu tham gia dự án ${joinTarget.projectTitle}. Xem trạng thái tại mục Yêu cầu & Lời mời.`,
        ),
      );
      setJoinTarget(null);
      setJoinMessage("");
      setJoinCvId("");
    } catch (cause: unknown) {
      const message = cause instanceof ApiError && cause.code === "STARTUP_REQUEST_EXISTS"
        ? tx("You already have a pending request or membership in this project.", "Bạn đã có yêu cầu đang chờ hoặc đã là thành viên của dự án này.")
        : cause instanceof ApiError && cause.code === "CV_NOT_FOUND"
          ? tx("The selected CV is unavailable. Choose another CV or continue without one.", "CV đã chọn không còn khả dụng. Hãy chọn CV khác hoặc tiếp tục không đính kèm.")
          : cause instanceof Error ? cause.message : tx("Could not send join request.", "Không thể gửi yêu cầu tham gia.");
      setJoinError(message);
    } finally {
      mutationInFlight.current = false;
      setMutationBusy(false);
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
    if (mutationInFlight.current) return;
    mutationInFlight.current = true;
    setMutationBusy(true);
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
    } finally {
      mutationInFlight.current = false;
      setMutationBusy(false);
    }
  }

  async function handleInvite(teammate: AvailableTeammate, target: { projectId: string; projectTitle: string; roleId: string; roleTitle: string }) {
    if (mutationInFlight.current) return;
    mutationInFlight.current = true;
    setMutationBusy(true);
    setInviteNotice(null);
    try {
      await createStartupInvitation(target.projectId, {
        roleId: target.roleId,
        studentId: teammate.studentId,
        message: `Inviting you to join ${target.projectTitle} as ${target.roleTitle}!`,
      });
      setInviteNotice({ studentId: teammate.studentId, roleId: target.roleId, error: false, message: tx("Invitation sent.", "Đã gửi lời mời.") });
    } catch (cause: unknown) {
      const message = cause instanceof ApiError && cause.code === "STARTUP_REQUEST_EXISTS"
        ? tx("This student already has an active request or invitation for the project.", "Sinh viên này đã có yêu cầu hoặc lời mời đang hoạt động cho dự án.")
        : cause instanceof ApiError && cause.code === "TEAMMATE_NOT_AVAILABLE"
          ? tx("This student is no longer available for invitations.", "Sinh viên này không còn bật trạng thái nhận lời mời.")
          : cause instanceof Error ? cause.message : tx("Could not send invitation.", "Không thể gửi lời mời.");
      setInviteNotice({ studentId: teammate.studentId, roleId: target.roleId, error: true, message });
    } finally {
      mutationInFlight.current = false;
      setMutationBusy(false);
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
  const visibleProjects = projects.filter((project) => !project.isFounder);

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
            disabled={mutationBusy}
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
          <Button size="sm" variant="secondary" onClick={() => void refreshActiveTab()}>
            {tx("Retry loading", "Thử tải lại")}
          </Button>
        </Card>
      )}
      {feedback && (
        <Card role="status" className="border-emerald-200 bg-emerald-50/80 text-sm font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          {feedback}
        </Card>
      )}

      {loading && (
        <div role="status" className="flex items-center gap-2 text-sm text-[var(--cm-muted)]">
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
              disabled={mutationBusy}
              onChange={(e) => { setProjectPage(1); setSearch(e.target.value); }}
              aria-label={tx("Search projects", "Tìm dự án")}
              placeholder={tx("Search startup ideas, domain…", "Tìm ý tưởng, lĩnh vực startup…")}
              className="w-full max-w-sm rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)] px-3.5 py-2 text-sm text-[var(--cm-ink)]"
            />
            <div className="flex flex-wrap gap-1.5">
              {STAGES.map((st) => (
                <Button
                  key={st}
                  size="sm"
                  disabled={mutationBusy}
                  variant={stage === st ? "primary" : "secondary"}
                  onClick={() => { setProjectPage(1); setStage(st); }}
                >
                  {st}
                </Button>
              ))}
            </div>
          </div>

          {joinTarget && (
            <Modal aria-labelledby="startup-join-title" onClose={() => { if (!mutationBusy) { setJoinTarget(null); setJoinError(""); setJoinMessage(""); setJoinCvId(""); } }} className="w-[min(92vw,36rem)] max-h-[90vh] overflow-y-auto rounded-2xl bg-[var(--cm-surface)] p-5 text-[var(--cm-ink)] shadow-xl">
              <h3 id="startup-join-title" className="break-words [overflow-wrap:anywhere] text-sm font-extrabold text-[var(--cm-ink)]">
                {tx(
                  `Apply to "${joinTarget.projectTitle}" — ${joinTarget.roleTitle}`,
                  `Xin tham gia "${joinTarget.projectTitle}" — vị trí ${joinTarget.roleTitle}`,
                )}
              </h3>
              {cvsLoading && (
                <p role="status" className="text-xs text-[var(--cm-muted)]">
                  {tx("Loading your CVs…", "Đang tải danh sách CV…")}
                </p>
              )}
              {cvsError && (
                <div role="alert" className="space-y-2 text-sm text-red-700">
                  <p>{tx("Could not load your CVs. You can retry or send the request without a CV.", "Không thể tải danh sách CV. Bạn có thể thử lại hoặc gửi yêu cầu không đính kèm CV.")}</p>
                  <Button size="sm" variant="secondary" onClick={() => void loadMyCvs()}>
                    {tx("Retry loading CVs", "Thử tải lại CV")}
                  </Button>
                </div>
              )}
              {myCvs.length > 0 && (
                <div className="space-y-1">
                  <label htmlFor="startup-join-cv" className="text-xs font-semibold text-[var(--cm-muted)]">
                    {tx("Attach CV (shared privately with Founder for AI fit analysis):", "Đính kèm CV (chỉ Founder dự án này xem được & dùng cho AI đánh giá):")}
                  </label>
                  <select
                    id="startup-join-cv"
                    disabled={mutationBusy}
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
                aria-label={tx("Message to founder", "Lời nhắn cho người sáng lập")}
                disabled={mutationBusy}
                maxLength={1500}
                value={joinMessage}
                onChange={(e) => setJoinMessage(e.target.value)}
                rows={3}
                placeholder={tx("Introduce yourself and why this startup excites you…", "Giới thiệu ngắn về bạn và lý do muốn đồng hành cùng dự án…")}
                className="w-full rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)] px-3 py-2 text-sm text-[var(--cm-ink)]"
              />
              {joinError && <p role="alert" className="mt-2 text-sm text-red-700">{joinError}</p>}
              <div className="flex gap-2">
                <Button size="sm" disabled={mutationBusy} onClick={() => void handleSubmitJoinRequest()}>
                  <PaperPlaneTilt size={14} weight="duotone" />
                  {mutationBusy ? tx("Sending…", "Đang gửi…") : tx("Send Join Request", "Gửi yêu cầu tham gia")}
                </Button>
                <Button size="sm" variant="secondary" disabled={mutationBusy} onClick={() => { setJoinTarget(null); setJoinError(""); setJoinMessage(""); setJoinCvId(""); }}>
                  {tx("Cancel", "Hủy")}
                </Button>
              </div>
            </Modal>
          )}

          {!loading && !error && visibleProjects.length === 0 && (
            <p>{tx("No projects found.", "Không tìm thấy dự án nào.")}</p>
          )}
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            {visibleProjects.map((project) => (
              <Card key={project.id} className="flex min-w-0 flex-col gap-3 [overflow-wrap:anywhere]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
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
                      <div className="min-w-0">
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
          {projectTotalPages > 1 && (
            <nav aria-label={tx("Project pages", "Phân trang dự án")} className="flex flex-wrap items-center gap-3">
              <Button size="sm" variant="secondary" disabled={loading || projectPage <= 1} onClick={() => setProjectPage((page) => page - 1)}>{tx("Previous", "Trước")}</Button>
              <span>{projectPage} / {projectTotalPages}</span>
              <Button size="sm" variant="secondary" disabled={loading || projectPage >= projectTotalPages} onClick={() => setProjectPage((page) => page + 1)}>{tx("Next", "Tiếp")}</Button>
            </nav>
          )}
        </div>
      )}

      {/* TAB 2: FIND TEAMMATES */}
      {tab === "teammates" && (
        <div className="space-y-4">
          <p className="text-xs text-[var(--cm-muted)]">{tx("Showing up to 40 recently active profiles; use search to narrow the results.", "Hiển thị tối đa 40 hồ sơ cập nhật gần đây; hãy tìm kiếm để thu hẹp kết quả.")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={teammateSearch}
              disabled={mutationBusy}
              onChange={(e) => setTeammateSearch(e.target.value)}
              placeholder={tx("Search teammates by name or pitch…", "Tìm đồng đội theo tên, giới thiệu…")}
              className="w-full max-w-xs rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)] px-3.5 py-2 text-sm text-[var(--cm-ink)]"
            />
            {allMyRoles.length > 0 && (
              <select
                value={selectedRoleForMatch}
                disabled={mutationBusy}
                onChange={(e) => setSelectedRoleForMatch(e.target.value)}
                className="w-full min-w-0 max-w-full rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)] px-3 py-2 text-xs text-[var(--cm-ink)] sm:w-auto sm:max-w-md"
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

          {!loading && !error && teammates.length === 0 && <p>{tx("No teammates found.", "Không tìm thấy đồng đội phù hợp.")}</p>}
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            {teammates.map((tm) => {
              const targetRole = allMyRoles.find(
                (r) => r.roleId === selectedRoleForMatch,
              );
              return (
                <Card key={tm.studentId} className="min-w-0 space-y-2.5 [overflow-wrap:anywhere]">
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
                      className="max-w-full whitespace-normal text-left"
                      disabled={mutationBusy}
                      onClick={() => void handleInvite(tm, targetRole)}
                    >
                      <UsersThree size={14} weight="duotone" className="shrink-0" />
                      <span className="min-w-0 [overflow-wrap:anywhere]">{mutationBusy ? tx("Sending…", "Đang gửi…") : tx(`Invite as ${targetRole.roleTitle}`, `Mời vào vị trí ${targetRole.roleTitle}`)}</span>
                    </Button>
                  ) : (
                    <p className="text-[11px] text-[var(--cm-muted)]">
                      {tx(
                        "Create a project and pick a role above to send invitations.",
                        "Tạo dự án và chọn 1 vị trí ở trên để gửi lời mời đồng đội.",
                      )}
                    </p>
                  )}
                  {inviteNotice?.studentId === tm.studentId && inviteNotice.roleId === selectedRoleForMatch && (
                    <p role={inviteNotice.error ? "alert" : "status"} className={inviteNotice.error ? "text-sm text-red-700" : "text-sm text-emerald-700"}>{inviteNotice.message}</p>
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
          {!loading && !error && myProjects.length === 0 && <p>{tx("You have not created any projects yet.", "Bạn chưa tạo dự án nào.")}</p>}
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
              <Button size="sm" disabled={mutationBusy} onClick={() => void handleCreateProject()}>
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
                  <Button size="sm" variant="secondary" disabled={mutationBusy} onClick={() => setEditingProject({ id: project.id, title: project.title, tagline: project.tagline, description: project.description, stage: project.stage, contactChannel: project.contactChannel ?? "" })}>
                    {tx("Edit", "Chỉnh sửa")}
                  </Button>
                  {(["RECRUITING", "IN_PROGRESS", "CLOSED"] as const).map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant={project.status === st ? "primary" : "secondary"}
                      disabled={mutationBusy || project.status === st}
                      onClick={() => {
                        void runMutation(() => updateStartupProjectStatus(project.id, st), tx("Project status updated.", "Đã cập nhật trạng thái dự án."));
                      }}
                    >
                      {st}
                    </Button>
                  ))}
                </div>
              </div>

              {editingProject?.id === project.id && (
                <div className="grid gap-3 rounded-xl border border-[var(--cm-border)] p-3 md:grid-cols-2">
                  <label className="grid gap-1 text-sm">{tx("Project title", "Tên dự án")}
                    <input className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2" value={editingProject.title} onChange={(e) => setEditingProject({ ...editingProject, title: e.target.value })} maxLength={140} />
                  </label>
                  <label className="grid gap-1 text-sm">{tx("Stage", "Giai đoạn")}
                    <select className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2" value={editingProject.stage} onChange={(e) => setEditingProject({ ...editingProject, stage: e.target.value as StartupStage })}>
                      {STAGES.filter((stage) => stage !== "ALL").map((stage) => <option key={stage} value={stage}>{stage}</option>)}
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm md:col-span-2">{tx("Tagline", "Giới thiệu ngắn")}
                    <input className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2" value={editingProject.tagline} onChange={(e) => setEditingProject({ ...editingProject, tagline: e.target.value })} maxLength={220} />
                  </label>
                  <label className="grid gap-1 text-sm md:col-span-2">{tx("Description", "Mô tả")}
                    <textarea className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2" value={editingProject.description} onChange={(e) => setEditingProject({ ...editingProject, description: e.target.value })} maxLength={4000} rows={4} />
                  </label>
                  <label className="grid gap-1 text-sm md:col-span-2">{tx("Private team contact", "Kênh liên hệ riêng của nhóm")}
                    <input className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] px-3 py-2" value={editingProject.contactChannel} onChange={(e) => setEditingProject({ ...editingProject, contactChannel: e.target.value })} maxLength={240} />
                  </label>
                  <div className="flex flex-wrap gap-2 md:col-span-2">
                    <Button size="sm" disabled={mutationBusy} onClick={() => void handleSaveProject()}>{tx("Save", "Lưu")}</Button>
                    <Button size="sm" variant="secondary" disabled={mutationBusy} onClick={() => setEditingProject(null)}>{tx("Cancel", "Hủy")}</Button>
                  </div>
                </div>
              )}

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
                          <button
                            type="button"
                            disabled={mutationBusy}
                            onClick={() => void runMutation(async () => {
                              const blob = await downloadStartupRequestCv(req.id);
                              const extension = blob.type === "application/pdf" ? ".pdf" : blob.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ? ".docx" : "";
                              makeCvDownload(blob, `startup-cv-${req.id}${extension}`);
                            }, tx("CV downloaded.", "Đã tải CV."))}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--cm-border)] px-2.5 py-1.5 font-semibold text-[var(--cm-ink)] hover:bg-[var(--cm-surface)]"
                          >
                            <FileText size={14} />
                            {tx("Attached CV", "CV đính kèm")}
                          </button>
                        )}
                        {req.status === "PENDING" && req.direction === "APPLICATION" && (
                          <>
                            <Button
                              size="sm"
                              disabled={mutationBusy}
                              onClick={() => {
                                void runMutation(() => decideStartupRequest(req.id, "ACCEPTED"), tx("Request accepted.", "Đã chấp nhận yêu cầu."));
                              }}
                            >
                              {tx("Accept", "Chấp nhận")}
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={mutationBusy}
                              onClick={() => {
                                void runMutation(() => decideStartupRequest(req.id, "REJECTED"), tx("Request rejected.", "Đã từ chối yêu cầu."));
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
            <Button size="sm" disabled={mutationBusy} onClick={() => void handleSaveAvailability()}>
              {tx("Save Availability", "Lưu trạng thái tìm nhóm")}
            </Button>
          </Card>

          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-[var(--cm-ink)]">
              {tx("Your Applications & Received Invitations", "Đơn đã gửi & Lời mời nhận được")} ({myRequests.length})
            </h2>
            {!loading && !error && myRequests.length === 0 && <p>{tx("No requests or invitations yet.", "Chưa có yêu cầu hoặc lời mời nào.")}</p>}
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
                        disabled={mutationBusy}
                        onClick={() => {
                          void runMutation(() => decideStartupRequest(req.id, "ACCEPTED"), tx("Invitation accepted.", "Đã chấp nhận lời mời."));
                        }}
                      >
                        {tx("Accept Invite", "Chấp nhận lời mời")}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={mutationBusy}
                        onClick={() => {
                          void runMutation(() => decideStartupRequest(req.id, "REJECTED"), tx("Invitation declined.", "Đã từ chối lời mời."));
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
                      disabled={mutationBusy}
                      onClick={() => {
                        void runMutation(() => decideStartupRequest(req.id, "WITHDRAWN"), tx("Request withdrawn.", "Đã rút yêu cầu."));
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
