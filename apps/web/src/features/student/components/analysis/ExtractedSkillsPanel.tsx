import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, BrainCircuit, Check, Compass, FileText, PlusCircle, Quote, Sparkles } from "lucide-react";
import { Button } from "../../../../components/ui/Button";
import type { CatalogSkill, ExtractedSkill } from "../../api/analysisApi";

type ExtractedSkillsPanelProps = {
  skills: ExtractedSkill[];
  catalogSkills: CatalogSkill[];
  confirmedSkillIds?: ReadonlySet<string>;
  onApplySkills?: (skillIds: string[]) => Promise<void>;
  applyingSkills?: boolean;
  applyMessage?: string;
  applyError?: string;
};

function normalizedName(name: string) {
  return name.trim().toLocaleLowerCase();
}

function confidenceBand(confidence: number): { label: string; toneClass: string } {
  if (confidence >= 0.85) {
    return { label: "Strong proof", toneClass: "text-[#06573f]" };
  }
  if (confidence >= 0.7) {
    return { label: "Project evidence", toneClass: "text-[#0f766e]" };
  }
  if (confidence >= 0.55) {
    return { label: "Listed in CV", toneClass: "text-slate-600" };
  }
  return { label: "Basic mention", toneClass: "text-amber-700" };
}

export function ExtractedSkillsPanel({
  skills,
  catalogSkills,
  confirmedSkillIds,
  onApplySkills,
  applyingSkills = false,
  applyMessage = "",
  applyError = "",
}: ExtractedSkillsPanelProps) {
  const catalogIds = useMemo(
    () => new Map(catalogSkills.map((skill) => [normalizedName(skill.name), skill.skillId])),
    [catalogSkills],
  );
  const matched = useMemo(
    () => skills.filter((skill) => catalogIds.has(normalizedName(skill.name))),
    [skills, catalogIds],
  );
  const suggestions = useMemo(
    () => skills.filter((skill) => !catalogIds.has(normalizedName(skill.name))),
    [skills, catalogIds],
  );

  const selectableIds = useMemo(
    () =>
      matched
        .map((skill) => catalogIds.get(normalizedName(skill.name))!)
        .filter((id) => !confirmedSkillIds?.has(id)),
    [matched, catalogIds, confirmedSkillIds],
  );

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(selectableIds));

  useEffect(() => {
    setSelectedIds(new Set(selectableIds));
  }, [selectableIds]);

  function toggleSkill(skillId: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(skillId)) next.delete(skillId);
      else next.add(skillId);
      return next;
    });
  }

  return (
    <section className="cm-extracted-panel" aria-labelledby="cm-extracted-skills-title">
      <header className="cm-extracted-panel__heading">
        <span className="cm-analysis-section-icon"><Sparkles size={18} aria-hidden="true" /></span>
        <div>
          <p className="cm-analysis-overline">Grounded in your document</p>
          <h3 id="cm-extracted-skills-title">Extracted skills</h3>
          <p>Review the evidence and confirm the skills you want added to your profile.</p>
        </div>
        <span className="cm-extracted-panel__total" aria-label={`${skills.length} extracted skills`}>
          {skills.length} <span>{skills.length === 1 ? "skill" : "skills"}</span>
        </span>
      </header>

      {skills.length ? (
        <div className="cm-extracted-groups">
          {matched.length > 0 && (
            <section className="cm-extracted-group cm-extracted-group--matched" aria-label="Matched to the skill catalog">
              <header className="cm-extracted-group__header">
                <span className="cm-extracted-group__icon"><BadgeCheck size={17} aria-hidden="true" /></span>
                <span className="cm-extracted-group__intro">
                  <span className="cm-analysis-overline">Catalog match</span>
                  <h4>Ready to confirm into your profile</h4>
                  <span>Select the verified catalog skills below to add them to your profile in one click.</span>
                </span>
                <span className="cm-extracted-group__count" aria-label={`${matched.length} skills`}>{matched.length}</span>
              </header>

              {onApplySkills && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#cfe6da] bg-[#f3faf6] px-4 py-3">
                  <div className="text-sm text-[#17212c]">
                    {selectableIds.length > 0 ? (
                      <span>
                        <strong>{selectedIds.size}</strong> of {selectableIds.length} new catalog{" "}
                        {selectableIds.length === 1 ? "skill" : "skills"} selected to add.
                      </span>
                    ) : (
                      <span className="font-medium text-[#06573f]">
                        All matched catalog skills from this CV are already confirmed in your profile.
                      </span>
                    )}
                  </div>
                  {selectableIds.length > 0 && (
                    <Button
                      size="sm"
                      disabled={applyingSkills || selectedIds.size === 0}
                      onClick={() => void onApplySkills(Array.from(selectedIds))}
                    >
                      <PlusCircle size={15} aria-hidden="true" />
                      {applyingSkills
                        ? "Adding to profile…"
                        : `Add ${selectedIds.size} ${selectedIds.size === 1 ? "skill" : "skills"} to profile`}
                    </Button>
                  )}
                </div>
              )}

              {applyMessage && (
                <p role="status" className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
                  {applyMessage}
                </p>
              )}
              {applyError && (
                <p role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-900">
                  {applyError}
                </p>
              )}

              <ul className="cm-extracted-skills">
                {matched.map((skill) => {
                  const catalogId = catalogIds.get(normalizedName(skill.name))!;
                  const alreadyInProfile = confirmedSkillIds?.has(catalogId) ?? false;
                  const checked = selectedIds.has(catalogId);

                  return (
                    <li className="cm-extracted-skill" key={`${skill.name}-${catalogId}`}>
                      <div className="cm-extracted-skill__top">
                        {onApplySkills && !alreadyInProfile ? (
                          <label className="inline-flex cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              className="size-4 accent-[#007c5a]"
                              checked={checked}
                              disabled={applyingSkills}
                              onChange={() => toggleSkill(catalogId)}
                              aria-label={`Select ${skill.name} to add to profile`}
                            />
                          </label>
                        ) : (
                          <span className="cm-extracted-skill__glyph">
                            <BrainCircuit size={17} aria-hidden="true" />
                          </span>
                        )}
                        <div className="cm-extracted-skill__identity">
                          <h5>{skill.name}</h5>
                          {alreadyInProfile ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                              <Check size={12} aria-hidden="true" /> In your profile
                            </span>
                          ) : (
                            <span className="cm-extracted-skill__tag cm-extracted-skill__tag--matched">
                              <BadgeCheck size={12} aria-hidden="true" /> Matched skill
                            </span>
                          )}
                        </div>
                        <div className="cm-extracted-skill__confidence">
                          <span className={confidenceBand(skill.confidence).toneClass}>
                            {confidenceBand(skill.confidence).label} · {Math.round(skill.confidence * 100)}% confidence
                          </span>
                          <meter min={0} max={1} value={skill.confidence} aria-label={`${skill.name} confidence`} />
                        </div>
                      </div>

                      <blockquote className="cm-extracted-skill__evidence">
                        <Quote size={14} aria-hidden="true" />
                        <span>{skill.evidence}</span>
                      </blockquote>
                      <span className="cm-extracted-skill__catalog-id">Catalog reference · {catalogId}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {suggestions.length > 0 && (
            <section className="cm-extracted-group cm-extracted-group--suggestion" aria-label="Additional detected skills">
              <header className="cm-extracted-group__header">
                <span className="cm-extracted-group__icon"><Compass size={17} aria-hidden="true" /></span>
                <span className="cm-extracted-group__intro">
                  <span className="cm-analysis-overline">Additional CV signals</span>
                  <h4>Other skills mentioned in your CV</h4>
                  <span>Detected in your CV text; not currently in the standard job-matching skill catalog.</span>
                </span>
                <span className="cm-extracted-group__count" aria-label={`${suggestions.length} skills`}>{suggestions.length}</span>
              </header>

              <ul className="cm-extracted-skills">
                {suggestions.map((skill) => (
                  <li className="cm-extracted-skill" key={`${skill.name}-suggestion`}>
                    <div className="cm-extracted-skill__top">
                      <span className="cm-extracted-skill__glyph"><BrainCircuit size={17} aria-hidden="true" /></span>
                      <div className="cm-extracted-skill__identity">
                        <h5>{skill.name}</h5>
                        <span className="cm-extracted-skill__tag cm-extracted-skill__tag--suggestion">
                          <Sparkles size={12} aria-hidden="true" /> Extracted suggestion
                        </span>
                      </div>
                      <div className="cm-extracted-skill__confidence">
                        <span className={confidenceBand(skill.confidence).toneClass}>
                          {confidenceBand(skill.confidence).label} · {Math.round(skill.confidence * 100)}% confidence
                        </span>
                        <meter min={0} max={1} value={skill.confidence} aria-label={`${skill.name} confidence`} />
                      </div>
                    </div>

                    <blockquote className="cm-extracted-skill__evidence">
                      <Quote size={14} aria-hidden="true" />
                      <span>{skill.evidence}</span>
                    </blockquote>
                  </li>
                ))}
              </ul>
            </section>
          )}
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
        Extracted skills are suggestions only and do not change your saved skills until you explicitly confirm and add them.
      </p>
    </section>
  );
}
