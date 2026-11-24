import { getActiveNavigationItem } from "../../navigation/navigationUtils";
import type { WorkspaceNavigationItem } from "../../navigation/types";

const employerNavigation: readonly WorkspaceNavigationItem[] = [
  { id: "company", label: "Company & jobs", href: "/employer.html" },
  { id: "applicants", label: "Candidates", href: "/applicants.html" },
  { id: "interviews", label: "Interviews", href: "/interviews.html" },
];

function getEmployerActiveNavigationItem(pathname: string) {
  const canonicalPathname =
    pathname === "/candidates.html" ? "/applicants.html" : pathname;
  return getActiveNavigationItem(canonicalPathname, employerNavigation);
}

export { employerNavigation, getEmployerActiveNavigationItem };
