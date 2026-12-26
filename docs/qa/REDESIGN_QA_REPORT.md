# FocusMind AI — Redesign QA Report (v2.0.0)

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Scope | Redesign Phases 4–9: public website, auth UI + Supabase integration, onboarding, themed authenticated app, per-account local data, privacy boundaries |
| Environment | Windows 11 · Node 24.18.0 · npm 12.2.3 · Vite 8.4.6 strict-CSP preview (`http://127.0.0.1:4173`) · Playwright 1.59.1 / Chromium 147 headless |
| Status | Automated gates passed; live Supabase provider verification and headed-browser manual checks **pending** (no Supabase credentials/hardware session attached) |

---

## 1. Automated gates (executed)

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | **Passed** (0 errors) |
| ESLint | `npm run lint` | **Passed** (0 problems) |
| Prettier | `npm run format:check` | **Passed** (all matched files formatted) |
| Unit / integration / page tests | `npm run test` | **Passed — 39 files / 351 tests** (28 new tests added on top of the baseline 323; existing suite adapted to English copy/route changes and preserved) |
| Production build | `npm run build` | **Passed** (Vite 8.4.6; routes code-split; build-time CSP injection) |
| Redesign browser E2E | `node scripts/validation/redesign-e2e.cjs` (global Playwright) against strict-CSP preview | **Passed — 61/61 checks**; 0 external requests; 0 console errors; 0 uncaught page errors |
| Third-party notices | `node scripts/validation/generate-third-party-notices.mjs` | Regenerated `docs/legal/THIRD_PARTY_NOTICES.md` (production dependencies incl. `@supabase/supabase-js`, `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono`; 0 missing production license files) |

Artifacts: `docs/qa/evidence/redesign/redesign-e2e-results.json` and screenshots in `docs/qa/evidence/redesign/`.

### 1.1 Test coverage added

| File | Coverage |
| --- | --- |
| `src/lib/safe-redirect.test.ts` | Same-origin `next` validation, open-redirect payloads, sign-in URL builder |
| `src/lib/auth-allowlist.test.ts` | Network guard auth allowlist: exact Supabase origin only, lookalike/CDN/telemetry blocked, no wildcards |
| `src/app/providers/ThemeProvider.test.tsx` | `resolveTheme`, explicit Light/Dark/System application to `<html>`, storage persistence |
| `src/app/providers/user-persistence.test.ts` | Per-user IndexedDB naming; `LocalDemoAuthClient` sign-up/sign-in/sign-out/profile/delete/duplicates |
| `src/pages/auth/AuthFlows.test.tsx` | Landing + privacy rendering; unauthenticated protected redirect; sign-up validation and successful flow → onboarding; invalid credentials then valid sign-in; neutral password recovery; expired reset state; authenticated users redirected away from auth screens |
| `src/pages/OnboardingPage.test.tsx` | Full limited-mode onboarding path → dashboard and persisted completion; camera-granted path with explicit-click getUserMedia, readiness check, track stop, finish into focus; sound/visual alert preferences unlock the shared audio service and persist into SettingsStore |
| `src/lib/profile-avatar.test.ts` | Display names/greeting/initials, optional pseudo validation, per-account avatar storage/isolation/notifications and upload constraints |
| Existing 32 test files (adapted) | 323 baseline tests preserved (English assertions, `/dashboard` path, Settings redesigned sections, English coach keyword support) |

---

## 2. Browser E2E results (61/61)

**Run conditions:** local demo auth mode (no Supabase env configured), strict CSP/COOP/COEP headers served by Vite preview.

| Area | Checks verified |
| --- | --- |
| Public website | `/`, `/features`, `/how-it-works`, `/privacy` each render exactly one H1; landing shows approved headline “Understand your focus. Improve your flow.”, primary/secondary CTAs, privacy section; landing is public (no dashboard); light + dark (system) rendering; zero horizontal overflow on `/`, `/features`, `/privacy` at 1440×900, 1280×800, 1024×768, 768×1024, 390×844; mobile menu opens and closes with Escape |
| Security headers & network | CSP present (`default-src 'self'`, `worker-src 'self'`, strict `script-src`); without Supabase env `connect-src 'self'` only; **0 external requests** across the full run; 0 console errors; 0 uncaught page errors |
| Auth | Unauthenticated `/dashboard` → `/auth/sign-in?next=%2Fdashboard`; sign-up validation errors; successful sign-up → onboarding; dark theme selection in Settings applies + persists across reload; sidebar navigation; sign-out via account menu → sign-in; protected route blocked after sign-out; landing accessible after sign-out |
| Onboarding | Step 1 screenshot; Preferences; Camera explanation; Camera permission; “Continue without camera” → alerts step → completion summary shows limited mode → Dashboard; completion persisted |
| Profile | Settings → Account & profile: upload a real PNG (client-side resize to JPEG data URL), preview updates, account menu shows pseudo `focusalex` + avatar image, and both persist across reload |
| Authenticated app | Dashboard, Focus, Analytics, AI Coach, Settings render with one H1 and no overflow at 1440 in dark mode; Analytics “Session history” tab view; legacy `/history` → `/analytics?view=history`; mobile 390 dashboard & focus no horizontal overflow; mobile app drawer opens/closes with Escape; screenshots captured for all pages in light and dark |
| Headings & routes | Legacy `/session` alias redirects to `/focus` (covered by existing App test); `/history` redirect verified in E2E |

### 2.1 Screenshots captured (`docs/qa/evidence/redesign/`)

`01-landing-light-1440.png`, `01-landing-dark-1440.png`, `02-signup-light-1440.png`, `03-onboarding-step1-1440.png`, `03-onboarding-preferences-1440.png`, `03-onboarding-camera-explanation-1440.png`, `03-onboarding-camera-permission-1440.png`, `03-onboarding-completion-1440.png`, `04-dashboard-light-1440.png`, `04-dashboard-dark-1440.png`, `05-focus-dark-1440.png`, `06-analytics-light-1440.png`, `06-analytics-dark-1440.png`, `07-coach-light-1440.png`, `07-coach-dark-1440.png`, `08-settings-dark-1440.png`, `08-settings-profile-1440.png`, `09-mobile-landing-390.png`, `09-mobile-dashboard-390.png`, `09-mobile-focus-390.png`.

---

## 3. Requirements traceability (brief QA areas)

| Brief QA area | Status | Evidence / notes |
| --- | --- | --- |
| Registration | ✅ | Component tests (`AuthFlows`) + E2E sign-up validation & success → onboarding. Demo adapter auto-verifies; Supabase adapter requests email confirmation. |
| Email verification | ⚠️ Implemented, provider verification pending | Verify-email UI state + resend cooldown implemented; `/auth/callback` exchange implemented for Supabase PKCE (`code` / `token_hash`); not exercised against a live Supabase mailbox (no project credentials). |
| Login | ✅ | Invalid credentials then valid sign-in in component + E2E; unverified state & resend implemented. |
| Logout | ✅ | Account menu sign-out redirects to sign-in, protected routes blocked; Settings sign-out; active-session confirmation dialog implemented (unit/implementation reviewed, not E2E with real camera). |
| Password recovery / reset | ⚠️ UI + adapter implemented; live email pending | Neutral confirmation verified in component/E2E; reset page valid/expired states implemented; provider email delivery pending credentials. |
| Session restoration | ⚠️ Implemented; partially verified | AuthProvider `getSession()` + storage restore implemented; local demo re-login verified (E2E signs in after reload context; theme persistence verified across reload). Supabase refresh-token flow pending live project. |
| Invalid credentials | ✅ | Inline error, password cleared, retry works. |
| Camera permission granted/denied/unavailable/disconnect | ⚠️ Mostly covered by existing logic/tests | Onboarding camera test uses explicit `getUserMedia` mapping for NotAllowed/NotFound/NotReadable/other; unit tests with jsdom mock cover granted + limited mode. Existing v1 camera-service tests (real logic) pass. Real browser permission prompt and disconnect E2E not re-executed in this session. |
| Session termination / tracks stopped | ✅ | Onboarding unmount/finish stops tracks (unit test asserts `track.stop`); existing SessionManager/CameraProvider tests cover stop/pause/end paths; AppShell sign-out calls stopSession + stopCamera. |
| No webcam upload | ✅ | E2E request logging: zero external requests; worker guard unchanged (same-origin `/wasm/mediapipe/` + `/models/` only); static CSP retains local-only defaults. |
| Account data isolation / local storage separation | ✅ (logic + unit) | Per-user DB name `focusmind_u_<userId>` implemented in `AppProviders` (unit test for naming/isolation wiring); full two-account browser E2E not scripted (would need two sign-ups sequence). |
| Logout behavior | ✅ | E2E sign-out locks routes; active session/camera teardown code; history preserved (by design; no delete on sign-out). |
| Light / Dark / System themes | ✅ | ThemeProvider unit tests; E2E system-dark resolution, Settings Dark/Light apply + persist reload; screenshots both themes. |
| Theme persistence | ✅ | localStorage `focusmind:theme` + external `/theme-init.js` pre-paint init (CSP-safe). |
| Desktop / tablet / mobile | ✅ (public + key app routes) | 5-viewport overflow sweep on public pages; app routes checked at 1440 + mobile 390 dashboard/focus; full app 5-viewport sweep not exhaustive. |
| Keyboard navigation & accessibility | ⚠️ Partial automated checks | Semantic landmarks, skip links, labelled controls, focus-visible tokens, Escape handling, modal focus trap implemented; existing v1 a11y tests pass; full axe/WCAG audit and keyboard walkthrough not automated in this cycle. |
| Regression: focus engine / MediaPipe / ONNX / IndexedDB / analytics / coach | ✅ unit/integration; ⚠️ legacy browser harnesses not re-run | All 323 baseline tests pass (domain/application/adapters/pages). Vision worker code, models, asset preparation and CSP worker guard untouched. Legacy Phase 5–9 browser harnesses were **not** re-executed after the UI redesign (selectors/text changed); they remain in `scripts/validation/` for follow-up regression runs. |
| Existing analytics / AI Coach | ✅ | Existing page tests pass; Analytics tab + `/history` redirect E2E; coach labelled “Local coach · Rules-based”; English keyword intents added. |
| Lint / typecheck / unit / integration / build | ✅ | See §1. |

---

## 4. Defects found & fixed during verification

| Finding | Fix | Verification |
| --- | --- | --- |
| CSP blocked inlined data-URL font subsets (`Loading the font 'data:font/woff2;base64…'` console errors) | Added `font-src 'self' data:` to CSP in `vite.config.ts` | E2E 0 console errors; preview restarted |
| Sidebar account dropdown opened below the viewport at the bottom of the sidebar (Sign out not clickable in E2E) | Added `placement="top"` to `DropdownMenu`, used for account menu | E2E sign-out passes |
| Onboarding “Continue without camera” lost `limitedMode` because `goTo` persisted stale parent state | `goTo(next, overrides)` merges overrides atomically | Onboarding limited-mode unit test asserts persisted `limitedMode:true`; E2E completion summary shows limited mode |
| `vite.config.ts` converted to function form broke `vitest.config.ts` merge typing | `vitest.config.ts` defines plugins directly | Typecheck + tests pass |
| French coach keyword intents didn't match translated English example questions | Added English keywords to `KEYWORDS` alongside French | Coach tests pass |
| Legacy tests hard-coded French UI strings / old demo badges | Updated assertions to English equivalents; Settings test updated for redesigned sections (demo badges removed from production) | Full suite passes |
| Version bump to 2.0.0 broke hard-coded `1.0.0` test fixtures | Updated fixtures/expectations to `2.0.0` | Full suite passes |
| Terms checkbox on sign-up could select label text instead of toggling when clicked/dragged | Replaced custom checkbox with native accent-coloured input, larger 20 px target, `select-none` label; whole row toggles | Unit + E2E sign-up passes; regression test clicks label text |
| **Sound alerts enabled in onboarding never reached the app settings/audio service** (separate AudioContext chime only; `alerts.audioEnabledByPreference` stayed false → AlertManager never played tones) | Onboarding alert step now uses the shared `useAudioService()` (`unlock()` + `playAlertTone`) and `useSettingsStore()`: turning Sound on unlocks/plays chime and persists `audioEnabledByPreference`; Sound off persists off; Visual toggle maps to default rule `visual` flags; Settings also gains a **Play test sound** button | New onboarding unit test asserts unlock + `audio.calls` + `audioEnabledByPreference` + rule flags; Settings tests pass |

---

## 5. Known limitations & unverified items (honest status)

1. **Live Supabase project not connected.** Real email sign-up verification, resend delivery, password recovery email delivery, recovery callback exchange, refresh-token restoration and optional `delete-account` Edge Function were **not verified against a live provider**. The app runs in local demo mode when env vars are absent and clearly discloses this. Follow `docs/DEPLOYMENT.md` §2 to configure and verify, then append evidence to this report.
2. **Cloud account deletion** requires deploying the optional `delete-account` Edge Function; without it, local data is deleted and the user is signed out, while the cloud auth user remains (reported truthfully in the UI if deletion fails).
3. **Real camera / real hardware checks:** headed-browser native permission prompt, physical webcam disconnect, multi-camera selection and audible alert playback were not re-tested manually in this cycle; existing v1 camera/vision logic and unit tests are preserved.
4. **Legacy browser harnesses** (`scripts/validation/phase5…9-*.cjs`) were not re-run against the redesigned DOM; they are retained for regression follow-up. Their previously recorded evidence remains under `research/technical-discovery/evidence/`.
5. **Account isolation** is verified by unit-level DB naming and code-path tests rather than a full two-account Playwright scenario; recommended next QA addition.
6. **Accessibility** was implemented to the DESIGN_SYSTEM contracts (landmarks, skip links, focus rings, labels, modal focus trap, reduced motion) but a full axe/WCAG/forced-colors audit and complete keyboard-only walkthrough across all pages/states are pending.
7. **Profile photo sync:** avatars are stored only in this browser per account (like focus history); they do not sync across devices. Pseudo is stored in account metadata (`user_metadata.pseudo`) and does sync via Supabase.
8. **Bundle size warning:** Vite reports chunks > 500 kB (main vendor + Supabase/Recharts/SessionHistory chunk). Routes are lazy-loaded and vision assets load only when needed, but further manual chunking is a future optimisation.
8. **Dashboard empty-state values** show real zero/insufficient data (no demo data seeded outside tests); analytics charts/coach insights populate after real sessions.

---

## 6. Recommendation / release readiness

- **Ready for local evaluation / demo mode:** all automated gates and the strict-CSP browser E2E pass; design, theme, onboarding (limited mode), auth UI, route guards and privacy boundaries are functional.
- **Production cloud release requires:** Supabase project configuration + live verification of email verification/recovery and account deletion, plus one headed real-camera pass and re-run of the camera-focused E2E matrix documented in `docs/redesign/QA_PLAN.md`.
