/** A small single-flight guard for form mutations. */
export class SubmissionGate {
  private pending = false;

  async run<T>(action: () => Promise<T>): Promise<T | null> {
    if (this.pending) return null;
    this.pending = true;
    try {
      return await action();
    } finally {
      this.pending = false;
    }
  }
}
