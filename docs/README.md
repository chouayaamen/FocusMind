# FocusMind AI — Documentation Index

| Field | Value |
| --- | --- |
| Status | Phases 0–8 completed and owner-approved (Gate 8 approved 2026-12-25); Phase 9 QA/security/performance and Phase 10 packaging/documentation implemented and verified — **Gates 9–10 pending owner sign-off** on the QA reports and release checklist |
| Date | 2026-12-25 |
| Implementation | Production app at repo root runs real local camera/vision, session lifecycle (`idle`–`completed`/`error`), FocusEngine events, Focus Score v1, visual/synthesized-sound alerts, persisted rules, IndexedDB checkpoints/recovery, real Dashboard/Analytics/History pages, session reports/timeline/comparison, JSON export, single/all deletion and retention, and a real local deterministic Coach page (daily summary, weekly trend, traceable recommendations, local assistant). No demo data remains; Settings camera selector/appearance cards remain labeled previews. Phase 2 isolated prototypes remain under `prototypes/phase2/`. |

## Repository documentation map

| Path | Purpose | Phase |
| --- | --- | --- |
| `OpenCode_Master_Instructions.md` | Operating rules (source of truth for how work is performed) | Provided |
| `docs/specifications/FocusMind_AI_PRD.pdf` | Product requirements — source of truth for scope and acceptance criteria | Provided (copied from root) |
| `docs/specifications/FocusMind_AI_OpenCode_Roadmap.pdf` | Execution phases, deliverables, gates and working rules | Provided (copied from root) |
| `REQUIREMENTS_TRACEABILITY.md` | Requirement register mapping every PRD requirement and acceptance criterion to planned modules, tests and phases | 0 |
| `OPEN_QUESTIONS.md` | Verified facts, assumptions, conflicts/ambiguities and unresolved decisions | 0 |
| `research/technical-discovery/README.md` | Purpose, method and evidence rules for Phase 1 research | 0 |
| `research/technical-discovery/PHASE1_RESEARCH_PLAN.md` | Phase 1 research tasks, deliverables and Gate 1 checklist | 0 |
| `research/technical-discovery/RESEARCH_OVERVIEW.md` | Phase 1 source register, verified facts, vendor claims, hypotheses, measurement protocol draft | 1 |
| `research/technical-discovery/TECHNOLOGY_EVALUATION.md` | Recommended stack, browser matrix proposal, object-detection comparison, local-packaging controls | 1 |
| `research/technical-discovery/LICENSE_AUDIT.md` | Separate audit of code, packages, weights, assets, datasets; obligations and exclusions | 1 |
| `research/technical-discovery/TECHNICAL_RISKS.md` | Phase 1 risk register; see Phase 2 deliverables below for empirical updates | 1 |
| `research/technical-discovery/CAMERA_FEASIBILITY.md` | Phase 2 camera prototype results | 2 |
| `research/technical-discovery/COMPUTER_VISION_FEASIBILITY.md` | Phase 2 face/eye/temporal results and MediaPipe worker/telemetry findings | 2 |
| `research/technical-discovery/OBJECT_DETECTION_BENCHMARK.md` | Phase 2 EfficientDet-Lite0 vs YOLOS-tiny smoke-corpus benchmark | 2 |
| `research/technical-discovery/PERFORMANCE_REPORT.md` | Phase 2 latency, memory, heartbeat, payload and network/CSP audit | 2 |
| `research/technical-discovery/evidence/phase2/` | Raw JSON measurements (camera, face, phone accuracy/benchmark, CSP/network audit) | 2 |
| `prototypes/phase2/` | Isolated Phase 2 feasibility prototypes (Vite pages, workers, scripts, local asset/fixture manifests); **not the production app** | 2 |
| `docs/architecture/ARCHITECTURE.md` | Phase 3 module boundaries, TypeScript contracts, lifecycle, data flow, privacy/security, proposed defaults | 3 |
| `docs/architecture/DATA_MODEL.md` | Phase 3 IndexedDB schema v1, record types, repository contract, migrations, export/delete/retention | 3 |
| `docs/architecture/EVENT_TAXONOMY.md` | Phase 3 observation/event/alert types, temporal rules, experimental thresholds | 3 |
| `docs/architecture/FOCUS_SCORING_SPEC.md` | Phase 3 Focus Score v1 formula, coverage rules, explainability, aggregation proposal | 3 |
| `docs/architecture/ADR/` | Phase 3 Architecture Decision Records `ADR-0001`–`ADR-0012` (accepted at Gate 3) | 3 |
| Root app (`package.json`, `index.html`, `src/`, `eslint.config.js`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `.prettierrc.json`, `.prettierignore`) | Production application: Phase 4 shell/routing/design system + Phase 5 runtime modules + Phase 6 session engine/UI + Phase 7 persistence/analytics/history/data controls + Phase 8 local Coach; Phase 9 accessibility/contrast fixes; Phase 10 version `1.0.0` | 4–10 |
| Phase 5 modules (`src/adapters/`, `src/domain/{camera,vision,face-metrics,phone-metrics,errors}.ts`, `src/lib/network-guard.ts`, `public/workers/vision.worker.js`, `scripts/prepare-assets.mjs`, `public/models/manifest.json`) | Camera lifecycle, classic MediaPipe VisionWorker, frame sampler, worker client, CSP/network guard; binaries under `public/wasm` and `public/models` are prepared by `npm run prepare-assets` and git-ignored | 5 |
| `research/technical-discovery/PHASE5_VALIDATION.md` | Phase 5 scope, implementation mapping, test results, browser validation, privacy/CSP audit, limits | 5 |
| `research/technical-discovery/evidence/phase5/` | Raw Phase 5 browser evidence (`summary.json`, face/phone fixture runs, extra error/stop scenarios, screenshots) | 5 |
| Phase 6 modules (`src/domain/{events,alerts,focus-score,focus-engine,session,session-metrics,settings,version}.ts`, `src/application/{audio-service,alert-manager,settings-store,session-manager}.ts`, `src/app/providers/{AppProviders,SessionProvider,SettingsProvider}.tsx`, `src/components/{alerts/AlertHost,session/SessionWorkspace,session/ScorePanel,session/SessionEventsList,settings/SessionRulesSettings}.tsx`, `src/i18n/copy-guardrails.test.ts`) | FocusEngine, Focus Score v1, AlertManager + synthesized Web Audio, in-memory settings/rules UI, SessionManager state machine + real session workspace and global alerts (replaces Phase 5 `VisionStabilizer`/diagnostic UI) | 6 |
| `research/technical-discovery/PHASE6_VALIDATION.md` | Phase 6 scope, implementation choices for Gate 6, 240-test summary, 7-hour false-positive protocol (0 FP alerts/hour), 20/20 browser validation, limits (Gate 6 approved) | 6 |
| `research/technical-discovery/evidence/phase6/` | False-positive protocol JSON, browser face/phone/hidden-tab evidence, `browser-summary.json`, screenshots | 6 |
| Phase 7 modules (`src/domain/persistence.ts`, `src/adapters/indexeddb-repository.ts`, `src/application/{analytics-service,privacy-service,session-lock,persistent-settings-store}.ts`, `src/app/providers/{PersistenceProvider.tsx,persistence-context.ts}`, `src/components/{analytics/*,history/SessionsTable,settings/DataSettingsCard,StorageStatusAlert}.tsx`, `src/lib/{download,repository-queries,session-status}.ts`, real Dashboard/Analytics/History pages, updated Settings/Session pages and i18n) | IndexedDB schema v1 + migrations, pending-checkpoint atomic writes, startup recovery, Web Locks/lease single-active-session lock, OQ-12 analytics, JSON export, cascade deletion, retention, Page/Storage states | 7 |
| `research/technical-discovery/PHASE7_VALIDATION.md` | Phase 7 scope, implementation notes for Gate 7, 304-test summary, browser restart/lock/recovery/export/delete/retention evidence, limits (Gate 7 approved) | 7 |
| `research/technical-discovery/evidence/phase7/` | Two-launch browser evidence (`browser-launch1.json`, `browser-launch2.json`, `browser-export.json`, `browser-summary.json`), 10 screenshots | 7 |
| Phase 8 modules (`src/application/study-coach-service.ts`, `src/pages/AICoachPage.tsx`, expanded `src/i18n/fr.ts` coach keys, `src/i18n/copy-guardrails.test.ts`; removed `DemoBanner`/`demo-data`) | Pure deterministic local coach: evidence-backed recommendation rules, daily summary, weekly trend, subject breakdown, local deterministic assistant with sources/refusals, real Coach page, no external LLM/network path | 8 |
| Phase 9/10 fixes (`src/components/settings/SessionRulesSettings.tsx`, `src/components/session/SessionWorkspace.tsx`) | Cooldown select `aria-label` (fixes 390 px horizontal overflow); camera overlay helper contrast `slate-600` (WCAG AA on `slate-100`) | 9 |
| `research/technical-discovery/PHASE8_VALIDATION.md` | Phase 8 scope, implementation notes for Gate 8, 323-test summary, 11/11 browser coach/assistant/network evidence, limits | 8 |
| `research/technical-discovery/evidence/phase8/` | Coach/assistant browser evidence (`browser-coach.json`, `browser-summary.json`), 4 screenshots | 8 |
| `scripts/validation/` | Reproducible local Y4M fixture generators (`make-phase5-y4m.py`, `make-phase9-y4m.py`) and Playwright browser validation harnesses (`phase5`–`phase8` regression, `phase9-qa-validation.cjs`), static privacy/CSP/license audit (`phase9-static-audit.mjs`), third-party notices generator (`generate-third-party-notices.mjs`) and clean-install reproduction harness (`phase10-clean-install.mjs`) — evaluation-only, not shipped in the app | 5–10 |
| `research/technical-discovery/PHASE9_VALIDATION.md` | Phase 9 scope, executed QA/static-audit results, 9 fixture outcomes, performance/throttle measurements, defects fixed, AC/gap summary | 9 |
| `research/technical-discovery/PHASE10_VALIDATION.md` | Phase 10 deliverables, final gate results, clean-install reproduction, screenshots, pending owner decisions | 10 |
| `docs/qa/` | `TEST_PLAN.md`, `QA_REPORT.md`, `PRIVACY_AUDIT.md`, `PERFORMANCE_REPORT.md`, `RELEASE_CHECKLIST.md` | 9–10 |
| `docs/legal/THIRD_PARTY_NOTICES.md` | Generated production license texts, bundled vision asset hashes and full lockfile inventory | 9–10 |
| `docs/screenshots/` | Nine real production-preview validation captures (synthetic test data) used in README | 10 |
| `docs/DEPLOYMENT.md` | Static HTTPS hosting requirements: secure context, required CSP/COOP/COEP/CORP/Permissions headers, MIME types, SPA fallback, illustrative configs, post-deploy checks | 10 |
| `README.md`, `USER_GUIDE.md`, `DEVELOPER_GUIDE.md`, `RELEASE_NOTES.md` (repo root) | User/developer/release documentation for v1.0.0 | 10 |

## Specification copies

- The PDFs were supplied at the repository root and copied byte-for-byte to `docs/specifications/` (SHA-256 identical; see `REQUIREMENTS_TRACEABILITY.md` §1).
- The root originals were left untouched. Whether to remove them once `docs/specifications/` is confirmed canonical is tracked in `OPEN_QUESTIONS.md` (`OQ-02`).

## Status of later-phase deliverables

Phases 1–8 were completed and accepted by the owner at Gates 1–8. Phase 9 (`docs/qa/*`, `phase9-*` harnesses/audit, third-party notices) and Phase 10 (`README.md`, `USER_GUIDE.md`, `DEVELOPER_GUIDE.md`, `RELEASE_NOTES.md`, `docs/DEPLOYMENT.md`, screenshots, clean-install evidence) are implemented and verified locally for release candidate `1.0.0`; **Gate 9 and Gate 10 owner sign-off is pending**, with open governance decisions (`OQ-04` project license, `OQ-30` hosting/PWA target) and documented field/browser/hardware gaps listed in `docs/qa/QA_REPORT.md` and `docs/qa/RELEASE_CHECKLIST.md`. See `REQUIREMENTS_TRACEABILITY.md` §17 and the phase table.
