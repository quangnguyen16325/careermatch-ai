import { useUiCopy } from "../../../shared/i18n/uiCopy";
import {
  ArrowCounterClockwise,
  Check,
  CircleNotch,
  MagnifyingGlass,
  Plus,
  Question,
  Sparkle,
  X,
} from "@phosphor-icons/react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { useI18n } from "../../../shared/i18n";
import type { SkillCatalogItem, StudentProfile } from "../api";
import { useStudentSkills } from "../skills/useStudentSkills";

type StudentSkillEditorProps = {
  profile: StudentProfile;
  onProfileChange: (profile: StudentProfile) => void;
};

function StudentSkillEditor({
  profile,
  onProfileChange,
}: StudentSkillEditorProps) {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const skills = useStudentSkills(profile, onProfileChange);

  const levelLabels = [
    tx("Not specified", "Chưa chọn"),
    tx("Beginner", "Mới bắt đầu"),
    tx("Basic", "Cơ bản"),
    tx("Intermediate", "Khá"),
    tx("Advanced", "Thành thạo"),
    tx("Expert", "Chuyên gia"),
  ];

  function renderResult(skill: SkillCatalogItem) {
    const selected = skills.isSkillSelected(skill.id);
    return (
      <li className="cm-search-result" key={skill.id}>
        <span className="cm-search-result__name">{skill.name}</span>
        <Button
          size="sm"
          variant={selected ? "ghost" : "soft"}
          className="cm-search-result__action"
          disabled={skills.saving || selected || skills.draftSkills.length >= 100}
          aria-label={
            selected ? ui("{0} already added", skill.name) : ui("Add {0}", skill.name)
          }
          onClick={() => skills.addSkill(skill)}
        >
          {selected ? (
            <>
              <Check size={15} weight="bold" aria-hidden="true" />{" "}
              {tx("Added", "Đã thêm")}
            </>
          ) : (
            <>
              <Plus size={15} weight="bold" aria-hidden="true" />{" "}
              {tx("Add", "Thêm")}
            </>
          )}
        </Button>
      </li>
    );
  }

  return (
    <Card id="student-skill-editor" padding="lg" className="cm-skill-editor">
      <div className="cm-editor-heading">
        <div>
          <p className="cm-eyebrow">
            {tx("Make your strengths visible", "Thể hiện thế mạnh của bạn")}
          </p>
          <h2>{tx("Skill editor", "Quản lý kỹ năng")}</h2>
          <p className="cm-editor-description">
            {tx(
              "Choose skills from the catalog and show employers where you are strongest.",
              "Chọn kỹ năng từ danh mục chuẩn hóa và cập nhật mức độ thành thạo của bạn.",
            )}
          </p>
        </div>
        <span className="cm-skill-count">
          <strong>{skills.draftSkills.length}</strong>
          <span>/ 100</span>
        </span>
      </div>

      <div className="cm-skill-search">
        <label htmlFor="skill-search">
          {tx("Search skills", "Tìm kiếm kỹ năng")}
        </label>
        <div className="cm-search-control">
          <MagnifyingGlass
            className="cm-search-control__icon"
            size={18}
            weight="bold"
            aria-hidden="true"
          />
          <input
            className="field cm-search-input"
            id="skill-search"
            type="search"
            autoComplete="off"
            placeholder={tx(
              "Try React, Python or communication",
              "Thử tìm React, Python hoặc giao tiếp…",
            )}
            value={skills.query}
            onChange={(event) => skills.setQuery(event.target.value)}
            disabled={skills.saving}
          />
          {skills.query && (
            <button
              className="cm-search-clear"
              type="button"
              aria-label={tx("Clear skill search", "Xóa tìm kiếm kỹ năng")}
              onClick={() => skills.setQuery("")}
            >
              <X size={16} weight="bold" aria-hidden="true" />
            </button>
          )}
        </div>
        <p className="cm-field-hint">
          {tx(
            "Search starts as you type. Every result comes from the confirmed skill catalog.",
            "Kết quả hiển thị ngay khi bạn gõ từ danh mục kỹ năng chuẩn của hệ thống.",
          )}
        </p>
      </div>

      {(skills.searching ||
        skills.searchError ||
        skills.query.trim() ||
        skills.results.length > 0) && (
        <section
          className="cm-search-panel"
          aria-label={tx("Skill search", "Tìm kiếm kỹ năng")}
        >
          {skills.searching && (
            <p className="cm-inline-state" role="status">
              <CircleNotch
                className="cm-spin"
                size={17}
                weight="bold"
                aria-hidden="true"
              />{" "}
              {tx("Searching the catalog…", "Đang tìm trong danh mục…")}
            </p>
          )}
          {skills.searchError && (
            <p className="cm-inline-state cm-inline-state--error" role="alert">
              {skills.searchError}
            </p>
          )}
          {!skills.searching &&
            !skills.searchError &&
            skills.query.trim() &&
            skills.results.length === 0 && (
              <p className="cm-inline-state" role="status">
                <Question size={17} weight="duotone" aria-hidden="true" />{" "}
                {tx(
                  "No matches yet. Try a shorter or different keyword.",
                  "Không tìm thấy kỹ năng khớp. Hãy thử từ khóa ngắn hoặc khác hơn.",
                )}
              </p>
            )}
          {!skills.searching && skills.results.length > 0 && (
            <ul
              className="cm-search-results"
              aria-label={tx("Skill search results", "Kết quả tìm kiếm kỹ năng")}
            >
              {skills.results.map(renderResult)}
            </ul>
          )}
        </section>
      )}

      <section
        className="cm-draft-section"
        aria-labelledby="draft-skills-heading"
      >
        <div className="cm-draft-heading">
          <div>
            <h3 id="draft-skills-heading">
              {tx("Your selected skills", "Kỹ năng bạn đã chọn")}
            </h3>
            <p>
              {tx(
                "Adjust proficiency or remove a skill. Changes take effect when you save.",
                "Điều chỉnh mức độ thành thạo hoặc gỡ kỹ năng. Thay đổi có hiệu lực khi bạn lưu.",
              )}
            </p>
          </div>
          {skills.dirty && (
            <span className="cm-unsaved-badge">
              <span aria-hidden="true" />{" "}
              {tx("Unsaved changes", "Chưa lưu")}
            </span>
          )}
        </div>

        {skills.draftSkills.length === 0 ? (
          <div className="cm-empty-draft">
            <span>
              <Sparkle size={19} weight="duotone" aria-hidden="true" />
            </span>
            <div>
              <p>{tx("No skills selected yet", "Chưa chọn kỹ năng nào")}</p>
              <small>
                {tx(
                  "Search above to add skills that reflect your experience.",
                  "Tìm kiếm phía trên để thêm các kỹ năng thể hiện kinh nghiệm của bạn.",
                )}
              </small>
            </div>
          </div>
        ) : (
          <ul className="cm-draft-list">
            {skills.draftSkills.map((skill) => (
              <li className="cm-draft-skill" key={skill.skillId}>
                <span className="cm-draft-skill__mark" aria-hidden="true">
                  <Check size={14} weight="bold" />
                </span>
                <span className="cm-draft-skill__name">{skill.name}</span>
                <label className="cm-level-control">
                  <span>{tx("Proficiency", "Mức độ")}</span>
                  <select
                    className="field cm-level-select"
                    aria-label={ui("Proficiency for {0}", skill.name)}
                    value={skill.level ?? ""}
                    disabled={skills.saving}
                    onChange={(event) =>
                      skills.updateSkillLevel(
                        skill.skillId,
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                      )
                    }
                  >
                    <option value="">{levelLabels[0]}</option>
                    {levelLabels.slice(1).map((label, index) => (
                      <option value={index + 1} key={index + 1}>
                        {ui(label)}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  size="sm"
                  variant="ghost"
                  className="cm-remove-skill"
                  disabled={skills.saving}
                  aria-label={ui("Remove {0}", skill.name)}
                  onClick={() => skills.removeSkill(skill.skillId)}
                >
                  <X size={15} weight="bold" aria-hidden="true" />
                  <span>{tx("Remove", "Gỡ")}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}

        {skills.draftSkills.length >= 100 && (
          <p className="cm-limit-note" role="status">
            {tx(
              "You’ve reached the maximum of 100 skills.",
              "Bạn đã đạt giới hạn tối đa 100 kỹ năng.",
            )}
          </p>
        )}
      </section>

      {skills.needsConflictReview && (
        <section
          className="cm-conflict-panel"
          role="alert"
          aria-labelledby="conflict-heading"
        >
          <div className="cm-conflict-panel__icon">
            <Question size={19} weight="duotone" aria-hidden="true" />
          </div>
          <div className="cm-conflict-panel__body">
            <h3 id="conflict-heading">
              {tx(
                "Review the latest saved profile",
                "Kiểm tra phiên bản hồ sơ mới nhất",
              )}
            </h3>
            <p>
              {tx(
                "Your unsaved skill changes are still available. Review the latest profile before deciding what to save.",
                "Các thay đổi kỹ năng chưa lưu vẫn được giữ nguyên. Hãy xem bản hồ sơ mới nhất trước khi quyết định lưu.",
              )}
            </p>
            {skills.error && (
              <p className="cm-conflict-error" role="alert">
                {skills.error}
              </p>
            )}
            <div className="cm-latest-skills">
              <strong>
                {tx("Latest confirmed skills", "Kỹ năng đã xác nhận mới nhất")}
              </strong>
              {skills.savedSkills.length ? (
                <ul>
                  {skills.savedSkills.map((skill) => (
                    <li key={skill.skillId}>
                      {skill.name}
                      {skill.level === null
                        ? ""
                        : ` · ${levelLabels[skill.level]}`}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>
                  {tx(
                    "No confirmed skills are saved.",
                    "Chưa có kỹ năng nào được lưu.",
                  )}
                </p>
              )}
            </div>
            <div className="cm-conflict-actions">
              <Button
                size="sm"
                variant="secondary"
                icon={
                  <ArrowCounterClockwise
                    size={15}
                    weight="bold"
                    aria-hidden="true"
                  />
                }
                onClick={() => void skills.loadLatestAfterConflict()}
              >
                {tx("Review latest profile", "Xem hồ sơ mới nhất")}
              </Button>
              {skills.latestProfileLoaded && (
                <Button
                  size="sm"
                  aria-label={ui("Continue with my draft")}
                  onClick={skills.continueWithDraft}
                >
                  {tx("Continue editing", "Tiếp tục chỉnh sửa")}
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={skills.resetDraft}>
                {tx("Discard draft", "Hủy bản nháp")}
              </Button>
            </div>
          </div>
        </section>
      )}

      {skills.error && !skills.needsConflictReview && (
        <p className="cm-form-alert" role="alert">
          {skills.error}
        </p>
      )}
      {skills.notice && (
        <p className="cm-save-notice" role="status">
          <Check size={16} weight="bold" aria-hidden="true" /> {skills.notice}
        </p>
      )}

      <div className="cm-editor-actions">
        <Button
          className="cm-save-button"
          loading={skills.saving}
          disabled={
            !skills.dirty || skills.saving || skills.needsConflictReview
          }
          onClick={() => void skills.saveSkills()}
        >
          {skills.saving
            ? tx("Saving skills…", "Đang lưu kỹ năng…")
            : tx("Save skills", "Lưu kỹ năng")}
        </Button>
        <Button
          variant="secondary"
          aria-label={ui("Cancel changes")}
          disabled={!skills.dirty || skills.saving}
          onClick={skills.resetDraft}
        >
          {tx("Cancel", "Hủy")}
        </Button>
        {!skills.dirty && !skills.saving && !skills.needsConflictReview && (
          <span className="cm-save-hint">
            {tx(
              "Your saved skills are up to date.",
              "Danh sách kỹ năng của bạn đã được cập nhật mới nhất.",
            )}
          </span>
        )}
      </div>
    </Card>
  );
}

export { StudentSkillEditor };
