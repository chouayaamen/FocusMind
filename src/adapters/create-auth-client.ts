import { LocalDemoAuthClient } from './local-auth-client';
import { SupabaseAuthClient } from './supabase-auth-client';
import type { AuthClient } from '../domain/auth';

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
}

function readEnv(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Returns the configured Supabase project URL (or null when running in local demo mode). */
export function getSupabaseRuntimeConfig(): SupabaseRuntimeConfig | null {
  const env = import.meta.env as Record<string, unknown>;
  const url = readEnv(env.VITE_SUPABASE_URL);
  const anonKey = readEnv(env.VITE_SUPABASE_ANON_KEY);
  if (!url || !anonKey) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  } catch {
    return null;
  }
  return { url, anonKey };
}

/** Exact Supabase origin used by the runtime network guard allowlist (or null). */
export function getSupabaseOrigin(): string | null {
  const config = getSupabaseRuntimeConfig();
  if (!config) return null;
  try {
    return new URL(config.url).origin;
  } catch {
    return null;
  }
}

export function createAuthClient(): AuthClient {
  const config = getSupabaseRuntimeConfig();
  if (config) {
    return new SupabaseAuthClient({ url: config.url, anonKey: config.anonKey });
  }
  return new LocalDemoAuthClient();
}
