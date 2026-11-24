import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { RoleProtectedLayout } from "./features/navigation/RoleProtectedLayout";
import { ApplicantRankingPage } from "./features/employer/applicants/ApplicantRankingPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RoleProtectedLayout requiredRole="employer">
      <ApplicantRankingPage />
    </RoleProtectedLayout>
  </StrictMode>,
);
