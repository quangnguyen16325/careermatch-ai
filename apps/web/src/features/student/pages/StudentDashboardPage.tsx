import { useCallback, useEffect, useState } from "react";
import { StudentWorkspaceShell } from "../components/StudentWorkspaceShell";
import { StudentProfilePage } from "./StudentProfilePage";
import { StudentCvsPage } from "./StudentCvsPage";
import { JobDiscoveryPage } from "../../jobs/JobDiscoveryPage";
import { SavedJobsPage } from "../../jobs/SavedJobsPage";
import { JobRecommendationsPage } from "../../jobs/JobRecommendationsPage";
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
  | "recommendations"
  | "applications"
  | "notifications";

const sectionTitles: Record<StudentSection, string> = {
  profile: "My Profile | CareerMatch AI",
  cvs: "My CVs & AI Review | CareerMatch AI",
  jobs: "Find Jobs | CareerMatch AI",
  "saved-jobs": "Saved Jobs | CareerMatch AI",
  recommendations: "AI Job Matches | CareerMatch AI",
  applications: "My Applications | CareerMatch AI",
  notifications: "Notifications | CareerMatch AI",
};

function readSectionFromUrl(): StudentSection {
  const requested = new URLSearchParams(window.location.search).get("section");
  if (
    requested === "cvs" ||
    requested === "jobs" ||
    requested === "saved-jobs" ||
    requested === "recommendations" ||
    requested === "notifications" ||
    requested === "applications"
  ) {
    return requested;
  }
  return "profile";
}

export function StudentDashboardPage() {
  const notifications = useStudentNotifications();
  const [urlKey, setUrlKey] = useState(() => window.location.search);
  const section = readSectionFromUrl();

  useEffect(() => {
    document.title = sectionTitles[section];
  }, [section]);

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
        ) : section === "applications" ? (
          <StudentApplicationsPage />
        ) : section === "recommendations" ? (
          <JobRecommendationsPage onNavigate={navigate} />
        ) : (
          <StudentProfilePage onNavigate={navigate} />
        )}
      </StudentWorkspaceShell>
    </StudentApplicationsProvider>
  );
}
