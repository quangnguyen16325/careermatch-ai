import { StudentWorkspaceShell } from "../components/StudentWorkspaceShell";
import { StudentProfilePage } from "./StudentProfilePage";
import { StudentCvsPage } from "./StudentCvsPage";
import { JobDiscoveryPage } from "../../jobs/JobDiscoveryPage";
export function StudentDashboardPage() {
  const requested = new URLSearchParams(location.search).get("section");
  const section =
    requested === "cvs" || requested === "jobs" ? requested : "profile";
  return (
    <StudentWorkspaceShell section={section}>
      {section === "cvs" ? (
        <StudentCvsPage />
      ) : section === "jobs" ? (
        <JobDiscoveryPage student />
      ) : (
        <StudentProfilePage />
      )}
    </StudentWorkspaceShell>
  );
}
