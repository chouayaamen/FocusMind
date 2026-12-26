# FocusMind AI — QA Plan (Redesign Phases 4–9)

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Status | Plan — to be executed from Phase 4 onward (after STOP GATE approval) |
| Baseline to preserve | 32 Vitest files / 323 tests; Playwright validation harnesses Phase 5–9; lint/typecheck/build green at commit `e546af7` |
| Related | `USER_FLOWS.md`, `PAGE_SPECIFICATIONS.md`, `AUTH_ARCHITECTURE.md`, `PRIVACY_ARCHITECTURE.md`, `QA_REPORT.md` (existing), `TEST_PLAN.md` (existing) |

---

## 1. Objectives

1. Verify every public, auth, onboarding and authenticated flow works, including error and edge states.
2. Prove regressions are absent in the local intelligence stack (Focus Engine, MediaPipe worker, object detection, IndexedDB, analytics, coach, alerts).
3. Prove security/privacy guarantees: no webcam uploads, narrow network allowlist, per-account isolation, clean logout teardown.
4. Prove UI quality: adaptive themes, responsive 390–1440 px without overflow, keyboard accessibility, semantic structure, contrast.
5. Produce honest evidence: pass/fail per check, known limitations, manual/provider-verified items explicitly listed.

---

## 2. Test levels & tooling

| Level | Tool | Scope | When |
| --- | --- | --- | --- |
| Static/type/lint/format | `tsc --noEmit`, ESLint, Prettier, build | All source | Every step / gate |
| Unit tests | Vitest 5 + jsdom | Domain, adapters, pure services, auth port/fake client, validators, safe-redirect, network guard, theme resolver, settings normalizers, copy guardrails | Each phase |
| Component/integration tests | Vitest + Testing Library | UI primitives, auth pages/flows (fake AuthClient), onboarding steps, dashboard/focus/analytics/coach/settings pages with injected fakes | Each phase |
| Browser E2E | External Playwright 1.59.1 (same pattern as `scripts/validation/*.cjs`) against `npm run preview` strict-CSP build | Full user flows, real browser APIs, camera fake Y4M/hardware, permissions, responsive screenshots, a11y heuristics, theme persistence | Phases 4 (public/auth UI), 5 (auth fake/real), 6–9 |
| Existing regression harnesses | `scripts/validation/phase5…9-*.cjs` | Vision/session/persistence/coach/privacy regressions | After every relevant change and at final gate |
| Static privacy/security audit | extend `phase9-static-audit.mjs` | Forbidden APIs, CSP checks, dependency/licenses, secrets, only auth adapter imports Supabase, no inline scripts, worker guard unchanged | Phase 8/9 |
| Manual verification | Human/owner | Real Supabase email delivery + verification + reset, real headed camera prompt, audible alerts, Safari/Firefox if required, account deletion server-side | Phase 5/9 |

**Test data & accounts:** unit tests use fakes (`fake-indexeddb`, fake camera/vision, fake AuthClient). E2E uses Y4M fake camera (`prototypes/phase2/.tmp/...` or generated fixtures via existing scripts), dedicated local profile; real-provider tests use a dedicated Supabase test project/accounts with documented credentials supplied out-of-band (never committed). No real user data; no production accounts.

---

## 3. Test matrix

### 3.1 Authentication & account flows (Phases 5/9)

| ID | Scenario | Level | Expected |
| --- | --- | --- | --- |
| AUTH-01 | Sign-up valid data → provider requires verification | Component + E2E | Verify-email state shown with email, resend button + cooldown; no session |
| AUTH-02 | Sign-up valid data → auto-confirm/dev project | Component + E2E | Session active → `/onboarding` |
| AUTH-03 | Sign-up validation: missing name, invalid email, short password, mismatch, terms unchecked | Unit + component | Inline errors, focus first invalid, values preserved, no provider call |
| AUTH-04 | Sign-up existing email / rate limit / network failure | Component | Mapped friendly error, retry allowed, no raw provider text |
| AUTH-05 | Email verification link → `/auth/callback` success | E2E (real project manual/automated if feasible) + component fake | Processing state → session → `/onboarding` (first time) or safe `next`; provider-confirmed |
| AUTH-06 | Expired/invalid/used verification link | Component + E2E fake | Actionable error screen + resend/back to sign-in; no fake success |
| AUTH-07 | Sign-in success | Component + E2E | Redirect `/dashboard` or safe `next`; session persisted across reload |
| AUTH-08 | Sign-in invalid credentials | Component + E2E | Generic inline error; password not echoed; allowed to retry |
| AUTH-09 | Sign-in unverified email | Component | Unverified state + resend action + cooldown |
| AUTH-10 | Sign-in network error / rate limit | Component | Error banner + retry; loading states stop; form usable |
| AUTH-11 | Forgot password request | Component + E2E fake | Neutral confirmation always (existing or non-existing email); back to sign in |
| AUTH-12 | Reset link → `/auth/callback` recovery → `/auth/reset-password` | Component + E2E fake/real | Valid recovery session reaches reset form; expired/missing session shows expired state + request new link |
| AUTH-13 | Reset password valid / weak / mismatch / provider rejection / success | Component + E2E | Inline errors or success state; success allows sign-in/continue; no stale session blanks |
| AUTH-14 | Resend verification with cooldown | Component | Button disabled during cooldown; status message; provider called once per unlock |
| AUTH-15 | Safe redirect `next` | Unit + component | Accepts `/focus`, `/analytics#history`; rejects `https://evil`, `//evil`, `/\evil`, `javascript:`, CRLF, backslashes; fallback `/dashboard` |
| AUTH-16 | Protected route unauthenticated | Component + E2E | Redirect to `/auth/sign-in?next=…`; after login lands on requested path |
| AUTH-17 | Auth route while signed in | Component | Redirect `/dashboard` or safe next |
| AUTH-18 | Session restoration after reload | E2E | Spinner then app with user; no flash of protected content; no login screen |
| AUTH-19 | Sign-out from account menu and Settings | Component + E2E | Camera stopped, session ended safely, routes locked, local history preserved; provider signOut called; tokens cleared |
| AUTH-20 | Sign-out provider failure | Component | Local state cleared, redirected to sign-in with truthful notice; camera off |
| AUTH-21 | Cross-tab sign-out | E2E (two pages) | Other tab detects sign-out → protected route redirects; camera/session teardown |
| AUTH-22 | Real-provider smoke (sign-up → verify email → onboarding → logout → sign-in → forgot → reset) | Manual with Supabase project | Provider emails received/links work; evidence recorded in QA report; limitation if unavailable |

### 3.2 Onboarding (Phase 6)

| ID | Scenario | Level | Expected |
| --- | --- | --- | --- |
| ONB-01 | 8-step happy path with camera granted | Component + E2E fake camera | Steps progress, settings saved, completion → `/dashboard`/`/focus`, `onboardingCompletedAt` set |
| ONB-02 | Camera denied at step 4 | Component + E2E (deny permission/injected NotAllowedError) | Plain explanation, retry possible, “Continue without camera” → limited mode steps |
| ONB-03 | Camera unavailable (no device / busy / insecure context) | Component + E2E | Mapped message, retry + limited mode; no dead end |
| ONB-04 | Camera disconnected during test | E2E/component | Error state with retry/limited option; tracks stopped |
| ONB-05 | Refresh mid-onboarding | Component + E2E | Resumes at saved step with answers preserved |
| ONB-06 | Back/Continue navigation, validation on preferences | Component | Data persists correctly; cannot skip required choices unnoticed |
| ONB-07 | Alert preferences: visual default on, sound off; enable sounds requires explicit unlock click; test chime | Component + E2E | `AudioContext` unlock only on click; failed unlock message; settings saved |
| ONB-08 | Readiness/calibration check | Component + E2E fake worker | Shows progress → ready; worker error → retry/limited mode; no invented metrics |
| ONB-09 | Completion summary reflects choices; rerun onboarding from Settings | Component | Summary matches settings; rerun works and updates completion |
| ONB-10 | Skip “explore first” & onboarding gate for `/focus` | Component + E2E | Dashboard/settings/analytics accessible; `/focus` prompts setup (or allows limited manual setup per final rule) |
| ONB-11 | Keyboard-only onboarding at 390/1440, both themes | E2E | All controls reachable, focus visible, no horizontal overflow |

### 3.3 Camera & focus session (Phases 7/9)

| ID | Scenario | Level | Expected |
| --- | --- | --- | --- |
| CAM-01 | Permission granted: explicit click starts camera | E2E (fake camera/hardware) | Request only after click; preview ready; no request on page load/signup |
| CAM-02 | Permission denied | E2E/component | `CAMERA_PERMISSION_DENIED` friendly state; limited path; no active indicator |
| CAM-03 | Camera not found | E2E/component | `CAMERA_NOT_FOUND` message; retry/limited |
| CAM-04 | Camera busy/unreadable | E2E/component | `CAMERA_BUSY_OR_UNREADABLE`; retry/limited |
| CAM-05 | Track disconnected/ended mid-session | E2E | Error state, all tracks ended, active indicator removed, retry/continue limited/end available |
| CAM-06 | Pause/resume/end session | Component + E2E | Timer freezes/resumes; end confirmation; tracks stopped on end; summary shown; saved locally |
| CAM-07 | Hidden tab auto-pause | E2E | Auto-pauses, never auto-resumes; notice on return |
| CAM-08 | Status states: Focused / Possible distraction / Attention needed / Camera unavailable / Paused / Limited | Component + E2E with fixtures | Chip text/icon + calm styling; alerts only for confirmed events; cautious wording |
| CAM-09 | Camera teardown on logout / navigation away / page hide / sign-out during session | E2E | All tracks `ended`; session finalized per rules; no lingering camera indicator |
| CAM-10 | Second tab / session lock | E2E | Lock notice; no two active sessions for same user; per-user lock key doesn't block other account |
| CAM-11 | Recovery after reload during session | E2E | Interrupted session recovered from last checkpoint, no extrapolation; dashboard notice |
| CAM-12 | Limited mode session | E2E/component | Manual timer only; no score/events fabricated; summary explicitly says no detection |

### 3.4 Privacy & data (Phases 5/8/9)

| ID | Scenario | Level | Expected |
| --- | --- | --- | --- |
| PRIV-01 | Network isolation during public/auth/app use | E2E request interception + static audit | Only same-origin + exact Supabase origin (auth actions) requests; no MediaPipe telemetry; no third-party/font/CDN/tracker requests |
| PRIV-02 | No webcam upload/media persistence | Static audit + E2E + IDB inspection | No fetch/XHR with media; IDB records/export contain no media keys/blobs; forbidden keys rejected |
| PRIV-03 | Per-account IndexedDB isolation | E2E (account A → logout → account B) + component | B sees empty history/settings; DB names `focusmind_u_<A|B>`; A data intact after B deletes theirs |
| PRIV-04 | Export per user | E2E/component | Only signed-in user's records; valid JSON v1; no media; download works |
| PRIV-05 | Delete single session / delete all local data | E2E/component | Confirmations required; cascades; user-scoped; settings reset appropriately; disabled during active session |
| PRIV-06 | Logout behavior | E2E | Tracks stopped, session safe, memory cleared, protected routes locked, local history preserved; banner gone |
| PRIV-07 | Account deletion | Component + E2E local + manual cloud | Typed/checkbox confirm; local DB deleted; sign-out; cloud deletion performed only if implemented (truthful copy); failures reported |
| PRIV-08 | CSP/network guard allowlist | Unit + E2E headers | Supabase exact origin allowed; lookalikes/CDN/telemetry blocked; worker guard identical; headers present on all responses (preview + documented host config) |
| PRIV-09 | Secrets & dependency audit | Static audit | No service role/private keys in repo/bundle/env example; licenses generated; Supabase/font deps permissive |
| PRIV-10 | Legacy `focusmind` DB untouched/not read by new app | Component/E2E | Signed-in user DB name doesn't read legacy data; per D-03 decision |

### 3.5 UI, theme, responsive, accessibility (Phases 4–9)

| ID | Scenario | Level | Expected |
| --- | --- | --- | --- |
| UI-01 | Light theme across all pages | E2E screenshots + component | Tokens applied; contrast AA per DESIGN_SYSTEM checks |
| UI-02 | Dark theme across all pages | E2E screenshots + component | No white flashes/slabs; charts/inputs/modals/sidebars/drawers themed; contrast AA |
| UI-03 | System theme follows `prefers-color-scheme` | E2E emulation + component | Default resolves to system; changes live with emulation |
| UI-04 | Theme persistence | E2E reload/new context + component | Explicit Light/Dark persists (account settings + cached mirror); System stored as System; account theme applies after sign-in; no flash under CSP |
| UI-05 | Responsive 1440×900, 1280×800, 1024×768, 768×1024, 390×844 | E2E all pages/themes | No horizontal overflow (`scrollWidth <= innerWidth`), no clipped controls, usable layouts, ≥44 px mobile targets |
| UI-06 | Keyboard navigation | E2E | Skip link first; tab order logical; visible focus rings; menus/drawers/modals trap & restore focus; Escape closes; no keyboard trap |
| UI-07 | Accessibility audit | Static/a11y helpers + E2E | One visible H1, logical headings, landmarks, labelled controls/charts, alt/aria-hidden for decorative, AA contrast, reduced-motion respected |
| UI-08 | Forms states | Component | Default/focus/error/disabled/loading for all inputs; password visibility toggle; labels + aria-describedby |
| UI-09 | Component states: buttons (primary/secondary/ghost/destructive), cards, modals, dropdowns, tooltips, badges, toasts, skeletons, nav | Component | Render/interaction/keyboard matches DESIGN_SYSTEM recipes |
| UI-10 | Error/empty/loading states each page | Component + E2E | Defined in PAGE_SPECIFICATIONS present and accessible; no raw exceptions; retries work |
| UI-11 | Public site quality | E2E | No popups/autoplay video/trackers; hero CTA + secondary CTA work; mobile nav drawer accessible; FAQ accordion keyboard-operable; footer links valid |
| UI-12 | Reduced motion | E2E emulation | Animations/shimmer/pulse disabled; no layout breakage |

### 3.6 Regression (existing product logic)

| ID | Area | Evidence requirement |
| --- | --- | --- |
| REG-01 | Focus Engine temporal rules (blink vs prolonged closure, phone, face absence, head orientation opt-in) | Existing `focus-engine.test.ts` unchanged/passing; fixtures in browser |
| REG-02 | Focus Score v1 formula/weights/insufficient data/coverage | Existing `focus-score.test.ts` passing; score display matches |
| REG-03 | MediaPipe Face Landmarker + EfficientDet local worker | Existing Phase 5/6/9 browser harnesses passing (or updated selectors only, same assertions); zero external requests |
| REG-04 | Camera lifecycle/track stop on all paths | `camera-service.test.ts`, Phase 6/9 harness, new CAM tests |
| REG-05 | SessionManager state machine, checkpoints, recovery, hidden-tab auto-pause, lock | `session-manager*.test.ts`, `session-lock.test.ts`, Phase 6/7 harness; new E2E |
| REG-06 | IndexedDB repository: schema/migrations/forbidden keys/export/delete/retention | `indexeddb-repository.test.ts` updated for namespaced dbName; `privacy-service.test.ts`; per-user tests |
| REG-07 | Analytics aggregations/charts/filters/comparison | `analytics-service.test.ts`, `AnalyticsPage.test.tsx` adapted; new specs |
| REG-08 | AI Coach rules/assistant/refusals/evidence | `study-coach-service.test.ts`, `AICoachPage.test.tsx` adapted; honesty label test |
| REG-09 | Alerts/audio/cooldown/wording guardrails | `alert-manager.test.ts`, `audio-service.test.ts`, `copy-guardrails.test.ts` (translated/extended) |
| REG-10 | Settings normalization/thresholds/validation | `settings*.test.ts`, `SettingsPage.test.tsx` adapted |
| REG-11 | Full quality command chain | `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test`, `npm run build` all pass at final |

---

## 4. Browser/device matrix

| Environment | Required | Notes |
| --- | --- | --- |
| Microsoft Edge 159 / Chromium 147 headless (Windows 11 reference machine) | **Required** | Primary automated harness environment (same as v1.0.0 QA) |
| Chromium headed (real webcam) | Required manual check | Native permission prompt + preview + stop |
| Firefox / Safari | Best effort / only if owner requires | Document results honestly if not run; WPAPI/camera differences documented |
| Viewports | 1440×900, 1280×800, 1024×768, 768×1024, 390×844 | All pages × both themes for key screens; full state coverage for critical flows |
| Reduced motion / high contrast(optional) | Reduced motion required via emulation | High contrast/forced-colors best effort |

---

## 5. Gates & exit criteria

| Gate | After | Must pass |
| --- | --- | --- |
| Gate 4 (Public & auth UI) | Phase 4 | Typecheck/lint/tests/build; public/auth component tests; E2E visual/a11y/responsive/theme checks; zero external requests; copy guardrails updated |
| Gate 5 (Auth integration) | Phase 5 | Fake-client tests + real-provider verification (or explicit pending blocker reported); CSP/header/network tests; safe redirect + guard tests; existing harnesses green; secrets audit |
| Gate 6 (Onboarding) | Phase 6 | ONB-01…11 pass; camera track cleanup; limited mode |
| Gate 7 (App redesign) | Phase 7 | Page specs acceptance checklists; REG-01…11 pass; E2E focus/camera/dashboard/analytics/coach/settings; a11y/responsive/theme |
| Gate 8 (Privacy) | Phase 8 | PRIV-01…10 pass; PRIVACY_ARCHITECTURE checklist complete; docs/privacy copy match implementation |
| Gate 9 (Final QA & release) | Phase 9 | Full automated suites + E2E + static audit pass; known limitations documented; QA_REPORT updated; deliverables list complete |

**Defect triage:** P0 (data loss, camera/privacy breach, auth bypass) stop-ship; P1 (broken core flow, severe a11y blocker) fix before gate; P2 (visual/edge issue) fix or document; P3 backlog. Any waived item documented with reason and owner.

---

## 6. Evidence & reporting

- Store new E2E artifacts under `docs/qa/evidence/` or `research/redesign-evidence/phaseN/` (JSON results + screenshots) — choose one location and keep it consistent; do not commit secrets or personal emails from real-provider tests (redact).
- Update `docs/qa/QA_REPORT.md` with: environment, commands run, pass/fail counts, provider verification status (what was verified live vs fake), defects found/fixed, known gaps, screenshots index.
- Static audit output: JSON + summary in QA report.
- Final deliverables message to owner: list of all deliverables from brief §13 with paths and verification status.

---

## 7. Risks to QA validity

- Testing only with fake camera/AuthClient can miss real browser/provider behavior → mandatory real-provider + headed-camera manual checks where available.
- Headless font/color/animation differences → take screenshots in headed browser if visual judgement needed.
- Parallel edits/agents → confirm working tree state before/after test runs; don't attribute unrelated changes.
- Time-limited manual checks → record exact scope and any unverified areas honestly (never mark unverified as passed).
