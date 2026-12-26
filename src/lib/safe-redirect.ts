/**
 * Safe redirect helper: only same-origin relative paths are allowed in `next` parameters.
 * Prevents open redirects (external URLs, protocol-relative URLs, backslash tricks, CRLF).
 */
export function sanitizeNext(next: string | null | undefined): string | null {
  if (!next || typeof next !== 'string') return null;
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  if (next.includes('\\') || /[\r\n\t]/.test(next)) return null;
  try {
    const resolved = new URL(next, 'https://focusmind.local');
    if (resolved.origin !== 'https://focusmind.local') return null;
  } catch {
    return null;
  }
  return next;
}

export function readNextParam(search: string): string | null {
  try {
    return sanitizeNext(new URLSearchParams(search).get('next'));
  } catch {
    return null;
  }
}

export function buildSignInUrl(next?: string | null): string {
  const safe = sanitizeNext(next);
  return safe ? `/auth/sign-in?next=${encodeURIComponent(safe)}` : '/auth/sign-in';
}
