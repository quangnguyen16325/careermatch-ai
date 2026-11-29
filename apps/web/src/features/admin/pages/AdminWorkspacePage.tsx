import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { SkillCatalogPage } from "./SkillCatalogPage";
import { CareerCategoriesPage } from "./CareerCategoriesPage";
import { useState, type ReactNode } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { AdminNotice } from "../components/AdminNotice";
import { AdminDashboard } from "./AdminDashboard";
import { CompanyVerificationQueuePage } from "./CompanyVerificationQueuePage";
import { JobModerationPage } from "./JobModerationPage";
import { ReportManagementPage } from "./ReportManagementPage";
import { UserManagementPage } from "./UserManagementPage";

import type { AdminSection } from "../types";

type AdminWorkspacePageProps = {
  loading?: boolean;
  loadError?: string;
};

function AdminWorkspacePage({
  loadError,
  loading = false,
}: AdminWorkspacePageProps) {
  const ui = useUiCopy();
  const [activeSection, setActiveSection] = useState<AdminSection>("Dashboard");
  const [notice, setNotice] = useState("");

  let section: ReactNode;
  switch (activeSection) {
    case "Users":
      section = (
        <UserManagementPage />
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
        <AdminNotice tone="error">{ui(loadError)}</AdminNotice>
      ) : loading ? (
        <AdminNotice tone="loading">{ui("Loading administration data...")}</AdminNotice>
      ) : (
        section
      )}
    </AdminLayout>
  );
}

export { AdminWorkspacePage };
