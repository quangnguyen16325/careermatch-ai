import { ArrowUpRight, BriefcaseBusiness, GraduationCap, MapPin, Pencil, Sparkles } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import type { StudentProfile } from "../api";

type StudentProfileSummaryProps = {
  profile: StudentProfile | null;
  onEditProfile: () => void;
  onEditSkills: () => void;
};

function StudentProfileSummary({ profile, onEditProfile, onEditSkills }: StudentProfileSummaryProps) {
  const confirmedSkills = profile?.skills ?? [];
  const displayName = profile?.fullName?.trim() || "Your professional profile";
  const initials = profile?.fullName?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "CM";
  const sections = profile ? [
    { label: "Education", value: profile.education.length, icon: GraduationCap },
    { label: "Experience", value: profile.experience.length, icon: BriefcaseBusiness },
    { label: "Projects", value: profile.projects.length, icon: Sparkles },
    { label: "Skills", value: confirmedSkills.length, icon: Sparkles },
  ] : [];

  return (
    <Card as="article" padding="lg" className="cm-profile-hero">
      <h2 className="cm-profile-summary-title">Profile summary</h2>
      <div className="cm-profile-hero__top">
        <div className="cm-profile-identity">
          <div className="cm-profile-avatar" aria-hidden="true">{initials}</div>
          <div className="min-w-0">
            <p className="cm-eyebrow">Career profile</p>
            <h2 className="cm-profile-name">{displayName}</h2>
            {profile?.headline && <p className="cm-profile-headline">{profile.headline}</p>}
            {profile?.location && <p className="cm-profile-location"><MapPin size={15} aria-hidden="true" />{profile.location}</p>}
          </div>
        </div>
        <Button size="sm" variant="secondary" className="cm-profile-edit" onClick={onEditProfile}>
          <Pencil size={15} aria-hidden="true" /> Edit profile
        </Button>
      </div>

      {profile ? (
        <>
          <div className="cm-profile-metrics" aria-label="Saved profile sections">
            {sections.map(({ label, value, icon: Icon }) => (
              <div className="cm-profile-metric" key={label}>
                <span className="cm-profile-metric__icon"><Icon size={16} aria-hidden="true" /></span>
                <span className="cm-profile-metric__value">{value}</span>
                <span className="cm-profile-metric__label">{label}</span>
              </div>
            ))}
            {profile.graduationYear !== null && (
              <div className="cm-profile-metric cm-profile-metric--year">
                <span className="cm-profile-metric__value">{profile.graduationYear}</span>
                <span className="cm-profile-metric__label">Graduation</span>
              </div>
            )}
          </div>

          <div className="cm-profile-summary-grid">
            <section className="cm-summary-block">
              <div className="cm-summary-block__heading"><h3>About</h3></div>
              {profile.biography ? <p className="cm-readable-copy">{profile.biography}</p> : <p className="cm-empty-copy">Add a short introduction to help employers get to know you.</p>}
            </section>
            {profile.careerGoal && (
              <section className="cm-goal-block">
                <span className="cm-goal-block__icon"><Sparkles size={17} aria-hidden="true" /></span>
                <div><p className="cm-eyebrow">Career direction</p><p className="cm-readable-copy">{profile.careerGoal}</p></div>
              </section>
            )}
          </div>

          <div className="cm-profile-details">
            {profile.education.length > 0 && (
              <section className="cm-detail-section">
                <h3><GraduationCap size={17} aria-hidden="true" /> Education</h3>
                <ul className="cm-timeline-list">
                  {profile.education.map((item, index) => (
                    <li className="cm-timeline-item" key={`${item.institution}-${item.startDate}-${index}`}>
                      <p className="cm-detail-title">{item.qualification} <span>at</span> {item.institution}</p>
                      {(item.fieldOfStudy || item.startDate || item.endDate) && <p className="cm-detail-meta">{[item.fieldOfStudy, item.startDate, item.endDate ?? "Present"].filter(Boolean).join(" · ")}</p>}
                      {item.description && <p className="cm-detail-copy">{item.description}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {profile.experience.length > 0 && (
              <section className="cm-detail-section">
                <h3><BriefcaseBusiness size={17} aria-hidden="true" /> Experience</h3>
                <ul className="cm-timeline-list">
                  {profile.experience.map((item, index) => (
                    <li className="cm-timeline-item" key={`${item.employer}-${item.startDate}-${index}`}>
                      <p className="cm-detail-title">{item.title} <span>at</span> {item.employer}</p>
                      <p className="cm-detail-meta">{[item.startDate, item.endDate ?? "Present"].filter(Boolean).join(" · ")}</p>
                      {item.description && <p className="cm-detail-copy">{item.description}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {profile.projects.length > 0 && (
              <section className="cm-detail-section">
                <h3><Sparkles size={17} aria-hidden="true" /> Projects</h3>
                <ul className="cm-timeline-list">
                  {profile.projects.map((item, index) => (
                    <li className="cm-timeline-item" key={`${item.name}-${index}`}>
                      <p className="cm-detail-title">{item.name}</p><p className="cm-detail-copy">{item.description}</p>
                      {item.url && <a className="cm-project-link" href={item.url} target="_blank" rel="noreferrer">View project <ArrowUpRight size={14} aria-hidden="true" /></a>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <section className="cm-confirmed-skills" aria-label="Confirmed skills">
            <div className="cm-confirmed-skills__heading">
              <div><p className="cm-eyebrow">Your expertise</p><h3 id="confirmed-skills-heading">Confirmed skills <span>{confirmedSkills.length}</span></h3></div>
              <Button size="sm" variant="ghost" className="cm-text-action" onClick={onEditSkills}>Manage skills <ArrowUpRight size={15} aria-hidden="true" /></Button>
            </div>
            {confirmedSkills.length ? (
              <ul className="cm-skill-chips">
                {confirmedSkills.map((skill) => <li className="cm-skill-chip" key={skill.skillId}><span className="cm-skill-chip__name">{skill.name}{skill.level !== null && <span className="cm-skill-chip__level">Level {skill.level} · {["", "Beginner", "Basic", "Intermediate", "Advanced", "Expert"][skill.level]}</span>}</span></li>)}
              </ul>
            ) : (
              <div className="cm-empty-skills"><p>No skills added yet. Build a clear picture of your strengths.</p><Button size="sm" variant="secondary" onClick={onEditSkills}>Add your first skill</Button></div>
            )}
            <p className="cm-skill-note">Only skills you have confirmed are shown here. CV suggestions stay separate until you add them.</p>
          </section>
        </>
      ) : (
        <div className="cm-profile-onboarding">
          <span className="cm-profile-onboarding__icon"><Sparkles size={20} aria-hidden="true" /></span>
          <div><h3>Start shaping your career story</h3><p>Your profile is ready to build. Add a few details to help employers understand what you bring.</p></div>
          <Button onClick={onEditProfile}>Complete your profile <ArrowUpRight size={16} aria-hidden="true" /></Button>
        </div>
      )}
    </Card>
  );
}

export { StudentProfileSummary };
