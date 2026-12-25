# FocusMind AI — Phase 7 Validation Report: Sessions, Persistence and Analytics

| Field | Value |
| --- | --- |
| Phase | 7 — Sessions, stockage et analytics |
| Date | 2026-12-25 |
| Status | **Implemented and verified; Gate 7 approved by owner (“go”, 2026-12-25)** |
| Environment | Windows 11, Node 24.18.0, npm 12.2.3, Microsoft Edge 159.0.4402.78 (Playwright headless persistent profile `msedge`), Vite 8.4.6 strict-CSP preview, `@mediapipe/tasks-vision@1.5.0` self-hosted, `fake-indexeddb@6.2.9` (devDependency, Apache-2.0) |
| Sources | Roadmap Phase 7; PRD FR-01/FR-02/FR-06/FR-08/FR-09/FR-11, AC-08/AC-09/AC-10/AC-12; `ARCHITECTURE.md` §4.5–4.7/§6/§8; `DATA_MODEL.md` §2–§7; `FOCUS_SCORING_SPEC.md` §6–§7; ADR-0008/0010/0011; Gate 3-approved defaults (OQ-11/12/13/14/28) |
| Evidence | `research/technical-discovery/evidence/phase7/` (`browser-launch1.json`, `browser-launch2.json`, `browser-export.json`, `browser-summary.json`, 10 screenshots) |
| Version | `APP_VERSION` / `package.json` = `0.7.0` |

## 1. Scope delivered

- **IndexedDB repository (`src/adapters/indexeddb-repository.ts`, contract in `src/domain/persistence.ts`)**
  - Database `focusmind`, schema version `1`, stores `sessions`, `events`, `alerts`, `settings`, `meta` and indexes exactly as defined in `DATA_MODEL.md` §2 (`by_createdAt`, `by_startedAt`, `by_status`, `by_subjectKey_createdAt`; `by_sessionId`, `by_session_startedAt`, `by_type_startedAt`; `by_sessionId`, `by_session_triggeredAt`).
  - Ordered migration runner inside the version-change transaction; schema v1 creation as migration step `1`; failed migrations abort and surface `STORAGE_MIGRATION_FAILED` while preserving the previous database; `VersionError` surfaces `STORAGE_OPEN_FAILED` without deleting data; blocked upgrades surface a recoverable `STORAGE_OPEN_FAILED`; `versionchange` closes the connection cleanly and notifies the app.
  - Bootstrap repairs missing/corrupted `meta`/default settings; all raw DOMExceptions map to typed `STORAGE_*` AppError codes.
  - Structured-only validation: writes and `readExportData` scan for forbidden media/observation keys (`image`, `frame`, `video`, `audio`, `blob`, `blobData`, `landmarks`, `embedding`, `blendshapes`); confirmed events only are accepted.
  - Paginated `listSessions` filtering (`states`, exact `subjectKey`, inclusive `fromCreatedAt`/`toCreatedAt`, `offset`, `limit` default 50 / max 500, ascending/descending), distinct `listSubjects()` for filter options, atomic `commitCheckpoint(session, events, alerts)`, cascade `deleteSessionCascade`, `deleteAllData`, `pruneSessionsBefore`, and a single-transaction consistent snapshot `readExportData` (`ExportBundleV1`).
  - Deletion guard: non-terminal sessions cannot be deleted except a `starting` record that never became active (initial-start cancel).
- **Persistent settings (`PersistentSettingsStore`)**
  - Loads/normalizes stored settings, repairs corrupted/incomplete stored settings to defaults with a warning and persists the repair, clamps out-of-range values and persists the normalized record, serializes writes (last write wins), reports persistence errors without losing in-memory state, and supports `load`, `flush` and `reset`.
- **SessionManager integration (`src/application/session-manager.ts`)**
  - Persists `starting` on start, `active` on entry/resume, `paused` on pause, `error` with error snapshot, and `completed` atomically with final events/alerts; snapshots settings immutably per session.
  - Checkpoints every 5 s while active and on confirmed/updated/ended events, state transitions and alert issuance; snapshot exposes `persisted`, `storageError` and `lastCheckpointAt`; final summary records whether persistence succeeded.
  - Storage failures degrade visibly (`persistenceError`/`storageError`) while the session continues in memory and is never marked saved.
  - `recoverOnStartup()` finalizes non-terminal sessions (`starting|active|paused|stopping`) as `completed` / `endReason: 'interrupted'` at the last checkpoint (`endedAt = lastCheckpointAt ?? updatedAt`, capped at now), closes open events at that boundary, preserves checkpointed `activeMs`/`pausedMs`/`faceObservedMs`/counters, recomputes durations/score from closed events with the session's `configSnapshot`, sets `recoveredAt`, never extrapolates unobserved time and never resumes monitoring. Recovery is skipped if another tab owns the active-session lock, and is idempotent.
  - Cross-tab single-active-session lock (`BrowserSessionLock`): Web Locks `navigator.locks.request('focusmind-active-session', { ifAvailable: true })` primary, localStorage lease fallback (owner + expiry refresh) when Web Locks is unavailable; a second tab receives `SESSION_LOCKED_BY_OTHER_TAB` and cannot start or overwrite the active session; lock released on completion, error discard, initial cancel and dispose.
- **Analytics and reporting (`src/application/analytics-service.ts`)**
  - Pure aggregation per Gate 3-approved OQ-12 definitions: local-time day boundaries, ISO weeks starting Monday, period grouping by local `createdAt`, period score = `round(sum(score × activeMs) / sum(activeMs))` over scored sessions, insufficient/unscored sessions excluded and counted, partial/recovered counts, summed estimated focus time, event counts and alert counts, face coverage from summed observed/active time.
  - Zero-filled daily series, ISO-week series, subject search helpers, session report/timeline (confirmed events only, chronologically merged with alerts) and session comparison (second − first deltas with null when a score is unavailable).
- **Privacy (`PrivacyService`, `src/lib/download.ts`)**
  - Local JSON v1 export (`ExportBundleV1`) downloaded through `Blob` + temporary anchor as `focusmind-export-YYYYMMDD-HHmmss.json` (local time); no network, no media, no import in v1.
  - Single-session cascade deletion, delete-all (fresh default settings + meta, schema preserved), retention pruning (default `null`; integer ≥ 7 days; cutoff = `now − days × 86 400 000`, only closed sessions with `endedAt < cutoff`), applied at startup and after completed sessions.
- **Real UI**
  - **Dashboard** (`/`): weekly real stats (tracked study time, weighted period score, closed sessions, alerts), real daily activity chart with value table, score breakdown exposures/coverage/disclaimer, recent persisted sessions, recovered-session notice, loading/error/empty states.
  - **Analytics** (`/analytics`): 7-day / 30-day / 12-week periods, subject filter from persisted subjects, summary cards, activity and score charts, interruption/coverage breakdown, confirmed-event timeline, definitions/limits note, empty/error/loading states.
  - **Session History** (`/history`): paginated list (20 per page + load more), subject filter, report view (metadata, recovered/error explanations, ScorePanel, event timeline, alerts), session comparison selector/table, confirmation-gated single-session deletion with cascade, deep link `?session=<id>`, empty/error/loading states.
  - **Settings** (`/settings`): persisted experimental rules and thresholds (real store), real data card with retention select (7/30/90/180/365 days or keep), JSON export download with filename confirmation, confirmation-gated delete-all (blocked while a session is active), storage status/retry; camera selector and appearance remain clearly labeled demo previews only.
  - **Session** (`/session`): local persistence status per state (saved checkpoint time / pending / storage error), saved/failed final summary banner, history report link, scoped Phase 7 note; no demo banner.
  - Demo data remains only on the clearly labeled Coach page; Dashboard/Analytics/History use real local data only. Shared accessibility/privacy wording guardrails extended (centralized French copy, no phone-use, sleep-diagnosis or attention-measurement claims).

## 2. Implementation notes / decisions for Gate 7 confirmation

These implement the Gate 3-approved defaults and Phase 3 contracts without changing product scope; the owner is asked to acknowledge them at Gate 7:

1. **Repository contract extensions:** `listSubjects()` (distinct subject options without loading all sessions) and `commitCheckpoint(session, events, alerts)` (atomic checkpoint/events/alerts write) were added as permitted by `DATA_MODEL.md` §4; all canonical methods remain implemented.
2. **Period anchor:** daily/weekly aggregation uses the session's local `createdAt` (consistent with the `by_createdAt`/`fromCreatedAt`/`toCreatedAt` repository indexes). A session belongs to the local day/week in which it was created. Recomputed thresholds/defaults, score weights and alert defaults are unchanged.
3. **Recovered metrics:** recovery preserves checkpointed `activeMs`, `pausedMs`, `faceObservedMs` and counters, closes open events at the last checkpoint and recomputes event-derived durations/score at that boundary (`computedAt = endedAt`); `recoveredAt` is the startup time. No time between the checkpoint and startup is counted.
4. **Recovered/error history:** recovered sessions are `completed` + `endReason: 'interrupted'` and flagged; sessions in `error` remain stored as `error` records after discard (and are eligible for retention because they are closed with an `endedAt`). Initial-start cancel deletes the never-active `starting` record so no empty session pollutes history.
5. **Retention semantics:** closed sessions (`completed` or `error`) with non-null `endedAt < cutoff` are pruned with cascade; active/paused/other non-terminal records are never pruned automatically. UI offers presets 7/30/90/180/365 days; stored integer values ≥ 7 remain valid.
6. **Delete-all while active:** delete-all is disabled and rejected while a session is starting/active/paused/stopping; single-session deletion likewise rejects in-progress sessions. Exported files are user-managed and cannot be removed by the app.
7. **Single-active-session lock:** Web Locks is the primary cross-tab mechanism; the localStorage lease fallback is best-effort (no atomic compare-and-swap) and degrades to an in-memory lock with a reported warning if neither API is usable.
8. **Synthetic migration test:** v1 → v2 is verified with an injected test migration in unit tests (adds a store/index, preserves data, updates meta); `DB_VERSION` remains `1` in production. `fake-indexeddb@6.2.9` (Apache-2.0) is a devDependency only.
9. **No import/CSV:** JSON export only, no restore/import (OQ-11); no CSV.

## 3. Automated verification

**Executed commands and results:**
- `npm run typecheck` — passed.
- `npm run lint` — passed (0 problems).
- `npm run format:check` — passed (all matched files use Prettier style).
- `npm run test` — **30 files, 304 tests passed** (fake-indexeddb in `src/test/setup.ts`; DB `focusmind` reset between tests).
- `npm run build` — passed (Vite 8.4.6; main `index` chunk 458.33 kB / 139.45 kB gzip; `repository-queries` (charts) 430.67 kB / 121.03 kB gzip; `AnalyticsPage` 37.35 kB / 12.51 kB gzip; `StudySessionPage` 20.22 kB / 4.75 kB gzip; `SettingsPage` 16.62 kB / 4.09 kB gzip; `SessionHistoryPage` 14.01 kB / 4.13 kB gzip; `DashboardPage` 6.96 kB / 2.67 kB gzip).

**New/updated Phase 7 test coverage (15 files added or expanded):**
- `src/adapters/indexeddb-repository.test.ts` (17 tests): fresh v1 schema/indexes/meta/default settings; typed error mapping and unavailable storage; persistence across close/reopen; query filters/sort/pagination/default limit 50; atomic event batches and confirmed filter; atomic checkpoint; forbidden media keys and structured-only stores/export; consistent export bundle; cascade delete + active-session guard + never-active cancel delete; delete-all reset; retention pruning; v1→v2 migration preserving data; failing migration abort preserving v1; `VersionError` downgrade protection; corrupted meta/settings repair; blocked upgrade; `versionchange` close.
- `src/application/analytics-service.test.ts` (9 tests): local day/ISO-week boundaries (including year boundary); last-N ranges; weighted period score/coverage/estimated focus/counts; insufficient sessions excluded and counted; subject/range filtering; daily/weekly buckets; subject search; report/timeline confirmed-only ordering; comparison deltas and null-score handling.
- `src/application/privacy-service.test.ts` (8 tests): local export filename; complete readable JSON bundle with no media keys/no import; `EXPORT_FAILED` mapping; filename/format helpers; single-session cascade + active guard; delete-all reset; retention null/explicit/clamp/cascade; unavailable repository typed errors.
- `src/application/session-manager-persistence.test.ts` (9 tests): starting/active/paused/completed persistence + events/alerts; visibility from a reopened repository instance; periodic checkpoints and timer stop on pause; initial cancel removes starting record; error snapshot + retry same record + lock release; discard keeps error record; cross-tab lock rejection with second manager; storage quota degradation never marking persisted; recovery of active/paused/starting records with closed open event, preserved active/face-observed time, recomputed score at checkpoint boundary, no extrapolation, idempotence; recovery lock skip then recover after release.
- `src/application/session-lock.test.ts` (4 tests): localStorage lease acquisition exclusivity/release/takeover/stale expiry; corrupt lease and no-storage degradation; Web Locks ifAvailable acquisition/rejection/release; lock request failure handling.
- `src/application/persistent-settings-store.test.ts` (5 tests): persistence across reload; corrupted/incomplete repair with warning and untouched sessions; out-of-range normalization persisted; reset persistence + write-failure reporting; load read failure.
- `src/pages/DashboardPage.test.tsx` (3): real weekly aggregate/breakdown/chart/recent table with no demo labels; startup recovery notice + recovered badge; load error + retry.
- `src/pages/AnalyticsPage.test.tsx` (3): real aggregates/charts/timeline with subject + period filters; empty state; load error + retry.
- `src/pages/SessionHistoryPage.test.tsx` (2): report/events/alerts, comparison deltas, subject filter, recovered/error reports, confirmation-gated cascade deletion and persistence; 20-row pagination + load more.
- `src/pages/SettingsPage.test.tsx` (expanded to 10): existing rules UI coverage retained; real persistent settings across store/repository writes; JSON export download content; confirmed delete-all reset; delete-all blocked while a session is active; scoped demo previews only on future cards.
- Updated: `src/pages/StudySessionPage.test.tsx` (persisted summary status, scope note, Phase 7 wording), `src/app/App.test.tsx` (real empty states, demo banner only on Coach), `src/i18n/copy-guardrails.test.ts` (Phase 7 persistence/no-media/no-extrapolation wording + existing claim guardrails), `src/application/session-manager.test.ts` & `src/domain/settings.test.ts` (version 0.7.0), `src/test/setup.ts` (fake-indexeddb + DB cleanup, async timeout), `vitest.config.ts` (30 s test/hook timeouts for parallel jsdom stability).
- Helpers: `src/test/persistence-fixtures.ts`, `src/test/persistence-seed.ts`.

All prior Phase 4–6 tests (camera, vision, FocusEngine, alerts, audio, score, session state machine, copy guardrails, network guard, false-positive protocol) still pass; the false-positive protocol JSON is regenerated unchanged by the test run.

## 4. Browser validation (Edge 159.0.4402.78, persistent profile, production preview)

Command: `node scripts/validation/phase7-browser-validation.cjs` (preview at `http://127.0.0.1:4173`, face fixture `face_open_obama.y4m`, real MediaPipe worker/model assets).

**Result: 12/12 assertions passed**; raw evidence in `research/technical-discovery/evidence/phase7/`.

| # | Assertion (all passed) |
| --- | --- |
| 1 | Settings thresholds (5000 ms active / 1000 ms face) + retention 7 days configured through the real Settings UI and persisted across a full reload. |
| 2 | Active session shows the Phase 7 scope note, saved checkpoint status and live available score 100. |
| 3 | Completed summary marked saved locally with score 100 available, planned/active/paused fields, empty events/alerts, history link, completed record in IndexedDB (`appVersion 0.7.0`); all camera tracks released after summary. |
| 4 | IndexedDB has only `alerts,events,meta,sessions,settings`; no forbidden media keys persisted. |
| 5 | A second tab in the same profile cannot start a session while the first owns the lock (real Web Locks), shows the French “session déjà active dans un autre onglet” error, never opens the camera (`gumCalls 0`). |
| 6 | Abrupt reload while active recovers the session as `completed` / `interrupted` from the last checkpoint: `nonTerminal = 0`, `endedAt = lastCheckpointAt`, `recoveredAt > endedAt`, preserved `activeMs` ≈ 5.0 s (< 20 s), `metrics.computedAt = endedAt`; Dashboard shows the recovered-sessions notice. |
| 7 | After closing and relaunching the browser with the same persistent profile, settings (5000/1000/retention 7) and both sessions (completed + recovered) remain available; History lists both with the recovered badge and report shows the recovered note and recovered-score explanation. |
| 8 | Startup retention pruning (7 days) removes a seeded closed session older than 7 days from IndexedDB and History while keeping current sessions. |
| 9 | Export downloads `focusmind-export-YYYYMMDD-HHmmss.json` (latest observed `focusmind-export-20261225-161805.json`) with `exportFormat: focusmind-export`, `exportVersion: 1`, `appVersion: 0.7.0`, `dbSchemaVersion: 1`, 2 sessions with nested events/alerts arrays, persisted settings (5000 ms, retention 7), no forbidden media keys and no import key; Settings shows the export confirmation. |
| 10 | Single-session deletion requires confirmation (title/body “irréversible”), cascades session/events/alerts, leaves settings intact (retention 7, minActive 5000), and remains deleted after reload. |
| 11 | Delete-all requires confirmation, clears sessions/events/alerts, restores default settings (30000 ms / 10000 ms / retention keep) and remains empty after reload; History shows the empty state. |
| 12 | Zero external requests across both launches; strict CSP + COOP/COEP on 16 worker/WASM/model response headers; no guard leaks, no unexpected console or page errors. |

Screenshots: `screenshot-settings-persisted.png`, `screenshot-session-active-persisted.png`, `screenshot-session-summary-saved.png`, `screenshot-second-tab-locked.png`, `screenshot-dashboard-recovered.png`, `screenshot-history-after-restart.png`, `screenshot-history-recovered-report.png`, `screenshot-settings-export-success.png`, `screenshot-history-after-delete.png`, `screenshot-settings-after-delete-all.png`.

## 5. Gate 7 assessment

| Gate 7 expectation | Evidence | Status |
| --- | --- | --- |
| A completed session is consultable after restart | Browser launch 2 (new browser process, same persistent profile): 2 sessions listed after restart with report; unit tests close/reopen repository and recover startup records; full-reload test in launch 1. | Passed |
| Export works | Browser download + parsed `browser-export.json` assertion; `privacy-service.test.ts`; modal/confirmation UI in Settings. | Passed (local JSON v1; no import by design) |
| Deletion works | Single-session confirmation + cascade verified before/after reload in browser and unit tests; delete-all confirmation + reset verified in browser and unit tests. | Passed |
| IndexedDB migrations tested | Schema v1 fresh install, synthetic v1→v2 data-preserving migration, failing migration abort, downgrade `VersionError`, corrupted meta repair, blocked upgrade, `versionchange` close in `indexeddb-repository.test.ts`. | Passed (synthetic v2 fixture; production schema remains v1) |
| Roadmap Phase 7 deliverables (SessionManager, PersistenceRepository, Analytics/History pages, persistence tests) | Implemented and listed in §1; 304 automated tests + 12/12 browser assertions. | Passed |

## 6. Limits and deferred items

- **No real-user field validation yet:** the browser run uses a synthetic face fixture and short 5 s scoring thresholds changed temporarily through the Settings UI (defaults remain 30 s / 10 s / 20 %); no real webcam, glasses/lighting matrix, long session or audible sound check was performed here. These remain Phase 9 work (OQ-16/OQ-20/OQ-21).
- **Browser support:** real-browser validation was run in Edge 159 only (Chromium). Firefox/Safari (Tier 2) navigation/lock/indexedDB behavior, private-mode quota behavior and audible Web Audio remain untested.
- **Synthetic migration:** the v1→v2 migration is tested with an injected migration in tests; no real v2 schema exists yet.
- **Fallback lock limit:** the localStorage lease fallback is best-effort; real cross-tab locking was verified with Web Locks in Edge.
- **Retention browser fixture:** the old session was seeded directly into IndexedDB (no old session can be created 8 days ago through the UI); startup pruning itself was executed by the real app.
- **No import/restore, no CSV, no cross-device sync:** export is a user-managed local file (contains free-text subjects/objectives); browser/origin data can be cleared by the user; clear-site-data/quota behavior beyond the mapped errors is documented but not field-tested.
- **Data not tested in this phase:** real-world alert false-positive rate, head-orientation real poses, expanded phone/eye corpora, Firefox/Safari, performance under large histories, full prohibited-capability/privacy audit, clean-install reproducibility and third-party notices remain for Phases 8–10.
- **Open questions unchanged:** OQ-04 project license, OQ-05 coach scope, OQ-09 broader head-orientation role, OQ-16 numeric KPI targets, OQ-20/OQ-21 corpus/real blink calibration, OQ-30 hosting remain open.

**Gate 7 approved by owner (“go”, 2026-12-25); Phase 8 implemented and verified (see §13).**
