/** Ensures only the latest read may update a workspace view. */
export class InterviewRequestSequence {
  private current = 0;

  begin(): number {
    this.current += 1;
    return this.current;
  }

  isCurrent(id: number): boolean {
    return id === this.current;
  }

  invalidate(): void {
    this.current += 1;
  }
}
