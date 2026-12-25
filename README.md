# FocusMind AI

**Local-first, single-user study companion** that observes a few behavioral signals with the camera **entirely in your browser**, tracks study sessions, explains a behavioral Focus Score, alerts you to configured observations, keeps local history/analytics and offers a local deterministic study coach.

- **Version:** `1.0.0` (release candidate; see [RELEASE_NOTES.md](RELEASE_NOTES.md))
- **Status:** Phases 0–10 implemented and verified; final owner sign-off on the Gate 9 QA/privacy/performance reports and Gate 10 release checklist is pending.
- **UI language:** French (centralized in `src/i18n/fr.ts`); code identifiers and docs are English.
- **No backend, no account, no cloud, no external AI/LLM, no telemetry.** All data stays in the browser's IndexedDB on your origin.

> **Not a medical or attention-measurement device.** The Focus Score is a transparent behavioral estimate from confirmed visible-phone and prolonged-eye-closure events + observation coverage. It never measures attention, fatigue, sleepiness or mental state; a missing face is never counted as distraction.

## Quick start

Prerequisites: Node.js 24.x and npm 12.x (tested with Node 24.18.0 / npm 12.2.3), Windows/macOS/Linux desktop browser (Tier-1: current Chromium/Edge; Firefox/Safari best-effort but not validated here).

```bash
npm ci                      # install pinned dependencies
npm run prepare-assets      # copy self-hosted MediaPipe WASM + download & SHA-256 verify models into public/
npm run dev                 # local dev server: http://127.0.0.1:5173
```

Production build:

```bash
npm run build               # tsc --noEmit && vite build -> dist/ (includes WASM/models/worker)
npm run preview             # local strict-CSP preview at http://127.0.0.1:4173
```

The camera requires a **secure context** (`https://` or `localhost`/`127.0.0.1`). Any static host must serve the strict CSP/COOP/COEP headers listed in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md); do not host the `dist/` files without them.

Quality commands: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test` (Vitest, 32 files / 323 tests), `npm run build`. Browser validation harnesses are documented in the [Developer Guide](DEVELOPER_GUIDE.md).

## What it does

- **Local camera + vision:** explicit-click camera start, preview and immediate stop; MediaPipe Face Landmarker + EfficientDet-Lite0 int8 (CPU) in a classic Web Worker; no frame/image/video is sent or stored.
- **Sessions:** subject/objective/optional planned duration, start/pause/resume/end, hidden-tab auto-pause (never auto-resume), error retry/discard, multi-tab single-active-session lock, 5 s checkpoints and crash/reload recovery without extrapolation.
- **Focus Engine & alerts:** confirmed events only (`face_absent`, `eyes_closed_prolonged`, `phone_detected`, opt-in head-orientation indicator), cautious wording, configurable visual/synthesized-Web-Audio alerts with cooldown and single alert per occurrence.
- **Focus Score v1:** explainable behavioral estimate (`focus-score-v1`, phone 60 / eyes 40, coverage-aware partial renormalization, insufficient-data state, estimated focus time labeled as derived).
- **Local persistence:** IndexedDB `focusmind` schema v1 with migrations, defensive media-key rejection, JSON v1 export (no media/no import), cascade single/all deletion with confirmation, configurable retention (keep by default or ≥7 days).
- **Dashboard, Analytics, History:** real data only, daily/weekly charts, subject filters, timeline/report, session comparison, pagination, loading/empty/error states.
- **Local deterministic Coach:** data-grounded rules with explicit session/event/value evidence, observation vs method suggestion separated, daily summary, ISO-week trend, subject breakdown and a local keyword assistant with source links and explicit unknown/no-data refusals. No external LLM exists in this version.
- **Accessibility:** keyboard navigation, focus-visible, labelled landmarks/controls/charts, contrast and responsive layouts audited on all six routes at 1440/1024/768/390 px.

## Screenshots (real production validation captures)

Captured from the production build with synthetic validation fixtures/test sessions (not real user data):

| Session (active) | Session summary |
| --- | --- |
| ![Active session](docs/screenshots/session-active.png) | ![Session summary](docs/screenshots/session-summary.png) |

| Dashboard (recovered-session notice) | History report |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![History report](docs/screenshots/history-report.png) |

| Coach overview | Local coach assistant |
| --- | --- |
| ![Coach overview](docs/screenshots/coach-overview.png) | ![Coach assistant](docs/screenshots/coach-assistant.png) |

| Settings data controls | Second tab blocked by active-session lock |
| --- | --- |
| ![Settings data](docs/screenshots/settings-data.png) | ![Second tab lock](docs/screenshots/second-tab-locked.png) |

## Documentation

| Document | Purpose |
| --- | --- |
| [USER_GUIDE.md](USER_GUIDE.md) | End-user guide: setup, sessions, score, history, coach, data/privacy, troubleshooting, limits |
| [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) | Architecture, modules, commands, harnesses, conventions, extension/release workflow |
| [RELEASE_NOTES.md](RELEASE_NOTES.md) | v1.0.0 release candidate notes, verification summary, known limitations |
| [docs/qa/TEST_PLAN.md](docs/qa/TEST_PLAN.md) | QA strategy, matrix, environments, entry/exit/defect rules, test data |
| [docs/qa/QA_REPORT.md](docs/qa/QA_REPORT.md) | Executed test/browser results, AC-01–AC-12 assessment, defects fixed, gaps |
| [docs/qa/PRIVACY_AUDIT.md](docs/qa/PRIVACY_AUDIT.md) | Data inventory, network/CSP controls, capability audit, storage/deletion, license/privacy findings |
| [docs/qa/PERFORMANCE_REPORT.md](docs/qa/PERFORMANCE_REPORT.md) | Measured sampling/CPU/heap, payload footprint, historical worker latency, limits |
| [docs/qa/RELEASE_CHECKLIST.md](docs/qa/RELEASE_CHECKLIST.md) | Release/gate checklist and open owner decisions |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Static HTTPS hosting requirements, required headers, SPA fallback, examples |
| [docs/README.md](docs/README.md) | Documentation index and phase artifacts |
| [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md) | Accepted architecture, module boundaries, contracts, privacy/wording guardrails |
| [docs/architecture/DATA_MODEL.md](docs/architecture/DATA_MODEL.md) | IndexedDB schema v1, record types, repository contract, export/delete/retention, Phase 7 notes |
| [docs/architecture/EVENT_TAXONOMY.md](docs/architecture/EVENT_TAXONOMY.md) | Observations/events/alerts, temporal rules, experimental thresholds |
| [docs/architecture/FOCUS_SCORING_SPEC.md](docs/architecture/FOCUS_SCORING_SPEC.md) | Focus Score v1 formula, coverage, explainability, analytics aggregation definitions |
| [docs/architecture/ADR/](docs/architecture/ADR/README.md) | Architecture Decision Records ADR-0001–0012 |
| [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) | Decision log, open questions, gate history |
| [REQUIREMENTS_TRACEABILITY.md](REQUIREMENTS_TRACEABILITY.md) | PRD/Roadmap requirement traceability and phase evidence |
| [docs/legal/THIRD_PARTY_NOTICES.md](docs/legal/THIRD_PARTY_NOTICES.md) | Generated third-party license notices and full lockfile inventory |
| [research/technical-discovery/LICENSE_AUDIT.md](research/technical-discovery/LICENSE_AUDIT.md) | License/asset provenance audit |
| [research/technical-discovery/PHASE5_VALIDATION.md](research/technical-discovery/PHASE5_VALIDATION.md) · [PHASE6](research/technical-discovery/PHASE6_VALIDATION.md) · [PHASE7](research/technical-discovery/PHASE7_VALIDATION.md) · [PHASE8](research/technical-discovery/PHASE8_VALIDATION.md) · [PHASE9](research/technical-discovery/PHASE9_VALIDATION.md) · [PHASE10](research/technical-discovery/PHASE10_VALIDATION.md) | Per-phase validation reports with evidence under `research/technical-discovery/evidence/` |

## Verification at a glance

- **323 automated tests** (32 files) pass: typecheck, ESLint, Prettier, Vitest, production build.
- **Browser validation (Edge 159, production preview, fake-camera Y4M fixtures, real MediaPipe):** Phase 5 26/26 · Phase 6 20/20 · Phase 7 12/12 · Phase 8 11/11 · Phase 9 QA 16/16 assertions passed; all harnesses report zero external requests, strict CSP/COOP/COEP, guard-blocked 0, no app errors.
- **Phase 9 static privacy/CSP/license audit:** 0 violations; production dependencies all permissive; full third-party notices generated.
- **Phase 10 clean-install check:** fresh copy → `npm ci` → `prepare-assets` (models downloaded and SHA-256 verified) → typecheck → lint → format check → tests → build all passed; clean `dist/` byte-identical to the working-tree build (30 files).

## Known limitations (summary)

- Behavioral estimate only; not attention/fatigue/sleep diagnosis; phone detection only when visible in the camera field, with pose/scale recall limits and a small evaluation corpus (no representative real-world field study yet).
- Prolonged eye closure relies on experimental thresholds; clear closed-eye fixture confirms, weaker closed-eye candidates can be missed; no real blink-video calibration.
- Browser validation on Edge 159 (Chromium) only; Firefox/Safari untested. Performance measured with synthetic short sessions on the reference machine + emulated 4× CPU throttling (not physical low-end hardware or long soak). Audible sound output not listened to.
- Coach/assistant is deterministic and keyword-based (no external LLM/network path; OQ-05 deferred). No import/restore (export is local JSON only).
- Project license (`OQ-04`) and production hosting/offline target (`OQ-30`) remain owner decisions; see `OPEN_QUESTIONS.md` and `docs/qa/RELEASE_CHECKLIST.md`.

## License

Project license is not yet selected (`OQ-04`). Third-party components retain their own licenses; see [docs/legal/THIRD_PARTY_NOTICES.md](docs/legal/THIRD_PARTY_NOTICES.md) and [LICENSE_AUDIT.md](research/technical-discovery/LICENSE_AUDIT.md).
