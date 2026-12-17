import { useCallback, useEffect, useState } from "react";
import { useI18n, type TranslationKey } from "../../../shared/i18n";
import { StudentWorkspaceShell } from "../components/StudentWorkspaceShell";
import { StudentProfilePage } from "./StudentProfilePage";
import { StudentCvsPage } from "./StudentCvsPage";
import { JobDiscoveryPage } from "../../jobs/JobDiscoveryPage";
import { SavedJobsPage } from "../../jobs/SavedJobsPage";
import { JobRecommendationsPage } from "../../jobs/JobRecommendationsPage";
import { JobComparisonPage } from "../../jobs/JobComparisonPage";
import { StartupHubPage } from "../../startup/StartupHubPage";
import { JobCompareProvider } from "../../jobs/JobCompareContext";
import { JobCompareTray } from "../../jobs/JobCompareTray";
import { StudentApplicationsProvider } from "../applications/StudentApplicationsProvider";
import { StudentApplicationsPage } from "../applications/StudentApplicationsPage";
import { StudentApplicationsStatusNotice } from "../applications/StudentApplicationsStatusNotice";
import { NotificationInboxPage } from "../notifications/NotificationInboxPage";
import { useStudentNotifications } from "../notifications/useStudentNotifications";

type StudentSection =
  | "profile"
  | "cvs"
  | "jobs"
  | "saved-jobs"
  | "compare"
  | "startup-hub"
  | "recommendations"
  | "applications"
  | "notifications";

const sectionTitleKeys: Record<StudentSection, TranslationKey> = {
  profile: "student.title.profile",
  cvs: "student.title.cvs",
  jobs: "student.title.jobs",
  "saved-jobs": "student.title.savedJobs",
  compare: "student.title.compare",
  "startup-hub": "student.title.startupHub",
  recommendations: "student.title.recommendations",
  applications: "student.title.applications",
  notifications: "student.title.notifications",
};

function readSectionFromUrl(): StudentSection {
  const requested = new URLSearchParams(window.location.search).get("section");
  if (
    requested === "cvs" ||
    requested === "jobs" ||
    requested === "saved-jobs" ||
    requested === "compare" ||
    requested === "startup-hub" ||
    requested === "recommendations" ||
    requested === "notifications" ||
    requested === "applications"
  ) {
    return requested;
  }
  return "profile";
}

export function StudentDashboardPage() {
  const { t } = useI18n();
  const notifications = useStudentNotifications();
  const [urlKey, setUrlKey] = useState(() => window.location.search);
  const section = readSectionFromUrl();

  useEffect(() => {
    document.title = t(sectionTitleKeys[section]);
  }, [section, t]);

  useEffect(() => {
    const onPopState = () => setUrlKey(window.location.search);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = useCallback((href: string) => {
    const nextUrl = new URL(href, window.location.origin);
    if (nextUrl.pathname !== window.location.pathname) {
      window.location.assign(nextUrl.toString());
      return;
    }
    if (nextUrl.search !== window.location.search) {
      window.history.pushState(null, "", `${nextUrl.pathname}${nextUrl.search}`);
      setUrlKey(nextUrl.search);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  return (
    <StudentApplicationsProvider>
      <JobCompareProvider>
        <StudentWorkspaceShell
          section={section}
          notifications={notifications}
          onNavigate={navigate}
        >
          <StudentApplicationsStatusNotice />
          {section === "notifications" ? (
            <NotificationInboxPage {...notifications} onNavigate={navigate} />
          ) : section === "cvs" ? (
            <StudentCvsPage key={urlKey} onNavigate={navigate} />
          ) : section === "jobs" ? (
            <JobDiscoveryPage student />
          ) : section === "saved-jobs" ? (
            <SavedJobsPage />
          ) : section === "compare" ? (
            <JobComparisonPage onNavigate={navigate} />
          ) : section === "startup-hub" ? (
            <StartupHubPage />
          ) : section === "applications" ? (
            <StudentApplicationsPage />
          ) : section === "recommendations" ? (
            <JobRecommendationsPage onNavigate={navigate} />
          ) : (
            <StudentProfilePage onNavigate={navigate} />
          )}
        </StudentWorkspaceShell>
        <JobCompareTray
          hidden={section === "compare"}
          onCompare={() => navigate("/student?section=compare")}
        />
      </JobCompareProvider>
    </StudentApplicationsProvider>
  );
}
