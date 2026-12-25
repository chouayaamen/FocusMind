# FocusMind AI — Release Notes

## v1.0.0 — Release candidate (2026-12-25)

**Status:** Phase 9 QA/security/performance validation and Phase 10 packaging/documentation completed and verified locally. Final owner acceptance of Gate 9 reports and Gate 10 release checklist is pending; no git commit/tag or external publication was performed.

### Highlights

- Complete local-first study workflow: local camera/vision, FocusEngine events, Focus Score v1, visual/synthesized-sound alerts, persisted sessions/events/alerts/settings, real Dashboard/Analytics/History, local deterministic Coach/assistant, JSON export, single/all deletion and retention.
- Single-user desktop web app; no backend, accounts, cloud sync, telemetry or external AI/LLM network path. Strict CSP + runtime network guard in main thread and vision worker.
- 323 automated tests (32 files) passing; typecheck, ESLint, Prettier and production build passing; clean-install reproduction verified with identical `dist/`.
- Browser validation in Edge 159: Phase 5 26/26, Phase 6 20/20, Phase 7 12/12, Phase 8 11/11, Phase 9 QA 16/16 assertions; zero external requests in every harness; strict CSP/COOP/COEP headers verified.
- Accessibility audit across all 6 routes × 4 viewports (1440/1024/768/390 px): no unlabeled controls/fields/charts, no horizontal overflow, no text contrast violations, keyboard skip link/nav/form order and mobile menu verified.
- Phase 9 QA fixes: removed hidden `<label>` overflow on Settings cooldown selects at mobile width (now `aria-label`); raised camera-overlay helper text contrast from `slate-500` to `slate-600` on `slate-100`.
- Third-party notices generated: 51 production packages (all permissive) with license texts; 275 dev-only packages inventoried; 0 missing production license files. Self-hosted vision asset hashes documented.

### What's included (cumulative Phases 1–10)

- **Phase 4–5 foundation/vision:** React/TS/Vite/Tailwind app shell, routes, accessibility, error boundary, i18n; `BrowserCameraService`, 4 Hz `FrameSampler`, classic MediaPipe worker (Face Landmarker + EfficientDet-Lite0 int8 CPU), self-hosted WASM/models with SHA-256 verification, strict CSP/network guard.
- **Phase 6:** deterministic `FocusEngine` (4 event types; opt-in disabled-by-default head orientation; uncertain candidates memory-only), Focus Score v1 (`focus-score-v1`) with explainable panel, `AlertManager` + synthesized Web Audio (cooldown, single alert per occurrence, explicit unlock), in-memory rules UI, `SessionManager` state machine + session workspace.
- **Phase 7:** IndexedDB `focusmind` schema v1 + migrations, persistent settings with repair, 5 s/event checkpoints, startup recovery as `completed`/`interrupted` without extrapolation, Web Locks + lease fallback single-active-session lock, pure OQ-12 analytics, real Dashboard/Analytics/History, session reports/timeline/comparison, JSON v1 export, confirmed single/all deletion, retention.
- **Phase 8:** pure deterministic `StudyCoachService` (5 evidence-backed rules, daily summary, ISO-week trend, 4-week buckets, subject breakdown, local keyword assistant with sources/refusals/no-data), real Coach page, removed demo banner/data.
- **Phase 9:** test plan, QA report, privacy audit, performance report, static source/CSP/license audit, QA browser harness with camera error/stream-loss/robustness fixtures/accessibility/performance + 4× CPU throttling, third-party notices generator, release checklist.
- **Phase 10:** root `README.md`, `USER_GUIDE.md`, `DEVELOPER_GUIDE.md`, `docs/DEPLOYMENT.md`, release checklist/notes, curated real screenshots, clean-install verification (`npm ci` → `prepare-assets` → checks/tests/build) with byte-identical `dist/`.

### Compatibility and data versions

- App version: `1.0.0` (`package.json`, `src/domain/version.ts`).
- IndexedDB database `focusmind` schema version `1`; migrations framework present (synthetic v1→v2 tested); no production schema change since Phase 7.
- Export format `focusmind-export` v1 (no media, no import).
- Focus Score formula version `focus-score-v1`; config snapshot version `config-v1`; event config `event-config-v1`; temporal config `temporal-config-v1`; alerts config `alerts-config-v1`.
- Generated assets: `npm run prepare-assets` copies MediaPipe WASM from `node_modules/@mediapipe/tasks-vision` and downloads `face_landmarker.task` (SHA-256 `64184e…c9ff`) and `efficientdet_lite0_int8.tflite` (SHA-256 `0720bf…3bb`) into `public/models/`; both verified.

### Verification summary

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test` (323 tests / 32 files), `npm run build` — all pass.
- `scripts/validation/phase9-qa-validation.cjs` — 16/16 assertions; `phase9-static-audit.mjs` — 0 violations; `phase10-clean-install.mjs` — all clean-install commands passed, `dist` identical (30 files), models freshly downloaded with matching SHA-256.
- Evidence: `research/technical-discovery/evidence/phase9/` and `phase10/`; reports `docs/qa/*`.

### Known limitations / not included

- Focus Score is a behavioral estimate, not attention/fatigue/sleep measurement; phone detection only when visible in camera field (pose/scale recall limits, small smoke corpus; e.g., alternate-position `phone_hand_artem` missed at default threshold). No representative field/corpus validation or real blink calibration yet (OQ-16/OQ-20/OQ-21).
- Small/far face fixture was not detected (face absent) — documented distance/scale limitation; glasses/dark/rotated synthetic fixtures worked in short runs, not a field study.
- Browser validation is Edge 159 (Chromium) only; Firefox/Safari Tier-2 untested. Performance measured on synthetic short sessions on reference hardware + 4× CPU throttling; no physical low-end hardware, thermal/multi-hour soak or audible sound check.
- No external LLM/assistant (local deterministic only; OQ-05 deferred); no import/restore (JSON export only; OQ-11); no PWA/service worker; no backend/cloud/accounts.
- Project license (`OQ-04`) still undecided; static hosting target (`OQ-30`) not configured — deployment header requirements are documented in `docs/DEPLOYMENT.md` and must be applied by the host.
- Real-browser storage quota/eviction not forced; CSP/COOP/COEP must be served by the chosen host; `localStorage` lock lease fallback is best-effort (Web Locks primary).

### Upgrade / install notes

- Fresh install: `npm ci && npm run prepare-assets && npm run build`, serve `dist/` with required headers over HTTPS/localhost. See `README.md` and `docs/DEPLOYMENT.md`.
- From earlier development phases (pre-1.0.0 local data): database schema/export/formula versions unchanged since Phase 7; settings remain compatible (Gate 6 consolidated shape). If upgrading from a Phase 5/6 local build, a fresh DB is created with defaults; prior in-memory sessions were never persisted.
- Known data deletion/export controls and retention behavior are described in `USER_GUIDE.md`.
