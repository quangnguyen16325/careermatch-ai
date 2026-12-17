import { useUiCopy } from "../../shared/i18n/uiCopy";
import { useTheme } from "../../shared/preferences/themeStore";
import { BrandLogo } from "../../components/brand/BrandLogo";
import { PreferencesControls } from "../../components/ui/PreferencesControls";
import { endWorkspaceSession } from "../auth/sessionLifecycle";
import {
  getStoredWorkspaceHint,
  getWorkspaceSession,
  type WorkspaceHintRole,
} from "../auth/workspaceSession";
import { useI18n } from "../../shared/i18n";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  Check,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  ScanSearch,
  ShieldCheck,
  X,
} from "lucide-react";
import { ProductScene } from "./ProductScene";
import { previewSteps, type ProductPhase } from "./productSteps";
import {
  faqItems,
  platformCapabilities,
  roleWorkspaces,
  trustHighlights,
} from "./homeContent";
import { useProductMotion } from "./useProductMotion";
import "./home.css";

const CURRENT_YEAR = new Date().getFullYear();

export function ImmersiveHome() {
  const ui = useUiCopy();
  const { t, tx } = useI18n();
  const { resolvedTheme } = useTheme();
  const root = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<ProductPhase>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeRole, setActiveRole] = useState<WorkspaceHintRole | null>(() =>
    getStoredWorkspaceHint(),
  );
  const [signingOut, setSigningOut] = useState(false);

  useProductMotion(root, setPhase);

  useEffect(() => {
    const hint = getStoredWorkspaceHint();
    if (!hint) return;
    let active = true;
    void getWorkspaceSession().then((session) => {
      if (!active) return;
      if (
        session.status === "authenticated" &&
        (session.role === "STUDENT" ||
          session.role === "EMPLOYER" ||
          session.role === "ADMIN")
      ) {
        setActiveRole(session.role);
      } else if (
        session.status === "unauthenticated" ||
        session.status === "forbidden"
      ) {
        setActiveRole(null);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await endWorkspaceSession();
      setActiveRole(null);
    } finally {
      setSigningOut(false);
    }
  }

  const activeWorkspace =
    activeRole === "STUDENT"
      ? {
          href: "/student",
          label: tx("Student Studio", "Không gian Sinh viên"),
        }
      : activeRole === "EMPLOYER"
        ? {
            href: "/employer",
            label: tx("Employer Hub", "Không gian Nhà tuyển dụng"),
          }
        : activeRole === "ADMIN"
          ? {
              href: "/admin",
              label: tx("Admin Console", "Quản trị hệ thống"),
            }
          : null;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        navRef.current?.querySelector<HTMLButtonElement>(".product-menu-toggle")?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [mobileMenuOpen]);

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <div className="product-home" data-appearance={resolvedTheme} ref={root}>
      <a className="product-skip" href="#product-main">
        {ui("Skip to content")}
      </a>
      <header className="product-header">
        <div className="product-header-inner">
          <a
            className="product-brand"
            href="/"
            aria-label={ui("CareerMatch AI home")}
            aria-current="page"
          >
            <BrandLogo />
          </a>
          <nav
            ref={navRef}
            className={`product-nav ${mobileMenuOpen ? "is-open" : ""}`}
            aria-label={ui("Main navigation")}
          >
            <button
              type="button"
              className="product-menu-toggle"
              aria-expanded={mobileMenuOpen}
              aria-controls="product-primary-menu"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? (
                <X aria-hidden="true" size={18} />
              ) : (
                <Menu aria-hidden="true" size={18} />
              )}
              <span>Menu</span>
            </button>
            <ul id="product-primary-menu" className="product-nav-list">
              <li>
                <a href="#workflow" onClick={closeMenu}>
                  {t("home.nav.howItWorks")}
                </a>
              </li>
              <li>
                <a href="#capabilities" onClick={closeMenu}>
                  {t("home.nav.capabilities")}
                </a>
              </li>
              <li>
                <a href="#principle" onClick={closeMenu}>
                  {t("home.nav.responsibleAi")}
                </a>
              </li>
              <li>
                <a href="#platform" onClick={closeMenu}>
                  {t("home.nav.platform")}
                </a>
              </li>
              <li>
                <a href="#faq" onClick={closeMenu}>
                  {t("home.nav.faq")}
                </a>
              </li>
              <li className="product-nav-mobile-only">
                <a href="/jobs" onClick={closeMenu}>
                  {t("common.exploreJobs")}
                  <ArrowUpRight aria-hidden="true" size={14} />
                </a>
              </li>
              <li className="product-nav-mobile-only">
                {activeWorkspace ? (
                  <a href={activeWorkspace.href} onClick={closeMenu}>
                    {activeWorkspace.label}
                    <ArrowRight aria-hidden="true" size={14} />
                  </a>
                ) : (
                  <a href="/register" onClick={closeMenu}>
                    {tx("Get started", "Bắt đầu ngay")}
                    <ArrowRight aria-hidden="true" size={14} />
                  </a>
                )}
              </li>
              <li className="product-nav-mobile-only pt-2">
                <PreferencesControls compact />
              </li>
            </ul>
          </nav>
          <div className="product-header-actions">
            <PreferencesControls compact />
            {activeWorkspace ? (
              <>
                <a className="product-header-cta" href={activeWorkspace.href}>
                  <LayoutDashboard aria-hidden="true" size={15} />
                  {activeWorkspace.label}
                </a>
                <button
                  type="button"
                  className="product-signin"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                >
                  <LogOut aria-hidden="true" size={15} />
                  {signingOut ? tx("Signing out…", "Đang đăng xuất…") : t("common.signOut")}
                </button>
              </>
            ) : (
              <>
                <a className="product-signin" href="/sign-in">
                  {t("auth.signIn")}
                  <ArrowUpRight aria-hidden="true" size={15} />
                </a>
                <a className="product-header-cta" href="/register">
                  {tx("Get started", "Bắt đầu")}
                </a>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="product-main">
        <section className="product-hero" aria-labelledby="product-title">
          <div className="product-hero-copy">
            <p className="product-intro">CareerMatch AI</p>
            <h1 id="product-title">
              {tx("Your next chapter.", "Chương mới sự nghiệp.")}
              <br />
              {tx("Already in you.", "Bắt đầu từ chính bạn.")}
            </h1>
            <p className="product-hero-description">
              {tx("Bring your experience into focus.", "Làm nổi bật năng lực và kinh nghiệm của bạn.")}
              <br className="product-desktop-break" />{" "}
              {tx("Find where your skills could take you.", "Khám phá những vị trí phù hợp nhất với kỹ năng của bạn.")}
            </p>
            <div className="product-hero-actions">
              <a
                className="product-button product-button--primary"
                href={activeWorkspace ? activeWorkspace.href : "/sign-in?workspace=student"}
              >
                {activeWorkspace
                  ? activeWorkspace.label
                  : tx("Build your profile", "Tạo hồ sơ ngay")}
                <ArrowRight aria-hidden="true" size={17} />
              </a>
              <a className="product-text-link" href="/jobs">
                {tx("Browse jobs", "Khám phá việc làm")}
                <ArrowUpRight aria-hidden="true" size={17} />
              </a>
            </div>
          </div>
          <div className="product-hero-object">
            <ProductScene hero />
            <div className="product-scene-caption">
              <span className="product-caption-dot" />
              {ui("Illustrative product preview · Synthetic profile")}
            </div>
          </div>
          <a className="product-scroll-link" href="#workflow">
            {ui("See the bigger picture")}
            <ArrowDown aria-hidden="true" size={16} />
          </a>
        </section>

        <section
          className="product-trust-strip"
          aria-label={ui("Platform safeguards and standards")}
        >
          <div className="product-trust-grid">
            {trustHighlights.map((item) => (
              <div key={item.id} className="product-trust-item">
                <span className="product-trust-icon" aria-hidden="true">
                  {item.id === "formats" ? (
                    <FileCheck2 size={18} />
                  ) : item.id === "verified" ? (
                    <BadgeCheck size={18} />
                  ) : item.id === "explainable" ? (
                    <ScanSearch size={18} />
                  ) : (
                    <Lock size={18} />
                  )}
                </span>
                <div>
                  <span className="product-trust-label">{ui(item.label)}</span>
                  <strong>{ui(item.value)}</strong>
                  <p>{ui(item.detail)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          id="workflow"
          className="product-story"
          aria-labelledby="story-title"
        >
          <div className="product-story-heading">
            <p className="product-section-kicker">
              {ui("A little clarity changes everything.")}
            </p>
            <h2 id="story-title">
              {ui("More than a document.")}
              <br />{ui("A world of possibility.")}
            </h2>
            <p>
              {ui("Your CV is a starting point. Get a clearer view of your skills and the opportunities worth exploring.")}
            </p>
          </div>
          <div className="product-story-grid">
            <div className="product-story-sticky">
              <div className="product-story-stage" data-phase={phase}>
                <ProductScene phase={phase} />
              </div>
              <div
                className="product-step-control"
                role="group"
                aria-label={ui("Explore the product preview")}
              >
                {previewSteps.map((step, index) => (
                  <button
                    key={step.label}
                    type="button"
                    aria-label={`${String(index + 1).padStart(2, "0")} ${step.label}`}
                    aria-pressed={phase === index}
                    onClick={() => setPhase(index as ProductPhase)}
                  >
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    {ui(step.label)}
                  </button>
                ))}
              </div>
              <p
                className="product-preview-status"
                role="status"
                aria-live="polite"
              >
                {ui(previewSteps[phase].title)}
              </p>
              <p className="product-preview-note">
                {ui("Illustrative preview. Analysis output depends on your document and the configured provider.")}
              </p>
            </div>
            <div className="product-chapters">
              {previewSteps.map((step, index) => (
                <article
                  key={step.label}
                  data-chapter={index}
                  className={`product-chapter ${phase === index ? "is-current" : ""}`}
                >
                  <span className="product-chapter-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3>{ui(step.title)}</h3>
                  <p>{ui(step.copy)}</p>
                  <div className="product-chapter-detail">
                    {index === 0 ? (
                      <>
                        <FileText size={17} aria-hidden="true" />
                        {ui("PDF & DOCX. One private space.")}
                      </>
                    ) : index === 1 ? (
                      <>
                        <Check size={17} aria-hidden="true" />
                        {ui("Skills with evidence you can review.")}
                      </>
                    ) : (
                      <>
                        <ArrowUpRight size={17} aria-hidden="true" />
                        {ui("Published roles. Your choice.")}
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          id="capabilities"
          className="product-capabilities"
          aria-labelledby="capabilities-title"
        >
          <div className="product-capabilities-heading">
            <p className="product-section-kicker">
              {ui("Built for real hiring workflows.")}
            </p>
            <h2 id="capabilities-title">
              {ui("From private CV upload to verified offer.")}
            </h2>
            <p>
              {ui("Every step is designed around auditability, human oversight, and clear evidence — never guesswork.")}
            </p>
          </div>
          <div className="product-capabilities-grid">
            {platformCapabilities.map((cap, idx) => (
              <article key={cap.id} className="product-capability-card">
                <div className="product-capability-head">
                  <span className="product-capability-tag">{ui(cap.tag)}</span>
                  <span className="product-capability-index" aria-hidden="true">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3>{ui(cap.title)}</h3>
                <p>{ui(cap.description)}</p>
                <ul className="product-capability-list">
                  {cap.points.map((point) => (
                    <li key={point}>
                      <Check size={15} aria-hidden="true" />
                      <span>{ui(point)}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section
          id="principle"
          className="product-principle"
          aria-labelledby="principle-title"
        >
          <div className="product-principle-grid" aria-hidden="true" />
          <div className="product-principle-inner">
            <div className="product-principle-symbol" aria-hidden="true">
              <div className="principle-ring" />
              <div className="principle-slab principle-slab--back" />
              <div className="principle-slab principle-slab--mid" />
              <div className="principle-slab principle-slab--front" />
              <div className="principle-core">
                <ShieldCheck size={42} strokeWidth={1.35} />
              </div>
            </div>
            <p className="product-section-kicker">
              {ui("AI-assisted. Human-decided.")}
            </p>
            <h2 id="principle-title">
              {ui("A clearer perspective.")}
              <br />
              {ui("Still your decision.")}
            </h2>
            <p>
              {ui("See the evidence. Review the suggestions. Choose your direction. CareerMatch helps you understand your options while keeping people in control.")}
            </p>
            <div className="product-principle-facts">
              <span>
                <Check size={16} aria-hidden="true" />
                {ui("Private CV access")}
              </span>
              <span>
                <Check size={16} aria-hidden="true" />
                {ui("Reviewable suggestions")}
              </span>
              <span>
                <Check size={16} aria-hidden="true" />
                {ui("Explicit external AI consent")}
              </span>
            </div>
          </div>
        </section>

        <section
          id="platform"
          className="product-platform"
          aria-labelledby="platform-title"
        >
          <div className="product-platform-heading">
            <p className="product-section-kicker">
              {ui("Different perspectives. Shared possibilities.")}
            </p>
            <h2 id="platform-title">{ui("A place for your next move.")}</h2>
          </div>
          <div className="product-role-grid">
            {roleWorkspaces.map((role) => (
              <article
                key={role.title}
                className={`product-role-card product-role-card--${role.id}`}
              >
                <div className="product-role-top">
                  <span className="product-role-number">{role.number}</span>
                  <div
                    className={`role-cube role-cube--${role.id}`}
                    aria-hidden="true"
                  >
                    <span className="role-cube-layer role-cube-layer--back" />
                    <span className="role-cube-layer role-cube-layer--mid" />
                    <span className="role-cube-layer role-cube-layer--front">
                      {role.id === "student" ? (
                        <GraduationCap size={20} strokeWidth={1.7} />
                      ) : role.id === "employer" ? (
                        <Briefcase size={20} strokeWidth={1.7} />
                      ) : (
                        <ShieldCheck size={20} strokeWidth={1.7} />
                      )}
                    </span>
                  </div>
                </div>
                <h3>{ui(role.title)}</h3>
                <p className="product-role-detail">{ui(role.detail)}</p>
                <p>{ui(role.copy)}</p>
                <div className="product-role-actions">
                  <a className="product-role-primary-link" href={role.href}>
                    {ui(role.action)}
                    <ArrowUpRight aria-hidden="true" size={17} />
                  </a>
                  {role.signupHref && role.signupLabel ? (
                    <a
                      className="product-role-secondary-link"
                      href={role.signupHref}
                    >
                      {ui(role.signupLabel)}
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="faq" className="product-faq" aria-labelledby="faq-title">
          <div className="product-faq-heading">
            <p className="product-section-kicker">
              {ui("Clear answers before you begin.")}
            </p>
            <h2 id="faq-title">{ui("Frequently asked questions")}</h2>
            <p>
              {ui("How CareerMatch AI protects private resumes, handles AI consent, and keeps hiring transparent.")}
            </p>
          </div>
          <div className="product-faq-list">
            {faqItems.map((item) => (
              <details key={item.question} className="product-faq-item">
                <summary>{ui(item.question)}</summary>
                <div className="product-faq-answer">
                  <p>{ui(item.answer)}</p>
                </div>
              </details>
            ))}
          </div>
        </section>

        <section className="product-finale">
          <div className="product-finale-card">
            <div className="product-finale-pedestal" aria-hidden="true">
              <div className="product-finale-ring" />
              <BrandLogo symbol className="product-finale-logo" />
            </div>
            <h2>{ui("Make your next move.")}</h2>
            <p>{ui("Start with what makes you, you.")}</p>
            <div className="product-finale-actions">
              <a
                className="product-button product-button--primary"
                href="/register"
              >
                {ui("Create an account")}
                <ArrowRight aria-hidden="true" size={17} />
              </a>
              <a
                className="product-button product-button--secondary"
                href="/sign-in?workspace=employer"
              >
                {ui("Post a role")}
                <ArrowUpRight aria-hidden="true" size={17} />
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="product-footer">
        <div className="product-footer-top">
          <div className="product-footer-brand">
            <a className="product-brand" href="/">
              <BrandLogo compact />
            </a>
            <p className="product-footer-tagline">
              {ui("Explainable career matching and verified hiring workflows — designed to keep human judgment in control.")}
            </p>
            <div className="product-footer-badges">
              <span>{ui("Owner-scoped CV access")}</span>
              <span>{ui("Explicit AI consent")}</span>
            </div>
          </div>
          <div className="product-footer-columns">
            <div className="product-footer-col">
              <h3>{ui("Product")}</h3>
              <ul>
                <li>
                  <a href="#workflow">{ui("How it works")}</a>
                </li>
                <li>
                  <a href="#capabilities">{ui("Capabilities")}</a>
                </li>
                <li>
                  <a href="#platform">{ui("Workspaces")}</a>
                </li>
                <li>
                  <a href="/jobs">{ui("Explore jobs")}</a>
                </li>
                <li>
                  <a href="#faq">{ui("FAQ")}</a>
                </li>
              </ul>
            </div>
            <div className="product-footer-col">
              <h3>{ui("Get started")}</h3>
              <ul>
                <li>
                  <a href="/register?role=STUDENT">{ui("Student sign up")}</a>
                </li>
                <li>
                  <a href="/register?role=EMPLOYER">{ui("Employer sign up")}</a>
                </li>
                <li>
                  <a href="/forgot-password">{ui("Account recovery")}</a>
                </li>
                <li>
                  <a href="/resend-verification">{ui("Resend verification")}</a>
                </li>
              </ul>
            </div>
            <div className="product-footer-col">
              <h3>{ui("Trust & Governance")}</h3>
              <ul>
                <li>
                  <a href="#principle">
                    {ui("Our approach to AI")}
                    <ArrowUpRight aria-hidden="true" size={13} />
                  </a>
                </li>
                <li>
                  <a href="#faq">{ui("Privacy & CV controls")}</a>
                </li>
                <li>
                  <a href="#platform">{ui("Company verification")}</a>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div className="product-footer-bottom">
          <p>
            © {CURRENT_YEAR} {ui("CareerMatch AI · Human potential. Thoughtfully connected.")}
          </p>
          <span>{ui("AI-assisted · Always human-decided")}</span>
        </div>
      </footer>
    </div>
  );
}
