import type { ReactNode } from "react";
import { WorkspaceShell } from "../../../shared/components/WorkspaceShell";

type StudentWorkspaceShellProps = {
  children: ReactNode;
};

function StudentWorkspaceShell({
  children,
}: StudentWorkspaceShellProps) {
  return (
    <WorkspaceShell
      title="Student Workspace"
      description="Manage your career profile and discover opportunities."
    >
      {children}
    </WorkspaceShell>
  );
}

export { StudentWorkspaceShell };