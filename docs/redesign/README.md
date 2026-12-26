# FocusMind AI — Redesign Blueprint & Implementation Record (Phases 0–9)

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Status | **Phases 0–9 implemented and verified** (automated tests, production build, strict-CSP Playwright E2E in local demo mode) |
| Version | 2.0.0 |
| Baseline approved | Blueprint approved by owner (“make all the work done”); recommended decisions applied (see below) |
| Source changes | Application source implemented per plan; design wireframes and research remain under `docs/redesign/` and `research/` |

## Decisions applied during implementation

| Decision | Applied |
| --- | --- |
| **D-01 Language** | **English-first** — `src/i18n/fr.ts` (export kept for compatibility) translated to English preserving all keys/placeholders; copy guardrail tests updated to English. New public/auth/onboarding/app copy is English. |
| **D-02 Supabase project** | Supabase Auth adapter implemented (`@supabase/supabase-js`, PKCE, email verification, recovery, profile, optional delete-account function) and activated by `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`. Without credentials the app runs in a clearly labelled **local demo auth mode**. No live project credentials were supplied, so real-provider email verification/reset remains **pending provider verification** (documented in QA report). |
| **D-03 Legacy anonymous `focusmind` data** | Left untouched; new authenticated users use per-account DBs `focusmind_u_<userId>`. Legacy `focusmind` DB remains on disk but is not read by signed-in accounts. |
| **D-04 Account deletion** | Deletes all local user data + calls provider `deleteAccount` (local demo removes the demo account; Supabase adapter calls optional `delete-account` Edge Function and reports clearly when not configured). Local deletion always succeeds. |
| **D-05 Theme** | Default System; Light/Dark/System persisted in `localStorage` (`focusmind:theme`), pre-paint initialised by CSP-safe external `/theme-init.js`. |
| **D-06 OAuth** | Not implemented (email/password only). |
| **D-07 Pricing** | Omitted (single free account model). |
| **D-08 Routes** | `/` is public landing; `/dashboard`, `/focus`, `/analytics`, `/coach`, `/settings` authenticated. `/session` → redirects to `/focus`; `/history` → redirects to `/analytics?view=history` (session history tab). |
| **D-09 Onboarding gate** | Post-auth users go to `/onboarding`, which offers “Skip for now — explore the app” and full limited-mode path. |
| **D-10 Copy guardrails** | `copy-guardrails.test.ts` updated to English (cautious wording, no medical/attention claims, no fabricated AI capability). Coach keyword matching extended to English while keeping French phrases for backwards compatibility. |

## Deliverables in this folder

| Document | Phase | Contents |
| --- | --- | --- |
| [PROJECT_AUDIT.md](PROJECT_AUDIT.md) | 0 | Repository audit: stack, architecture, routes, data schema, UI system, tests, security constraints, gaps and risks |
| [RESEARCH_PLAN.md](RESEARCH_PLAN.md) | 1 | Method, REA + Playwright capture protocol, viewports, ethics/limits |
| [REFERENCE_ANALYSIS.md](REFERENCE_ANALYSIS.md) | 1 | Synthesis of Opal, Freedom, Centered (→ Sukha), Linear findings and recommendations |
| [UX_STRATEGY.md](UX_STRATEGY.md) | 2 | Vision, personas, principles, emotional arc, cross-cutting UX systems |
| [USER_FLOWS.md](USER_FLOWS.md) | 2 | 12 journey diagrams (Mermaid) + edge cases + state matrix + mobile navigation |
| [INFORMATION_ARCHITECTURE.md](INFORMATION_ARCHITECTURE.md) | 2 | Sitemap, routes, guarding rules, navigation architecture, page hierarchy |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | 3 | Tokens (light/dark), typography, spacing/radii/shadows/motion, component recipes, accessibility |
| [PAGE_SPECIFICATIONS.md](PAGE_SPECIFICATIONS.md) | 3 | Page-by-page specifications + acceptance checklist |
| [AUTH_ARCHITECTURE.md](AUTH_ARCHITECTURE.md) | 5 design | Supabase Auth design, guards, env vars, CSP/network allowlist, provider config, deletion options |
| [PRIVACY_ARCHITECTURE.md](PRIVACY_ARCHITECTURE.md) | 8 design | Data inventory, per-user IndexedDB namespacing, teardown, network boundary, export/delete/retention |
| [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | 4–9 | Roadmap, file map, decisions, risk register, DoD |
| [QA_PLAN.md](QA_PLAN.md) | 4–9 | Test matrix (auth/camera/onboarding/privacy/UI/regression), gates, evidence |
| [wireframes/index.html](wireframes/index.html) · [wireframes/screenshots/](wireframes/screenshots/) | 3 | Static interactive design preview (12 desktop boards both themes + 4 mobile 390 previews) |

## Implementation summary (what was built)

- **Design system & theming:** semantic CSS variables in `src/index.css` (light `#F7F8FC/#FFFFFF/#6D5CE8/#16A6B2`, dark `#111827/#17152B/#8B78FF/#54D6DF`, system mode), self-hosted Inter + JetBrains Mono, `ThemeProvider`/`useTheme`, CSP-safe `/theme-init.js`, tokenised primitives in `src/components/ui/` (Button, Badge, Alert, Card, Skeleton, Input/PasswordInput/Select/Textarea/Checkbox/Switch/RadioCard/SegmentedControl/FormField, Modal/ConfirmDialog/DangerConfirm/DropdownMenu/Tooltip, ToastProvider/ToastHost, Accordion/Progress/ScoreRing/PrivacyChip/ThemeToggle/ThemeOptionCard), legacy utility bridge so v1 components render correctly in dark mode.
- **Public website:** `PublicLayout`, `LandingPage` (hero, problem/solution, six feature cards, 3-step how-it-works, privacy band, FAQ accordion, final CTA, footer, illustrative product preview), `FeaturesPage`, `HowItWorksPage`, `PrivacyPage`; mobile menu drawer with Escape/focus handling.
- **Authentication:** domain `AuthClient` port, `LocalDemoAuthClient` (demo mode), `SupabaseAuthClient` (PKCE, redirects, error classification), `AuthProvider`/`useAuth`, `RequireAuth`/`PublicOnlyAuth` guards, safe-redirect helper, auth pages (`/auth/sign-up`, sign-in, forgot-password, reset-password, callback) with validation, loading/error/verification/recovery states and accessible fields.
- **Onboarding:** `/onboarding` 8-step flow — Welcome, Preferences, Camera explanation, explicit Camera permission (getUserMedia only on click; error mapping), live camera test, readiness check (stream/video/local processing), Alert preferences (explicit audio unlock), Completion — with resumable saved progress, skip/explore, limited mode, and full camera teardown on leave/finish.
- **Profile & sound preferences:** optional pseudo at sign-up and in Settings → Account & profile, local per-account profile photo upload (client-side square crop/resize to 256×256, no upload; shown in sidebar, mobile menu, dashboard greeting, account menu); onboarding sound alerts now unlock the shared WebAudioService and persist `audioEnabledByPreference` + visual rule flags into Settings so AlertManager actually plays tones during sessions; Settings adds a “Play test sound” button.
- **Application shell & pages:** redesigned `AppShell` (sidebar → mobile drawer, workspace nav, live session indicator, local privacy card, account menu, theme toggle, camera-active safety banner, sign-out confirmation when a session is active), `DashboardPage` (greeting, stats, weekly chart, score breakdown, coach recommendation, recent sessions, empty/error/recovered states), `StudySessionPage` (privacy strip + existing full session workspace), `AnalyticsRoute` (Overview + Session history tab; `/history` compatibility redirect), `AICoachPage` (Local coach · Rules-based badge, focus link), `SettingsPage` (Account & profile, Appearance, Camera & privacy, Data controls, Alerts & focus rules, Security, Sign out & Delete account with DangerConfirm).
- **Auth-aware local services:** `AppProviders` now namespaces IndexedDB by user (`focusmind_u_<userId>`, sanitized) when authenticated; public/auth pages do not mount persistence; authenticated subtree mounts per user id and unmounts/cleans on sign-out; sign-out stops session/camera then signs out; public/auth routes are guarded.
- **Network/security:** CSP extended only with exact `VITE_SUPABASE_URL` origin (when configured) + `font-src 'self' data:` for self-hosted inline font subsets; `network-guard.ts` allowlists only the exact configured Supabase origin (lookalikes blocked); worker guard unchanged; strict CSP/COOP/COEP preserved.
- **Environment:** `.env.example` (URL/anon key/optional redirect origin only — no secrets), `.gitignore` ignores `.env*` local files.
- **Tests added:** `profile-avatar.test.ts` (display names, pseudo validation, per-account avatar storage/validation), `safe-redirect.test.ts`, `auth-allowlist.test.ts`, `ThemeProvider.test.tsx`, `user-persistence.test.ts`, `AuthFlows.test.tsx`, `OnboardingPage.test.tsx`; page tests adapted to English/route changes; `copy-guardrails.test.ts` updated.
- **E2E:** `scripts/validation/redesign-e2e.cjs` — 61/61 checks passed against strict-CSP preview in local demo mode (see [docs/qa/REDESIGN_QA_REPORT.md](../qa/REDESIGN_QA_REPORT.md)).
- **Research artefacts:** `research/references/{opal,freedom,centered,linear}/` (REPORT.md + 22–24 screenshots + observations JSON + aria snapshot), `research/comparison/{UX_COMPARISON.md,PATTERN_LIBRARY.md}`, `research/evidence/EVIDENCE_INDEX.md`, `research/evidence/rea/rea-inspections.json`.

## Deviations from the blueprint (documented)

1. **Demo auth fallback:** because no Supabase credentials exist in this environment, the auth UI runs against a local demo adapter; real cloud auth (email verification/reset) is implemented but not live-verified. The app clearly displays “Demo mode” on auth/onboarding screens.
2. **Legacy DB decision:** the old anonymous `focusmind` DB is not migrated automatically; optional consented import remains a future enhancement.
3. **Account deletion cloud path:** implemented via optional `delete-account` Edge Function call; when not deployed, the UI reports honestly and cloud deletion requires admin action.
4. **Session history presentation:** kept as an embedded tab in `/analytics?view=history` while `/history` redirects there; v1 `SessionHistoryPage` internals reused (so its heading is “History”).
5. **Onboarding “calibration”** is a truthful readiness check (camera stream, video preview, local processing ready) rather than invented numeric thresholds; the repo had no user-facing calibration flow to reuse.
6. **Focus session UI** reuses the existing validated `SessionWorkspace` internals with a redesigned header/privacy strip and tokenised theme bridge, preserving all 8 existing behaviour tests; a full JSX rewrite of that 31 KB component was intentionally avoided to protect the verified vision/session logic.
7. **Wireframes** remain static design preview artefacts under `docs/redesign/wireframes/`; the implemented app is the live prototype.

## Final QA & verification

- `npm run typecheck` — passed
- `npm run lint` — 0 problems
- `npm run format:check` — passed on source/config (docs/research are Prettier-ignored by project config)
- `npm run test` — **39 files / 351 tests passed**
- `npm run build` — passed (Vite production build)
- `node scripts/validation/redesign-e2e.cjs` against strict-CSP preview — **61/61 checks passed**, zero external network requests, zero console/page errors, screenshots in `docs/qa/evidence/redesign/`
- Full details/limitations: [docs/qa/REDESIGN_QA_REPORT.md](../qa/REDESIGN_QA_REPORT.md)
