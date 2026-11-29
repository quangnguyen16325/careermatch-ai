import { useUiCopy } from "../i18n/uiCopy";
import type { ReactNode } from "react";
import { WorkspaceShell } from "../../shared/components/WorkspaceShell";

type StudentWorkspaceShellProps = {
  children: ReactNode;
};

function StudentWorkspaceShell({
  children,
}: StudentWorkspaceShellProps) {
  const ui = useUiCopy();
  return (
    <WorkspaceShell
      title={ui("Student Workspace")}
      description={ui("Manage your career profile and discover opportunities.")}
    >
      {children}
    </WorkspaceShell>
  );
}

export { StudentWorkspaceShell };