/** Optional exact loopback alias for the local-only demo's published web port.
 * Never accept an arbitrary Origin, a subdomain suffix, or a production alias.
 */
export function isAllowedSessionOrigin(
  origin: string | undefined,
  config: { get(key: string, fallback?: string): string | undefined },
): boolean {
  if (!origin) return false;
  if (origin === config.get('WEB_ORIGIN', 'http://localhost:5173')) return true;
  if (
    !['development', 'test'].includes(
      config.get('APP_ENV', 'development') ?? '',
    ) ||
    config.get('AUTH_LOCAL_DEMO') !== 'true' ||
    config.get('MAIL_MODE') !== 'local' ||
    config.get('AUTH_COOKIE_SECURE') !== 'false'
  )
    return false;
  const alias = config.get('AUTH_LOCAL_DEMO_ORIGIN');
  if (!alias || origin !== alias) return false;
  try {
    const url = new URL(alias);
    return (
      url.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
      url.origin === alias
    );
  } catch {
    return false;
  }
}
