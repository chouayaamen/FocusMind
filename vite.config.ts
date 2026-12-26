import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Strict local-only CSP from ADR-0005, extended with the exact configured Supabase origin
// for cloud identity only (AUTH_ARCHITECTURE §6). A production static host MUST serve these
// headers on every response (HTML, JS, worker, WASM, models); Vite preview applies them locally.
function buildCsp(options: { dev: boolean; supabaseOrigin: string | null }): string {
  const connect = ["'self'"];
  if (options.dev) connect.push('ws://127.0.0.1:5173');
  if (options.supabaseOrigin) connect.push(options.supabaseOrigin);

  const parts = [
    "default-src 'self'",
    options.dev
      ? "script-src 'self' 'wasm-unsafe-eval' 'unsafe-inline'"
      : "script-src 'self' 'wasm-unsafe-eval'",
    "worker-src 'self'",
    `connect-src ${connect.join(' ')}`,
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ];
  return parts.join('; ');
}

function securityHeaders(csp: string): Record<string, string> {
  return {
    'Content-Security-Policy': csp,
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  };
}

function supabaseOriginFromEnv(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

// FocusMind AI — production app.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const supabaseOrigin = supabaseOriginFromEnv(env.VITE_SUPABASE_URL);

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      headers: securityHeaders(buildCsp({ dev: true, supabaseOrigin })),
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
      strictPort: true,
      headers: securityHeaders(buildCsp({ dev: false, supabaseOrigin })),
    },
    build: {
      target: 'es2022',
      sourcemap: false,
    },
  };
});
