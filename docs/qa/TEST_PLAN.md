# FocusMind AI — Test Plan (v1.0.0)

| Field | Value |
| --- | --- |
| Phase | 9 — Assurance qualité, sécurité et performance |
| Version | 1.0.0 |
| Date | 2026-12-25 |
| Status | Active QA plan; results recorded in `QA_REPORT.md`, `PRIVACY_AUDIT.md`, `PERFORMANCE_REPORT.md` |
| Sources | PRD FR-01–FR-11, BR-01–BR-07, AC-01–AC-12, NFR-01–NFR-08, SEC-01–SEC-07; Roadmap Phase 9 and global DoD; `REQUIREMENTS_TRACEABILITY.md` §3 |

## 1. Objectives and quality gates

- Validate, or explicitly document gaps for, every PRD acceptance criterion (AC-01–AC-12), including false-positive/false-negative limits and usability/privacy constraints.
- Verify local-only processing: no webcam image/video/audio frame leaves the browser; no raw media stored; no telemetry or external request during app use.
- Verify functional flows across the full local stack: camera/vision worker → FocusEngine → alerts → persisted sessions/events/alerts → analytics/history/coach → export/delete/retention → settings.
- Verify security/privacy controls, licensing, accessibility, responsive layout, performance, and reproducibility.
- Gate 9 exit criterion: AC-01–AC-12 validated, or any unvalidated item explicitly recorded as an accepted gap with rationale and follow-up.

## 2. Environments, browsers and data

| Item | Value |
| --- | --- |
| Reference environment | Windows 11, Node 24.18.0, npm 12.2.3; Tier-1 Chromium browser: Microsoft Edge 159.0.4402.78 via Playwright `channel: 'msedge'` (headless); Vite 8.4.6 preview with strict CSP/COOP/COEP |
| Stack | React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5, React Router 7.18.8, Recharts 3.11.3, Lucide 1.96.0, `@mediapipe/tasks-vision@1.5.0` (self-hosted WASM + Face Landmarker/EfficientDet-Lite0 int8 CPU) |
| Tier-2 browsers | Firefox / Safari: functional best-effort target; **not available/validated in this environment** (documented gap) |
| Test fixtures | Local evaluation-only Phase 2/5/9 fixtures under `prototypes/phase2/` (git-ignored, not shipped): Phase 5 `face_open_obama.y4m`, `phone_burst_hold.y4m`; Phase 9 generated `face_glasses_rbg.y4m`, `face_open_far.y4m`, `face_open_dark.y4m`, `face_open_rotated.y4m`, `face_closed_wellcome.y4m`, `phone_hand_artem.y4m`, `no_face_book.y4m` via `scripts/validation/make-phase5-y4m.py` and `scripts/validation/make-phase9-y4m.py` |
| Unit/integration test environment | Vitest 5.1.2 + jsdom 31.3.0 + Testing Library + fake-indexeddb 6.2.9 (real IndexedDB adapter exercised in Node) |
| Browser automation | Playwright 1.66.1 (external/global tool; not a project dependency); harnesses under `scripts/validation/` |
| Synthetic protocol | Deterministic 7-scenario-hour FocusEngine + AlertManager protocol (false-positive measurement) |

Fixtures are synthetic/fake-camera Y4M inputs generated from documented local fixture images (public domain/CC0/CC-BY as recorded in the Phase 2 manifest). No real user recordings are used or stored.

## 3. Test levels and tooling

| Level | Tooling | Scope |
| --- | --- | --- |
| Static / policy | TypeScript, ESLint, Prettier, `scripts/validation/phase9-static-audit.mjs`, `scripts/validation/generate-third-party-notices.mjs` | Types, lint, formatting, forbidden APIs/media keys/external URLs, CSP config, dependency license inventory, third-party notices |
| Unit / domain | Vitest | FocusEngine temporal rules, Focus Score v1, session state machine, metrics, settings normalizers, analytics, coach rules/assistant, alerts/cooldown, camera/worker error mapping, lock |
| Integration / adapter | Vitest + fake-indexeddb + fakes | IndexedDB schema/migrations/queries/export/delete/retention, settings persistence/repair, SessionManager checkpoints/recovery/lock, PrivacyService, coach service |
| Component / page | Vitest + Testing Library (jsdom) | Routes, forms/validation, session workspace/summary, settings rules/data controls, dashboard/analytics/history/coach loading/empty/error states and wording guardrails |
| Browser end-to-end | Playwright (Edge) + production preview + real MediaPipe | Real camera lifecycle (fake video device), vision worker/WASM/models, alerts/Web Audio, reload/browser restart persistence, Web Locks second tab, export download, delete/delete-all, retention, Coach/assistant, Phase 9 QA/accessibility/performance scenarios |
| Manual / field | Human review (documented gaps) | Physical camera/permission prompt variations, real glasses/pose/lighting/phone positions, audible sound, low-end hardware, Firefox/Safari, long-duration soak |

## 4. Test matrix (requirements → tests)

| Area | Requirements | Planned/executed test IDs | Automated evidence | Browser/field evidence |
| --- | --- | --- | --- | --- |
| Camera & permissions | AC-01, AC-02, FR-03/04, T-CAM-01–09 | Explicit click start/preview; denied; missing; busy/unreadable; constraints; invalid state; stop/release; global stop; device fallback | `camera-service.test.ts` (19), `StudySessionPage.test.tsx`, `SettingsPage.test.tsx` | Phase 5 face/phone fixtures; Phase 9 real-browser injected NotAllowed/NotFound/NotReadable + mid-session track `ended`; clean session 640×480 preview & all tracks `ended` |
| Face & eyes | AC-03, AC-04, FR-04/05, T-FACE-01–06, T-EYE-01–04 | Face presence, absence event/suspension, blink vs sustained closure, hysteresis, release, gap reset, opt-in head orientation | `face-metrics.test.ts`, `focus-engine.test.ts` (22) | Phase 5/6 face fixture; Phase 9 glasses/low-light/rotated/far/closed-eyes/no-face fixtures; known limits documented |
| Phone detection | AC-05, FR-05, BR-03, T-PHONE-01–06 | Confidence threshold, 3/5 persistence, clear 3 negatives, isolated frame suppression, no use/distraction wording | `phone-metrics.test.ts`, `focus-engine.test.ts`, `false-positive-protocol.test.ts` | Phase 2 smoke corpus (17 fixtures); Phase 6 phone fixture + alert; Phase 9 `phone_burst_hold` positive control + `phone_hand_artem` documented miss; 7 synthetic scenario-hours 0 FP events/alerts |
| Focus Score & reports | AC-10, BR-06, FR-06, T-FE-04/06, T-AN-03 | Formula examples A–E, clamping, partial renormalization, insufficient data, explainable components, estimated focus time, disclaimers | `focus-score.test.ts` (15), `session-metrics.test.ts`, page tests, `copy-guardrails.test.ts` | Phase 6-8 browser score panels; Phase 9 contrast/a11y audit |
| Sessions, persistence & alarms | AC-06, AC-07, AC-08, AC-09, FR-02/07/11, T-SESS-01–08, T-ALERT-01–06, T-PERSIST-01–05 | State machine, timing, pause/resume/hidden tab/error retry/discard, checkpoints/recovery, single-tab lock, persistence/schema/migrations, alerts/cooldown/sound unlock, export/delete/retention | `session.test.ts`, `session-manager*.test.ts`, `alert-manager.test.ts`, `audio-service.test.ts`, `indexeddb-repository.test.ts` (17), `settings-store*`, `privacy-service.test.ts` (8), `session-lock.test.ts` (4), page tests | Phase 6 hidden-tab/sound; Phase 7 persistent-profile browser restart/reload recovery/Web Locks second tab/export download/delete-delete-all/retention; Phase 9 error states |
| Analytics, history, coach | FR-01/08/09/10, T-AN-01–03, T-COACH-01–06 | Aggregation definitions, filters, comparison, timeline, reports; coach rules/evidence, daily/weekly summaries, assistant intents/refusal/no-data | `analytics-service.test.ts`, `study-coach-service.test.ts` (14), page tests (Dashboard/Analytics/History/Coach) | Phase 7/8 browser real-data pages; Phase 9 a11y/overflow/contrast audit |
| Accessibility & UX | NFR-05, T-UI-01–06 | Keyboard nav, landmarks, headings, labels, accessible names, chart labels, contrast, responsive overflow, loading/empty/error states, demo labeling | `App.test.tsx`, page tests, `ErrorBoundary.test.tsx`, `copy-guardrails.test.ts` | Phase 9 browser audit: 6 routes × 4 viewports (1440/1024/768/390), Tab order, mobile menu open/Escape close, contrast scan |
| Privacy & security | AC-11, AC-12, NFR-01/04, SEC-01–07, T-PRIV-01–07 | No media capture/storage APIs/network calls; CSP/network guard; no media keys in persisted data/export; local storage isolation; deletion; coach local-only | `network-guard.test.ts` (15), `copy-guardrails.test.ts`, `indexeddb-repository.test.ts`, `privacy-service.test.ts`; `phase9-static-audit.mjs` | All browser harnesses report zero external requests and strict CSP/COOP/COEP; Phase 7 IndexedDB structured-only audit; Phase 8 coach/assistant zero-external audit |
| Performance & reliability | NFR-02, NFR-07, T-PERF-01–05, T-QA-01–04 | Worker startup/latency/backpressure/queue; session effective sampling; memory; CPU throttling; build/test reproducibility | `frame-sampler.test.ts`, `vision-worker-client.test.ts`, `false-positive-protocol.test.ts` | Phase 9 performance normal + 4× CPU throttling; Phase 2/5 benchmark reports (face ~16 ms, phone ~50 ms); Phase 10 clean-install build/test |
| Licensing & packaging | T-QA-02, OQ-04 | Dependency licenses/licenses texts, assets/models provenance, third-party notices, clean install, production build | `phase9-static-audit.mjs`, `generate-third-party-notices.mjs`, `docs/legal/THIRD_PARTY_NOTICES.md` | Phase 10 clean-install evidence; project license decision remains OQ-04 |

## 5. Entry/exit criteria and defect policy

- **Entry:** previous phase gate approved; build/typecheck/lint/unit tests green on the current tree; fixtures/assets prepared (`npm run prepare-assets`).
- **Execution order:** static/format/typecheck/lint → Vitest suite → production build → browser harnesses (Phase 5–8 regression, Phase 9 QA) → static privacy/license audit → clean install → reports/checklist.
- **Severity:** P0 = privacy leak/corruption/data loss/wrong score claim; P1 = blocked core flow (camera/session/persistence/export/delete) or accessibility blocker; P2 = degraded behavior/limitation; P3 = cosmetic/documentation.
- **Exit:** all P0/P1 fixed or release blocked; P2/known gaps documented explicitly in `QA_REPORT.md` / `PRIVACY_AUDIT.md` / `PERFORMANCE_REPORT.md` and accepted in release checklist; all executed tests/evidence recorded; traceability matrix updated.
- **Evidence policy:** no fabricated results; every reported metric/test result references a JSON/log artifact in `research/technical-discovery/evidence/` or a command log. Field/manual gaps remain explicitly listed.

## 6. Test data, privacy and cleanup

- Unit tests use `fake-indexeddb` with database cleanup after each test and synthetic fixtures; no real user data.
- Browser harnesses use fresh Playwright contexts/profiles and synthetic fake-camera Y4M inputs; the Phase 7 persistent-profile test directory is temporary and deleted after the run.
- No raw frames/landmarks/blendshapes are included in logs, evidence or persisted records; evidence JSON contains only test-generated sessions/statistics/flows and UI state excerpts.
- Export evidence (`evidence/phase7/browser-export.json`) is test-generated data only.
