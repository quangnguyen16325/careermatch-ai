import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

// https://vite.dev/config/
export default defineConfig({
  envDir: fileURLToPath(new URL("../../", import.meta.url)),
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/api/v1": {
        target: "http://localhost:3000",
        changeOrigin: false,
      },
    },
  },

  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        register: "register.html",
        jobs: "jobs.html",
        employer: "employer.html",
        candidates: "candidates.html",
        applicants: "applicants.html",
        interviews: "interviews.html",
        candidateDetail: "candidate-detail-preview.html",
        admin: "admin.html",
        signIn: "sign-in.html",
        forgotPassword: "forgot-password.html",
        resendVerification: "resend-verification.html",
        verifyEmail: "verify-email.html",
        resetPassword: "reset-password.html",

        // CM-051: Student workspace
        student: "student.html",
      },
    },
  },
});
