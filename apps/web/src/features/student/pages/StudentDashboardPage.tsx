import { StudentWorkspaceShell } from "../components/StudentWorkspaceShell";
import { StudentProfilePage } from "./StudentProfilePage";
import { StudentCvsPage } from "./StudentCvsPage";
import { JobDiscoveryPage } from "../../jobs/JobDiscoveryPage";
import { SavedJobsPage } from "../../jobs/SavedJobsPage";
import { JobRecommendationsPage } from "../../jobs/JobRecommendationsPage";
import { StudentApplicationsProvider } from "../applications/StudentApplicationsProvider";
import { StudentApplicationsPage } from "../applications/StudentApplicationsPage";
import { StudentApplicationsStatusNotice } from "../applications/StudentApplicationsStatusNotice";
export function StudentDashboardPage() {
  const requested = new URLSearchParams(location.search).get("section");
  const section =
    requested === "cvs" ||
    requested === "jobs" ||
    requested === "saved-jobs" ||
    requested === "recommendations" ||
    requested === "applications"
      ? requested
      : "profile";
  return (
    <StudentApplicationsProvider>
    <StudentWorkspaceShell section={section}>
      <StudentApplicationsStatusNotice />
      {section === "cvs" ? (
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
