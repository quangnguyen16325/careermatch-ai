import type { ShortlistMutation, ShortlistMutationResult } from "./types";

/** In-memory preview only; this does not persist shortlist state to a server. */
export class DevelopmentShortlistMutation implements ShortlistMutation {
  private readonly shortlist = new Set<string>();

  async setShortlisted(
    applicationId: string,
    shortlisted: boolean,
  ): Promise<ShortlistMutationResult> {
    if (!applicationId.trim()) {
      return { ok: false, message: "An application is required." };
    }
    if (shortlisted) this.shortlist.add(applicationId);
    else this.shortlist.delete(applicationId);
    return { ok: true, shortlisted, persisted: false };
  }
}

export const developmentShortlistMutation = new DevelopmentShortlistMutation();
