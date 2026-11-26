import { StudentWorkspaceShell } from "../components/StudentWorkspaceShell";
import { StudentProfilePage } from "./StudentProfilePage";
import { StudentCvsPage } from "./StudentCvsPage";
import { JobDiscoveryPage } from "../../jobs/JobDiscoveryPage";
import { SavedJobsPage } from "../../jobs/SavedJobsPage";
import { JobRecommendationsPage } from "../../jobs/JobRecommendationsPage";
import { NotificationInboxPage } from "../notifications/NotificationInboxPage";
import { useStudentNotifications } from "../notifications/useStudentNotifications";
export function StudentDashboardPage() {
  const requested = new URLSearchParams(location.search).get("section");
  const notifications = useStudentNotifications();
  const section =
    requested === "cvs" ||
    requested === "jobs" ||
    requested === "saved-jobs" ||
    requested === "recommendations" ||
    requested === "notifications"
      ? requested
      : "profile";
  return (
    <StudentWorkspaceShell
      section={section}
      notificationUnreadCount={notifications.unreadCount}
    >
      {section === "cvs" ? (
        <StudentCvsPage />
      ) : section === "jobs" ? (
        <JobDiscoveryPage student />
      ) : section === "saved-jobs" ? (
        <SavedJobsPage />
      ) : section === "recommendations" ? (
        <JobRecommendationsPage />
      ) : section === "notifications" ? (
        <NotificationInboxPage {...notifications} />
      ) : (
        <StudentProfilePage />
      )}
    </StudentWorkspaceShell>
  );
}
