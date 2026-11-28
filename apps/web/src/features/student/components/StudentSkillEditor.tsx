import { Check, CircleHelp, LoaderCircle, Plus, RotateCcw, Search, Sparkles, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import type { SkillCatalogItem, StudentProfile } from "../api";
import { useStudentSkills } from "../skills/useStudentSkills";

type StudentSkillEditorProps = {
  profile: StudentProfile;
  onProfileChange: (profile: StudentProfile) => void;
};

const levelLabels = ["Not specified", "Beginner", "Basic", "Intermediate", "Advanced", "Expert"];

function StudentSkillEditor({ profile, onProfileChange }: StudentSkillEditorProps) {
  const skills = useStudentSkills(profile, onProfileChange);

  function renderResult(skill: SkillCatalogItem) {
    const selected = skills.isSkillSelected(skill.id);
    return (
      <li className="cm-search-result" key={skill.id}>
        <span className="cm-search-result__name">{skill.name}</span>
        <Button
          size="sm"
          variant={selected ? "ghost" : "secondary"}
          className="cm-search-result__action"
          disabled={skills.saving || selected || skills.draftSkills.length >= 100}
          aria-label={selected ? `${skill.name} already added` : `Add ${skill.name}`}
          onClick={() => skills.addSkill(skill)}
        >
          {selected ? <><Check size={15} aria-hidden="true" /> Added</> : <><Plus size={15} aria-hidden="true" /> Add</>}
        </Button>
      </li>
    );
  }

  return (
    <Card id="student-skill-editor" padding="lg" className="cm-skill-editor">
      <div className="cm-editor-heading">
        <div>
          <p className="cm-eyebrow">Make your strengths visible</p>
          <h2>Skill editor</h2>
          <p className="cm-editor-description">Choose skills from the catalog and show employers where you are strongest.</p>
        </div>
        <span className="cm-skill-count"><strong>{skills.draftSkills.length}</strong><span>/ 100</span></span>
      </div>

      <div className="cm-skill-search">
        <label htmlFor="skill-search">Search skills</label>
        <div className="cm-search-control">
          <Search className="cm-search-control__icon" size={19} aria-hidden="true" />
          <input
            className="field cm-search-input"
            id="skill-search"
            type="search"
            autoComplete="off"
            placeholder="Try React, Python or communication"
            value={skills.query}
            onChange={(event) => skills.setQuery(event.target.value)}
            disabled={skills.saving}
          />
          {skills.query && <button className="cm-search-clear" type="button" aria-label="Clear skill search" onClick={() => skills.setQuery("")}><X size={16} aria-hidden="true" /></button>}
        </div>
        <p className="cm-field-hint">Search starts as you type. Every result comes from the confirmed skill catalog.</p>
      </div>

      {(skills.searching || skills.searchError || skills.query.trim() || skills.results.length > 0) && (
        <section className="cm-search-panel" aria-label="Skill search">
          {skills.searching && <p className="cm-inline-state" role="status"><LoaderCircle className="cm-spin" size={17} aria-hidden="true" /> Searching the catalog…</p>}
          {skills.searchError && <p className="cm-inline-state cm-inline-state--error" role="alert">{skills.searchError}</p>}
          {!skills.searching && !skills.searchError && skills.query.trim() && skills.results.length === 0 && (
            <p className="cm-inline-state" role="status"><CircleHelp size={17} aria-hidden="true" /> No matches yet. Try a shorter or different keyword.</p>
          )}
          {!skills.searching && skills.results.length > 0 && <ul className="cm-search-results" aria-label="Skill search results">{skills.results.map(renderResult)}</ul>}
        </section>
      )}

      <section className="cm-draft-section" aria-labelledby="draft-skills-heading">
        <div className="cm-draft-heading">
          <div><h3 id="draft-skills-heading">Your selected skills</h3><p>Adjust proficiency or remove a skill. Changes take effect when you save.</p></div>
          {skills.dirty && <span className="cm-unsaved-badge"><span aria-hidden="true" /> Unsaved changes</span>}
        </div>
        {skills.draftSkills.length === 0 ? (
          <div className="cm-empty-draft"><span><Sparkles size={19} aria-hidden="true" /></span><div><p>No skills selected yet</p><small>Search above to add skills that reflect your experience.</small></div></div>
        ) : (
          <ul className="cm-draft-list">
            {skills.draftSkills.map((skill) => (
              <li className="cm-draft-skill" key={skill.skillId}>
                <span className="cm-draft-skill__mark" aria-hidden="true"><Check size={15} /></span>
                <span className="cm-draft-skill__name">{skill.name}</span>
                <label className="cm-level-control"><span>Proficiency</span>
                  <select
                    className="field cm-level-select"
                    aria-label={`Proficiency for ${skill.name}`}
                    value={skill.level ?? ""}
                    disabled={skills.saving}
                    onChange={(event) => skills.updateSkillLevel(skill.skillId, event.target.value === "" ? null : Number(event.target.value))}
                  >
                    <option value="">{levelLabels[0]}</option>
                    {levelLabels.slice(1).map((label, index) => <option value={index + 1} key={label}>{label}</option>)}
                  </select>
                </label>
                <Button size="sm" variant="ghost" className="cm-remove-skill" disabled={skills.saving} aria-label={`Remove ${skill.name}`} onClick={() => skills.removeSkill(skill.skillId)}><X size={16} aria-hidden="true" /><span>Remove</span></Button>
              </li>
            ))}
          </ul>
        )}
        {skills.draftSkills.length >= 100 && <p className="cm-limit-note" role="status">You’ve reached the maximum of 100 skills.</p>}
      </section>

      {skills.needsConflictReview && (
        <section className="cm-conflict-panel" role="alert" aria-labelledby="conflict-heading">
          <div className="cm-conflict-panel__icon"><CircleHelp size={19} aria-hidden="true" /></div>
          <div className="cm-conflict-panel__body">
            <h3 id="conflict-heading">Review the latest saved profile</h3>
            <p>Your unsaved skill changes are still available. Review the latest profile before deciding what to save.</p>
            {skills.error && <p className="cm-conflict-error" role="alert">{skills.error}</p>}
            <div className="cm-latest-skills"><strong>Latest confirmed skills</strong>{skills.savedSkills.length ? <ul>{skills.savedSkills.map((skill) => <li key={skill.skillId}>{skill.name}{skill.level === null ? "" : ` · ${levelLabels[skill.level]}`}</li>)}</ul> : <p>No confirmed skills are saved.</p>}</div>
            <div className="cm-conflict-actions">
              <Button size="sm" variant="secondary" onClick={() => void skills.loadLatestAfterConflict()}><RotateCcw size={15} aria-hidden="true" /> Review latest profile</Button>
              {skills.latestProfileLoaded && <Button size="sm" aria-label="Continue with my draft" onClick={skills.continueWithDraft}>Continue editing</Button>}
              <Button size="sm" variant="ghost" onClick={skills.resetDraft}>Discard draft</Button>
            </div>
          </div>
        </section>
      )}

      {skills.error && !skills.needsConflictReview && <p className="cm-form-alert" role="alert">{skills.error}</p>}
      {skills.notice && <p className="cm-save-notice" role="status"><Check size={16} aria-hidden="true" /> {skills.notice}</p>}

      <div className="cm-editor-actions">
        <Button className="cm-save-button" disabled={!skills.dirty || skills.saving || skills.needsConflictReview} onClick={() => void skills.saveSkills()}>{skills.saving && <LoaderCircle className="cm-spin" size={16} aria-hidden="true" />}{skills.saving ? "Saving skills…" : "Save skills"}</Button>
        <Button variant="secondary" aria-label="Cancel changes" disabled={!skills.dirty || skills.saving} onClick={skills.resetDraft}>Cancel</Button>
        {!skills.dirty && !skills.saving && !skills.needsConflictReview && <span className="cm-save-hint">Your saved skills are up to date.</span>}
      </div>
    </Card>
  );
}

export { StudentSkillEditor };
