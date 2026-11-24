import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminSectionNavigation } from "./AdminSectionNavigation";

describe("AdminSectionNavigation", () => {
  it("routes employers through the API-backed company verification workspace", () => {
    const markup = renderToStaticMarkup(
      createElement(AdminSectionNavigation, {
        activeSection: "Company verification",
        onNavigate: vi.fn(),
        variant: "sidebar",
      }),
    );

    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain(">Company verification</button>");
    expect(markup).not.toContain(">Employers</button>");
  });
});
