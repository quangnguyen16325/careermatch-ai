import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { fileURLToPath } from "node:url";

const cleanPageRoutes = new Set([
  "/register",
  "/jobs",
  "/employer",
  "/candidates",
  "/applicants",
  "/interviews",
  "/candidate-detail-preview",
  "/admin",
  "/sign-in",
  "/forgot-password",
  "/resend-verification",
  "/verify-email",
  "/reset-password",
  "/student",
]);

function cleanUrlsPlugin(): Plugin {
  const attachMiddleware = (
    middlewares: {
      use: (
        fn: (
          req: { url?: string },
          res: {
            statusCode: number;
            setHeader: (name: string, value: string) => void;
            end: () => void;
          },
          next: () => void,
        ) => void,
      ) => void;
    },
    withSecurityHeaders: boolean,
  ) => {
    middlewares.use((req, res, next) => {
      if (!req.url) return next();
      const queryIndex = req.url.indexOf("?");
      const pathname = queryIndex < 0 ? req.url : req.url.slice(0, queryIndex);
      const query = queryIndex < 0 ? "" : req.url.slice(queryIndex);

      if (pathname === "/index.html") {
        res.statusCode = 301;
        res.setHeader("Location", `/${query}`);
        res.end();
        return;
      }

      if (pathname.endsWith(".html")) {
        const clean = pathname.slice(0, -5);
        if (cleanPageRoutes.has(clean)) {
          res.statusCode = 301;
          res.setHeader("Location", `${clean}${query}`);
          res.end();
          return;
        }
      }

      if (cleanPageRoutes.has(pathname)) {
        req.url = `${pathname}.html${query}`;
      }

      if (withSecurityHeaders) {
        res.setHeader(
          "Content-Security-Policy",
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self';",
        );
        res.setHeader("X-Frame-Options", "DENY");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        res.setHeader(
          "Permissions-Policy",
          "camera=(), geolocation=(), microphone=()",
        );
        res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
        res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      }

      next();
    });
  };

  return {
    name: "careermatch-clean-urls",
    configureServer(server) {
      attachMiddleware(server.middlewares, false);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares, true);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  envDir: fileURLToPath(new URL("../../", import.meta.url)),
  plugins: [cleanUrlsPlugin(), react(), tailwindcss()],
  server: {
    proxy: {
      "/api/v1": {
        target: "http://localhost:3000",
        changeOrigin: false,
      },
      "/socket.io": {
        target: "http://localhost:3000",
        changeOrigin: false,
        ws: true,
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
