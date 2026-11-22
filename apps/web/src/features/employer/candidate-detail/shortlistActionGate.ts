/** Prevents duplicate shortlist mutations for the same application. */
export class ShortlistActionGate {
  private readonly pending = new Set<string>();

  isPending(applicationId: string): boolean {
    return this.pending.has(applicationId);
  }

  async run<T>(
    applicationId: string,
    action: () => Promise<T>,
  ): Promise<T | null> {
    if (!applicationId || this.pending.has(applicationId)) return null;
    this.pending.add(applicationId);
    try {
      return await action();
    } finally {
      this.pending.delete(applicationId);
    }
  }
}
