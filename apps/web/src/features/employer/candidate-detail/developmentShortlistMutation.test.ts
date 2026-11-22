import { describe, expect, it } from "vitest";
import { DevelopmentShortlistMutation } from "./developmentShortlistMutation";

describe("DevelopmentShortlistMutation", () => {
  it("changes only the in-memory preview and never claims server persistence", async () => {
    const mutation = new DevelopmentShortlistMutation();
    await expect(
      mutation.setShortlisted("application-1", true),
    ).resolves.toEqual({
      ok: true,
      shortlisted: true,
      persisted: false,
    });
    await expect(
      mutation.setShortlisted("application-1", false),
    ).resolves.toEqual({
      ok: true,
      shortlisted: false,
      persisted: false,
    });
  });

  it("rejects an empty application ID", async () => {
    await expect(
      new DevelopmentShortlistMutation().setShortlisted("  ", true),
    ).resolves.toMatchObject({ ok: false });
  });
});
