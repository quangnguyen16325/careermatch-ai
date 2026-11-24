import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { RegisterPage } from "./features/auth/RegisterPage";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RegisterPage />
  </StrictMode>,
);
