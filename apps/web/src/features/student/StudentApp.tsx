import { RoleProtectedLayout } from "../navigation/RoleProtectedLayout";
import { StudentDashboardPage } from "./pages/StudentDashboardPage";
import StudentLoginPage from "./auth/pages/StudentLoginPage";
import StudentRegisterPage from "./auth/pages/StudentRegisterPage";
import { loginStudent, registerStudent } from "./auth/studentAuthService";

// Keep the workspace entry protected. Dedicated forms never replace its dashboard.
export function StudentApp() {
  const form = new URLSearchParams(window.location.search).get("auth");
  const navigate = (path: string) => window.location.assign(path);
  if (form === "login") {
    return <StudentLoginPage
      onLogin={loginStudent}
      onLoginSuccess={() => window.location.replace("/student")}
      onNavigateToRegister={() => navigate("/student?auth=register")}
      onNavigateToForgotPassword={() => navigate("/forgot-password?workspace=student")}
      onNavigateToHome={() => navigate("/")}
    />;
  }
  if (form === "register") {
    return <StudentRegisterPage
      onRegister={registerStudent}
      onNavigateToLogin={() => navigate("/student?auth=login")}
      onNavigateToHome={() => navigate("/")}
    />;
  }
  return <RoleProtectedLayout requiredRole="student">
    <StudentDashboardPage />
  </RoleProtectedLayout>;
}
