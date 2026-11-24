export type WorkspaceRole =
  | "student"
  | "employer"
  | "admin";

export type WorkspaceNavigationItem = {
  id: string;
  label: string;
  href: string;
};