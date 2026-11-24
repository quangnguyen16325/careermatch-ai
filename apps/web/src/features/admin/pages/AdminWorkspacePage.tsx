import { SkillCatalogPage } from "./SkillCatalogPage";
import { CareerCategoriesPage } from "./CareerCategoriesPage";
import { useState, type ReactNode } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { AdminNotice } from "../components/AdminNotice";
import {
  mockAdminActivities,
  mockAdminEmployers,
  mockAdminReports,
  mockAdminUsers,
  mockModerationJobs,
} from "../data/mockAdminData";
import { AdminDashboard } from "./AdminDashboard";
import { CompanyVerificationQueuePage } from "./CompanyVerificationQueuePage";
import { EmployerManagementPage } from "./EmployerManagementPage";
import { JobModerationPage } from "./JobModerationPage";
import { ReportManagementPage } from "./ReportManagementPage";
import { UserManagementPage } from "./UserManagementPage";
import { getReportDataState } from "../reports/reportAnalytics";

import type {
  AdminActivity,
  AdminEmployer,
  AdminSection,
  ModerationJob,
  VerificationStatus,
} from "../types";

type AdminWorkspacePageProps = {
  loading?: boolean;
  loadError?: string;
};

function AdminWorkspacePage({
  loadError,
  loading = false,
}: AdminWorkspacePageProps) {
  const [activeSection, setActiveSection] = useState<AdminSection>("Dashboard");
  const users = mockAdminUsers;
  const [employers, setEmployers] =
    useState<AdminEmployer[]>(mockAdminEmployers);
  const [jobs] = useState<ModerationJob[]>(mockModerationJobs);
  const reports = mockAdminReports;
  const [activities, setActivities] =
    useState<AdminActivity[]>(mockAdminActivities);
  const [notice, setNotice] = useState("");

  function addActivity(
    title: string,
    detail: string,
    tone: AdminActivity["tone"],
  ) {
    const date = new Date().toISOString().slice(0, 10);
    setActivities((current) => [
      { id: `activity-${Date.now()}`, title, detail, date, tone },
      ...current,
    ]);
  }

  function updateEmployerStatus(
    employer: AdminEmployer,
    status: VerificationStatus,
    reason = "",
  ) {
    setEmployers((current) =>
      current.map((item) =>
        item.id === employer.id
          ? {
              ...item,
              status,
              verificationNote: status === "Rejected" ? reason : undefined,
            }
          : item,
      ),
    );
    setNotice(`${employer.company} verification ${status.toLowerCase()}.`);
    addActivity(
      `Employer ${status.toLowerCase()}`,
      employer.company,
      status === "Verified" ? "emerald" : "amber",
    );
  }

  let section: ReactNode;
  switch (activeSection) {
    case "Users":
      section = (
        <UserManagementPage />
      );
      break;
    case "Employers":
      section = (
        <EmployerManagementPage
          employers={employers}
          onStatusChange={updateEmployerStatus}
        />
      );
      break;
    case "Company verification":
      section = <CompanyVerificationQueuePage />;
      break;
    case "Job moderation":
      section = (
        <JobModerationPage />
      );
      break;
    case "Reports":
      section = <ReportManagementPage />;
      break;
    case "Skills": section = <SkillCatalogPage />; break;
    case "Career categories": section = <CareerCategoriesPage />; break;
    default:
      section = (
        <AdminDashboard
          activities={activities}
          employers={employers}
          jobs={jobs}
          onNavigate={setActiveSection}
          reportDataState={getReportDataState(reports, {
            error: loadError,
            loading,
          })}
          reports={reports}
          users={users}
        />
      );
  }

  return (
    <AdminLayout
      activeSection={activeSection}
      onNavigate={(next) => {
        setActiveSection(next);
        setNotice("");
      }}
    >
      {notice ? (
        <div className="mb-5">
          <AdminNotice tone="success">{notice}</AdminNotice>
        </div>
      ) : null}
      {loadError ? (
        <AdminNotice tone="error">{loadError}</AdminNotice>
      ) : loading ? (
        <AdminNotice tone="loading">Loading administration data...</AdminNotice>
      ) : (
        section
      )}
    </AdminLayout>
  );
}

export { AdminWorkspacePage };
