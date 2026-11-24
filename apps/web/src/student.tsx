
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";

import StudentLoginPage, {
  type StudentLoginResult,
} from "./features/student/auth/pages/StudentLoginPage";

import StudentRegisterPage, {
  type StudentRegisterResult,
} from "./features/student/auth/pages/StudentRegisterPage";

type AuthPage = "login" | "register";

function StudentApp() {
  const [currentPage, setCurrentPage] =
    useState<AuthPage>("login");

  // Mock login: chỉ dùng để xem thử giao diện.
  const handleLogin = async (
    payload: {
      email: string;
      password: string;
    },
  ): Promise<StudentLoginResult> => {
    await new Promise((resolve) =>
      setTimeout(resolve, 500),
    );

    return {
      accessToken: "demo-access-token",
      tokenType: "Bearer",
      expiresIn: 3600,
      user: {
        id: "demo-student-001",
        email: payload.email,
        role: "STUDENT",
        status: "ACTIVE",
        emailVerified: new Date().toISOString(),
      },
    };
  };

  // Mock register: chỉ dùng để xem thử giao diện.
  const handleRegister = async (
    payload: {
      fullName: string;
      email: string;
      password: string;
      role: "STUDENT";
    },
  ): Promise<StudentRegisterResult> => {
    await new Promise((resolve) =>
      setTimeout(resolve, 500),
    );

    return {
      id: "demo-student-001",
      email: payload.email,
      role: "STUDENT",
      status: "PENDING_VERIFICATION",
      emailVerified: null,
    };
  };

  return currentPage === "login" ? (
    <StudentLoginPage
      onLogin={handleLogin}
      onNavigateToRegister={() =>
        setCurrentPage("register")
      }
    />
  ) : (
    <StudentRegisterPage
      onRegister={handleRegister}
      onNavigateToLogin={() =>
        setCurrentPage("login")
      }
    />
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StudentApp />
  </StrictMode>,
);
