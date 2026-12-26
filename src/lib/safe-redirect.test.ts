import { describe, expect, it } from 'vitest';
import { buildSignInUrl, readNextParam, sanitizeNext } from './safe-redirect';

describe('safe redirect helper', () => {
  it('accepts same-origin relative paths with search and hash', () => {
    expect(sanitizeNext('/focus')).toBe('/focus');
    expect(sanitizeNext('/analytics?view=history#report')).toBe('/analytics?view=history#report');
    expect(sanitizeNext('/onboarding?step=2')).toBe('/onboarding?step=2');
  });

  it('rejects external, protocol-relative, backslash and control-character payloads', () => {
    const bad = [
      'https://evil.example/phish',
      'http://evil.example',
      '//evil.example/path',
      '/\\evil.example',
      '\\\\evil.example',
      'javascript:alert(1)',
      'data:text/html,hi',
      '/ok\r\nLocation: https://evil.example',
      'focus',
      '',
      null,
      undefined,
    ];
    for (const value of bad) {
      expect(sanitizeNext(value)).toBeNull();
    }
  });

  it('reads and encodes next parameters safely', () => {
    expect(readNextParam('?next=%2Ffocus%3Ft%3D1')).toBe('/focus?t=1');
    expect(readNextParam('?next=https%3A%2F%2Fevil.example')).toBeNull();
    expect(buildSignInUrl('/analytics?view=history')).toBe(
      '/auth/sign-in?next=%2Fanalytics%3Fview%3Dhistory',
    );
    expect(buildSignInUrl('https://evil.example')).toBe('/auth/sign-in');
    expect(buildSignInUrl(null)).toBe('/auth/sign-in');
  });
});
