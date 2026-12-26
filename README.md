# FocusMind AI — v2.0.0

**Understand your focus. Improve your flow.**

FocusMind AI is a private, local-first focus companion with **cloud identity** (Supabase Auth) and **local intelligence** (on-device vision, focus sessions, explainable behavioural score, local analytics and a rules-based coach). The v2.0.0 release delivers the complete product redesign defined in [`docs/redesign/`](docs/redesign/README.md): public website, authentication UI and provider integration, guided onboarding, adaptive Light/Dark/System theming, a redesigned authenticated workspace, per-account local data and expanded automated tests.

> **Important:** FocusMind provides **behavioural focus estimates** — it does not measure attention, fatigue or mental state and is not a medical device. A missing face is never counted as distraction.

## What is included

- **Public website:** `/` (Welcome/Landing), `/features`, `/how-it-works`, `/privacy` — responsive, accessible, Light/Dark/System themes, no third-party trackers, no fabricated metrics or testimonials.
- **Cloud authentication:** sign-up (name, email, password, confirmation, terms), email verification state, sign-in (visibility toggle, unverified state, resend), forgot password, reset password, auth callback — powered by Supabase Auth when configured, with a clearly labelled browser-local **demo mode** when no Supabase project is configured.
- **Guided onboarding:** 8 steps — Welcome, Preferences, Camera explanation, explicit Camera permission, Camera test, readiness check, Alert preferences (explicit audio unlock), Completion — with a first-class **limited mode** when the camera is refused or unavailable.
- **Profile & identity:** choose an optional **pseudo** (username) at sign-up or in Settings and upload a **profile photo** (square-cropped/resized locally to 256×256, stored per account in this browser only, never uploaded). The avatar and pseudo appear in the sidebar, mobile menu, dashboard greeting and account menu.
- **Authenticated application:**
  - `/dashboard` — personalized greeting, today's/weekly focus time, behavioural focus score, distraction indicators, weekly chart, coach recommendation, recent sessions.
  - `/focus` — focus session workspace (setup, active HUD with timer/status/preview, pause/resume/end, alerts, camera/privacy indicator, error/limited states, summary) preserving the existing local vision pipeline.
  - `/analytics` — overview plus **Session history** view (tab; `/history` redirects into it), period/subject filters, charts, distraction events, session reports.
  - `/coach` — local deterministic coach: session summary, observations, recommendations, local keyword assistant. Explicitly labelled **Local coach · Rules-based**; no external LLM is simulated.
  - `/settings` — Account & profile (avatar upload/remove, pseudo, full name, email, send password reset), Appearance (Light/Dark/System), Camera & privacy, Alerts & focus preferences (with a **Play test sound** button, explicit sound unlock, existing experimental rules and thresholds), Security, Sign out, Delete account.
- **Privacy-first architecture:** cloud identity only (Supabase Auth); webcam frames, observations, sessions, analytics and coach data stay local. Per-account IndexedDB databases (`focusmind_u_<userId>`); sign-out stops the camera/session and preserves that account's local history; account deletion removes local data (and calls the optional cloud deletion function when available).
- **Design system:** tokenised Light/Dark/System palette (violet/cyan), Inter + JetBrains Mono (self-hosted), accessible components (buttons, inputs, password input, cards, modals, dropdowns, tooltips, toasts, skeletons, tabs, accordion, stepper, badges, progress/score ring) in `src/components/ui/`.
- **Preserved v1.0.0 core:** MediaPipe Face Landmarker + EfficientDet-Lite0 int8 in a classic Web Worker (self-hosted WASM/models), Focus Engine, Focus Score v1, SessionManager state machine/checkpoints/recovery/lock, IndexedDB schema v1, analytics, deterministic coach, alerts, wording guardrails and strict CSP/COOP/COEP headers.

## Quick start

Prerequisites: Node.js 24.x and npm 12.x (tested with Node 24.18.0), modern desktop browser (Edge/Chromium primary).

```bash
npm ci
npm run prepare-assets      # copies self-hosted MediaPipe WASM and downloads + SHA-256 verifies models
cp .env.example .env.local  # optional: add Supabase project URL + anon key for real cloud auth
npm run dev                 # http://127.0.0.1:5173
```

Without `.env.local` (or Supabase variables), the app runs in **local demo mode**: accounts are stored in this browser only and every auth/onboarding screen says so. Add the Supabase values to `.env.local` for real email/password authentication (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [docs/redesign/AUTH_ARCHITECTURE.md](docs/redesign/AUTH_ARCHITECTURE.md)).

Production build & strict-CSP preview:

```bash
npm run build     # tsc --noEmit && vite build -> dist/
npm run preview   # http://127.0.0.1:4173
```

The camera requires a **secure context** (`https://` or `localhost`/`127.0.0.1`). A deployment host must serve the CSP and COOP/COEP headers documented in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Quality commands

```bash
npm run typecheck
npm run lint
npm run format:check
npm run test          # 39 Vitest files / 351 tests
npm run build
```

Browser validation:

```bash
# with the strict-CSP preview running on http://127.0.0.1:4173:
NODE_PATH=%APPDATA%\npm\node_modules node scripts/validation/redesign-e2e.cjs
```

The redesign E2E covers public pages across 5 viewports, theme switching/persistence, sign-up validation and flow, limited-mode onboarding, profile pseudo + photo upload and persistence, authenticated routes, session history tab/legacy redirect, mobile drawer, sign-out lock and zero external requests/console errors (61/61 checks; results and screenshots under `docs/qa/evidence/redesign/`). Existing v1 browser harnesses (`scripts/validation/phase5…9-*.cjs`) remain available for vision/session/persistence/coach regression.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | For cloud auth | Supabase project URL (e.g. `https://<ref>.supabase.co`). Adds its exact origin to CSP `connect-src` and the runtime network guard allowlist. |
| `VITE_SUPABASE_ANON_KEY` | For cloud auth | Supabase **anon/publishable** key (safe in browsers; protected by RLS). |
| `VITE_AUTH_REDIRECT_URL` | No | Optional production origin for email verification/recovery redirects. |

Never commit `.env.local` and never put a Supabase service-role key or other secret in client env variables.

## Documentation

| Document | Purpose |
| --- | --- |
| [docs/redesign/README.md](docs/redesign/README.md) | Redesign blueprint index (audit, research, UX strategy, flows, IA, design system, page specs, auth/privacy architecture, roadmap, QA plan) |
| [docs/redesign/QA_PLAN.md](docs/redesign/QA_PLAN.md) · [docs/qa/REDESIGN_QA_REPORT.md](docs/qa/REDESIGN_QA_REPORT.md) | QA plan and executed redesign QA report (tests, E2E results, limitations) |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Static HTTPS hosting, CSP/COOP/COEP headers, Supabase Auth setup, redirect URLs, verification |
| [USER_GUIDE.md](USER_GUIDE.md) · [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) | Legacy v1.0 guides (still useful for domain/application architecture; routes and copy now follow the redesign) |
| [research/references/](research/references/) · [research/comparison/](research/comparison/) · [research/evidence/](research/evidence/) | Phase 1 reverse-engineering research on Opal, Freedom, Centered (→ Sukha), Linear — screenshots, reports, observations, REA evidence index |
| [docs/architecture/](docs/architecture/) | Architecture, data model, event taxonomy, Focus Score spec, ADRs |
| [docs/qa/](docs/qa/) | Privacy audit, performance report, test plan, v1 QA report, release checklist |
| [docs/legal/THIRD_PARTY_NOTICES.md](docs/legal/THIRD_PARTY_NOTICES.md) | Third-party license notices |

## Known limitations

- **Cloud authentication provider verification:** the Supabase adapter is implemented and configured via env variables, but no live Supabase project was connected in this environment. Real email delivery/verification/recovery and server-side account deletion (optional `delete-account` Edge Function) require a configured project and must be verified there. Local demo mode is fully functional for evaluation.
- Focus score, event detection and the local coach remain behavioural estimates based on the existing experimental thresholds; phone detection only works when the phone is visible in the camera field. Small evaluation corpus; Firefox/Safari not validated.
- Local history is device/browser-bound and not synchronized. Clearing site data or deleting local data is irreversible; exported JSON is up to the user.
- In limited mode (no camera), focus sessions run as manual timers with no score or detected events.
- Account deletion removes local data and calls the optional `delete-account` Edge Function when deployed; if that function is not configured, the cloud account must be removed by the project admin.

## License

Project license is not yet selected (OQ-04). Third-party components retain their own licenses (see [docs/legal/THIRD_PARTY_NOTICES.md](docs/legal/THIRD_PARTY_NOTICES.md)).
