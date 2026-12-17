import { StudentProfileImage } from "./StudentProfileMedia";
import { useUiCopy } from "../../../shared/i18n/uiCopy";
import {
  ArrowUpRight,
  Briefcase,
  CalendarBlank,
  GraduationCap,
  Lightning,
  MapPin,
  PencilSimple,
  RocketLaunch,
  Sparkle,
} from "@phosphor-icons/react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { useI18n } from "../../../shared/i18n";
import type { StudentProfile } from "../api";

type StudentProfileSummaryProps = {
  profile: StudentProfile | null;
  onEditProfile: () => void;
  onEditSkills: () => void;
};

function StudentProfileSummary({
  profile,
  onEditProfile,
  onEditSkills,
}: StudentProfileSummaryProps) {
  const ui = useUiCopy();
  const { tx } = useI18n();
  const confirmedSkills = profile?.skills ?? [];
  const displayName =
    profile?.fullName?.trim() ||
    tx("Your professional profile", "Hồ sơ nghề nghiệp của bạn");
  const initials =
    profile?.fullName
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "CM";

  const levelNames = [
    "",
    tx("Beginner", "Mới bắt đầu"),
    tx("Basic", "Cơ bản"),
    tx("Intermediate", "Khá"),
    tx("Advanced", "Thành thạo"),
    tx("Expert", "Chuyên gia"),
  ];

  const sections = profile
    ? [
        {
          label: tx("Education", "Học vấn"),
          value: profile.education.length,
          icon: GraduationCap,
          tone: "sky",
        },
        {
          label: tx("Experience", "Kinh nghiệm"),
          value: profile.experience.length,
          icon: Briefcase,
          tone: "emerald",
        },
        {
          label: tx("Projects", "Dự án"),
          value: profile.projects.length,
          icon: RocketLaunch,
          tone: "violet",
        },
        {
          label: tx("Skills", "Kỹ năng"),
          value: confirmedSkills.length,
          icon: Lightning,
          tone: "amber",
        },
      ]
    : [];

  return (
    <Card as="article" padding="none" className="cm-profile-hero overflow-hidden">
      <div className="cm-profile-hero__banner"><StudentProfileImage url={profile?.coverUrl} alt={tx("Profile cover", "Ảnh bìa")} /></div>

      <div className="cm-profile-hero__inner">
        <div className="cm-profile-hero__top">
          <div className="cm-profile-identity">
            <div className="cm-profile-avatar">
              <StudentProfileImage url={profile?.avatarUrl} alt={tx("Profile photo", "Ảnh đại diện")}>{initials}</StudentProfileImage>
            </div>
            <div className="min-w-0">
              <p className="cm-eyebrow">
                {tx("Career profile", "Hồ sơ nghề nghiệp")}
              </p>
              <h2 className="cm-profile-name">{displayName}</h2>
              {profile?.headline && (
                <p className="cm-profile-headline">{profile.headline}</p>
              )}
              {profile?.location && (
                <p className="cm-profile-location">
                  <MapPin
                    size={15}
                    weight="duotone"
                    className="text-[var(--cm-accent)]"
                    aria-hidden="true"
                  />
                  <span>{profile.location}</span>
                </p>
              )}
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="cm-profile-edit"
            onClick={onEditProfile}
            icon={<PencilSimple size={15} weight="duotone" aria-hidden="true" />}
          >
            {tx("Edit profile", "Sửa hồ sơ")}
          </Button>
        </div>

        {profile ? (
          <>
            <div
              className="cm-profile-metrics"
              aria-label={tx("Saved profile sections", "Tổng quan hồ sơ")}
            >
              {sections.map(({ label, value, icon: Icon, tone }) => (
                <div
                  className={`cm-profile-metric cm-profile-metric--${tone}`}
                  key={label}
                >
                  <span
                    className={`cm-profile-metric__icon cm-icon-badge cm-icon-badge--${tone}`}
                  >
                    <Icon size={18} weight="duotone" aria-hidden="true" />
                  </span>
                  <div className="cm-profile-metric__text">
                    <span className="cm-profile-metric__value">{value}</span>
                    <span className="cm-profile-metric__label">{ui(label)}</span>
                  </div>
                </div>
              ))}
              {profile.graduationYear !== null && (
                <div className="cm-profile-metric cm-profile-metric--teal">
                  <span className="cm-profile-metric__icon cm-icon-badge cm-icon-badge--teal">
                    <CalendarBlank
                      size={18}
                      weight="duotone"
                      aria-hidden="true"
                    />
                  </span>
                  <div className="cm-profile-metric__text">
                    <span className="cm-profile-metric__value">
                      {profile.graduationYear}
                    </span>
                    <span className="cm-profile-metric__label">
                      {tx("Graduation", "Tốt nghiệp")}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="cm-profile-summary-grid">
              <section className="cm-summary-block">
                <div className="cm-summary-block__heading">
                  <h3>{tx("About", "Giới thiệu")}</h3>
                </div>
                {profile.biography ? (
                  <p className="cm-readable-copy">{profile.biography}</p>
                ) : (
                  <p className="cm-empty-copy">
                    {tx(
                      "Add a short introduction to help employers get to know you.",
                      "Thêm đoạn giới thiệu ngắn để nhà tuyển dụng hiểu rõ hơn về bạn.",
                    )}
                  </p>
                )}
              </section>
              {profile.careerGoal && (
                <section className="cm-goal-block">
                  <span className="cm-goal-block__icon cm-icon-badge cm-icon-badge--violet">
                    <Sparkle size={18} weight="duotone" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="cm-eyebrow cm-eyebrow--violet">
                      {tx("Career direction", "Định hướng nghề nghiệp")}
                    </p>
                    <p className="cm-readable-copy">{profile.careerGoal}</p>
                  </div>
                </section>
              )}
            </div>

            <div className="cm-profile-details">
              {profile.education.length > 0 && (
                <section className="cm-detail-section cm-detail-section--sky">
                  <h3>
                    <span className="cm-icon-badge cm-icon-badge--sky size-7">
                      <GraduationCap
                        size={15}
                        weight="duotone"
                        aria-hidden="true"
                      />
                    </span>
                    {tx("Education", "Học vấn")}
                  </h3>
                  <ul className="cm-timeline-list">
                    {profile.education.map((item, index) => (
                      <li
                        className="cm-timeline-item"
                        key={`${item.institution}-${item.startDate}-${index}`}
                      >
                        <p className="cm-detail-title">
                          {item.qualification} <span>{tx("at", "tại")}</span>{" "}
                          {item.institution}
                        </p>
                        {(item.fieldOfStudy ||
                          item.startDate ||
                          item.endDate) && (
                          <p className="cm-detail-meta">
                            {[
                              item.fieldOfStudy,
                              item.startDate,
                              item.endDate ?? tx("Present", "Hiện tại"),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                        {item.description && (
                          <p className="cm-detail-copy">{item.description}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {profile.experience.length > 0 && (
                <section className="cm-detail-section cm-detail-section--emerald">
                  <h3>
                    <span className="cm-icon-badge cm-icon-badge--emerald size-7">
                      <Briefcase
                        size={15}
                        weight="duotone"
                        aria-hidden="true"
                      />
                    </span>
                    {tx("Experience", "Kinh nghiệm")}
                  </h3>
                  <ul className="cm-timeline-list">
                    {profile.experience.map((item, index) => (
                      <li
                        className="cm-timeline-item"
                        key={`${item.employer}-${item.startDate}-${index}`}
                      >
                        <p className="cm-detail-title">
                          {item.title} <span>{tx("at", "tại")}</span>{" "}
                          {item.employer}
                        </p>
                        <p className="cm-detail-meta">
                          {[
                            item.startDate,
                            item.endDate ?? tx("Present", "Hiện tại"),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        {item.description && (
                          <p className="cm-detail-copy">{item.description}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {profile.projects.length > 0 && (
                <section className="cm-detail-section cm-detail-section--violet">
                  <h3>
                    <span className="cm-icon-badge cm-icon-badge--violet size-7">
                      <RocketLaunch
                        size={15}
                        weight="duotone"
                        aria-hidden="true"
                      />
                    </span>
                    {tx("Projects", "Dự án")}
                  </h3>
                  <ul className="cm-timeline-list">
                    {profile.projects.map((item, index) => (
                      <li
                        className="cm-timeline-item"
                        key={`${item.name}-${index}`}
                      >
                        <p className="cm-detail-title">{item.name}</p>
                        <p className="cm-detail-copy">{item.description}</p>
                        {item.url && (
                          <a
                            className="cm-project-link"
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {tx("View project", "Xem dự án")}
                            <ArrowUpRight
                              size={14}
                              weight="bold"
                              aria-hidden="true"
                            />
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <section
              className="cm-confirmed-skills"
              aria-label={tx("Confirmed skills", "Kỹ năng đã xác nhận")}
            >
              <div className="cm-confirmed-skills__heading">
                <div>
                  <p className="cm-eyebrow">
                    {tx("Your expertise", "Năng lực chuyên môn")}
                  </p>
                  <h3 id="confirmed-skills-heading">
                    {tx("Confirmed skills", "Kỹ năng đã xác nhận")}{" "}
                    <span>{confirmedSkills.length}</span>
                  </h3>
                </div>
                <Button
                  size="sm"
                  variant="soft"
                  onClick={onEditSkills}
                >
                  {tx("Manage skills", "Quản lý kỹ năng")}
                  <ArrowUpRight size={15} weight="bold" aria-hidden="true" />
                </Button>
              </div>
              {confirmedSkills.length ? (
                <ul className="cm-skill-chips">
                  {confirmedSkills.map((skill) => (
                    <li className="cm-skill-chip" key={skill.skillId}>
                      <span className="cm-skill-chip__name">
                        {skill.name}
                        {skill.level !== null && (
                          <span className="cm-skill-chip__level">
                            Lv {skill.level} · {levelNames[skill.level]}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="cm-empty-skills">
                  <p>
                    {tx(
                      "No skills added yet. Build a clear picture of your strengths.",
                      "Chưa có kỹ năng nào. Hãy thêm kỹ năng để thể hiện rõ thế mạnh của bạn.",
                    )}
                  </p>
                  <Button size="sm" variant="soft" onClick={onEditSkills}>
                    {tx("Add your first skill", "Thêm kỹ năng đầu tiên")}
                  </Button>
                </div>
              )}
              <p className="cm-skill-note">
                {tx(
                  "Only skills you have confirmed are shown here. CV suggestions stay separate until you add them.",
                  "Chỉ các kỹ năng bạn xác nhận mới hiển thị tại đây. Gợi ý từ CV sẽ tách riêng cho tới khi bạn chọn thêm.",
                )}
              </p>
            </section>
          </>
        ) : (
          <div className="cm-profile-onboarding">
            <span className="cm-profile-onboarding__icon cm-icon-badge cm-icon-badge--violet">
              <Sparkle size={22} weight="duotone" aria-hidden="true" />
            </span>
            <div>
              <h3>
                {tx(
                  "Start shaping your career story",
                  "Bắt đầu xây dựng hồ sơ sự nghiệp",
                )}
              </h3>
              <p>
                {tx(
                  "Your profile is ready to build. Add a few details to help employers understand what you bring.",
                  "Hồ sơ của bạn đã sẵn sàng. Hãy điền thông tin cơ bản để nhà tuyển dụng hiểu rõ năng lực của bạn.",
                )}
              </p>
            </div>
            <Button onClick={onEditProfile}>
              {tx("Complete your profile", "Hoàn thiện hồ sơ")}
              <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}

export { StudentProfileSummary };
