import { BadgeCheck, BrainCircuit, Compass, FileText, Quote, Sparkles } from "lucide-react";
import type { CatalogSkill, ExtractedSkill } from "../../api/analysisApi";

type SkillGroupProps = {
  title: string;
  description: string;
  icon: typeof BadgeCheck;
  skills: ExtractedSkill[];
  catalogIds: Map<string, string>;
  tone: "matched" | "suggestion";
};

type ExtractedSkillsPanelProps = {
  skills: ExtractedSkill[];
  catalogSkills: CatalogSkill[];
};

function normalizedName(name: string) {
  return name.trim().toLocaleLowerCase();
}

function SkillGroup({ title, description, icon: Icon, skills, catalogIds, tone }: SkillGroupProps) {
  if (!skills.length) return null;

  return (
    <section className={`cm-extracted-group cm-extracted-group--${tone}`} aria-label={title}>
      <header className="cm-extracted-group__header">
        <span className="cm-extracted-group__icon"><Icon size={17} aria-hidden="true" /></span>
        <span className="cm-extracted-group__intro">
          <span className="cm-analysis-overline">{tone === "matched" ? "Catalog match" : "Review suggestion"}</span>
          <h4>{title}</h4>
          <span>{description}</span>
        </span>
        <span className="cm-extracted-group__count" aria-label={`${skills.length} skills`}>{skills.length}</span>
      </header>

      <ul className="cm-extracted-skills">
        {skills.map((skill) => {
          const catalogId = catalogIds.get(normalizedName(skill.name));

          return (
            <li className="cm-extracted-skill" key={`${skill.name}-${catalogId ?? "suggestion"}`}>
              <div className="cm-extracted-skill__top">
                <span className="cm-extracted-skill__glyph"><BrainCircuit size={17} aria-hidden="true" /></span>
                <div className="cm-extracted-skill__identity">
                  <h5>{skill.name}</h5>
                  <span className={`cm-extracted-skill__tag cm-extracted-skill__tag--${tone}`}>
                    {catalogId ? <><BadgeCheck size={12} aria-hidden="true" /> Matched skill</> : <><Sparkles size={12} aria-hidden="true" /> Extracted suggestion</>}
                  </span>
                </div>
                <div className="cm-extracted-skill__confidence">
                  <span>{Math.round(skill.confidence * 100)}% confidence</span>
                  <meter min={0} max={1} value={skill.confidence} aria-label={`${skill.name} confidence`} />
                </div>
              </div>

              <blockquote className="cm-extracted-skill__evidence">
                <Quote size={14} aria-hidden="true" />
                <span>{skill.evidence}</span>
              </blockquote>
              {catalogId && <span className="cm-extracted-skill__catalog-id">Catalog reference · {catalogId}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ExtractedSkillsPanel({ skills, catalogSkills }: ExtractedSkillsPanelProps) {
  const catalogIds = new Map(catalogSkills.map((skill) => [normalizedName(skill.name), skill.skillId]));
  const matched = skills.filter((skill) => catalogIds.has(normalizedName(skill.name)));
  const suggestions = skills.filter((skill) => !catalogIds.has(normalizedName(skill.name)));

  return (
    <section className="cm-extracted-panel" aria-labelledby="cm-extracted-skills-title">
      <header className="cm-extracted-panel__heading">
        <span className="cm-analysis-section-icon"><Sparkles size={18} aria-hidden="true" /></span>
        <div>
          <p className="cm-analysis-overline">Grounded in your document</p>
          <h3 id="cm-extracted-skills-title">Extracted skills</h3>
          <p>Review the evidence before deciding what belongs in your profile.</p>
        </div>
        <span className="cm-extracted-panel__total" aria-label={`${skills.length} extracted skills`}>
          {skills.length} <span>{skills.length === 1 ? "skill" : "skills"}</span>
        </span>
      </header>

      {skills.length ? (
        <div className="cm-extracted-groups">
          <SkillGroup
            title="Matched to the skill catalog"
            description="These names match entries in the shared CareerMatch catalog."
            icon={BadgeCheck}
            skills={matched}
            catalogIds={catalogIds}
            tone="matched"
          />
          <SkillGroup
            title="Suggestions to review"
            description="These names remain document suggestions because no catalog match was returned."
            icon={Compass}
            skills={suggestions}
            catalogIds={catalogIds}
            tone="suggestion"
          />
        </div>
      ) : (
        <div className="cm-analysis-empty cm-analysis-empty--skills" role="status">
          <span><FileText size={21} aria-hidden="true" /></span>
          <div>
            <h4>No supported skills were found</h4>
            <p>The analysis completed, but it did not return skill evidence for this document.</p>
          </div>
        </div>
      )}

      <p className="cm-extracted-panel__privacy">
        Extracted skills are suggestions only. They do not change your saved skills or profile.
      </p>
    </section>
  );
}
