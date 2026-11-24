import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  FileText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ProductScene } from "./ProductScene";
import { previewSteps, type ProductPhase } from "./productSteps";
import { useProductMotion } from "./useProductMotion";
import "./home.css";
const roles = [
  {
    number: "01",
    title: "For students",
    copy: "Make your experience easier to understand. Build your profile, analyze a CV and explore where your skills could take you.",
    href: "/student.html",
    action: "Open Student workspace",
    detail: "Your profile. Your next chapter.",
  },
  {
    number: "02",
    title: "For employers",
    copy: "Put the right opportunities in front of emerging talent. Manage roles, review applicants and keep hiring decisions in human hands.",
    href: "/employer.html",
    action: "Open Employer workspace",
    detail: "Discover the people behind the profiles.",
  },
  {
    number: "03",
    title: "For administrators",
    copy: "Help build a platform people can trust. Verify companies, moderate published roles and maintain the career and skill catalogs.",
    href: "/admin.html",
    action: "Open Admin workspace",
    detail: "A thoughtful foundation for everyone.",
  },
];
export function ImmersiveHome() {
  const root = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<ProductPhase>(0);
  useProductMotion(root, setPhase);
  return (
    <div className="product-home" ref={root}>
      <a className="product-skip" href="#product-main">
        Skip to content
      </a>
      <header className="product-header">
        <div className="product-header-inner">
          <a
            className="product-brand"
            href="/"
            aria-label="CareerMatch AI home"
          >
            <span className="product-mark">
              <Sparkles size={19} strokeWidth={1.8} aria-hidden="true" />
            </span>
            CareerMatch <span className="product-brand-ai">AI</span>
          </a>
          <nav aria-label="Main navigation">
            <a href="#platform">Platform</a>
            <a href="#workflow">How it works</a>
            <a href="#principle">Responsible AI</a>
          </nav>
          <a className="product-signin" href="/sign-in.html">
            Sign in
            <ArrowUpRight aria-hidden="true" size={15} />
          </a>
        </div>
      </header>
      <main id="product-main">
        <section className="product-hero" aria-labelledby="product-title">
          <div className="product-hero-copy">
            <p className="product-intro">CareerMatch AI</p>
            <h1 id="product-title">
              Your next chapter.
              <br />
              Already in you.
            </h1>
            <p className="product-hero-description">
              Bring your experience into focus.
              <br className="product-desktop-break" /> Find where your skills
              could take you.
            </p>
            <div className="product-hero-actions">
              <a
                className="product-button product-button--primary"
                href="/student.html"
              >
                Build your profile
                <ArrowRight aria-hidden="true" size={17} />
              </a>
              <a className="product-text-link" href="/jobs.html">
                Browse jobs
                <ArrowUpRight aria-hidden="true" size={17} />
              </a>
            </div>
          </div>
          <div className="product-hero-object">
            <ProductScene hero />
            <div className="product-scene-caption">
              <span className="product-caption-dot" />
              Illustrative product preview · Synthetic profile
            </div>
          </div>
          <a className="product-scroll-link" href="#workflow">
            See the bigger picture
            <ArrowDown aria-hidden="true" size={16} />
          </a>
        </section>
        <section
          id="workflow"
          className="product-story"
          aria-labelledby="story-title"
        >
          <div className="product-story-heading">
            <p className="product-section-kicker">
              A little clarity changes everything.
            </p>
            <h2 id="story-title">
              More than a document.
              <br />A world of possibility.
            </h2>
            <p>
              Your CV is a starting point. Get a clearer view of your skills and
              the opportunities worth exploring.
            </p>
          </div>
          <div className="product-story-grid">
            <div className="product-story-sticky">
              <div className="product-story-stage">
                <ProductScene phase={phase} />
              </div>
              <div
                className="product-step-control"
                role="group"
                aria-label="Explore the product preview"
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
                    {step.label}
                  </button>
                ))}
              </div>
              <p
                className="product-preview-status"
                role="status"
                aria-live="polite"
              >
                {previewSteps[phase].title}
              </p>
              <p className="product-preview-note">
                Illustrative preview. Analysis output depends on your document
                and the configured provider.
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
                  <h3>{step.title}</h3>
                  <p>{step.copy}</p>
                  <div className="product-chapter-detail">
                    {index === 0 ? (
                      <>
                        <FileText size={17} aria-hidden="true" />
                        PDF & DOCX. One private space.
                      </>
                    ) : index === 1 ? (
                      <>
                        <Check size={17} aria-hidden="true" />
                        Skills with evidence you can review.
                      </>
                    ) : (
                      <>
                        <ArrowUpRight size={17} aria-hidden="true" />
                        Published roles. Your choice.
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section
          id="principle"
          className="product-principle"
          aria-labelledby="principle-title"
        >
          <div className="product-principle-inner">
            <div className="product-principle-symbol" aria-hidden="true">
              <div />
              <div />
              <ShieldCheck size={48} strokeWidth={1.2} />
            </div>
            <p className="product-section-kicker">
              AI-assisted. Human-decided.
            </p>
            <h2 id="principle-title">
              A clearer perspective.
              <br />
              Still your decision.
            </h2>
            <p>
              See the evidence. Review the suggestions. Choose your direction.
              CareerMatch helps you understand your options while keeping people
              in control.
            </p>
            <div className="product-principle-facts">
              <span>
                <Check size={16} aria-hidden="true" />
                Private CV access
              </span>
              <span>
                <Check size={16} aria-hidden="true" />
                Reviewable suggestions
              </span>
              <span>
                <Check size={16} aria-hidden="true" />
                Explicit external AI consent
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
              Different perspectives. Shared possibilities.
            </p>
            <h2 id="platform-title">A place for your next move.</h2>
          </div>
          <div className="product-role-grid">
            {roles.map((role) => (
              <article key={role.title}>
                <span className="product-role-number">{role.number}</span>
                <h3>{role.title}</h3>
                <p className="product-role-detail">{role.detail}</p>
                <p>{role.copy}</p>
                <a href={role.href}>
                  {role.action}
                  <ArrowUpRight aria-hidden="true" size={17} />
                </a>
              </article>
            ))}
          </div>
        </section>
        <section className="product-finale">
          <span className="product-mark product-mark--large">
            <Sparkles aria-hidden="true" size={33} strokeWidth={1.5} />
          </span>
          <h2>Make your next move.</h2>
          <p>Start with what makes you, you.</p>
          <div className="product-finale-actions">
            <a
              className="product-button product-button--primary"
              href="/register.html"
            >
              Create an account
              <ArrowRight aria-hidden="true" size={17} />
            </a>
            <a
              className="product-button product-button--secondary"
              href="/employer.html"
            >
              Post a role
              <ArrowUpRight aria-hidden="true" size={17} />
            </a>
          </div>
        </section>
      </main>
      <footer className="product-footer">
        <a className="product-brand" href="/">
          CareerMatch AI
        </a>
        <p>Human potential. Thoughtfully connected.</p>
        <a href="#principle">
          Our approach to AI
          <ArrowUpRight aria-hidden="true" size={14} />
        </a>
      </footer>
    </div>
  );
}
