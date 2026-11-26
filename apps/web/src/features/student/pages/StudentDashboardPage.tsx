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
export function StudentDashboardPage() {
  const notifications = useStudentNotifications();
  const requested = new URLSearchParams(location.search).get("section");
  const section =
    requested === "cvs" ||
    requested === "jobs" ||
    requested === "saved-jobs" ||
    requested === "recommendations" ||
    requested === "notifications" || requested === "applications"
      ? requested
      : "profile";
  return (
    <StudentApplicationsProvider>
    <StudentWorkspaceShell section={section} notificationUnreadCount={notifications.unreadCount}>
      <StudentApplicationsStatusNotice />
      {section === "notifications" ? (<NotificationInboxPage notifications={notifications} />) : section === "cvs" ? (
        <StudentCvsPage />
      ) : section === "jobs" ? (
        <JobDiscoveryPage student />
      ) : section === "saved-jobs" ? (
        <SavedJobsPage />
      ) : section === "applications" ? (
        <StudentApplicationsPage />
      ) : section === "recommendations" ? (
        <JobRecommendationsPage />
      ) : (
        <StudentProfilePage />
      )}
    </StudentWorkspaceShell>
    </StudentApplicationsProvider>
  );
}
