import { SkillCatalogPage } from "./SkillCatalogPage";
import { CareerCategoriesPage } from "./CareerCategoriesPage";
import { useState, type ReactNode } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { AdminNotice } from "../components/AdminNotice";
import {
  mockAdminEmployers,
} from "../data/mockAdminData";
import { AdminDashboard } from "./AdminDashboard";
import { CompanyVerificationQueuePage } from "./CompanyVerificationQueuePage";
import { EmployerManagementPage } from "./EmployerManagementPage";
import { JobModerationPage } from "./JobModerationPage";
import { ReportManagementPage } from "./ReportManagementPage";
import { UserManagementPage } from "./UserManagementPage";

import type {
  AdminEmployer,
  AdminSection,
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
  const [employers, setEmployers] =
    useState<AdminEmployer[]>(mockAdminEmployers);
  const [notice, setNotice] = useState("");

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
          onNavigate={setActiveSection}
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
