import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

import { RoleProtectedLayout } from "./features/navigation/RoleProtectedLayout";
import { StudentDashboardPage } from "./features/student/pages/StudentDashboardPage";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RoleProtectedLayout requiredRole="student">
      <StudentDashboardPage />
    </RoleProtectedLayout>
  </StrictMode>,
);