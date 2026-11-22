import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { RoleProtectedLayout } from "./features/navigation/RoleProtectedLayout";
import { InterviewWorkspacePage } from "./features/employer/interviews/InterviewWorkspacePage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RoleProtectedLayout requiredRole="employer">
      <InterviewWorkspacePage />
    </RoleProtectedLayout>
  </StrictMode>,
);
