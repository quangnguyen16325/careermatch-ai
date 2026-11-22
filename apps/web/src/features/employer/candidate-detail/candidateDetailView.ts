export function getAuthorizedCvHref(
  value: string | null,
  currentOrigin: string,
): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, currentOrigin);
    if (url.origin !== currentOrigin && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}
