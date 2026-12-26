# FocusMind AI — Project Audit (Redesign Phase 0)

| Field | Value |
| --- | --- |
| Audit date | 2026-12-25 |
| Repository | `C:\Users\choua\OneDrive\Desktop\Projects\FocusMind` |
| Commit audited | `e546af7` — *Complete FocusMind AI v1.0.0: vision, sessions, persistence, coach, QA and release docs* |
| Branch | `main` tracking `origin/main` (`https://github.com/chouayaamen/FocusMind`) |
| App version | `1.0.0` (release candidate) |
| Method | Direct read of repository docs, configuration and source; measured baseline commands (`npm run typecheck`, `npm run lint`, `npm run test`); review of existing production screenshots. No application source was modified. |
| Scope | Baseline for the "Complete Product Redesign & Implementation" programme (public website, welcome page, cloud authentication, onboarding, authenticated app redesign, adaptive theme). |

> **Evidence rule.** This audit only reports facts observed in the repository or from commands run during the audit. Where the redesign brief and the repository disagree, both are stated and the gap is labelled.

---

## 1. Executive summary

FocusMind AI v1.0.0 is a **mature, well-documented, local-first French-language study companion** built as a React + TypeScript + Vite SPA. It already implements a complete, verified local product loop:

- explicit-gesture webcam capture → classic Web Worker running MediaPipe Face Landmarker + EfficientDet-Lite0 int8 → compact observations → temporal Focus Engine → visual/audio alerts;
- session state machine with pause/resume/end/error recovery, hidden-tab auto-pause, cross-tab lock, IndexedDB checkpoints and crash recovery;
- explainable behavioural Focus Score v1, local analytics, history reports, deterministic local AI Coach and privacy controls (export, delete, retention);
- strict local-only CSP/COOP/COEP headers, a runtime network guard on the main thread and in the vision worker, and mature docs/QA artefacts.

What **does not exist yet** and is required by the redesign brief:

1. A **public marketing website** (`/`, `/features`, `/how-it-works`, `/privacy`). Today `/` is the authenticated-style dashboard; there are no public pages.
2. **Cloud authentication** (Supabase Auth: registration, email verification, sign-in/out, password recovery/reset, session persistence, protected routes). There is no auth SDK, no account model, no `.env*` file and no protected routing.
3. **Onboarding** (`/onboarding`) and camera permission flow outside a study session.
4. **Adaptive theming** (light/dark/system) and design tokens. Today the UI is light-only, hard-coded Tailwind slate/blue classes (`dark:` count: 0).
5. **User-namespaced local data** (IndexedDB currently uses one global `focusmind` database with no user identifier) and account-scoped logout/cleanup/deletion.
6. **New route structure and information architecture** from the brief (`/dashboard`, `/focus`, `/coach`, `/settings`, `/analytics`; existing are `/`, `/session`, `/analytics`, `/history`, `/coach`, `/settings`).
7. **The premium "Intelligent Focus Environment" visual identity** (Inter / JetBrains Mono, violet/cyan tokens, reusable component library incl. modal, dropdown, tooltip, toast, inputs, navigation). Today the UI is a clean but prototype-flavoured slate/blue dashboard with internal phase badges ("Phase 7 · Sessions, stockage et analytique", `DemoBadge` on settings panels) and only 7 small UI primitives.
8. **English/general public copy**: all UI copy is French, centralized in `src/i18n/fr.ts`; the brief's taglines and public pages are English. Internationalization strategy is an open decision (see `OPEN_QUESTIONS.md` and `docs/redesign/IMPLEMENTATION_PLAN.md`).

The baseline is green: **typecheck passes, ESLint passes, 32 Vitest files / 323 tests pass**, production `dist/` builds 30 files (~23.8 MB including self-hosted WASM/models). Any redesign must preserve this local-first intelligence and its privacy guarantees while adding cloud identity.

---

## 2. Sources inspected

| Area | Files read |
| --- | --- |
| Project instructions | `OpenCode_Master_Instructions.md`; **no `AGENTS.md`, `CLAUDE.md` or `.cursorrules` exists** at the repository root (verified by directory listing) |
| Top-level docs | `README.md`, `DEVELOPER_GUIDE.md`, `RELEASE_NOTES.md`, `USER_GUIDE.md`, `OPEN_QUESTIONS.md` (index), `REQUIREMENTS_TRACEABILITY.md` (index), `docs/README.md` |
| Specs | `docs/specifications/FocusMind_AI_PRD.pdf`, `docs/specifications/FocusMind_AI_OpenCode_Roadmap.pdf` (copies at root too) |
| Architecture | `docs/architecture/ARCHITECTURE.md` (headings/contracts), `docs/architecture/DATA_MODEL.md`, `docs/architecture/EVENT_TAXONOMY.md`, `docs/architecture/FOCUS_SCORING_SPEC.md`, `docs/architecture/ADR/ADR-0001…0012` |
| QA / deployment | `docs/qa/QA_REPORT.md`, `docs/qa/PRIVACY_AUDIT.md` (sections), `docs/qa/TEST_PLAN.md`, `docs/qa/PERFORMANCE_REPORT.md`, `docs/qa/RELEASE_CHECKLIST.md`, `docs/DEPLOYMENT.md` |
| Configuration | `package.json`, `package-lock.json` (top-level), `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `eslint.config.js`, `.prettierrc.json`, `.gitignore`, `index.html` |
| Source | `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/app/router.tsx`, `src/app/layout/AppShell.tsx`, `src/app/providers/*`, `src/pages/*` (structure/copy), `src/adapters/camera-service.ts`, `src/adapters/indexeddb-repository.ts` (schema), `src/lib/network-guard.ts`, `public/workers/vision.worker.js`, `src/domain/settings.ts`, `src/components/ui/*`, `src/components/alerts/AlertHost.tsx`, `src/i18n/fr.ts` (structure) |
| Screenshots | `docs/screenshots/dashboard.png`, `session-active.png`, `session-summary.png`, `history-report.png`, `coach-overview.png`, `coach-assistant.png`, `settings-data.png`, `second-tab-locked.png` |
| Git | `git status`, `git log --oneline -3`, `git ls-files` |

`research/references/*` and `research/evidence/*` referenced later are created by the redesign Phase 1 (not part of the v1.0.0 baseline).

---

## 3. Framework, versions and dependencies

### 3.1 Runtime dependencies (`package.json`, all pinned exact)

| Package | Version | Role | License family (per existing audit) |
| --- | --- | --- | --- |
| `react`, `react-dom` | 19.3.1 | UI runtime | MIT |
| `react-router-dom` | 7.18.8 | Client routing (`BrowserRouter`, `Routes`) | MIT |
| `@mediapipe/tasks-vision` | 1.5.0 | Face Landmarker + ObjectDetector in classic worker (self-hosted WASM) | Apache-2.0 |
| `recharts` | 3.11.3 | Dashboard/analytics charts | MIT |
| `lucide-react` | 1.96.0 | Icons | ISC |
| `clsx`, `tailwind-merge` | 2.1.1, 3.7.3 | Class composition | MIT |

### 3.2 Build and test toolchain (devDependencies)

- **TypeScript 6.0.3** (strict; `tsconfig.json`), **Vite 8.4.6**, **@vitejs/plugin-react 6.4.0**, **Tailwind CSS 4.3.5** with `@tailwindcss/vite 4.3.5`.
- **ESLint 10.17.0** + `typescript-eslint 8.77.0`, `eslint-plugin-react-hooks 7.1.1`, `eslint-plugin-react-refresh 0.5.8`, `@eslint/js 10.0.1`, `globals 17.15.1`.
- **Prettier 3.10.3** (`.prettierrc.json`, `.prettierignore`).
- **Vitest 5.1.2**, `jsdom 31.3.0`, Testing Library (`@testing-library/react 16.3.3`, `jest-dom 8.0.0`, `user-event 14.6.15`), `fake-indexeddb 6.2.9`.
- **Playwright** is not a project dependency; validation harnesses use a globally installed Playwright (`playwright 1.59.1`, Chromium 147 headless shell, Edge channel) through `NODE_PATH=%APPDATA%\npm\node_modules`.

### 3.3 Baseline commands (executed during this audit on 2026-12-25)

| Command | Result |
| --- | --- |
| `npm run typecheck` | Passed (no output errors) |
| `npm run lint` | Passed |
| `npm run test` | **32 test files, 323 tests passed** (Vitest 5.1.2; ~10 s) |
| `npm run build` | Previously verified v1.0.0 `dist/` = 30 files, 23,772,085 bytes (~22.7 MiB), includes self-hosted WASM + models (not re-run during audit to avoid touching `dist/`) |

`dist/` is git-ignored. `public/wasm/` and model binaries (`public/models/*`, except `manifest.json`) are git-ignored and produced by `npm run prepare-assets`.

### 3.4 Dependencies the redesign will need (not installed yet)

| Need | Candidate | Status |
| --- | --- | --- |
| Supabase Auth client | `@supabase/supabase-js` (official) | **Not installed** — to be added in Phase 5 after approval |
| UI fonts | Inter + JetBrains Mono (self-hosted `@fontsource` packages or bundled `woff2`) | **Not present** — `index.html` loads no web fonts; CSS uses a system font stack (`src/index.css:19-32`) |
| Component primitives | Build on existing Tailwind + Lucide + project tokens; avoid heavy UI kits unless justified | Decision recorded in `DESIGN_SYSTEM.md` / `IMPLEMENTATION_PLAN.md` |
| E2E | Existing external Playwright harness pattern (`scripts/validation/*.cjs`) or Vitest + Testing Library for component tests | Decision recorded in `QA_PLAN.md` |

---

## 4. Repository statistics and layout

- **Tracked files at audit:** 284 (`git ls-files`).
- **Source size (`src/`, excluding tests):** domain 173,864 B · application 283,071 B · adapters 142,534 B · app 36,279 B · components 103,246 B · pages 183,888 B · i18n 66,239 B · lib 20,604 B (totals include co-located tests).
- **Tests:** 32 files (`.test.ts` / `.test.tsx`) co-located beside code; 323 tests pass.

```
src/
  domain/         Pure logic/types: events, alerts, focus-score, focus-engine, session state, settings,
                  persistence contract, errors, vision/camera types, version
  adapters/       BrowserCameraService, FrameSampler, VisionWorkerClient,
                  IndexedDbPersistenceRepository (the ONLY module touching IndexedDB)
  application/    SessionManager, AlertManager, AudioService (Web Audio synthesis),
                  SettingsStore (InMemory + Persistent), SessionLock (Web Locks + localStorage lease),
                  AnalyticsService, PrivacyService, StudyCoachService
  app/            router.tsx, layout/AppShell.tsx, providers/ (AppProviders, PersistenceProvider,
                  CameraProvider, SessionProvider, SettingsProvider + contexts)
  components/     ui/ primitives (alert, badge, button, button-variants, card, separator, skeleton),
                  alerts/AlertHost, analytics/* charts & timeline, history/SessionsTable,
                  session/* (SessionWorkspace 31 KB, ScorePanel, SessionEventsList, SessionAlertsList),
                  settings/* (SessionRulesSettings 18 KB, DataSettingsCard), StatCard, EmptyState, ...
  pages/          DashboardPage, StudySessionPage, AnalyticsPage, SessionHistoryPage,
                  AICoachPage, SettingsPage, NotFoundPage
  i18n/           fr.ts (57.6 KB, all user-facing French copy), errors.ts, copy-guardrails.test.ts
  lib/            format, cn, download, repository-queries, session-status, network-guard
  test/           setup, fakes, fixtures, render helper
public/
  workers/vision.worker.js   Classic worker: MediaPipe Faces + Objects, own network guard
  wasm/mediapipe/            Generated from node_modules (git-ignored)
  models/                    face_landmarker.task, efficientdet_lite0_int8.tflite (git-ignored) + manifest.json
scripts/
  prepare-assets.mjs         Copy WASM, download + SHA-256 verify models
  validation/                Phase 5–10 evaluation harnesses, fixtures, audits, notices generator
prototypes/phase2/           Historical isolated feasibility prototypes (kept for traceability)
research/technical-discovery/ Feasibility research, per-phase validation reports, evidence JSON
docs/                        architecture, ADRs, QA, deployment, legal notices, screenshots, specifications
```

`prototypes/phase2/` is historical and not built or imported by the production app. `docs/legal/THIRD_PARTY_NOTICES.md` is ~1.5 MB generated.

---

## 5. Existing architecture

### 5.1 Dependency rule (documented and observed)

`UI (pages/components) → application services → domain/ports → adapters`.

- `domain/` and pure services import no React or browser adapters.
- `IndexedDbPersistenceRepository` is the only module that touches IndexedDB (`src/adapters/indexeddb-repository.ts:192-214`).
- `SessionLock` is the only user of `localStorage` (lease fallback, `src/application/session-lock.ts:112`).
- `network-guard.ts` and `public/workers/vision.worker.js` are the only modules allowed to patch network APIs.
- `src/i18n/fr.ts` is the only store of user-facing French strings; `copy-guardrails.test.ts` audits wording and disclaimers.

### 5.2 Runtime composition

`src/main.tsx` installs `installNetworkGuard()` **before** importing/rendering the app, then renders `<App />`.
`src/App.tsx` = `<BrowserRouter><AppProviders><AppRoutes /></AppProviders></BrowserRouter>`.

`AppProviders` (`src/app/providers/AppProviders.tsx`) creates app-lifetime services once (injectable for tests):

- `BrowserCameraService` (camera adapter);
- `IndexedDbPersistenceRepository` (`focusmind` DB);
- `PersistentSettingsStore` (loads/repairs settings from IndexedDB);
- `WebAudioService` + `AlertManager`;
- `BrowserSessionLock` (Web Locks primary, localStorage lease fallback);
- `PrivacyService`;
- `SessionManager` (orchestrator; receives repository, lock, camera, alert manager, settings getter, callbacks).

Provider tree: `PersistenceProvider` (initializes repository → settings → startup recovery → retention; exposes storage status/actions) → `CameraProvider` (global camera status/indicator; stops camera on `pagehide`/unmount) → `SettingsProvider` → `SessionProvider` (attaches runtime, forwards visibility changes, hosts hidden sampling `<video>` and `AlertHost`).

### 5.3 Routing (current)

`src/app/router.tsx` — all routes are lazy, wrapped in `ErrorBoundary` + `Suspense` fallback `PageLoading`, rendered inside `AppShell`:

| Path | Page | Notes |
| --- | --- | --- |
| `/` | `DashboardPage` | Weekly study time, period score, sessions, alerts, weekly chart, score breakdown, recent sessions, “Démarrer une session” |
| `/session` | `StudySessionPage` → `SessionWorkspace` | Setup form → active/paused/stopping/error/summary states, camera preview, alerts |
| `/analytics` | `AnalyticsPage` | Period aggregates, charts, subject filter, report/timeline |
| `/history` | `SessionHistoryPage` | Paginated, filterable sessions table + session report |
| `/coach` | `AICoachPage` | Local deterministic coach: overview, evidence, weekly trend, subjects, keyword assistant |
| `/settings` | `SettingsPage` | Session rules, camera placeholder, data controls, appearance placeholder |
| `*` | `NotFoundPage` | French 404 |

**No route protection, no auth routes, no onboarding, no public pages, no `/dashboard` or `/focus`.**

`AppShell` sets `document.title = "<nav label> · FocusMind AI"`, renders a fixed 270 px desktop sidebar (brand, 6 nav links, green local-privacy card, phase badge), a sticky mobile header with hamburger disclosure (opens a collapsible nav with Escape-to-close), a global amber “camera active” banner with Stop button when the camera is active, `<main id="main-content">`, and a footer. It uses `NavLink` active classes `bg-blue-50 text-blue-800 ring-1 ring-blue-100`.

### 5.4 Data flow and local intelligence (must be preserved)

1. **Camera:** `BrowserCameraService` wraps `getUserMedia` (video only, 640×480 ideal). Camera is requested **only** from an explicit user action; every exit path stops all tracks; error mapping to `AppError` codes (`CAMERA_*`). Requires secure context.
2. **Sampling:** `FrameSampler` captures frames at `analysisIntervalMs` (default 250 ms) with single in-flight observation (backpressure, no queue); no frame is stored.
3. **Vision worker:** classic Worker `public/workers/vision.worker.js` (protocol `fm-vision-v1`) loads `@mediapipe/tasks-vision` via `importScripts('/wasm/mediapipe/vision_bundle.js')`, CPU delegate, self-hosted models under `/models/`. Returns compact structured observations only (face presence/landmarks summary, blendshape eye scores, EfficientDet phone detections); `ImageBitmap` is closed in `finally`. An ES-module worker fails with MediaPipe 1.5.0 (`ModuleFactory not set`), hence the classic worker requirement.
4. **Focus Engine:** temporal rules distinguish confirmed events (`face_absent`, `eyes_closed_prolonged`, `phone_detected`, optional opt-in head orientation) from uncertainty; only confirmed events persist/alert/score; open events close at pause/stop/error/gap boundaries.
5. **Focus Score v1:** explainable behavioural estimate (`focus-score-v1`): phone weight 60, eyes weight 40, coverage-aware partial renormalization, insufficient-data state (`null`), estimated focus time labelled as derived. Not a medical/attention measurement; wording guardrails enforce cautious language.
6. **Persistence:** IndexedDB `focusmind` schema **v1** with stores `sessions`, `events`, `alerts`, `settings`, `meta` and ordered migrations; recursive rejection of forbidden media keys; 5 s checkpoints; startup recovery finalizes non-terminal records as `interrupted` from last checkpoint with no extrapolation; export JSON v1 (download only, no import); single-session cascade delete; delete-all; retention prune.
7. **Analytics:** pure local-time aggregation (daily/ISO-week), weighted period score, estimated focus sum, insufficient/partial/recovered counts, subject breakdown, report/timeline, session comparison.
8. **Coach:** deterministic local rules + evidence (session/event IDs and values), daily summary, weekly trend, subject breakdown, keyword assistant with explicit unknown/no-data refusals. **No external LLM**; OQ-05 defers connected AI to P2.
9. **Alerts:** `AlertManager` applies confirmation, cooldown, single alert per occurrence, configurable channels (visual + synthesized Web Audio), explicit audio unlock, playback-failure fallback; `AlertHost` renders fixed bottom-right dismissible `role="alert"` toasts.

### 5.5 IndexedDB schema details (`src/domain/persistence.ts`)

- `DB_NAME = 'focusmind'`, `DB_VERSION = 1`, `EXPORT_FORMAT = 'focusmind-export'`, `EXPORT_VERSION = 1`.
- `sessions` indexes: `by_createdAt`, `by_startedAt`, `by_status`, `by_subjectKey_createdAt`; keyPath `id`.
- `events` indexes: `by_sessionId`, `by_session_startedAt`, `by_type_startedAt`.
- `alerts` indexes: `by_sessionId`, `by_session_triggeredAt`.
- `settings` keyPath `key` (single `'app'` record) and `meta` keyPath `key` (single `'meta'` record).

**There is no `userId` in any record, database name, index or export bundle.** On a shared browser profile, every FocusMind account in the same origin would read/write the same local history unless the persistence layer is namespaced (Phase 8 requirement).

### 5.6 Settings model (`src/domain/settings.ts`)

`AppSettings` currently has: `camera { preferredDeviceId }`, `sampler`, `temporal`, `focusScore`, `alerts`, `privacy { retentionDays }`. There is **no `appearance/theme`, `language`, `profile`, `onboarding`, or `user` preference**.

### 5.7 Security, privacy and header configuration

`vite.config.ts` defines headers applied in dev and preview (production static hosts must replicate them per `docs/DEPLOYMENT.md`):

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self';
  connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline';
  media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
Cross-Origin-Resource-Policy: same-origin
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
Permissions-Policy: camera=(self), microphone=(), geolocation=()
```

- `src/lib/network-guard.ts` patches `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `Worker`, `navigator.sendBeacon` and rejects any non-same-origin URL (`isAllowedUrl`, lines 22–35). Same-host WebSocket allowed only for dev HMR. Diagnostic counter only; no payload logged.
- `public/workers/vision.worker.js` installs its own guard and allows only `/wasm/mediapipe/` and `/models/` asset prefixes plus its own scope.
- **Consequence for the redesign:** the brief requires real cloud authentication via Supabase (`https://<project>.supabase.co`). The current CSP (`connect-src 'self'`, `form-action 'none'`) and the main-thread guard **intentionally block every cross-origin request**, including Supabase Auth. Phase 5 must add a **narrow, explicit allowlist** for the configured Supabase Auth origin (CSP `connect-src` + guard allowlist for auth calls only) while keeping the worker and all vision/media paths local-only. This is a documented technical decision (see `AUTH_ARCHITECTURE.md` and `PRIVACY_ARCHITECTURE.md`) and one of the top implementation risks.
- Existing privacy evidence: `docs/qa/PRIVACY_AUDIT.md`, `docs/qa/QA_REPORT.md` (0 external requests across all harnesses, 0 static audit violations).
- No secrets exist in the repository today (no `.env*`, no API keys observed). A `.env.example` with `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (names to be finalized) is required; the service-role key must never be exposed or used client-side.

### 5.8 Tests and QA baseline

- **Unit/integration/page tests (Vitest):** 32 files, 323 tests pass: domain (`focus-engine`, `focus-score`, `session`, `settings`, `alerts`, `face-metrics`, `phone-metrics`, `session-metrics`), adapters (`camera-service`, `frame-sampler`, `indexeddb-repository`, `vision-worker-client`), application (`session-manager`, `session-manager-persistence`, `alert-manager`, `audio-service`, `analytics-service`, `study-coach-service`, `privacy-service`, `settings-store`, `persistent-settings-store`, `session-lock`, `false-positive-protocol`), pages (`DashboardPage`, `StudySessionPage`, `AnalyticsPage`, `SessionHistoryPage`, `AICoachPage`, `SettingsPage`), `App.test.tsx`, `ErrorBoundary.test.tsx`, `copy-guardrails.test.ts`, `network-guard.test.ts`.
  - `src/test/setup.ts`: `fake-indexeddb/auto`, resets `focusmind` IndexedDB after each test, stubs `ResizeObserver`/`matchMedia`/media playback; 30 s test/hook timeout.
- **Playwright validation harnesses** (`scripts/validation/phase5…9-*.cjs`): run against `npm run preview` (strict CSP, `http://127.0.0.1:4173`), fake-camera Y4M fixtures and real MediaPipe. Evidence in `research/technical-discovery/evidence/phaseN/`: Phase 5 26/26, Phase 6 20/20, Phase 7 12/12, Phase 8 11/11, Phase 9 16/16; static audit 0 violations; Phase 10 clean-install reproduces identical `dist/` (30 files).
- Known gaps (from `docs/qa/QA_REPORT.md` §5): field accuracy/calibration (small corpus, synthetic tests), Edge 159 / Chromium only (Firefox/Safari untested), no physical low-end device or multi-hour soak, CSP/COOP/COEP headers must be served by the host, IndexedDB quota/eviction not field-tested, project license OQ-04 undecided, no import, no LLM, hosting target undecided (OQ-30).

---

## 6. Existing UI system and visual state

### 6.1 What exists

- **Tailwind CSS 4** imported with `@import 'tailwindcss';` in `src/index.css`. Only two CSS custom properties are defined (`--fm-brand: #1d4ed8`, `--fm-focus-ring: #2563eb`), `color-scheme: light`, body background `#f8fafc`, text `#0f172a`, system font stack; `:focus-visible` outline `3px solid var(--fm-focus-ring)` offset 2 px; reduced-motion rule disables animations.
- **Class style:** inline Tailwind utility strings directly in JSX. Observed counts across `src/**/*.ts(x)` and CSS: `text-slate-*` 224, `bg-slate-*` 37, `bg-white` 24, `blue-*` (text/bg/border/ring/outline) 43, emerald/amber/red/rose/indigo/violet/sky/cyan 56, `font-mono` 13, **`dark:` 0**. No CSS variables for colours/surfaces/typography, no theme provider, no `matchMedia('prefers-color-scheme')` usage in app code.
- **Fonts:** no web font files/links; UI uses `ui-sans-serif, system-ui, …` (`src/index.css:19-32`). No Inter or JetBrains Mono is loaded (the string counts matching "Inter" in source are words like "Internal/Interaction", not font declarations).
- **Shared UI primitives (`src/components/ui/`):** `alert.tsx` (info/warning/demo/error variants), `badge.tsx` (default/demo/success/info/warning/outline), `button.tsx` + `button-variants.ts` (primary/secondary/outline/ghost/danger × sm/md/lg), `card.tsx` (Card/CardHeader/CardTitle/CardDescription/CardContent/CardFooter), `separator.tsx`, `skeleton.tsx`. Page/section components: `PageHeader`, `EmptyState`, `PageLoading`, `ErrorBoundary`, `StatCard`, `StorageStatusAlert`, `DemoBadge`, `AlertHost` (fixed bottom-right dismissible toast-like alerts), charts (`PeriodActivityChart`, `PeriodScoreChart`, `EventTimeline`), `SessionsTable`, session workspace/score/events lists, settings cards.
- **Not present:** modal/dialog primitive (only browser primitives if any), dropdown/menu primitive, tooltip, generic toast system (only alert host for safety alerts), form field/input/select/checkbox/switch components with label/error/description states (settings and session forms use raw inputs/selects with repeated inline classes), theme toggle, command palette/search, top bar/user menu, avatar, tabs primitive.
- **Visual identity as observed in `docs/screenshots/dashboard.png`:** white/very light grey surfaces, 1px slate borders, 8–12 px radii, blue-700 primary CTA ("Démarrer une session"), blue-50 active nav pill, green privacy card ("100 % local · aucune image envoyée"), amber phase badge "Phase 7 · Sessions, stockage et analytique" in the sidebar bottom, a blue square star logo, Recharts area chart with blue line, yellow/amber "Interrompue — récupérée" warning badge, dense info layout with long French descriptions and explanatory callouts. The information architecture is functional but reads as an engineering/validation build (phase labels, French-only copy, dashboard-first entry).
- **State coverage in existing UI:** loading (`PageLoading`, skeletons, loading text), empty states (`EmptyState`), error boundary + page errors, storage-degraded banner, session error/retry/discard, camera permission/denied/not-found/busy statuses, alerts. Responsive: sidebar ≥ lg (1024 px), mobile header/hamburger below; layout audited at 1440/1024/768/390 with 0 horizontal overflow in Phase 9.
- **Accessibility baseline (existing QA):** single `h1`/`main`, labelled landmarks/nav, skip link, focus-visible outlines, labelled charts/buttons/inputs, contrast checks at 4.5:1/3:1 in prior harness, reduced motion. New designs must maintain or improve this.

### 6.2 Design tokens map (what changes)

| Brief token | Current state | Redesign action |
| --- | --- | --- |
| Dark: bg `#111827`, surface `#17152B`, primary `#8B78FF`, accent `#54D6DF` | No dark theme at all | Add semantic CSS variables via `data-theme`/`.dark` class + `prefers-color-scheme` |
| Light: bg `#F7F8FC`, surface `#FFFFFF`, primary `#6D5CE8`, accent `#16A6B2` | Hard-coded slate/blue utilities | Tokenize all semantic colours and replace hard-coded palette usage in touched/new UI (kept local components can be migrated incrementally without breaking tests) |
| Inter (UI) + JetBrains Mono (metrics/timers) | System fonts only | Self-host fonts; expose `--fm-font-sans`, `--fm-font-mono`; use mono on timers/metrics |
| Spacing on 4 px grid, radii 8–16 px, subtle shadows, restrained gradients | Tailwind default 4 px scale already, radii mixed (`rounded-lg/xl/2xl/full`), shadows `shadow-sm/lg` | Formalize tokens + component recipes in `DESIGN_SYSTEM.md` |
| Component library (buttons, inputs, cards, modals, dropdowns, tooltips, badges, toasts, skeletons, navigation, validation) | 7 primitives; many gaps | Build missing primitives in Phase 4+ in `src/components/ui/` with tests |

---

## 7. Functional and broken component assessment

| Area | Status | Evidence / notes |
| --- | --- | --- |
| Camera lifecycle (start/stop/devices/errors) | ✅ Working & tested | `camera-service.ts`, `camera-service.test.ts`, Phase 5–9 browser evidence; explicit gesture only; stops tracks on all paths; secure context enforced |
| Face / eye / phone inference (worker) | ✅ Working & tested | MediaPipe 1.5.0 classic worker, self-hosted; latency: face ~16 ms median, EfficientDet int8 ~50 ms median; MediaPipe telemetry blocked by CSP + guards (OQ-31 approved) |
| Focus Engine / events | ✅ Working & tested | `focus-engine.test.ts` (30 KB), `EVENT_TAXONOMY.md`; confirmed vs uncertain; no fabricated claims; known calibration limits |
| Focus Score | ✅ Working & tested | `focus-score.test.ts`, `FOCUS_SCORING_SPEC.md`; insufficient-data; behavioural estimate disclaimers |
| Sessions (pause/resume/end/error/recovery/lock) | ✅ Working & tested | `session-manager*.test.ts` (55 KB), `session-lock.test.ts`, Phase 6/7/9 evidence |
| IndexedDB persistence, export, delete, retention | ✅ Working & tested | `indexeddb-repository.test.ts` (31 KB, 17 adapter tests), `privacy-service.test.ts`, Phase 7 evidence |
| Analytics | ✅ Working & tested | `analytics-service.test.ts`, `AnalyticsPage.test.tsx`; real local data only |
| AI Coach | ✅ Working (deterministic) | `study-coach-service.test.ts` (23 KB), `AICoachPage.test.tsx` (16 KB); no LLM/cloud; brief says do not simulate connected AI — must label honestly |
| Settings | ⚠️ Partial for redesign | Working session rules/data controls; Camera card is a disabled placeholder (`DemoBadge`); Appearance card is a disabled placeholder listing future options (`futureSettings`: language, reduced motion, etc.) — explicitly marked "aperçu … phase ultérieure" |
| Alerts & audio | ✅ Working & tested | `alert-manager.test.ts` (21 KB), `audio-service.test.ts`, Phase 6 evidence; audible output not listened to |
| Theme (light/dark/system) | ❌ Missing | 0 `dark:` classes, no theme provider/persistence, `color-scheme: light` only |
| Public website / welcome page | ❌ Missing | No `/features`, `/how-it-works`, `/privacy`, no marketing shell; `/` is dashboard |
| Cloud auth (Supabase) | ❌ Missing | No dependency, env vars, routes, guards, or database changes |
| Onboarding | ❌ Missing | No route/flow; camera permission only within `/session` start |
| User-scoped local data | ❌ Missing | One global `focusmind` DB; no `userId`; no logout cleanup/ownership isolation |
| Account settings (profile, security, logout, deletion) | ❌ Missing | No account concept |
| Responsive / mobile | ✅ Existing baseline audited 390–1440 px for current routes | New pages must repeat the audit; sidebar is desktop-only (`lg:`), mobile hamburger present |
| Internationalization | ⚠️ French only | `src/i18n/fr.ts`; brief uses English copy; decide language strategy (see open decisions) |
| PWA/offline/service worker | ❌ None | Not required by this brief; documented as OQ-30 |

No known P0/P1 functional defects were found in the v1.0.0 baseline; the gaps above are **scope gaps** relative to the new brief, not regressions.

---

## 8. Technical constraints and risks for the redesign (summary)

| ID | Risk / constraint | Why it matters | Planned mitigation |
| --- | --- | --- | --- |
| A-01 | **CSP + network guard block external origins** | Supabase Auth requires cross-origin `fetch` (and possibly auth redirects) to `https://<project>.supabase.co`; current CSP `connect-src 'self'` and `form-action 'none'`, plus runtime guard, will block it | Narrow allowlist in CSP (`connect-src 'self' https://<project>.supabase.co`) and in guard (`isAllowedAuthUrl`) for auth endpoints only; keep worker guard and vision/media paths fully local; add regression tests + E2E network assertions; do not weaken `script-src`, `worker-src` or worker guard |
| A-02 | **COOP/COEP** (`same-origin` / `require-corp`) | Cross-origin auth requests must carry CORS; OAuth popups/redirects may be affected (only email/password required; no Google login) | Verify Supabase REST auth calls in browser with COEP; keep email/password flows (no popup). If COEP blocks a required response, document an evaluated exception; do not silently remove headers |
| A-03 | **Classic MediaPipe worker** | `@mediapipe/tasks-vision` 1.5.0 fails in ES-module workers (`ModuleFactory not set`); must stay classic + self-hosted | Keep `public/workers/vision.worker.js` and asset-prep scripts untouched; no bundler migration of worker |
| A-04 | **MediaPipe telemetry** | Library attempts POST to `odml.pa.googleapis.com`; blocked today by CSP+guards | Keep strict CSP/guards for worker; ensure new auth allowlist does not include `odml.*`; maintain OQ-31 disclosure |
| A-05 | **Global local data vs per-user namespacing** | Shared browser profile would leak history between accounts; logout must lock views, stop camera, clear memory, preserve history unless deleted; account deletion must delete only the user's local data | Derive namespaced DB name or user-key prefix per Supabase user id (signed-in user only); guest/limited mode policy decision; migration path for existing anonymous data; tests for cross-account isolation and logout cleanup |
| A-06 | **Auth state vs existing app providers** | `AppProviders` initializes persistence at mount before any auth exists; `PersistenceProvider` opens one repository immediately | Introduce an auth/session provider above persistence; defer or re-key repository/settings/session initialization per user; preserve testability with injectable repository/factory; stop sessions & camera on sign-out |
| A-07 | **Routes & entry point change** | Current `/` = dashboard shell; brief needs `/` = public landing, `/dashboard` authenticated, `/focus`, `/onboarding`, auth routes; old `/session`, `/history` may need redirects or rename | Define new router with public/auth/app layouts; keep redirects (`/session` → `/focus`, `/history` → `/analytics` or dedicated history section) to avoid breaking bookmarks; update `App.test.tsx` and page tests |
| A-08 | **French-only copy vs English brief** | All existing UI is French and guardrail-tested; brief's public copy/taglines are English. A bilingual product adds complexity | Open owner decision (recommended: English public website + auth/onboarding per brief, French authenticated app retained initially or full English UI via i18n keys; see `IMPLEMENTATION_PLAN.md` §Open decisions). Do not hard-code a second language without the decision |
| A-09 | **No test coverage for auth/theme/onboarding yet** | Supabase email delivery/confirmation cannot be fully automated without a project; external provider confirmation required | Unit-test auth service boundary with injected adapter; Playwright E2E against test project when credentials available; document manual provider verification; never claim confirmation without provider evidence |
| A-10 | **Font loading vs CSP/privacy** | Self-host fonts (no Google Fonts CDN) keeps zero third-party public requests on app pages and avoids CSP relaxations | Bundle `woff2` locally via `@fontsource` or static files in `public/fonts/` with `font-display: swap`; no external font requests |
| A-11 | **Performance budget** | Production payload ~22.7 MB (WASM + models); public landing page must be fast and not load vision assets; route-level code splitting for auth/public pages; charts/Recharts lazy | Keep public/auth/onboarding bundles free of MediaPipe/charts; lazy-load heavy authenticated modules; measure with build stats/Playwright |
| A-12 | **Supabase RLS / data minimization** | Client only needs Auth; profile display name could live in `user_metadata`; any `profiles` table would require RLS and service-role isolation | Prefer auth-only minimal design: no server-side focus data; if a `profiles` table is added, enable RLS with `auth.uid() = id` and never ship service-role key; configure redirect URL allowlist (`/auth/callback`, `/auth/reset-password`) |
| A-13 | **Shared device privacy** | Logout must stop camera + active session, clear in-memory state, lock protected views, preserve local history until explicit delete; export namespaced per user | Implement `AuthProvider` teardown sequence; test track `ended`, IDB isolation, protected-route redirects, no history leakage |
| A-14 | **Existing tests & guardrails** | 323 tests + copy guardrails rely on French strings, current routes and providers | Run all gates after each step; update tests intentionally; keep wording guardrails for claims (no medical/scientific claims, no fabricated metrics) |

---

## 9. Gap map: current state → brief target

| Brief target | Current | Gap size |
| --- | --- | --- |
| Public `/`, `/features`, `/how-it-works`, `/privacy` | Absent (only app shell) | New (Phase 4) |
| `/auth/sign-up`, `/auth/sign-in`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/callback` | Absent | New (Phase 4 UI + Phase 5 Supabase) |
| `/onboarding` (8 steps: welcome, preferences, camera explanation, permission, camera test, calibration, alert preferences, completion; limited mode if camera refused) | Absent; camera permission only on session start in `/session` | New (Phase 6) |
| `/dashboard` | `/` dashboard exists with weekly metrics/chart/recent sessions | Redesign + route move; add greeting, today's focus time, coach recommendation, distraction indicators |
| `/focus` | `/session` + `SessionWorkspace` (setup/active/paused/error/summary, timer, preview, score panel) | Redesign; add central timer, focus status states, alert controls, camera/privacy indicator |
| `/analytics` | `/analytics` exists (aggregates, charts, filters) | Redesign; add daily focus time, weekly progress, distraction events, trends, comparisons; `/history` data integrated |
| `/coach` | `/coach` exists with deterministic coach + assistant | Redesign; add session summary, recommendations, focus goals; keep honest "local rules, no connected AI" |
| `/settings` (Account/Profile, Appearance, Camera & Privacy, Alerts, Focus Preferences, Security, Logout, Deletion) | `/settings` has session rules, camera placeholder, data controls, appearance placeholder | Large extension + account/theme/security sections |
| Light/Dark/System theme + persistence + tokens | Light-only slate/blue hard-coded | New theme system + token migration across pages |
| Registration, email verification, sign-in/out, forgot/reset, session restore, protected routes | None | New (Supabase Auth) |
| Cloud identity + local intelligence; per-user IndexedDB namespacing; logout cleanup; no webcam upload | Local-only single global DB; strict CSP/guard blocks all external requests | New auth/data layer + carefully revised CSP allowlist |
| Preserve MediaPipe + EfficientDet + Focus Engine + IndexedDB + analytics + local Coach | All present and tested | Preserve; regression-test after every change |
| Automated tests: auth, camera scenarios, privacy isolation, themes, responsive, a11y, regression | 323 Vitest tests + Phase 5–9 Playwright harnesses | Extend with new E2E + unit suites (Phase 9) |

---

## 10. Open decisions surfaced by the audit

1. **Repository / project docs:** there is no `AGENTS.md` or `README` section describing the redesign process; this audit and `docs/redesign/*` become the source of truth for the redesign.
2. **Language:** French-only current app vs English brief. Needs owner decision (public site/auth/onboarding language and whether the authenticated app stays French or fully switches/offers both).
3. **Existing anonymous local data:** what happens to v1.0.0 IndexedDB history when authentication is introduced? Options: keep it under a "local device" scope until first sign-in, attach to first account with explicit user consent, or leave it inaccessible. Must be decided in `PRIVACY_ARCHITECTURE.md`.
4. **Supabase project credentials:** no `.env`/Supabase project exists in the repo. Phase 5 needs project URL, anon key, configured redirect URLs and email verification settings (owner-provided). Auth code can be built/tested with a mock adapter until credentials exist; never claim a live confirmation without provider proof.
5. **Account deletion semantics:** delete local history only, or also delete the Supabase auth user / profile (requires a server-side/admin path; a browser with only the anon key cannot delete auth users through the public API unless a documented RPC/Edge function exists). Needs decision; default recommendation: "Delete account" removes local history + signs out + marks deletion request; if full cloud deletion is required, add a minimal Supabase Edge Function using the service role **server-side only** (never exposed to the client).
6. **Limited mode without camera:** onboarding allows users who refuse camera to explore the app. Need exact scope: dashboard/settings/history/coach remain usable; focus sessions without camera must not fabricate focus data (display "camera unavailable" state, no score or partial coverage). Covered in `UX_STRATEGY.md`/`PAGE_SPECIFICATIONS.md` and to be confirmed during implementation.
7. **Demo/placeholder artefacts:** existing `DemoBadge`/"Phase 7" labels are internal validation artefacts; the redesign removes them from production surfaces (replacing with honest empty/disabled states where a feature is genuinely not enabled).

---

## 11. Audit conclusion

The baseline is a **strong local-first engineering foundation with an underdeveloped product surface for the new brief**: robust vision/session/persistence/analytics/coach logic, strict privacy posture, clean tests, but no public website, no cloud identity, no theming, no onboarding, no account model and a hard-coded light-only admin-style UI.

The safest implementation path is therefore **additive and wrapper-based**, not a rewrite: keep `domain/`, `application/`, `adapters/`, the classic worker and asset pipeline intact; introduce auth/theme/i18n shells around them; namespace persistence by user; and build the public website, onboarding and redesigned authenticated pages on top of a tokenized component library. Detailed architecture, UX, design system and page specs follow in `docs/redesign/` (Phases 1–3) and must be approved at the **STOP GATE** before any application source code is modified.
