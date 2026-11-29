import { useUiCopy } from "../../shared/i18n/uiCopy";
import {
  ArrowUpRight,
  Check,
  FileText,
  Layers,
  Sparkles,
} from "lucide-react";
import type { ProductPhase } from "./productSteps";

/** All scene content is synthetic, decorative product illustration. */
export function ProductScene({
  phase = 0,
  hero = false,
}: {
  phase?: ProductPhase;
  hero?: boolean;
}) {
  const ui = useUiCopy();
  return (
    <div
      className={`product-scene ${hero ? "product-scene--hero" : "product-scene--story"}`}
      data-phase={phase}
      data-testid={hero ? "hero-scene" : "story-scene"}
      data-tilt-stage
      aria-hidden="true"
    >
      <div className="scene-aura" />
      <div className="scene-stage-grid" />
      <div className="scene-orbit scene-orbit--one">
        <span className="scene-orbit-node" />
      </div>
      <div className="scene-orbit scene-orbit--two">
        <span className="scene-orbit-node" />
      </div>
      <div className="scene-ground" />
      <div className="scene-space">
        <div className="scene-prism scene-prism--one" />
        <div className="scene-prism scene-prism--two" />
        <div className="scene-beam" />
        <div className="cv-sheet cv-sheet--back" />
        <div className="cv-sheet cv-sheet--middle" />
        <div className="cv-sheet cv-sheet--edge" />
        <div className="cv-sheet cv-sheet--front">
          <div className="scene-sheen" />
          <div className="cv-document-top">
            <span>
              <FileText size={13} /> {ui("Career profile")}
            </span>
            <span className="cv-doc-badge">CV / 01</span>
          </div>
          <div className="cv-identity">
            <div className="cv-avatar">AN</div>
            <div>
              <div className="cv-name">Alex Nguyen</div>
              <div className="cv-headline">{ui("Aspiring backend developer")}</div>
            </div>
          </div>
          <div className="cv-rule" />
          <div className="cv-section-title">{ui("A little about me")}</div>
          <p className="cv-bio">
            {ui("Turning ideas into thoughtful, reliable software. Curious about what comes next.")}
          </p>
          <div className="cv-section-title">{ui("Experience")}</div>
          <div className="cv-role">{ui("Backend developer intern")}</div>
          <div className="cv-highlight-band">
            <div className="cv-line cv-line--long" />
            <div className="cv-line" />
            <div className="cv-line cv-line--short" />
          </div>
          <div className="cv-section-title">{ui("Built with")}</div>
          <div className="cv-tags">
            <span>Node.js</span>
            <span>PostgreSQL</span>
            <span>REST APIs</span>
          </div>
          <div className="cv-document-footer">
            <span>{ui("Potential, made visible.")}</span>
            <Sparkles size={15} />
          </div>
        </div>
        <div className="scene-skill scene-skill--one">
          <span className="scene-skill-icon">
            <Check size={17} />
          </span>
          <div>
            <strong>Node.js</strong>
            <span>{ui("Found in your experience")}</span>
          </div>
        </div>
        <div className="scene-skill scene-skill--two">
          <span className="scene-skill-icon">
            <Check size={17} />
          </span>
          <div>
            <strong>PostgreSQL</strong>
            <span>{ui("Supported by your CV")}</span>
          </div>
        </div>
        <div className="scene-chip-lens">
          <span className="scene-chip-lens-icon">
            <Layers size={14} />
          </span>
          <div>
            <strong>{ui("3D Skill Graph")}</strong>
            <span>{ui("Evidence-linked")}</span>
          </div>
        </div>
        <div className="scene-evidence">
          <div className="scene-sheen" />
          <div className="scene-evidence-label">
            <Sparkles size={14} /> {ui("Evidence, not guesswork")}
          </div>
          <p>{ui("“Built REST APIs with Node.js and PostgreSQL.”")}</p>
          <div className="scene-evidence-bar">
            <span />
          </div>
          <span>{ui("Illustrative CV excerpt")}</span>
        </div>
        <div className="scene-job">
          <div className="scene-sheen" />
          <div className="scene-job-top">
            <span className="scene-company">
              T<span />
            </span>
            <span>{ui("Example opportunity")}</span>
            <ArrowUpRight size={18} />
          </div>
          <p className="scene-job-company">TechCorp Solutions</p>
          <strong className="scene-job-title">
            {ui("Backend Developer")}
            <br />
            {ui("Intern")}
          </strong>
          <p className="scene-job-location">{ui("Hybrid · Early career")}</p>
          <div className="scene-job-divider" />
          <p className="scene-job-skill-title">{ui("Skills in common")}</p>
          <div className="cv-tags">
            <span>Node.js</span>
            <span>PostgreSQL</span>
          </div>
          <p className="scene-job-note">{ui("A starting point for your decision.")}</p>
        </div>
        <div className="scene-seal">
          <span className="scene-seal-gem">
            <Sparkles size={14} />
          </span>
          <span>
            {ui("Human potential.")}
            <br />
            <strong>{ui("A clearer picture.")}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
