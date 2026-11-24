import { ArrowUpRight, Check, FileText, Sparkles } from "lucide-react";
import type { ProductPhase } from "./productSteps";

/** All scene content is synthetic, decorative product illustration. */
export function ProductScene({
  phase = 0,
  hero = false,
}: {
  phase?: ProductPhase;
  hero?: boolean;
}) {
  return (
    <div
      className={`product-scene ${hero ? "product-scene--hero" : "product-scene--story"}`}
      data-phase={phase}
      data-testid={hero ? "hero-scene" : "story-scene"}
      aria-hidden="true"
    >
      <div className="scene-orbit scene-orbit--one" />
      <div className="scene-orbit scene-orbit--two" />
      <div className="scene-ground" />
      <div className="scene-space">
        <div className="cv-sheet cv-sheet--back" />
        <div className="cv-sheet cv-sheet--middle" />
        <div className="cv-sheet cv-sheet--front">
          <div className="cv-document-top">
            <span>
              <FileText size={13} /> Career profile
            </span>
            <span>CV / 01</span>
          </div>
          <div className="cv-identity">
            <div className="cv-avatar">AN</div>
            <div>
              <div className="cv-name">Alex Nguyen</div>
              <div className="cv-headline">Aspiring backend developer</div>
            </div>
          </div>
          <div className="cv-rule" />
          <div className="cv-section-title">A little about me</div>
          <p className="cv-bio">
            Turning ideas into thoughtful, reliable software. Curious about what
            comes next.
          </p>
          <div className="cv-section-title">Experience</div>
          <div className="cv-role">Backend developer intern</div>
          <div className="cv-line cv-line--long" />
          <div className="cv-line" />
          <div className="cv-line cv-line--short" />
          <div className="cv-section-title">Built with</div>
          <div className="cv-tags">
            <span>Node.js</span>
            <span>PostgreSQL</span>
            <span>REST APIs</span>
          </div>
          <div className="cv-document-footer">
            <span>Potential, made visible.</span>
            <Sparkles size={15} />
          </div>
        </div>
        <div className="scene-skill scene-skill--one">
          <span className="scene-skill-icon">
            <Check size={17} />
          </span>
          <div>
            <strong>Node.js</strong>
            <span>Found in your experience</span>
          </div>
        </div>
        <div className="scene-skill scene-skill--two">
          <span className="scene-skill-icon">
            <Check size={17} />
          </span>
          <div>
            <strong>PostgreSQL</strong>
            <span>Supported by your CV</span>
          </div>
        </div>
        <div className="scene-evidence">
          <div className="scene-evidence-label">
            <Sparkles size={14} /> Evidence, not guesswork
          </div>
          <p>“Built REST APIs with Node.js and PostgreSQL.”</p>
          <span>Illustrative CV excerpt</span>
        </div>
        <div className="scene-job">
          <div className="scene-job-top">
            <span className="scene-company">
              T<span />
            </span>
            <span>Example opportunity</span>
            <ArrowUpRight size={18} />
          </div>
          <p className="scene-job-company">TechCorp Solutions</p>
          <strong className="scene-job-title">
            Backend Developer
            <br />
            Intern
          </strong>
          <p className="scene-job-location">Hybrid · Early career</p>
          <div className="scene-job-divider" />
          <p className="scene-job-skill-title">Skills in common</p>
          <div className="cv-tags">
            <span>Node.js</span>
            <span>PostgreSQL</span>
          </div>
          <p className="scene-job-note">A starting point for your decision.</p>
        </div>
        <div className="scene-seal">
          <Sparkles size={15} />
          <span>
            Human potential.
            <br />
            <strong>A clearer picture.</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
