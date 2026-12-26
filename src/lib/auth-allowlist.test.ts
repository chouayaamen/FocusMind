import { describe, expect, it } from 'vitest';
import { configuredAuthOrigins, isAllowedUrl } from './network-guard';

describe('network guard auth allowlist', () => {
  const base = 'https://app.focusmind.test/';
  const authOrigin = 'https://project-ref.supabase.co';

  it('blocks other origins by default (including vision telemetry and lookalikes)', () => {
    expect(isAllowedUrl('https://odml.pa.googleapis.com/v1/log', base, [authOrigin])).toBe(false);
    expect(
      isAllowedUrl('https://project-ref.supabase.co.evil.example/auth', base, [authOrigin]),
    ).toBe(false);
    expect(isAllowedUrl('https://evil.supabase.co/auth', base, [authOrigin])).toBe(false);
    expect(isAllowedUrl('http://project-ref.supabase.co/auth', base, [authOrigin])).toBe(false);
    expect(isAllowedUrl('https://cdn.jsdelivr.net/npm/model.onnx', base, [authOrigin])).toBe(false);
    expect(isAllowedUrl('https://fonts.googleapis.com/css', base, [authOrigin])).toBe(false);
  });

  it('allows same-origin, data/blob and the exact configured auth origin', () => {
    expect(isAllowedUrl('/models/face_landmarker.task', base, [authOrigin])).toBe(true);
    expect(isAllowedUrl('data:image/png;base64,xx', base, [authOrigin])).toBe(true);
    expect(isAllowedUrl('blob:https://app.focusmind.test/123', base, [authOrigin])).toBe(true);
    expect(
      isAllowedUrl(`${authOrigin}/auth/v1/token?grant_type=password`, base, [authOrigin]),
    ).toBe(true);
  });

  it('reads only a valid configured Supabase URL as an auth origin', () => {
    expect(Array.isArray(configuredAuthOrigins())).toBe(true);
    for (const origin of configuredAuthOrigins()) {
      expect(origin).toMatch(/^https?:\/\//);
      expect(origin).not.toContain('*');
    }
  });
});
