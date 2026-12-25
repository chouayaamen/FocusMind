# FocusMind AI — Phase 8 Validation Report: Local Deterministic AI Study Coach

| Field | Value |
| --- | --- |
| Phase | 8 — AI Study Coach |
| Date | 2026-12-25 |
| Status | **Implemented and verified; Gate 8 approved by owner (“make all the phases done”, 2026-12-25)** |
| Environment | Windows 11, Node 24.18.0, npm 12.2.3, Microsoft Edge 159.0.4402.78 (Playwright headless `msedge`), Vite 8.4.6 strict-CSP preview, `@mediapipe/tasks-vision@1.5.0` self-hosted |
| Sources | Roadmap Phase 8; PRD §9 (FR-10, COACH-01..05, T-COACH-01..06), BR-06/PRD-01/AC-10; `ARCHITECTURE.md` §4.7 (`StudyCoachService` pure functions over stored data, no network/LLM claims); `FOCUS_SCORING_SPEC.md`; `DATA_MODEL.md`; OQ-05 |
| Evidence | `research/technical-discovery/evidence/phase8/` (`browser-coach.json`, `browser-summary.json`, 4 screenshots) |
| Version | `APP_VERSION` / `package.json` = `0.8.0` |
| Scope rule | Local deterministic coach + local deterministic assistant only. No external LLM/network port exists in this phase; no new backend, model, package, dataset, audio asset or IndexedDB schema change. |

## 1. Scope delivered

- **Pure deterministic coach (`src/application/study-coach-service.ts`)**
  - **Recommendation rules** over closed local sessions in a rolling 14-day lookback window (events read from confirmed `EventRecord`s only; non-closed/uncertain/out-of-window data ignored):
    1. `phone_visible_repeated`: at least 2 confirmed `phone_detected` events — observation cites event/session counts and visible-phone time; method suggestion is to place the phone outside the camera field, with explicit reminder that a visible phone does not imply use.
    2. `eyes_closed_repeated`: at least 2 confirmed `eyes_closed_prolonged` events — observation cites event/session counts and observed prolonged-closure time; cautious suggestion (short break between study blocks, check lighting/position/distance), explicitly “sans diagnostic”.
    3. `low_face_coverage`: at least one scored session with partial score or face coverage < 50 % — observation cites evaluated/low-coverage/partial counts; suggestion to check framing/lighting/camera position, with reminder that face absence is never counted as distraction.
    4. `regular_week`: closed sessions on at least 3 distinct local days in the last 7 days — observation cites session/day counts; cautious suggestion to keep or adjust the rhythm.
    5. `positive_routine`: at least 2 scored available sessions, no partial sessions, weighted score ≥ 85, coverage ≥ 50 %, no confirmed phone or eyes events — observation cites sessions and weighted score; method suggestion to keep the current preparation (subject/objective) with explicit behavioral-estimate/non-attention wording.
  - Every recommendation is deterministic (same input → same output, stable rule order), has a stable `id` (`<ruleId>:<windowDays>d`), `params` for localized copy, and structured `evidence` = supporting `sessionIds`, `eventIds`, and computed `values` (window days, session/scored/partial/unscored/recovered counts, tracked active time, phone/eye time and event counts, coverage, weighted score, days with sessions).
  - **No invented advice:** insufficient/sparse/empty data or thresholds not met → no recommendation is produced; UI explains the rules were not triggered and adds no generic advice.
  - **Subject breakdown** (`buildSubjectBreakdown`): deterministic per-`subjectKey` aggregation (sessions, active time, weighted score, estimated focus time, event counts), sorted by tracked time then label; non-closed sessions ignored.
  - **Daily summary** (`buildDailySummary`): current local calendar day only (closed sessions), aggregate + subject breakdown.
  - **Weekly trend** (`buildWeeklyTrend`): current ISO week (Monday start, local time) vs previous ISO week with deltas (active time, score or null when unavailable, estimated focus time, session/phone/eye/alert counts), plus four ISO-week buckets.
  - **Local assistant** (`answerCoachQuestion`): accent/case-insensitive deterministic keyword intents over the fixed rule set — `daily_summary`, `weekly_summary`, `phone_observations`, `eyes_observations`, `face_coverage`, `score_summary`, `subject_breakdown`, `recommendations`; `unknown` for unsupported questions. Answers return structured params + `sources` (`sessionIds`, optional `eventIds`) derived from the same local data; known intents with missing/insufficient data return `foundData: false` with no sources/recommendations/subjects; no external model, network call, or invented fact.
- **Real Coach page (`src/pages/AICoachPage.tsx`)**
  - Removed demo banner/data; loads real local sessions and confirmed events from IndexedDB (paginated `loadSessionsInRange` over the last 4 ISO weeks; events for sessions in the 14-day recommendation window); loading/error-with-retry/empty states; local storage status.
  - Explicit local-only disclosure: “Coach local déterministe — aucun LLM externe connecté”; no data sent to an external service; no image/video used.
  - **Résumé du jour** card (today’s sessions, active time, score or “Données insuffisantes”, estimated focus time, phone/eye events, alerts; clear no-session-today message).
  - **Tendance hebdomadaire** card: current vs previous week comparison table (sessions, active time, behavioral score, phone/eye events; deltas labeled “Écart = cette semaine − semaine précédente”) and four-week table.
  - **Recommandations** cards: title, separate **Observation** and **Piste de méthode** blocks, and **Sources locales** with links to the actual session reports (`/history?session=<id>` with session date/subject) plus confirmed event count when applicable.
  - **Assistant local** card: labeled question input + submit, example question buttons, conversation with user/coach messages, localized answer text, subject breakdown list or recommendation title list when relevant, local source links/event counts, “Réponse produite localement — aucune donnée n’a quitté ce navigateur.” footer, conversation clear action, validation message for empty/too-long questions.
  - Wording guardrails: observation vs method suggestion separated; cautious phone/eye/face wording; no mental-state, sleep/fatigue diagnosis, phone-use or scientific-attention claims; behavioral-estimate and non-diagnostic disclaimers.
  - Removed now-unused `DemoBanner` component and `src/lib/demo-data.ts`; `DemoBadge` remains only on the clearly labeled Settings camera/appearance preview cards. All six app pages now use real local data.
- **No new third-party packages/assets; no IndexedDB schema change; export bundle unchanged.**

## 2. Implementation notes / decisions for Gate 8 confirmation

1. **Recommendation window/thresholds:** rolling 14-day lookback for recommendations and non-weekly assistant topics; `regular_week` uses the last 7 days; thresholds are explicit constants in `study-coach-service.ts` (2 phone events, 2 eye events, face coverage < 50 %/partial, ≥ 3 days/7, ≥ 2 sessions + score ≥ 85 + coverage ≥ 50 % for positive routine). They are deterministic product heuristics, not clinical/scientific thresholds.
2. **Period anchor for coach summaries:** daily = current local calendar day; weekly = ISO weeks starting Monday local time; both use the same closed-session `createdAt` anchor as Phase 7 analytics. Only closed (`completed`/`error`) sessions are used; active/non-terminal sessions are never treated as study results.
3. **Assistant scope (OQ-05):** implemented as a local deterministic keyword assistant (no LLM) covering the fixed local topics above. It is intentionally not a general-purpose chatbot; unsupported or insufficient-data questions get an explicit refusal/no-data message. No external LLM is connected, no consent flow is needed because no external transfer path exists; any future optional external LLM remains P2 and would require owner approval, a new ADR, explicit consent preview and an audited network path (OQ-05/OQ-24).
4. **Traceability:** recommendation evidence stores supporting session IDs, event IDs, and computed values; the UI links each supporting session to its persisted report and shows confirmed event counts. Assistant answers carry local source session/event IDs and render session links/event counts; raw evidence is also available in the service return types and tested directly.
5. **No dataset/model:** no new ML model or package was added; the coach runs pure TypeScript over existing local records and existing localization keys.
6. **Demo removal:** Coach is now real; the demo banner/demo-data module were removed. Settings still labels camera selector and appearance as demo previews with `DemoBadge`; no other demo data remains in the app.

## 3. Automated verification

**Executed commands and results:**
- `npm run typecheck` — passed.
- `npm run lint` — passed (0 problems).
- `npm run format:check` — passed.
- `npm run test` — **32 files, 323 tests passed** (`study-coach-service.test.ts` 14, `AICoachPage.test.tsx` 4, `copy-guardrails.test.ts` 5; all prior Phase 4–7 tests still pass).
- `npm run build` — passed (Vite 8.4.6; main `index` chunk 466.61 kB / 141.37 kB gzip; charts/`StatCard` chunk 430.38 kB / 120.88 kB gzip; `AnalyticsPage` 37.39 kB / 12.51 kB gzip; `AICoachPage` 28.45 kB / 7.51 kB gzip; `StudySessionPage` 20.22 kB / 4.75 kB gzip; `SettingsPage` 16.61 kB / 4.08 kB gzip; `SessionHistoryPage` 14.02 kB / 4.13 kB gzip; `DashboardPage` 7.00 kB / 2.69 kB gzip).

**New/updated Phase 8 test coverage:**
- `src/application/study-coach-service.test.ts` (14 tests):
  - empty/sparse/out-of-window data → no recommendations; determinism and stable rule order;
  - `phone_visible_repeated` threshold (2 confirmed events; single event not enough; uncertain event ignored), evidence session/event IDs and values;
  - `eyes_closed_repeated` threshold and evidence;
  - `low_face_coverage` partial/< 50 % coverage, insufficient sessions ignored, medium coverage triggers;
  - `regular_week` 3 distinct local days in last 7 days vs 2 days/older sessions;
  - `positive_routine` conditions (2 sessions, score/coverage/no events/no partial), phone event or partial disables it;
  - stable rule order and full evidence values;
  - subject breakdown grouping/sorting/ignoring non-closed sessions;
  - daily summary local-day boundaries and empty day;
  - weekly trend current vs previous week, score/time/event deltas, null score delta when unavailable, four-week buckets;
  - assistant: weekly/daily summaries with sources, phone/eyes/face/score/subjects answers with params + sources, recommendations answer with rule list and none-triggered case, unknown refusal, all known intents with empty data → `foundData:false` and no sources/advice, old data outside lookback excluded.
- `src/pages/AICoachPage.test.tsx` (4 tests):
  - real daily/weekly summaries, four-week table, traceable recommendation (observation/suggestion separation, `/history?session=` links to actual session IDs), assistant example weekly answer + source links, typed phone question with cautious wording and event source count, recommendations answer list, unknown refusal without sources, clear conversation, validation error; no demo banner/badge or “démonstration” text;
  - subject/score/eyes/face/daily assistant answers with expected local values and source links;
  - empty state when no closed session (no assistant/recommendation invented);
  - storage read error state + retry reloads coach data.
- Updated `src/i18n/copy-guardrails.test.ts`: all coach copy included in forbidden-claim regex scan; assertions for local-only/no external LLM statement, observation vs method separation, no generic advice, assistant local-only/no-data wording, non-attention/behavioral-estimate wording, non-diagnostic wording, disclaimer.
- Updated `src/app/App.test.tsx`: all six routes including `/coach` render without any demo-disclosure banner.
- Version updated to `0.8.0` across `package.json`, lockfile, `src/domain/version.ts`, and version assertions (repository/privacy/session/settings tests).

## 4. Browser validation (Edge 159.0.4402.78, production preview, face fixture)

Command: `node scripts/validation/phase8-browser-validation.cjs` (preview at `http://127.0.0.1:4173`, fixture `face_open_obama.y4m`, real MediaPipe worker/WASM/models; 5 s/1 s scoring thresholds set temporarily through the real Settings UI; defaults remain 30 s/10 s/20 %).

**Result: 11/11 assertions passed**; raw evidence in `research/technical-discovery/evidence/phase8/`.

| # | Assertion (all passed) |
| --- | --- |
| 1 | Empty Coach state before any completed session: local-only disclosure present, no demo banner/badge, no invented recommendation, no assistant, empty-state text present. |
| 2 | Two real clean face-fixture sessions (Mathématiques/Réviser le chapitre 4 and Physique/Fiches de révision) completed and persisted in IndexedDB with state `completed`, available score 100, no confirmed events; summaries marked saved locally. |
| 3 | Daily summary shows 2 sessions today, score `100 / 100`, non-zero active time, estimated focus present, 0 phone and 0 eye events. |
| 4 | Weekly trend compares current week (2 sessions, `100 / 100`) vs previous week (0 sessions) and renders the four-week table (4 rows). |
| 5 | Only `positive_routine` is triggered; its observation cites `2 session(s) notée(s)` and `100 / 100`; its method suggestion includes behavioral-estimate/non-attention wording; source links are exactly the two actual persisted session IDs/dates/subjects (`Mathématiques`, `Physique`). |
| 6 | Coach page has no demo banner/badge and explicitly states “Coach local déterministe — aucun LLM externe connecté”, “Aucune donnée n’est envoyée…”, and the non-diagnostic disclaimer. |
| 7 | Assistant weekly answer from example button uses real local data (`2 session(s)`, score `100 / 100`, previous week `0 session(s)`) with source links to both actual session IDs and local-only footer. |
| 8 | Assistant phone question answers `0 événement(s) « téléphone détecté » confirmé(s)` with cautious non-use and out-of-frame wording. |
| 9 | Recommendations, score and subject answers list the local rule recommendation, `100 / 100` with non-attention disclaimer, and `Mathématiques : 1 session(s)` / `Physique : 1 session(s)`. |
| 10 | Unknown question (“Raconte-moi une blague”) receives the explicit local-rule refusal, no sources, no recommendations and no subjects. |
| 11 | Zero external requests during the whole scenario (65 local requests total), strict CSP/COOP/COEP on 16 worker/WASM/model response headers, guard blocked 0, no unexpected console/page errors, and all acquired camera tracks ended. |

Screenshots: `screenshot-coach-empty.png`, `screenshot-coach-overview.png`, `screenshot-coach-assistant-weekly.png`, `screenshot-coach-assistant-final.png`.

## 5. Gate 8 assessment

| Gate 8 expectation | Evidence | Status |
| --- | --- | --- |
| Recommendations are traceable to data | Service evidence (supporting session/event IDs + values) covered by unit tests; browser recommendation cites the two real session IDs/dates/subjects; UI links open the persisted session reports. | Passed |
| No external transmission without consent | Zero external requests in browser (settings + 2 sessions + coach/assistant), strict CSP/network guard, local-only/no-external-LLM disclosure; no external LLM code path exists; assistant refuses unknown/insufficient data without inventing. | Passed (no external transfer path exists; external LLM remains deferred P2, OQ-05) |
| Roadmap Phase 8 deliverables: deterministic local coach based on recorded statistics/events, cautious contextualized explainable recommendations, daily summary and weekly trends, conversational interface from authorized local data, never transmit webcam image/video | `StudyCoachService` pure functions, real Coach page sections, local assistant, no media read/stored by coach, tests + 11/11 browser assertions. | Passed |
| Global gates | 323 tests / 32 files, typecheck, lint, format check, build, no new packages/licenses, prior Phase 5–7 evidence retained. | Passed |

## 6. Limits and deferred items

- **Assistant is intentionally deterministic/narrow:** French keyword matching over a fixed intent set (accents/case normalized); no natural-language generation, paraphrasing, multi-turn memory beyond displayed history, or open-domain answers. Unmatched questions are refused explicitly. No external LLM (OQ-05 deferred P2) and no consent/external-sharing UI because no external transfer path exists.
- **Rules are heuristics:** five fixed rules with explicit thresholds and a 14-day window (7 for `regular_week`); they are not clinically or scientifically validated and do not cover all study patterns. Positive/negative wording must remain guarded if rules are extended.
- **Data dependencies:** closed sessions only; recommendations/assistant rely on existing persisted metrics/confirmed events; recovered sessions are included in aggregates but flagged elsewhere; sessions with `insufficient_data` are excluded and counted by analytics. No new persistence or migration.
- **Browser validation scope:** Edge 159 only, synthetic face fixture, short sessions and temporary 5 s/1 s thresholds through Settings UI; no real long-term user data, phone-fixture recommendation in browser (rule covered by unit tests), Firefox/Safari, or real-world field validation. OQ-16/OQ-20/OQ-21 and Phase 9 QA remain.
- **Privacy/security:** no new packages/assets/models; full forbidden-capability audit, dependency/license notice file, clean-install reproducibility and contract checks remain Phase 9–10. `fake-indexeddb@6.2.9` remains a devDependency only.
- **Open questions unchanged:** OQ-04 project license, OQ-05 external LLM/coach scope beyond local deterministic, OQ-09 broader head-orientation role, OQ-16 numeric KPI targets, OQ-20/OQ-21 corpus/blink calibration, OQ-30 hosting remain open.

**Gate 8 approved by owner (“make all the phases done”, 2026-12-25); Phase 9 implemented and reported separately.**
