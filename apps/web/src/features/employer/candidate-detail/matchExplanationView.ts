export function getMatchScoreLabel(score: number | null): string {
  if (score === null || !Number.isFinite(score)) return "Score unavailable";
  return `Provided score: ${score}%`;
}
