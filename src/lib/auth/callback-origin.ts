/** Production redirects trust deployment configuration, never request headers. */
export function callbackOrigin(
  siteUrl: string | undefined,
  requestUrl: string,
  production: boolean,
): string {
  if (!production) return new URL(requestUrl).origin;
  if (!siteUrl) throw new Error('Canonical Site URL is required');
  const url = new URL(siteUrl);
  const host = url.hostname.toLowerCase();
  if (url.protocol !== 'https:' || url.username || url.password
    || url.pathname !== '/' || url.search || url.hash
    || host === 'localhost' || host.endsWith('.localhost')
    || host === '[::1]' || host === '0.0.0.0' || host.startsWith('127.')) {
    throw new Error('Invalid canonical Site URL');
  }
  return url.origin;
}
