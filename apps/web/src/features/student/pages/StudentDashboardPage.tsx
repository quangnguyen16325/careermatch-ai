import { StudentWorkspaceShell } from "../components/StudentWorkspaceShell";
import { StudentProfilePage } from "./StudentProfilePage";
import { StudentCvsPage } from "./StudentCvsPage";
import { JobDiscoveryPage } from "../../jobs/JobDiscoveryPage";
import { SavedJobsPage } from "../../jobs/SavedJobsPage";
import { JobRecommendationsPage } from "../../jobs/JobRecommendationsPage";
export function StudentDashboardPage() {
  const requested = new URLSearchParams(location.search).get("section");
  const section =
    requested === "cvs" ||
    requested === "jobs" ||
    requested === "saved-jobs" ||
    requested === "recommendations"
      ? requested
      : "profile";
  return (
    <StudentWorkspaceShell section={section}>
      {section === "cvs" ? (
        <StudentCvsPage />
      ) : section === "jobs" ? (
        <JobDiscoveryPage student />
      ) : section === "saved-jobs" ? (
        <SavedJobsPage />
      ) : section === "recommendations" ? (
        <JobRecommendationsPage />
      ) : (
        <StudentProfilePage />
      )}
    </StudentWorkspaceShell>
  );
}
