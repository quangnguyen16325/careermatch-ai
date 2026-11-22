/** Keeps stale async responses from replacing newer applicant-list state. */
export class LatestRequestGate {
  private version = 0;

  begin() {
    this.version += 1;
    return this.version;
  }

  isCurrent(version: number) {
    return version === this.version;
  }

  invalidate() {
    this.version += 1;
  }
}
