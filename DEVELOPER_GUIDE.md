# FocusMind AI — Developer Guide (v1.0.0)

## 1. Stack and requirements

- Node.js 24.x (tested 24.18.0), npm 12.x (tested 12.2.3), Windows/macOS/Linux.
- React 19.3.1, TypeScript 6.0.3 (pinned for `typescript-eslint` `<6.1.0` peer), Vite 8.4.6, Tailwind CSS 4.3.5, React Router 7.18.8, Recharts 3.11.3, Lucide 1.96.0, `clsx`, `tailwind-merge`.
- Local vision: `@mediapipe/tasks-vision@1.5.0` (Apache-2.0) in a classic Web Worker, CPU delegate, self-hosted WASM + Face Landmarker + EfficientDet-Lite0 int8 models.
- Tests/tooling: Vitest 5.1.2, jsdom 31.3.0, Testing Library, `fake-indexeddb@6.2.9` (Apache-2.0, devDependency), ESLint 10.17 + typescript-eslint 8.77 + react-hooks/react-refresh plugins, Prettier 3.10.3. Browser harnesses use an externally installed Playwright (not a project dependency).

## 2. Setup, build and scripts

```bash
npm ci                        # reproducible install from package-lock.json
npm run prepare-assets        # copies MediaPipe WASM from node_modules; downloads models to public/models with SHA-256 verification
npm run dev                   # Vite dev at 127.0.0.1:5173 (dev CSP allows inline/HMR only)
npm run typecheck             # tsc --noEmit
npm run lint                  # eslint .
npm run format / format:check # prettier
npm run test                  # vitest run (32 files / 323 tests)
npm run build                 # tsc --noEmit && vite build -> dist/
npm run preview               # strict-CSP preview at 127.0.0.1:4173
```

`public/wasm/` and model binaries in `public/models/` are git-ignored and produced by `npm run prepare-assets`; `public/models/manifest.json` records hashes/provenance. `dist/` includes the prepared vision assets; total ~22.7 MB.

## 3. Architecture and repository layout

```
src/
  domain/          Pure types & logic: vision/camera types, events, alerts, focus-score, focus-engine,
                   session state machine, session-metrics, settings normalizers, persistence contract, errors, version
  adapters/        Browser adapters: BrowserCameraService, FrameSampler, VisionWorkerClient,
                   IndexedDbPersistenceRepository (the ONLY code touching IndexedDB)
  application/     Framework-agnostic orchestration/pure services: SessionManager, AlertManager, AudioService,
                   SettingsStore (InMemory + Persistent), SessionLock (Web Locks/lease), AnalyticsService,
                   PrivacyService, StudyCoachService
  app/             React providers (AppProviders, PersistenceProvider, SessionProvider, SettingsProvider,
                   CameraProvider + contexts) and router/AppShell
  components/      UI: ui primitives, alerts, session workspace/score/events, analytics charts/timeline,
                   history table, settings rules/data card, StorageStatusAlert
  pages/           Lazy route pages: Dashboard, StudySession, Analytics, SessionHistory, AICoach, Settings, NotFound
  i18n/            French-first copy (`fr.ts`), error messages (`errors.ts`), wording guardrails test
  lib/             Pure helpers: format, cn, download, repository-queries, session-status, network-guard
  test/            Test setup, fakes, fixtures, render helper
public/
  workers/vision.worker.js   Classic MediaPipe worker with runtime network guard
  wasm/, models/             Generated/self-hosted assets (git-ignored binaries + tracked manifest)
scripts/
  prepare-assets.mjs
  validation/                Phase 5–10 harnesses/fixture generators/audits/clean-install script
docs/                        Architecture, QA reports, legal notices, screenshots, specifications
research/technical-discovery/ Per-phase validation reports and raw evidence
```

**Dependency rule:** UI → application services → domain/ports → adapters. Domain and pure services import no React/browser adapters. `IndexedDbPersistenceRepository` is the only IndexedDB access; `SessionLock` is the only localStorage fallback user; `network-guard` is the only module allowed to touch network APIs.

### Key contracts and flows

- **Camera → VisionWorker:** explicit user gesture starts camera (video-only, 640×480 ideal); `FrameSampler` captures at `analysisIntervalMs` (default 250 ms, single in-flight, no queue) → classic worker loads/runs Face Landmarker + EfficientDet → compact `FrameObservation` (no images) → `FocusEngine`.
- **FocusEngine:** confirmed/uncertain event temporal rules; confirmed events feed `SessionManager` (persisted) and `AlertManager` (alerts/cooldown/Web Audio synthesized tones). Uncertain candidates never persist/alert/score; open events close at pause/stop/error/gap boundaries.
- **Focus Score v1 (`focus-score.ts`):** deterministic behavioral estimate; phone 60 / eyes 40 weights; coverage thresholds min 30 s active / 10 s face observed / 20 % coverage; partial renormalization (phone 100/eyes 0); insufficient data null score; estimated focus time derived; explainability panel in UI. Spec in `docs/architecture/FOCUS_SCORING_SPEC.md`.
- **SessionManager:** state machine `idle → starting → active ⇄ paused → stopping → completed`, plus `error → retry/discard`; monotonic active clock; pause releases camera/keeps worker resident; hidden tab auto-pauses (no auto-resume); cross-tab lock via `BrowserSessionLock` (Web Locks primary, localStorage lease fallback); 5 s checkpoints + event/state/alert writes via repository; storage failures degrade visibly without false "saved"; `recoverOnStartup()` finalizes non-terminal records as interrupted from last checkpoint without extrapolation.
- **Persistence (`DATA_MODEL.md`):** IndexedDB `focusmind` schema v1 (`sessions`, `events`, `alerts`, `settings`, `meta`) with ordered migrations, typed `STORAGE_*` errors, recursive forbidden media-key rejection, paginated `listSessions`, `listSubjects`, atomic `commitCheckpoint`, consistent `readExportData`, cascade/delete-all, retention prune. `PersistentSettingsStore` repairs/normalizes persisted settings with warning.
- **PrivacyService:** JSON `ExportBundleV1` download (`Blob` + anchor), single cascade delete, delete-all, retention.
- **AnalyticsService:** pure local-time daily/ISO-week aggregation, weighted period score, estimated focus sum, insufficient/partial/recovered counts, daily/weekly buckets, subject filter, report/timeline, comparison.
- **StudyCoachService:** pure deterministic rules (5) with structured evidence (session/event IDs + values), daily summary, weekly trend, subject breakdown, local keyword assistant intents/refusals/no-data. No network/LLM.
- **Wording guardrails:** all user-facing French copy lives in `src/i18n/fr.ts`; `src/i18n/copy-guardrails.test.ts` regex-audits forbidden claims (phone use/distraction, sleep diagnosis, scientific attention claims) and required cautious disclaimers.

## 4. Security, privacy and CSP

- Strict CSP/COOP/COEP/headers are defined in `vite.config.ts` for preview and dev; production static hosting must send them (see `docs/DEPLOYMENT.md`). Do not weaken `connect-src 'self'`, `script-src` (only `'wasm-unsafe-eval'`), `worker-src 'self'`, or remove the runtime guard in `main.tsx` and `public/workers/vision.worker.js`.
- `main.tsx` installs the network guard before React; worker installs its own guard before importing MediaPipe. MediaPipe 1.5.0 has a vendor telemetry logger; CSP + guard block it (OQ-31 approved mitigation). Re-run the browser harnesses on any dependency upgrade.
- No raw frames/landmarks/blendshapes/media in storage, export, logs or network. `IndexedDbPersistenceRepository` rejects forbidden keys. Do not log user payloads.
- Camera only in secure context (HTTPS/localhost); no audio track; explicit gesture for camera and audio unlock.

## 5. Testing and validation harnesses

Unit/integration/page tests live beside code (`src/**/*.test.ts[x]`). `src/test/setup.ts` imports `fake-indexeddb/auto`, resets IndexedDB `focusmind` after each test, stubs ResizeObserver/matchMedia/media playback, and raises Testing Library async timeout (15 s; Vitest test/hook timeout 30 s) for stable parallel runs.

Browser harnesses (run against `npm run preview` at `http://127.0.0.1:4173`; Playwright via `NODE_PATH=%APPDATA%\npm\node_modules` on Windows):

```bash
# local fake-camera Y4M fixtures (prototypes/phase2/.tmp/..., git-ignored)
python scripts/validation/make-phase5-y4m.py
python scripts/validation/make-phase9-y4m.py

npm run build && npm run preview   # separate terminal
node scripts/validation/phase5-browser-validation.cjs   # camera/vision fixture + network/CSP
node scripts/validation/phase6-browser-validation.cjs   # face/phone/hidden-tab/alerts/audio
node scripts/validation/phase7-browser-validation.cjs   # persistent-profile restart, Web Locks, recovery, export/delete/retention
node scripts/validation/phase8-browser-validation.cjs   # local coach/assistant/zero-external
node scripts/validation/phase9-qa-validation.cjs        # errors, stream loss, fixtures, a11y, perf/throttle
node scripts/validation/phase9-static-audit.mjs         # source/CSP/dependency-license static audit
node scripts/validation/generate-third-party-notices.mjs
node scripts/validation/phase10-clean-install.mjs       # fresh copy -> npm ci -> prepare-assets -> checks/tests/build -> dist compare
```

Evidence is written under `research/technical-discovery/evidence/phaseN/`. Harnesses are evaluation-only and never bundled in the app; fixture images/Y4M files are local and not distributed. Phase 5/6/7/8 harnesses are regression suites; Phase 9 QA harness writes `qa-browser.json`/`qa-summary.json`; static audit writes `static-audit.json`; clean-install writes `clean-install.json`.

**Expected totals at v1.0.0:** 32 Vitest files / 323 tests; browser assertions Phase 5 26/26, Phase 6 20/20, Phase 7 12/12, Phase 8 11/11, Phase 9 16/16; static audit 0 violations; clean install dist identical (30 files).

## 6. Conventions and extension guide

- **TypeScript strict** (`noUnusedLocals`, `noUncheckedIndexedAccess` etc.), ESLint (`react-hooks` includes no-set-state-in-effect; use deferred async callbacks in effects like existing data pages), Prettier. Run `npm run format`/`check`, `typecheck`, `lint`, `test`, `build` before handoff.
- **Copy:** add French strings to `src/i18n/fr.ts`; never hardcode user-facing French in components; update `copy-guardrails.test.ts` for new strings/claims.
- **Errors:** map raw failures to `AppError` codes (`src/domain/errors.ts`), add French messages in `fr.ts`; repository wraps DOMExceptions to `STORAGE_*`; UI shows French messages/codes, never raw DOMException objects.
- **Settings changes:** extend canonical normalizers in `src/domain/settings.ts` (clamp/invariants), update `mergeAppSettings`, persistence schema if breaking (bump `DB_VERSION` with a migration in `data-model` + adapter tests; never delete/recreate stores with user data).
- **Settings/DB schema changes:** add migration step in `indexeddb-repository.ts`; add migration tests seeding previous version/abort; update `DATA_MODEL.md`/export if needed.
- **Coach rule changes:** add pure logic + deterministic `ruleId`/evidence in `study-coach-service.ts`, French copy in `fr.ts` (`pages.coach.rules` + observation/suggestion separation), unit + page + guardrail tests; keep no-external-LLM boundary.
- **New page/route:** lazy import in `src/app/router.tsx`, `PageHeader`, loading/empty/error states, accessible landmarks/labels, French copy only; add to `App.test.tsx` route cases and page tests.
- **Version/release:** update `package.json` version and `src/domain/version.ts` `APP_VERSION` together (tests assert current version in persistence/settings tests); run full gates; update `RELEASE_NOTES.md`, `docs/qa/RELEASE_CHECKLIST.md`, `OPEN_QUESTIONS.md`, traceability; run `generate-third-party-notices.mjs` and `phase10-clean-install.mjs` after any dependency/asset change. No git tag/commit/publish is performed by automation.

## 7. Current documentation map

`README.md`, `USER_GUIDE.md`, `RELEASE_NOTES.md`, `docs/qa/{TEST_PLAN,QA_REPORT,PRIVACY_AUDIT,PERFORMANCE_REPORT,RELEASE_CHECKLIST}.md`, `docs/DEPLOYMENT.md`, `docs/architecture/*`, `docs/legal/THIRD_PARTY_NOTICES.md`, `docs/screenshots/`, `OPEN_QUESTIONS.md`, `REQUIREMENTS_TRACEABILITY.md`, `research/technical-discovery/PHASE5–10_VALIDATION.md` and `evidence/phase5–10/`.
