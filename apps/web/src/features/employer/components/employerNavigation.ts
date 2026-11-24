import { getActiveNavigationItem } from "../../navigation/navigationUtils";
import type { WorkspaceNavigationItem } from "../../navigation/types";

const employerNavigation: readonly WorkspaceNavigationItem[] = [
  { id: "company", label: "Company & jobs", href: "/employer" },
  { id: "applicants", label: "Candidates", href: "/applicants" },
  { id: "interviews", label: "Interviews", href: "/interviews" },
];

function getEmployerActiveNavigationItem(pathname: string) {
  const canonicalPathname =
    pathname === "/candidates" || pathname === "/candidates.html"
      ? "/applicants"
      : pathname;
  return getActiveNavigationItem(canonicalPathname, employerNavigation);
}

export { employerNavigation, getEmployerActiveNavigationItem };
