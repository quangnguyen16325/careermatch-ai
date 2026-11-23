export type AuthRoute =
  | "sign-in"
  | "forgot-password"
  | "resend-verification"
  | "verify-email"
  | "reset-password"
  | "application";

export function resolveAuthRoute(pathname: string): AuthRoute {
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  if (path === "/forgot-password" || path === "/forgot-password.html") return "forgot-password";
  if (path === "/resend-verification" || path === "/resend-verification.html") return "resend-verification";
  if (path === "/verify-email" || path === "/verify-email.html") return "verify-email";
  if (path === "/reset-password" || path === "/reset-password.html") return "reset-password";
  if (path === "/sign-in" || path === "/sign-in.html") return "sign-in";
  return "application";
}

export function consumeTokenFragment(
  hash: string,
  cleanUrl: string,
  replaceUrl: (url: string) => void,
): string | null {
  const token = new URLSearchParams(hash.replace(/^#/, "")).get("token");
  if (hash) replaceUrl(cleanUrl);
  return token;
}
