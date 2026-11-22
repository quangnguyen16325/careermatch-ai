import { describe, expect, it } from "vitest";
import { getAuthorizedCvHref } from "./candidateDetailView";

describe("authorized CV links", () => {
  it("does not create a link when the data source provides no authorized URL", () => {
    expect(getAuthorizedCvHref(null, "https://career.example")).toBeNull();
  });

  it("allows HTTPS and same-origin URLs but rejects unsafe schemes and credentials", () => {
    expect(
      getAuthorizedCvHref(
        "https://files.example/cv.pdf",
        "https://career.example",
      ),
    ).toBe("https://files.example/cv.pdf");
    expect(getAuthorizedCvHref("/private/cv", "https://career.example")).toBe(
      "https://career.example/private/cv",
    );
    expect(
      getAuthorizedCvHref("javascript:alert(1)", "https://career.example"),
    ).toBeNull();
    expect(
      getAuthorizedCvHref(
        "https://user:pass@files.example/cv",
        "https://career.example",
      ),
    ).toBeNull();
  });
});
