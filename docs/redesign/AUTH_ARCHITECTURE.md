# FocusMind AI — Authentication Architecture (Supabase Auth)

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Status | Design — to be implemented in Phase 5 **after STOP GATE approval** |
| Provider | Supabase Auth (official `@supabase/supabase-js` client, email + password) |
| Scope | Registration, email verification, sign-in, sign-out, forgot/reset password, session restore, protected routes, safe redirects, error handling |
| Related | `PRIVACY_ARCHITECTURE.md`, `USER_FLOWS.md`, `INFORMATION_ARCHITECTURE.md`, `PROJECT_AUDIT.md` §8 (risks A-01…A-14) |

> **No live Supabase project exists yet.** A project URL and anon key must be supplied by the owner (environment variables / local `.env.local`, never committed). No claim of working authentication will be made until the provider confirms flows end-to-end.

---

## 1. Provider & client setup

- Dependency: `@supabase/supabase-js` (official, pinned exact version at installation; added only in Phase 5).
- Environment variables (Vite, client-visible by design — **not secrets**):
  - `VITE_SUPABASE_URL` — e.g. `https://<project-ref>.supabase.co`
  - `VITE_SUPABASE_ANON_KEY` — the project **anon/publishable** key (RLS-protected, safe for browsers)
  - Optional: `VITE_AUTH_REDIRECT_URL` override for production callback origin if the app is hosted under a subpath; otherwise computed from `window.location.origin`.
- **Never** include `SUPABASE_SERVICE_ROLE_KEY`, JWT secret, database password, SMTP credentials, or any private key in `.env*`/client code/bundles. `.env.example` contains only placeholders; `.gitignore` adds `.env`, `.env.local`, `.env.*.local` (keep `.env.example`).
- Client creation (single instance in `src/adapters/supabase-auth-client.ts`):
  - `createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce', storage: window.localStorage, storageKey: 'focusmind-auth' } })` — `detectSessionInUrl: false` because `/auth/callback` handles the code/token explicitly (avoids races with React routing). `storageKey` kept distinct from theme cache (`focusmind:theme`) and session-lock lease.
  - If project config uses implicit flow instead of PKCE, callback must read `access_token`/`refresh_token` from hash; default recommendation is **PKCE** with `exchangeCodeForSession`.
- Auth bootstrap: `AuthProvider` starts `getSession()` (or relies on `onAuthStateChange` `INITIAL_SESSION`) and renders an accessible splash on protected routes until the initial session check resolves; then subscribes to `onAuthStateChange` (`SIGNED_IN`, `SIGNED_OUT`, `TOKEN_REFRESHED`, `USER_UPDATED`, `PASSWORD_RECOVERY`). Never call `getSession()` per render.

---

## 2. Auth service boundary (testable)

Introduce a thin `AuthClient` port in `src/domain/auth.ts` and a Supabase adapter (`SupabaseAuthClient`), with an injectable fake for unit tests:

```ts
export interface AuthUser { id: string; email: string; emailConfirmed: boolean; fullName: string; createdAt: string }
export interface AuthSessionResult { user: AuthUser | null; sessionPresent: boolean }
export interface AuthClient {
  getSession(): Promise<AuthSessionResult>;
  onAuthStateChange(cb: (state: AuthState) => void): () => void;
  signUp(input: { fullName: string; email: string; password: string; emailRedirectTo: string }): Promise<{ needsEmailConfirmation: boolean; user: AuthUser | null }>;
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  resendVerification(email: string, emailRedirectTo: string): Promise<void>;
  requestPasswordReset(email: string, redirectTo: string): Promise<void>;
  exchangeCodeForSession(code: string): Promise<{ user: AuthUser; recovery: boolean }>;
  updatePassword(newPassword: string): Promise<void>;
  updateFullName(fullName: string): Promise<AuthUser>;
}
```

Error mapping (`AuthError` code catalog, never raw provider text to users): `AUTH_INVALID_CREDENTIALS`, `AUTH_EMAIL_NOT_VERIFIED`, `AUTH_EMAIL_EXISTS`, `AUTH_RATE_LIMITED`, `AUTH_NETWORK`, `AUTH_WEAK_PASSWORD`, `AUTH_SESSION_EXPIRED`, `AUTH_INVALID_LINK`, `AUTH_UNKNOWN` → English/French copy keys per language decision.

---

## 3. Provider composition & route guards

Current tree: `<BrowserRouter><AppProviders><AppRoutes/></AppProviders></BrowserRouter>` with `AppProviders` creating a single un-namespaced persistence repository immediately.

Target order:

```
<BrowserRouter>
  <ThemeProvider>            (public + app; token/theme state)
    <AuthProvider>           (Supabase session/user; splash during bootstrap)
      <AppServices>          (created per authenticated user OR idempotent providers that react to user changes)
        <Routes>             PublicLayout / AuthLayout / OnboardingLayout / AppLayout
      </AppServices>
    </AuthProvider>
  </ThemeProvider>
</BrowserRouter>
```

- **Public routes** render without needing persistence/auth; header shows “Open dashboard” when authenticated.
- **Protected routes** are wrapped by `<RequireAuth>`: while auth bootstrapping → full-page loader; unauthenticated → `<Navigate to="/auth/sign-in?next=..." replace>`; authenticated → render; onboarding gate handled inside app routing (see IA §2.4).
- **Auth routes** wrapped by `<PublicOnlyAuth>`: authenticated → redirect to safe `next` or `/dashboard`.
- **Persistence integration (critical):** `IndexedDbPersistenceRepository`, `PersistentSettingsStore`, `SessionManager`, `CameraProvider`, `SessionProvider` must be scoped to the signed-in user id. Recommended: an `AuthenticatedServicesProvider` mounted only when `user != null`, keyed by `user.id` (React `key={user.id}` or explicit factory) that creates repository with `dbName = focusmind_<user.id>` (namespacing strategy in `PRIVACY_ARCHITECTURE.md`). On sign-out/unmount: stop camera/session, close repository, drop in-memory services. Public pages must not open IndexedDB.
- **Auth state change handling:** `SIGNED_OUT` (including token expiry refresh failure) → tear down services, clear user caches, redirect to `/auth/sign-in`; `SIGNED_IN` → mount services for the user (if switching accounts without full reload, key change remounts everything); `TOKEN_REFRESHED` → update user object only; `PASSWORD_RECOVERY` → route to `/auth/reset-password` if not already.
- Cross-tab: Supabase client syncs auth state across tabs via storage events in supported versions; ensure `onAuthStateChange` handles sign-out in another tab (stop local camera/session via shell listener when user becomes null). If not automatic, add `window.addEventListener('storage', ...)` on the auth storage key.
- **Safe redirect helper** `sanitizeNext(next: string | null): string | null`: accept only strings starting with single `/` (reject `//`, `/\`, schemes, CRLF), resolve against `window.location.origin`, verify `origin` matches; otherwise null → fallback `/dashboard` or `/onboarding`.

---

## 4. Flow implementation details

| Flow | Supabase call | Route / UI | Notes |
| --- | --- | --- | --- |
| Sign up | `auth.signUp({ email, password, options: { data: { full_name }, emailRedirectTo: `${origin}/auth/callback` } })` | `/auth/sign-up` | Validate client-side (email format, password ≥ 8, confirm match, terms accepted, name 2–80 chars). If email confirmation is enabled, response has user but no session → show verify-email screen. If provider returns an obfuscated “user already exists” identity (Supabase may not error to avoid enumeration), handle gracefully: show generic check-email state; existing users can sign in/reset. Map rate-limit errors. |
| Email verification link | Email → `${origin}/auth/callback?code=...&type=signup` (PKCE) or `?token_hash=...&type=email` | `/auth/callback` | PKCE: `exchangeCodeForSession(code)`; token-hash variant: `verifyOtp({ token_hash, type })`. On success `onAuthStateChange` fires `SIGNED_IN`; redirect: first-time user → `/onboarding` (safe `next` honored only if onboarding complete); failure → error card + resend options. |
| Resend verification | `auth.resend({ type: 'signup', email, options: { emailRedirectTo } })` | sign-in unverified state / verify-email screen | 45–60 s cooldown persisted in state; neutral success message; rate-limit errors mapped. |
| Sign in | `auth.signInWithPassword({ email, password })` | `/auth/sign-in` | On success decide redirect: safe `next` → else onboarding incomplete → `/onboarding` → else `/dashboard`. Unverified email: provider may return error (“Email not confirmed”) → show unverified state + resend. Invalid credentials → single generic message (no user enumeration). Network → retry message. |
| Session restore | Automatic: client loads stored session and refreshes token; `getSession()` + `onAuthStateChange` | App start | Splash only on protected routes. If refresh token invalid/expired → treat as signed out. |
| Forgot password | `auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?flow=recovery` })` | `/auth/forgot-password` | Always show neutral confirmation for valid email format. Recovery email link → callback with `type=recovery`/`next` param. |
| Recovery callback | `exchangeCodeForSession(code)` on `/auth/callback` | `/auth/callback` | Detect recovery: URL `type=recovery` or `flow=recovery` or `PASSWORD_RECOVERY` event → after exchange navigate `/auth/reset-password` (replace history). |
| Reset password | `auth.updateUser({ password: newPassword })` | `/auth/reset-password` | Requires recovery session; if session missing/expired show expired-link state. Validate ≥ 8 chars + confirm match + strength hint; success screen → continue (session may remain active; offer “Continue to FocusMind” and optionally sign out other sessions later P2). |
| Sign out | `auth.signOut({ scope: 'local' })` | Account menu / Settings | App teardown first (camera/session), then provider sign-out; clear auth-sensitive caches; preserve namespaced local history. If provider call fails: still clear local app state and redirect to sign-in with a non-blocking notice (“You were signed out on this device; internet sign-out could not be confirmed.”) — or retry option; never leave the camera running. |
| Update profile | `auth.updateUser({ data: { full_name } })` | Settings → Account | Show success only after provider confirms; update greeting/avatar. |
| Change password | Request reset email via `resetPasswordForEmail` (re-auth flow) or `updateUser` with current-password re-auth if configured | Settings → Security | Recommended simplest secure: send password reset email to the account email; show neutral confirmation. |

---

## 5. Supabase project configuration (owner checklist)

1. **Project:** create Supabase project; copy Project URL + anon key into `.env.local` (not committed).
2. **Authentication → Providers → Email:** enable Email provider; **Confirm email ON** for production; set minimum password length ≥ 8 (leaked-password protection optional); disable signups only if you want invite-only (not requested).
3. **URL Configuration:** Site URL = production origin (e.g. `https://focusmind.example`); Redirect URLs allowlist:
   - `http://localhost:5173/**` (dev — note Vite uses `127.0.0.1:5173` per `vite.config.ts`, so add `http://127.0.0.1:5173/**` and `http://127.0.0.1:4173/**` for preview)
   - `https://<production-origin>/auth/callback`
   - `https://<staging-origin>/auth/callback` (if any)
   - Use exact paths where possible (`/auth/callback`, `/auth/reset-password` if redirected directly).
4. **Email templates:** confirm-signup and recovery templates should link to `{{ .SiteURL }}/auth/callback?code={{ .TokenHash }}...` per Supabase docs, or rely on default `{{ .ConfirmationURL }}` configured to redirect allowlist; customize sender name/subject; add SPF/DKIM if custom SMTP. Document in `docs/DEPLOYMENT.md`.
5. **Rate limits / abuse:** keep Supabase default email rate limits; optionally enable CAPTCHA (not planned; adds dependency/privacy trade-off — decision P2).
6. **Hosting headers:** ensure production host sends the updated CSP `connect-src 'self' https://<project-ref>.supabase.co` (and `frame-src`/`img-src` only if Supabase features require — email/password API needs none). Keep COOP/COEP/CORP/Referrer-Policy/Permissions-Policy (`camera=(self)`).
7. **No service-role key in client:** any admin operations (e.g., self-serve account deletion) must be server-side (Edge Function/RPC) with secrets stored in Supabase project secrets — never in Vite env.

---

## 6. CSP & network guard changes (narrow, audited)

The current app intentionally blocks all cross-origin requests (`connect-src 'self'`, runtime guard in `src/lib/network-guard.ts` + worker). Supabase Auth requires HTTPS requests to the Supabase project origin. Plan:

1. **CSP (production & preview):** `connect-src 'self' https://<project-ref>.supabase.co` (exact origin from env; build-time replacement in `vite.config.ts`; no wildcard subdomains). Keep `script-src 'self' 'wasm-unsafe-eval'`, `worker-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'none'`, `frame-ancestors 'none'`, `style-src 'self' 'unsafe-inline'` (for now; could tighten later). Dev CSP adds `ws://127.0.0.1:5173` only.
2. **Main-thread network guard:** extend `isAllowedUrl` with an explicit **auth allowlist** = Supabase origin (scheme+host+port exact) **only** — all other cross-origin requests remain blocked; data/blob/same-origin unchanged; diagnostic counter unchanged. Worker guard stays strictly same-origin `/wasm/mediapipe/` + `/models/` (no Supabase host). Add unit tests: allow Supabase URL; block `odml.pa.googleapis.com`, lookalike origins (`https://<ref>.supabase.co.evil.test`, `http://...`, `https://evil.supabase.co`), other methods/URLs.
3. **`Permissions-Policy camera=(self)`** unchanged. COOP `same-origin` + COEP `require-corp`: Supabase REST responses use CORS (`Access-Control-Allow-Origin` for allowed origins); verify sign-up/sign-in/token refresh in a browser with headers enabled. If any endpoint lacks CORP/CORS under COEP, evaluate `credentialless` for COEP or document a targeted change (do not silently drop headers). This is a Phase 5 verification gate.
4. **Guard placement:** auth calls happen through the Supabase client's fetch; the guard allowlist ensures only the configured project origin is reachable from the main thread. Never disable the guard globally.
5. **Regression:** all existing harnesses assert zero external requests on their scenarios (they don't sign in); new E2E asserts auth requests go only to Supabase origin and vision/media requests remain local. `docs/qa/PRIVACY_AUDIT.md` updated.

---

## 7. Account deletion (decision required)

The anon client can delete its own **app data** but cannot delete an auth user via the public REST API safely (requires admin API/service role). Options:

| Option | What it does | Pros | Cons / requirements |
| --- | --- | --- | --- |
| **A (recommended MVP)** “Delete account” = delete all local history/settings + sign out + call a Supabase **Edge Function `delete-account`** authenticated with the user's JWT that deletes `auth.users` record server-side using service role stored as function secret | Full account deletion | Simple, satisfies user expectation; no client secret | Requires deploying Edge Function + env secrets in Supabase; network call from browser to `https://<ref>.supabase.co/functions/v1/delete-account` (already in `connect-src` origin); must verify JWT server-side |
| **B** Local-only deletion + sign out, with explicit copy “Cloud account remains; contact support to delete it” | No server code | Least work | Weaker privacy promise; needs real contact/support path; copy must be explicit |
| **C** RPC SQL function `delete_own_account()` with `security definer` | Server-side DB function | No Edge Function deploy | Requires careful SQL security audit, storage cleanup; less standard |

**Recommendation:** Option A if the owner approves an Edge Function (small, ~40 lines) in Phase 5; otherwise Option B with clear UI copy and documented limitation. Regardless, local deletion is immediate on this browser and removes `focusmind_<uid>` DB/settings. Phase 9 tests verify local deletion; cloud deletion verified manually against the Supabase project (cannot be automated without credentials).

---

## 8. Minimal profile data (no profiles table required)

- Display name stored in Supabase `user.user_metadata.full_name` via `signUp` options and `updateUser`. No separate `profiles` table for MVP.
- If a SQL `profiles` table is later required (e.g., shared settings), include migration with **RLS enabled**: `alter table public.profiles enable row level security; create policy "own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);` and trigger to insert on auth.users. Never query with service role from client.
- **No cloud sync of focus history**: sessions/events/alerts/settings remain in namespaced IndexedDB. Supabase is used only for auth (and optional account deletion function). This must stay documented in `PRIVACY_ARCHITECTURE.md` and public `/privacy`.

---

## 9. Error & security requirements

- **Open redirects:** `next` sanitized as above; never redirect to values from query/hash without validation; auth callback only redirects to known app paths.
- **Account enumeration:** forgot-password always neutral; sign-in invalid credentials generic; sign-up existing email handled neutrally per provider behavior.
- **Token storage:** Supabase session stored in localStorage (`focusmind-auth`) — XSS is the primary risk; mitigated by strict CSP (no inline script, no third-party scripts), React escaping, no `dangerouslySetInnerHTML` with untrusted data, no remote content. Document in privacy/security docs.
- **Auth state consistency:** guards re-evaluate on auth events; protected pages never render with stale user data during account switch; teardown stops camera/session before user id changes.
- **Provider confirmation only:** forms show loading; success screens appear only after provider response; verification success only after session exchange; no optimistic “verified”.
- **No secrets:** no service-role/private keys in repo, env examples, logs, or error messages; review `npm run build` output and `git grep` in QA.
- **Logging:** do not log emails/passwords/tokens; surface only mapped error codes in diagnostics.
- **Rate limits:** show friendly retry-later messages; disable resend with cooldown; disable submit while pending.

---

## 10. Testing plan for auth (Phase 9 preview)

| Layer | Cases |
| --- | --- |
| Unit (Vitest, fake AuthClient) | form validation rules; sanitizeNext (open redirect payloads); auth reducer/state transitions; error mapping; RequireAuth redirect including `next` preservation; PublicOnlyAuth redirect; sign-out teardown order; per-user service keying; cross-account isolation |
| Integration (React Testing Library + fake client) | sign-up success (verify-email) & direct session; sign-in invalid/unverified/network; forgot neutral confirmation; reset expired/valid/success; callback processing/error; resend cooldown |
| E2E (Playwright, against `npm run preview`, either fake auth adapter via env/test mode or real Supabase test project when credentials provided) | sign-up → verify (real project) → onboarding → dashboard; sign-in → protected route redirect; forgot/reset; sign-out from menu/settings; session restore across reload; theme persistence; protected route lock after sign-out; camera tracks stop on sign-out; IndexedDB user isolation; no requests outside Supabase origin + self |
| Manual/provider | Confirm email delivery and link redirect via real inbox; redirect URL allowlist; rate-limit copy; account deletion (if Option A deployed); document evidence in `docs/qa/QA_REPORT.md` |

**Live-provider verification requirement:** automated tests may run against a mock/fake client when no Supabase project is configured; the final QA report must state explicitly which auth flows were verified against the real provider and include the project ref/environment (not secrets). Until then, authentication is “implemented, provider verification pending”.
