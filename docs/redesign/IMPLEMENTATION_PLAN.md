# FocusMind AI — Implementation Plan & Technical Risks

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Status | Proposal — **STOP GATE: no application source code changes before explicit approval** |
| Baseline | Commit `e546af7` (v1.0.0, 323 tests passing, typecheck/lint/build green) |
| Related | `PROJECT_AUDIT.md`, `AUTH_ARCHITECTURE.md`, `PRIVACY_ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `PAGE_SPECIFICATIONS.md`, `INFORMATION_ARCHITECTURE.md`, `QA_PLAN.md` |

---

## 1. Guiding strategy

**Additive, wrapper-first, never a rewrite of local intelligence.**

Preserve every working local capability and its test suite:
- `src/domain/*` (focus engine, scoring, session state, alerts, persistence contract, settings normalizers, wording guardrails)
- `src/application/*` (SessionManager, AlertManager, AudioService, SessionLock, AnalyticsService, PrivacyService, StudyCoachService)
- `src/adapters/*` (CameraService, FrameSampler, VisionWorkerClient, IndexedDB repository)
- `public/workers/vision.worker.js`, `scripts/prepare-assets.mjs`, model/WASM pipeline, CSP + worker guard privacy mechanisms (narrowly extended for Supabase Auth only)
- existing Playwright validation harnesses (must keep passing; extend with new ones)

Add around them:
1. **Design foundation** (tokens, theme provider, fonts, primitives).
2. **New routing shell** (PublicLayout, AuthLayout, OnboardingLayout, AppLayout with outlet compatibility).
3. **Auth provider + guards** (Supabase) and **user-scoped services**.
4. **Redesigned pages** built from documented components while reusing existing services/pages logic.

Work in small verifiable increments; run `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` after each step; browser-test meaningful UI changes.

---

## 2. Decisions required before implementation (from STOP GATE)

| ID | Decision | Recommendation | Impact if deferred |
| --- | --- | --- | --- |
| D-01 | **Language strategy** (English brief vs French-only app) | English-first for all new public/auth/onboarding and redesigned app copy; keep existing French copy/test guardrails until migration complete? See note below | Blocks copy + i18n architecture and all page text |
| D-02 | **Supabase project credentials & configuration** (URL, anon key, email confirmation ON, redirect URLs) | Owner creates project and provides `.env.local` + configures redirect allowlist; code can be developed with fake AuthClient until provided | Blocks live auth verification; implementation can proceed with fake client |
| D-03 | **Legacy v1.0.0 anonymous IndexedDB data** | Leave legacy `focusmind` DB untouched by new app; optional consented import later | Blocks data-migration edge cases only |
| D-04 | **Account deletion semantics** | Option A: local deletion + Edge Function `delete-account` (server-side service role) / fallback B explicit copy | Blocks Settings danger zone final copy + Phase 5 function implementation |
| D-05 | **Theme default & persistence storage** | Default System; explicit preference saved per account + localStorage mirror for pre-auth paint | Minor; design assumes this |
| D-06 | **Google/other OAuth** | Not approved → email/password only | — |
| D-07 | **Pricing/plan pages** | Not in brief → omit; single free account model | — |
| D-08 | **Legacy routes** (`/session`→`/focus`, `/history`→`/analytics#history`) & `/` dashboard → public | Approve redirects; signed-in users clicking `/` see public landing with “Open dashboard” | Affects bookmark/legacy tests |
| D-09 | **Onboarding gate** | First login → `/onboarding`; “Skip for now — explore the app” allowed; `/focus` prompts completion/limited setup | Affects guard/test expectations |
| D-10 | **English/French copy guardrails** | Port `copy-guardrails.test.ts` assertions to English strings (keep French equivalent if bilingual); no medical/attention claims | — |

**D-01 detail — language options:**
- **Option 1 (recommended): English-first launch.** All public, auth, onboarding and redesigned app UI in English using the brief's voice; replace `src/i18n/fr.ts` with `src/i18n/en.ts` + typed `copy` export (keep the same guardrail test patterns translated). Pros: matches brief copy, single experience, simpler QA. Cons: rewrites 57 KB of copy/tests; old French copy replaced.
- **Option 2: Bilingual (EN + FR) with language switcher.** Full i18n dictionaries and tests for both; more effort (double copy), but preserves existing French product. Recommended only if French users are a must at launch.
- **Option 3: French public/app only.** Translate brief taglines to French; simplest migration of existing copy, but contradicts the English brief wording and markets less broadly.

Unless the owner overrides, plan assumes **Option 1** after approval.

---

## 3. Phased roadmap (after approval)

### Phase 4 — Public website & auth UI (no provider yet)

**Goal:** new public site + auth screens rendered with final design system and client-side validation, wired to a fake auth adapter so flows are testable before Supabase.

Work items:
1. **Design foundation**
   - `src/index.css`: tokens (light/dark/system), typography, focus ring, reduced motion, base styles; load self-hosted Inter + JetBrains Mono (`@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono` or local woff2 in `public/fonts/`); update `index.html` (lang, meta, theme-init external script `/theme-init.js`; no inline scripts due to CSP; favicon/logo).
   - `src/app/providers/ThemeProvider.tsx` + `useTheme` (system/light/dark, localStorage mirror `focusmind:theme`, media query listener, optional account sync later); tests.
   - `src/components/ui/*` new primitives: Input, PasswordInput, FormField, Select, Checkbox, RadioCard, Switch, SegmentedControl, Modal/ConfirmDialog (focus trap), Dropdown, Tooltip, Toast, Tabs, Accordion, Stepper, Progress, ScoreRing, ThemeToggle, PrivacyChip, SkipLink, Drawer; refactor Button/Badge/Alert/Card/Skeleton to tokens.
2. **Layouts & router**
   - New route tree; `PublicLayout` (`PublicHeader`, `PublicFooter`), `AuthLayout` (+ AuthCard), `OnboardingLayout` (placeholder), `AppLayout` (new shell; existing pages initially mounted inside to keep regression tests passing), `NotFound`.
   - Legacy redirects `/session`→`/focus`, `/history`→`/analytics#history`.
   - Page title hook/meta component.
3. **Public pages:** Landing (`/`), Features, How it works, Privacy, `ProductPreview` component (pure CSS/markup, `aria-hidden` decorative + accessible caption), FAQ, CTA bands, footer.
4. **Auth UI pages:** Sign up (+ verify-email state), Sign in (+ unverified/errors/network), Forgot password (+ confirmation), Reset password (+ expired/success), Callback (processing/error). Validation, password visibility, loading, success/error states via `AuthClient` fake.
5. **Tests:** Vitest component/page tests for all public/auth components and flows with fake client; update `App.test.tsx`; copy guardrails for new English copy; add CSS token lint/check if feasible; build budget check.
6. **Browser validation:** Playwright screenshots at 5 viewports for public/auth in light/dark; a11y heuristics (landmarks, H1, focus, contrast); zero horizontal overflow; no external requests; keyboard walkthrough.

**Exit criteria:** all public + auth screens implemented with final tokens; fake-auth flows pass; tests/lint/typecheck/build green; visual review approval; no real auth claimed yet.

### Phase 5 — Supabase authentication integration

1. Install pinned `@supabase/supabase-js`; add `.env.example`; extend `.gitignore` for `.env*` (keep example); env validation helper; update CSP/env logic in `vite.config.ts`; extend `network-guard.ts` allowlist for exact Supabase origin + tests; update `docs/DEPLOYMENT.md`.
2. Implement `SupabaseAuthClient` + `AuthProvider` + `RequireAuth` / `PublicOnlyAuth` / `OnboardingGate`; session bootstrap; `onAuthStateChange`; safe `next` sanitizer; account menu/sign-out;
3. Wire auth pages to real adapter when env configured; friendly error mapping; verification/resend; recovery callback → reset; password update; profile full-name update.
4. Refactor `AppProviders` so authenticated services mount per `user.id`; implement namespaced repository (`focusmind_u_<uid>`), namespaced session lock; ensure no IDB on public/auth pages; teardown on sign-out.
5. Optional Edge Function `delete-account` (if D-04 Option A approved) + docs.
6. Tests: guard/unit/integration with fake client; E2E (preview) for auth flows using fake adapter route or a dedicated test project env; provider config docs + manual real-project verification checklist; update privacy audit.
7. Provider verification: run real email sign-up → verification click → session → onboarding → logout → sign-in → forgot/reset against Supabase project; document actual results in `docs/qa/QA_REPORT.md` (only after provider confirms).

**Exit criteria:** auth flows verified against real provider (or clearly marked pending if credentials unavailable); existing harnesses remain green; zero non-auth external requests; security review of env/secrets.

### Phase 6 — Onboarding

1. `OnboardingPage` 8 steps per `PAGE_SPECIFICATIONS.md` §3 with progress, resumable draft (settings store per user), back/continue/skip rules; preferences (goal, session length, work style), alerts (visual/sound unlock), completion summary.
2. Camera steps: explanation → explicit permission request (`getUserMedia`) → live test (mirror preview, readiness checks) → readiness/calibration check reusing `VisionWorkerClient` warm-up/face detection (new lightweight readiness path; no invented metrics) → limited mode flows.
3. Settings additions: onboarding draft/completed fields normalized in `domain/settings.ts` with tests; theme/lang unaffected.
4. Tests: step navigation, validation, permission mocked granted/denied/unavailable, limited mode, refresh resume, focus trap, keyboard; Playwright E2E fake camera + real browser permission grant (existing fake Y4M approach).
5. `OnboardingGate` behavior + “Skip for now” path.

**Exit criteria:** full onboarding works for camera and limited paths, mobile/desktop both themes; existing session/camera behaviors unaffected.

### Phase 7 — Redesigned authenticated app

Migrate each page onto the new shell/tokens/reusable components while preserving logic and tests:

1. **App shell:** sidebar/rail/drawer, account menu (theme, settings, sign out), live-session pill, privacy chip/banner; responsive navigation; focus management.
2. **Dashboard:** greeting, today focus time, score ring/card, weekly chart (Recharts theming + a11y), coach recommendation, recent sessions, recovered-session/storage/limited notices, loading/empty/error; reuse analytics service/repository queries.
3. **Focus:** setup form + privacy preflight; active HUD (status chip, central mono timer, preview, pause/resume/end, alert controls, live score/events); paused; camera unavailable/limited; error; summary; preserve `SessionManager` state machine/checkpoints/recovery/end-confirm; integrate AlertHost restyled; ensure camera teardown.
4. **Analytics:** stat row, period/subject filters, charts, distraction events, history table + report (`#history`), loading/empty/insufficient/error; migrate `SessionHistoryPage` functionality into Analytics (or keep as sub-route `/analytics` + legacy redirect).
5. **AI Coach:** redesigned cards + honest “Local coach · Rules-based” badge; assistant chat UI wired to existing `StudyCoachService`; evidence links; goals editing (stored in settings); empty state.
6. **Settings:** sections Account & Profile, Appearance (theme), Camera & Privacy (device list, export, retention, delete all), Alerts & Notifications, Focus Preferences (+ Advanced thresholds disclosure), Security (password reset), Logout, Account deletion; preserve existing rule controls and normalizers; remove `DemoBadge`/phase labels; all persistence per user.
7. **Component/page test updates + new tests** for new UI; keep existing behaviour tests green (adapt selectors/text as needed; guardrails updated for copy).
8. **Visual QA** at 5 viewports × both themes; keyboard/a11y audit; motion/reduced-motion check.

**Exit criteria:** all authenticated pages match specs/design system; existing 323-baseline behaviours covered by passing tests; camera/IndexedDB/analytics/coach intact.

### Phase 8 — Data & privacy architecture hardening

1. Namespaced persistence + session lock per user verified (implemented in Phase 5, hardened & tested here).
2. Logout/teardown sequence verified (camera tracks ended, session finalized, memory cleared, routes locked, history preserved).
3. Account deletion flow (local + cloud per decision), delete-all local data, export per user, retention per user.
4. Update CSP/network allowlist docs + hosting headers; `.env.example`; security sweep (no secrets, no media uploads, forbidden keys).
5. Update `PRIVACY_AUDIT.md` + `/privacy` copy to match verified behaviour; add privacy tests (cross-account isolation, export, logout).

**Exit criteria:** privacy checklist in `PRIVACY_ARCHITECTURE.md` §10 all checked with evidence.

### Phase 9 — QA, regression, release readiness

1. **Automated:** full Vitest suite (existing + new unit/integration/page), typecheck, lint, format, build.
2. **Playwright E2E** (new suite, preview build): auth flows (fake adapter and/or real Supabase test project), protected redirects, onboarding paths, theme switch/persistence/system, camera permission granted/denied/unavailable/disconnect/end-session tracks ended, logout cleanup, account isolation, no webcam uploads, responsive viewports, keyboard navigation, a11y checks, light/dark screenshots; keep existing Phase 5–9 harnesses passing (adjust expected text/routes where intentionally redesigned, keep assertions meaningful).
3. **Static audits:** network guard/worker/CSP checks, secrets scan, dependency/license audit + regenerate third-party notices (Supabase + fonts added).
4. **Manual verification:** real Supabase email delivery/verification/reset; real camera permission prompt in headed Edge; audible alerts optional; Safari/Firefox if required by owner (documented limits if not).
5. **Docs & deliverables:** final QA report, deployment guide (env vars, Supabase setup, hosting headers), README updates, cleanup temp files, ensure git state; do not commit/push unless asked (note: user asked only after stop-gate approval? committing/pushing follows team norms; confirm).

**Exit criteria:** QA report shows passing checks and explicit known limitations; provider-confirmed auth evidence recorded; release checklist complete.

---

## 4. File-level change map (expected)

| Area | Files (new/modified) | Notes |
| --- | --- | --- |
| Tokens/theme | `src/index.css`, `src/app/providers/ThemeProvider.tsx`, `public/theme-init.js`, `index.html`, fonts packages/files | CSP-safe external init script |
| Router/layouts | `src/app/router.tsx`, `src/app/layout/*` (new `PublicLayout`, `AuthLayout`, `OnboardingLayout`, `AppLayout`, `AppSidebar`, `AppTopbar`, `MobileDrawer`, `PublicHeader`, `PublicFooter`), redirects | Replace `AppShell.tsx` usage progressively |
| Auth | `src/domain/auth.ts`, `src/adapters/supabase-auth-client.ts`, `src/adapters/fake-auth-client.ts` (tests), `src/app/providers/AuthProvider.tsx`, `src/app/auth/guards.tsx`, `src/lib/safe-redirect.ts`, auth pages under `src/pages/auth/*`, `.env.example`, `vite.config.ts` | `@supabase/supabase-js` added Phase 5 |
| Public pages | `src/pages/public/{LandingPage,FeaturesPage,HowItWorksPage,PrivacyPage}.tsx`, marketing sections/components | No existing page logic lost |
| Onboarding | `src/pages/OnboardingPage.tsx`, `src/components/onboarding/*`, readiness hook | Reuses camera + vision client |
| App pages | Rewrite/adapt `DashboardPage.tsx`, `StudySessionPage.tsx`, `AnalyticsPage.tsx`, `SessionHistoryPage.tsx`, `AICoachPage.tsx`, `SettingsPage.tsx` + components | Keep business logic/services; tests adapted + added |
| Persistence | `src/adapters/indexeddb-repository.ts` (dbName factory/user scoping), `src/app/providers/AppProviders.tsx` → `AuthenticatedServicesProvider`, `src/application/session-lock.ts` (user-scoped key) | Existing tests updated for optional dbName/userId |
| Settings | `src/domain/settings.ts` (+ appearance/theme? theme separate, onboarding, focus prefs: defaultDuration, goal, weeklyTarget), tests | Bump version/normalizers carefully; per-user DB fresh |
| UI kit | `src/components/ui/*` additions (Input, Modal, Dropdown, Tooltip, Toast, Tabs, Accordion, Stepper, Progress, ScoreRing, ThemeToggle, PrivacyChip, …) | Tests for primitives |
| i18n | `src/i18n/*` per D-01 | Copy guardrails translated/extended |
| Docs/QA | `docs/redesign/*` updates, `docs/qa/*`, `docs/DEPLOYMENT.md`, `README.md`, `DEVELOPER_GUIDE.md`, `package.json` version `2.0.0` | Keep traceability |
| Tests/harnesses | existing `src/**/*.test.*`, `scripts/validation/*` (keep green), new `scripts/e2e/*.cjs` or extend validation harnesses | Playwright remains externally installed or added devDependency? Prefer documenting global Playwright as now; decide in QA plan |

---

## 5. Technical risks & mitigations (implementation)

| ID | Risk | Likelihood | Impact | Mitigation / contingency |
| --- | --- | --- | --- | --- |
| R-01 | CSP/network-guard vs Supabase Auth requests break sign-in | High if not planned | Blocker | Narrow exact-origin allowlist in CSP + guard; tests with lookalikes; verify early in Phase 5 with a small spike before building all UI; keep worker guard untouched |
| R-02 | COOP/COEP `require-corp` interferes with Supabase CORS responses | Medium | High | Verify in Phase 5 spike; if problem, test `Cross-Origin-Embedder-Policy: credentialless` or adjust COEP only with documented decision and regression run (MediaPipe/webworker needs COOP/COEP? MediaPipe worked without crossOriginIsolated in Phase 2; verify) |
| R-03 | Refactoring `AppProviders` to user-scoped services breaks 323 existing tests & session logic | Medium | High | Keep existing providers API injectable; add auth wrapper keyed by user; run tests after each sub-step; preserve provider exports/tests with default user for legacy tests |
| R-04 | IndexedDB namespacing migration / stale `focusmind` data confusion | Medium | Medium | DB-per-user; legacy untouched; tests for isolation; clear product copy; optional consented import later |
| R-05 | Sign-out teardown race leaving camera/session active or state inconsistent | Medium | High | Ordered teardown helper `teardownUserServices`; tests asserting tracks ended + routes locked; shell indicator clears |
| R-06 | Email verification/reset cannot be automated end-to-end without real mailbox; deliverability issues | High | Medium | Fake AuthClient tests + real-project manual verification; custom SMTP/SPF/DKIM docs; resend + spam hints; honest QA status |
| R-07 | Account deletion impossible client-side with anon key | High | Medium | Decide D-04; implement Edge Function with server-side secret or explicit copy; never claim unperformed deletion |
| R-08 | Language decision blocks/expands copy effort | High until D-01 | High | Resolve at STOP GATE; if English-first, budget copy migration + guardrail tests |
| R-09 | Theme flash/FOUT under strict CSP (no inline script) | Medium | Low | External `/theme-init.js` before main; CSS `prefers-color-scheme` fallback; self-hosted fonts with `font-display: swap` and preload |
| R-10 | Token migration misses hard-coded slate/blue classes → dark theme gaps | High (volume: 224 text-slate, 43 blue) | Medium | Systematic grep/checklist per component; visual QA both themes on every page; lint rule disallow palette utilities in redesigned paths; prioritize pages in Phase 7 |
| R-11 | Rewriting pages regresses FocusEngine/Alert/session behaviour or wording guardrails | Medium | High | Reuse services unchanged; adapt tests rather than weakening assertions; keep copy guardrail tests updated; regression harnesses |
| R-12 | Bundle size/perf regression (fonts, new deps, public assets) | Low–Med | Medium | Lazy routes, keep vision assets out of public/auth bundles, self-hosted fonts subset, measure dist & Lighthouse-like checks; avoid heavy UI libraries (no shadcn generator dependency bloat unless vetted) |
| R-13 | Onboarding camera test unreliable across browsers/devices | Medium | Medium | Reuse proven CameraService/error mapping; explicit states + limited-mode path; test with fake devices + real webcam; don't block completion on calibration if vision readiness fails (offer limited mode) |
| R-14 | Concurrent edits by other sessions/agents on the repo | Medium | Medium | Work in small commits; re-check `git status` before edits; coordinate owner; don't overwrite unrelated changes (note: another OpenCode session was active earlier on 2026-12-25) |
| R-15 | Supabase dependency/license/telemetry changes | Low | Low | Permissive MIT client; pin exact; regenerate notices; network tests ensure only auth endpoints contacted |
| R-16 | Provider rate limits lock out test accounts during QA | Medium | Low | Use dedicated test project/accounts; cooldown resend; don't brute force; document limits |

---

## 6. Effort & sequencing summary (indicative, not calendar commitment)

| Phase | Main output | Rough size |
| --- | --- | --- |
| 4 | Tokens, primitives, layouts, public site (4 pages), auth UI (5 screens), fake auth flows, tests | Large (≈ half of total UI work) |
| 5 | Supabase integration, guards, user-scoped services, CSP/guard changes, real-provider verification | Medium–Large |
| 6 | Onboarding 8 steps + camera readiness + limited mode | Medium |
| 7 | App shell + Dashboard/Focus/Analytics/Coach/Settings redesign preserving logic | Large |
| 8 | Privacy hardening: isolation, logout, deletion, export, copy, audits | Medium |
| 9 | QA suites, browser E2E, a11y/responsive/theme verification, docs, release report | Medium–Large |

Recommended order inside implementation: Phase 4 → quick Phase 5 auth-origin/CSP spike + provider setup → finish 5 → 6 → 7 → 8 → 9, with tests at every step.

---

## 7. What will NOT change

- MediaPipe Face Landmarker + EfficientDet-Lite0 int8 local inference in the classic worker; model/WASM self-hosting and SHA verification.
- Focus Engine temporal rules, Focus Score v1 formula (except additive settings fields), AlertManager cooldowns/channels, SessionManager state machine/recovery/lock semantics.
- IndexedDB schema v1 storage model (new: per-user DB name only), forbidden media-key rejection, export format v1 (local).
- Local deterministic `StudyCoachService` rules and keyword assistant (UI redesigned; no external LLM).
- Strict CSP/COOP/COEP baseline (only exact Supabase origin added to `connect-src` + guard allowlist), worker network guard, no telemetry/tracking, cautious wording guardrails.
- Existing docs/QA artefacts and validation harnesses remain as regression evidence (updated where UI copy/routes intentionally change).

---

## 8. Definition of Done for the programme

1. All pages/routes in `INFORMATION_ARCHITECTURE.md` implemented, guarded and responsive (390–1440 px, both themes).
2. All flows in `USER_FLOWS.md` work and are tested; auth verified with real Supabase provider (or explicitly reported pending if credentials unavailable — blocker reported honestly).
3. Onboarding works with camera and limited mode; Focus session preserves all states and safety guarantees.
4. Privacy architecture verified: per-user isolation, logout teardown, no webcam uploads, narrowed CSP/guard, deletion/export.
5. Existing 323 baseline tests (adapted where needed) + new unit/integration/E2E tests pass; lint/typecheck/format/build pass; no horizontal overflow; a11y checks pass.
6. Docs updated: `docs/redesign/*` as-built notes, `.env.example`, setup/deployment instructions (Supabase + headers + hosting), QA report, privacy audit, release notes; final deliverables summary presented to owner.
