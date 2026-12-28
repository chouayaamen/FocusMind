# FocusMind AI — Deployment & Authentication Setup

| Field | Value |
| --- | --- |
| Version | 2.0.0 |
| Date | 2026-12-25 |
| Scope | Static HTTPS hosting of `dist/` + optional Supabase Auth configuration + required security headers |
| Status | Deployed on Vercel at `https://focus-mind-one.vercel.app` from GitHub `main` (committed `vercel.json` + public Supabase client config in `.env.production`). Supabase Auth URL configuration points at the production origin, custom Gmail SMTP (`smtp.gmail.com:587`, sender `chouayaamen605@gmail.com`) is configured, and **Confirm email is ON** (`mailer_autoconfirm: false`). Vite strict-CSP preview (`npm run preview`, 127.0.0.1:4173) was validated end-to-end in local demo mode. Real-inbox delivery and the full sign-up → verification → sign-in flow still need a manual end-to-end test. |

---

## 1. Build & deploy

```bash
npm ci
npm run prepare-assets        # copies self-hosted MediaPipe WASM; downloads + SHA-256 verifies models into public/
# Configure cloud auth (optional; without it the app runs in clearly-labelled local demo mode):
#   create .env.local from .env.example and set VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
npm run build                 # produces dist/ (HTML/JS/CSS, workers, wasm, models, theme-init.js, fonts)
```

Deploy the **contents of `dist/`**. Vite injects the `VITE_*` values at build time — rebuild and redeploy when they change. Never commit `.env.local`; never expose `SUPABASE_SERVICE_ROLE_KEY` or any private key in `VITE_*` variables.

- Camera requires a **secure context** (HTTPS or `localhost`/`127.0.0.1`).
- Do not host the app over plain HTTP on a LAN/domain — the camera and some browser APIs will be unavailable.
- `dist/` includes hashed assets, `/theme-init.js` (external pre-paint theme script, CSP-safe), `/workers/vision.worker.js`, `/wasm/mediapipe/*`, `/models/*`, and self-hosted font files.

---

## 2. Supabase Auth setup (for real cloud identity)

The browser uses the official `@supabase/supabase-js` client with email + password and PKCE. Only account identity is stored in the cloud; focus history stays local (see `docs/redesign/PRIVACY_ARCHITECTURE.md`).

1. **Create a Supabase project** and copy **Project URL** + **anon/publishable key** into `.env.local`:
   ```dotenv
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-key>
   # optional: VITE_AUTH_REDIRECT_URL=https://your-domain.example
   ```
   The app derives the exact auth origin from `VITE_SUPABASE_URL` and adds **only that origin** to CSP `connect-src` and to the runtime network guard allowlist. The worker guard remains same-origin/local-only.
2. **Authentication → Providers → Email:** enable email provider; enable **Confirm email** for production (new users receive a verification link); set a minimum password length of at least 8; configure leaked-password protection if desired. Do not implement/allow Google or other OAuth — not approved.
3. **Authentication → URL Configuration:**
   - **Site URL:** your production origin (e.g. `https://focusmind.example`).
   - **Redirect URLs allowlist:**
     - `http://127.0.0.1:5173/**` and `http://localhost:5173/**` (dev)
     - `http://127.0.0.1:4173/**` and `http://localhost:4173/**` (preview)
     - `https://<production-domain>/auth/callback` (email verification + password recovery)
     - include staging origins similarly if used.
   - The app sends `emailRedirectTo` = `<origin>/auth/callback?type=signup` and recovery redirect = `<origin>/auth/callback?type=recovery`.
4. **Email templates / SMTP:** customize confirm-signup and recovery templates to use the default `{{ .ConfirmationURL }}` (Supabase appends the allowed redirect) or a `token_hash` callback per Supabase documentation. Configure custom SMTP with SPF/DKIM for reliable delivery; default Supabase SMTP is heavily rate-limited (only project team addresses are reliably delivered) and intended for testing.
   - **Current production state:** custom SMTP is configured in Supabase (Authentication → Emails → SMTP Settings) with `smtp.gmail.com`, port `587`, username/sender `chouayaamen605@gmail.com`, password = a Google **App Password** (requires 2-Step Verification), sender name `FocusMind AI`; **Confirm email is ON** (`mailer_autoconfirm: false`). New sign-ups now require clicking the emailed confirmation link, and password resets are sent through Gmail SMTP. Verify real-inbox delivery (including spam) after any SMTP change; Gmail is personal-grade SMTP, so a custom-domain transactional provider (e.g. Resend) is the upgrade path if deliverability issues appear.
   - To revert to unverified sign-ups temporarily, turn **Confirm email** OFF in Authentication → Sign In / Providers → Email.
5. **Optional account deletion (recommended):** deploy a small Edge Function `delete-account` that verifies the caller's JWT and deletes the auth user with the service-role key **stored only in Supabase function secrets**. The client calls `POST <project>/functions/v1/delete-account` with the user's access token from Settings → Delete account. Without it, deleting an account removes local data and signs the user out, but the cloud auth user remains and must be removed by an admin. The service-role key never enters the browser bundle.
6. **Re-verify:** sign up, click the verification link from a real inbox, sign in, complete onboarding, sign out, sign in again, request a password reset, open the reset link, set a new password, sign in again, delete account. Record the results in `docs/qa/REDESIGN_QA_REPORT.md` with the project ref (never keys).

**Demo mode:** if either Supabase env var is missing/invalid, the app uses `LocalDemoAuthClient` (accounts stored in this browser's `localStorage`, auto-verified) and displays a clear “Demo mode” notice on auth/onboarding screens. This exists for local evaluation and tests only — not a substitute for cloud authentication.

---

## 3. Required response headers

These match `vite.config.ts`. A static host **must** send them on every response, including `theme-init.js`, `/workers/*`, `/wasm/*`, `/models/*`, fonts and assets.

```http
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
Cross-Origin-Resource-Policy: same-origin
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
Permissions-Policy: camera=(self), microphone=(), geolocation=()
```

- **With Supabase enabled**, append the exact project origin to `connect-src`:
  `connect-src 'self' https://<project-ref>.supabase.co`. Do **not** use wildcards (`*.supabase.co`) or add CDNs/analytics/fonts. The runtime network guard enforces the same exact allowlist; all other cross-origin requests (including MediaPipe telemetry `odml.pa.googleapis.com`) remain blocked.
- `font-src 'self' data:` is required because Vite inlines small unicode-range font subsets as `data:` URLs; fonts are self-hosted from `@fontsource-variable/*`.
- `'wasm-unsafe-eval'` is required for MediaPipe WASM compilation. `script-src` contains no `'unsafe-eval'` or `'unsafe-inline'`; the pre-paint theme initializer is the external same-origin `/theme-init.js`.
- `style-src 'unsafe-inline'` remains for Tailwind/React inline styles; `form-action 'none'` is safe because auth uses `fetch` via the SDK.
- Keep `frame-ancestors 'none'` and do not add `frame-src` for Supabase (no OAuth popups/iframes).

---

## 4. SPA routing fallback

Client routes: `/`, `/features`, `/how-it-works`, `/privacy`, `/auth/sign-up`, `/auth/sign-in`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/callback`, `/onboarding`, `/dashboard`, `/focus`, `/analytics`, `/history` (redirects to `/analytics?view=history`), `/coach`, `/settings`, legacy `/session` (redirects to `/focus`).

Rewrite unknown non-file paths to `/index.html` (HTTP 200), but serve existing `/assets/*`, `/theme-init.js`, `/workers/*`, `/wasm/*`, `/models/*`, and font files directly. Do **not** rewrite missing asset paths to HTML.

---

## 5. MIME types & caching

- Serve `.wasm` as `application/wasm`, `.js`/`.mjs` as `text/javascript`, `.json` as `application/json`, `.html` as `text/html; charset=utf-8`, `.woff2` as `font/woff2`, `.tflite`/`.task` as `application/octet-stream`.
- Cache hashed `/assets/*` aggressively (immutable); cache `/models/*`, `/wasm/mediapipe/*`, `/workers/vision.worker.js`, fonts with ETag/versioned URLs; serve `index.html` with no-cache/short cache.
- `dist/` is large (~22.7 MB incl. WASM + models); ensure host upload/file limits allow it. Public pages do not load vision assets (route-level code splitting).

---

## 6. Host examples

### Nginx (static, Supabase-enabled example)

```nginx
server {
  listen 443 ssl http2;
  server_name focusmind.example;
  root /var/www/focusmind/dist;
  index index.html;

  add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self' https://YOUR-PROJECT-REF.supabase.co; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'" always;
  add_header Cross-Origin-Opener-Policy "same-origin" always;
  add_header Cross-Origin-Embedder-Policy "require-corp" always;
  add_header Cross-Origin-Resource-Policy "same-origin" always;
  add_header Referrer-Policy "no-referrer" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header Permissions-Policy "camera=(self), microphone=(), geolocation=()" always;

  types { application/wasm wasm; font/woff2 woff2; }
  location /assets/ { try_files $uri =404; add_header Cache-Control "public, max-age=31536000, immutable"; }
  location /workers/ { try_files $uri =404; }
  location /wasm/ { try_files $uri =404; }
  location /models/ { try_files $uri =404; }
  location = /theme-init.js { try_files $uri =404; add_header Cache-Control "no-cache"; }
  location / { try_files $uri $uri/ /index.html; }
}
```

### Netlify (`_headers` + `_redirects` published with `dist`)

```text
# _headers
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self' https://YOUR-PROJECT-REF.supabase.co; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  Cross-Origin-Resource-Policy: same-origin
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Permissions-Policy: camera=(self), microphone=(), geolocation=()

# _redirects
/*  /index.html  200
```

Ensure static files (`/assets`, `/workers`, `/wasm`, `/models`, `/theme-init.js`, fonts) are served before the SPA fallback.

### Vercel (configured — `vercel.json` committed at the repository root)

`vercel.json` configures the project so no dashboard build/header overrides are needed:

- Framework `vite`; install `npm ci`; build `npm run prepare-assets && npm run build` (WASM/model binaries are git-ignored, so the build downloads and SHA-256-verifies them on Vercel); output `dist/`.
- The strict CSP from §3 — with `connect-src 'self' https://ujnyhpxvvyftvisqjplu.supabase.co` for the linked Supabase project — and COOP/COEP/CORP/Referrer-Policy/nosniff/Permissions-Policy headers are applied to `/(.*)`, i.e. every static file, worker, WASM, model and rewritten route.
- SPA fallback rewrites unknown non-file paths to `/index.html`, excluding `/assets/`, `/workers/`, `/wasm/`, `/models/`, `/fonts/`, `/brand/` and `/theme-init.js`, so missing binary assets return 404 instead of HTML.
- Cache-Control: `public, max-age=31536000, immutable` for hashed `/assets/*`; `public, max-age=604800, stale-while-revalidate=86400` for pinned `/wasm/*` and model files (`*.task`, `*.tflite`); `public, max-age=0, must-revalidate` for `/`, `/index.html`, `/theme-init.js` and `/models/manifest.json`.
- The vision worker startup timeout defaults to 60 s (raised from 15 s) so first-time model/WASM download + initialization succeeds on slower connections; legacy stored settings with the old 15 s default are upgraded automatically on load.

Deployment steps:

1. Push the repository (including `vercel.json`) to GitHub.
2. In Vercel: **Add New → Project**, import `chouayaamen/FocusMind`, production branch `main`. Keep the framework preset from `vercel.json` (Vite); do not override the build command.
3. Supabase build config: the repository-root `.env.production` contains the public client config for the linked project (`VITE_SUPABASE_URL=https://ujnyhpxvvyftvisqjplu.supabase.co` + the `sb_publishable_…` key, both client-visible by design). Vite inlines it into every `vite build`, so the GitHub→Vercel deployment enables real Supabase Auth without dashboard variables. To override per environment, add `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (and optionally `VITE_AUTH_REDIRECT_URL=https://<production-domain>`) in **Project → Settings → Environment Variables** — existing process env vars take precedence over `.env.production` — then redeploy. If both are missing, the app runs in clearly-labelled browser-local **demo mode** (no real cloud accounts).
   - Note: because `.env.production` is loaded by `vite build`, local `npm run build && npm run preview` also uses live Supabase Auth; run tests in test mode or temporarily remove the file for demo-mode preview checks.
4. After the first deployment, add the Vercel URL (and any custom domain) to Supabase **Authentication → URL Configuration**: Site URL `https://<domain>`, redirect URLs `https://<domain>/auth/callback` (plus preview URLs if needed), per §2.
5. If you point the app at a different Supabase project, update the exact origin in the `Content-Security-Policy` header in `vercel.json` too — the app's runtime network guard and CSP must both allow it.

Do not use legacy `routes`/`builds` properties in `vercel.json` or a dashboard build command that skips `prepare-assets`.

---

## 7. Verification after deployment

1. `curl -I https://<domain>/` shows CSP (with exact Supabase origin when enabled), COOP/COEP/CORP, Referrer-Policy, nosniff, Permissions-Policy; repeat for `/theme-init.js`, a `/assets/*.js`, and a `/wasm/mediapipe/*.wasm` file.
2. Open the app in a fresh browser profile: landing loads in Light/Dark per OS preference; theme toggle persists; no console errors.
3. Without env config: auth screens show the Demo mode notice and the full sign-up → onboarding → dashboard flow works locally.
4. With env config: complete the real Supabase checklist in §2.6; check DevTools Network that only same-origin assets + `<project-ref>.supabase.co` auth calls occur, and that camera-worker/model/asset requests are same-origin only.
5. Camera test in a headed browser: permission prompt appears only after clicking **Allow camera** (onboarding) or starting a focus session; stopping/ending/signing out ends all tracks (check browser camera indicator).
6. Re-run local strict-CSP validation:
   ```bash
   npm run build && npm run preview
   NODE_PATH=%APPDATA%\npm\node_modules node scripts/validation/redesign-e2e.cjs
   ```
   Expected: 57/57 checks passed; artifacts in `docs/qa/evidence/redesign/`.
