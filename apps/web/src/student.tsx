
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import { StudentApp } from "./features/student/StudentApp";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StudentApp />
  </StrictMode>,
);
