import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UserManagementPage } from "./UserManagementPage";

describe("UserManagementPage initial state", () => {
  it("exposes labeled search and filters while the backend list is loading", () => {
    const markup = renderToStaticMarkup(<UserManagementPage />);
    expect(markup).toContain("User management");
    expect(markup).toContain('aria-label="Search accounts by name or email"');
    expect(markup).toContain('aria-label="Filter accounts by role"');
    expect(markup).toContain('aria-label="Filter accounts by status"');
    expect(markup).toContain('role="status"');
    expect(markup).toContain("Loading accounts");
  });

  it("does not render the old development account fixtures as the source of the list", () => {
    const markup = renderToStaticMarkup(<UserManagementPage />);
    expect(markup).not.toContain("linh.nguyen@example.com");
    expect(markup).not.toContain("Northstar Labs");
  });
});
