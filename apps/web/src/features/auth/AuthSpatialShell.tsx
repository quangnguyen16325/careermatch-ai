import { useUiCopy } from "../../shared/i18n/uiCopy";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  KeyRound,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BrandLogo } from "../../components/brand/BrandLogo";
import { PreferencesControls } from "../../components/ui/PreferencesControls";
import { useI18n } from "../../shared/i18n";
import "./auth-spatial.css";

type AuthShowcaseVariant = "sign-in" | "register" | "recovery";

type AuthSpatialShellProps = {
  variant: AuthShowcaseVariant;
  children: ReactNode;
  footnote?: string;
};

const showcaseContent: Record<
  AuthShowcaseVariant,
  {
    kicker: string;
    heading: string;
    description: string;
    cardTag: string;
    cardTitle: string;
    cardSub: string;
    chipText: string;
    points: readonly string[];
  }
> = {
  "sign-in": {
    kicker: "Role-verified access",
    heading: "Step back into your workspace.",
    description:
      "Your account role is verified on the server before opening your Student, Employer, or Admin tools.",
    cardTag: "Session guard",
    cardTitle: "Protected Workspace",
    cardSub: "Student · Employer · Admin",
    chipText: "Verified session",
    points: [
      "Private PDF & DOCX CV vault scoped to your account",
      "Explainable skill matches with reviewable evidence",
      "Human-decided applications and interview updates",
    ],
  },
  register: {
    kicker: "Start with clarity",
    heading: "Turn experience into real opportunities.",
    description:
      "Create a Student or Employer account to organize skills, review evidence-linked matches, and hire transparently.",
    cardTag: "New profile",
    cardTitle: "Evidence-Backed Profile",
    cardSub: "Normalized skills · Verified roles",
    chipText: "Email verified",
    points: [
      "Upload PDF or DOCX CVs into private storage",
      "Explicit opt-in consent before any external AI runs",
      "Verified employers and moderated job listings",
    ],
  },
  recovery: {
    kicker: "Account security",
    heading: "Single-use links. Safer account recovery.",
    description:
      "Verification and password reset links are handled cleanly in-memory and stripped from the address bar immediately.",
    cardTag: "Token vault",
    cardTitle: "Single-Use Protection",
    cardSub: "Short-lived · Server verified",
    chipText: "Token cleared",
    points: [
      "Tokens are removed from URLs before submission",
      "Generic responses protect account email privacy",
      "Active sessions are protected across password resets",
    ],
  },
};

export function AuthSpatialShell({
  variant,
  children,
  footnote,
}: AuthSpatialShellProps) {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const copy = showcaseContent[variant];
  const BadgeIcon =
    variant === "sign-in"
      ? ShieldCheck
      : variant === "register"
        ? Layers
        : KeyRound;

  return (
    <div className="auth-page">
      <header className="auth-header">
        <div className="auth-header-inner">
          <a
            href="/"
            aria-label={ui("CareerMatch AI home")}
            className="inline-flex min-h-11 items-center"
          >
            <BrandLogo compact />
          </a>
          <div className="auth-header-links">
            <PreferencesControls compact />
            <a className="auth-header-link" href="/jobs">
              {tx("Explore jobs", "Khám phá việc làm")}
              <ArrowUpRight aria-hidden="true" size={14} />
            </a>
            <a className="auth-header-link" href="/">
              <ArrowLeft aria-hidden="true" size={14} />
              {tx("Home", "Trang chủ")}
            </a>
          </div>
        </div>
      </header>

      <main className="auth-main">
        <div className="auth-floor-grid" aria-hidden="true" />
        <div className="auth-grid">
          <aside className="auth-showcase" aria-label={ui("Platform highlights")}>
            <div className="auth-showcase-grid" aria-hidden="true" />
            <div>
              <span className="auth-showcase-kicker">
                <Sparkles aria-hidden="true" size={13} />
                {ui(copy.kicker)}
              </span>
              <h2>{ui(copy.heading)}</h2>
              <p className="auth-showcase-desc">{ui(copy.description)}</p>
            </div>

            <div className="auth-diorama" aria-hidden="true">
              <div className="auth-diorama-ring auth-diorama-ring--outer" />
              <div className="auth-diorama-ring" />
              <div className="auth-slab-stack">
                <div className="auth-slab auth-slab--back" />
                <div className="auth-slab auth-slab--mid" />
                <div className="auth-slab auth-slab--front">
                  <div className="auth-slab-top">
                    <span>{ui(copy.cardTag)}</span>
                    <span className="auth-slab-badge">
                      <BadgeIcon size={17} />
                    </span>
                  </div>
                  <div>
                    <div className="auth-slab-title">{ui(copy.cardTitle)}</div>
                    <div className="auth-slab-sub">{ui(copy.cardSub)}</div>
                    <div className="auth-slab-bars">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </div>
                <div className="auth-float-chip">
                  <Check size={13} />
                  {ui(copy.chipText)}
                </div>
              </div>
            </div>

            <ul className="auth-showcase-points">
              {copy.points.map((point) => (
                <li key={point}>
                  <Check aria-hidden="true" size={15} />
                  <span>{ui(point)}</span>
                </li>
              ))}
            </ul>
          </aside>

          <div className="auth-card-wrap">
            <section className="auth-card">{children}</section>
            {footnote ? <p className="auth-card-footnote">{ui(footnote)}</p> : null}
          </div>
        </div>
      </main>
    </div>
  );
}
