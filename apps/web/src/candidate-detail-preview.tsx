import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { RoleProtectedLayout } from "./features/navigation/RoleProtectedLayout";
import { CandidateDetailPreviewPage } from "./features/employer/candidate-detail/CandidateDetailPreviewPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RoleProtectedLayout requiredRole="employer">
      <CandidateDetailPreviewPage />
    </RoleProtectedLayout>
  </StrictMode>,
);
