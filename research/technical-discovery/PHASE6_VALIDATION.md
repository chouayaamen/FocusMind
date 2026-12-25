# FocusMind AI — Phase 6 Validation Report: Focus Engine, Focus Score and Alerts

| Field | Value |
| --- | --- |
| Phase | 6 — Focus Engine et alertes |
| Date | 2026-12-25 |
| Status | **Implemented and verified; Gate 6 approved by owner (“approved go”, 2026-12-25)** |
| Environment | Windows 11, Node 24.18.0, npm 12.2.3, Microsoft Edge 159.0.4402.78 (Playwright headless `msedge`), Vite 8.4.6 strict-CSP preview, `@mediapipe/tasks-vision@1.5.0` self-hosted (unchanged from Phase 5) |
| Sources | Roadmap Phase 6; PRD FR-02/FR-06/FR-07/FR-11, BR-01..07, AC-04/05/06/07/10; `ARCHITECTURE.md` §4.4–4.6/§6/§7; `EVENT_TAXONOMY.md`; `FOCUS_SCORING_SPEC.md`; `DATA_MODEL.md`; ADR-0007/0009/0010/0011/0012 |
| Evidence | `research/technical-discovery/evidence/phase6/` (protocol JSON, browser JSON, `browser-summary.json`, screenshots) |
| Scope rule | Phase 6 does **not** implement IndexedDB persistence, session history/analytics from stored records (Phase 7), or the AI Study Coach (Phase 8). Session summaries and settings live in memory only and are clearly labeled so. |

---

## 1. Delivered scope

### 1.1 FocusEngine (`src/domain/focus-engine.ts`, `src/domain/events.ts`)

- Deterministic reducer over accepted `FrameObservation`s implementing `EVENT_TAXONOMY.md`:
  - **Eye closure / prolonged closure**: median smoothing window (3 default), closure hysteresis (`0.55` blinkshape / `0.12` EAR closed; `0.35` / `0.20` release), candidate → confirmed after `1500 ms`, ends at the first open-evidence timestamp once open evidence persists for `250 ms`; normal short blinks and intermittent closure never confirm.
  - **Face absence**: confirmed after `1500 ms` of absent samples, informational (`note: 'suspended_face_indicators'`), closes at first detected face; while active `absentSamples` updates; no distraction/score penalty.
  - **Phone detection**: 3 positive samples in the last 5 valid samples (latest positive required) at threshold `0.20`; aggregates max/mean/supporting scores; clears on 3 consecutive negative samples at the first clear timestamp; window cleared on close to prevent overlapping re-confirmation.
  - **Head orientation** (optional, **disabled by default**): when explicitly enabled, requires reliable pose samples exceeding the experimental deviation thresholds for `1500 ms`; indicator-only event with cautious details; ends after `250 ms` neutral evidence, face absence or boundary. No score impact; default alert rule off.
  - **Uncertain candidates** (`eyes_closed_prolonged`, `phone_detected`, `face_absent`, `head_orientation_changed` partial evidence) are returned separately as in-memory diagnostics only. They never create an `EventRecord`, never alert, never affect score/counts and are never exposed in UI/persistence.
  - **Gap/ordering rules**: gap `> observationGapResetMs` closes active events at the last accepted observation timestamp and resets windows; duplicate/out-of-order timestamps and foreign session observations are ignored without mutation; missing analyzer (`face: null` or `phone: null`) is skipped, not treated as negative evidence.
  - **Pause/stop/error boundaries**: `closeOpenEvents(at, reason)` closes every active event at the boundary (clamped to its start) and resets windows; `faceObservedMs` accumulates only active face-detected gaps ≤ gap-reset threshold (first sample/after reset/gap adds 0).
- Canonical confirmed `EventRecord` types, UUID v4 ids (`crypto.randomUUID()` with injectable factory for tests), config snapshots (`event-config-v1`), timestamps and details match `EVENT_TAXONOMY.md` §3.
- **Replaced Phase 5 `VisionStabilizer`** and the Phase 5 diagnostic-only UI with this canonical engine and the real session UI; Phase 5 stabilizer tests were migrated/expanded into `focus-engine.test.ts`.

### 1.2 Focus Score v1 (`src/domain/focus-score.ts`, `src/domain/session-metrics.ts`, `src/components/session/ScorePanel.tsx`)

- `computeFocusScore()` implements `FOCUS_SCORING_SPEC.md` exactly: weights 60/40, exposure-based penalty (phone/activeMs, prolonged closure/faceObservedMs), coverage availability (`>= 10 s` face observed and `>= 20 %` coverage), partial renormalization to phone 100/eyes 0, insufficient data below `30 s` active, `100 − penalty` clamped 0–100 and rounded, derived `estimatedFocusMs`, clamped inputs, zero hidden penalties (face absence, head orientation, pauses, alerts and uncertain events add no penalty).
- `normalizeFocusScoreConfig()` validates/clamps weights (sum 100, not both zero) and thresholds; all defaults remain explicitly experimental/configurable.
- `computeSessionMetrics()` aggregates closed confirmed event durations into `SessionMetrics` with `eventCounts`, `faceCoverageRatio`, counters and score.
- `ScorePanel` always shows the integer score or “— / Données insuffisantes”, status badge (available/partial/insufficient), behavioral-estimate disclaimer, live vs final note, partial reasons, inputs, exposures, effective weights, penalty breakdown, estimated focus time (labeled as derived), event counts, alert count, formula version and computation time.

### 1.3 AlertManager and AudioService (`src/application/alert-manager.ts`, `audio-service.ts`, `src/domain/alerts.ts`, `src/components/alerts/AlertHost.tsx`)

- **AlertManager**: evaluates rules at `confirmedAt` only for confirmed events; one alert per event occurrence (duplicate guard by event id); per-event-type cooldown (`60 s` phone/eyes; `120 s` face-absence/head orientation if enabled); default enabled rules visual+sound for `phone_detected` and `eyes_closed_prolonged`, disabled for `face_absent` and `head_orientation_changed`; sound attempted only when user preference is ON; channel outcomes recorded (`shown`, `played`, `failed_not_unlocked`, `failed_other`, `not_configured`); suppressed attempts are in-memory diagnostics only and never recorded; visual alerts auto-expire after `6 s`, are dismissible and accessible (`role="alert"`, close button label, not color-only, reduced-motion aware). Alert records created only when at least one channel is actually attempted.
- **AudioService (`WebAudioService`)**: synthesized local tones only (oscillators/gain envelopes; no audio assets, no network); locked until `unlock()` runs inside an explicit user gesture; `playAlertTone()` returns `failed_not_unlocked` or `failed_other` without throwing; visual alerts never depend on audio success. Default volume 0.7 configurable 0–1.
- **Global `AlertHost`** lives at app level so alerts remain visible across route navigation while the session is active; sound outcome is shown on each alert card.

### 1.4 In-memory SettingsStore and Settings UI (`src/application/settings-store.ts`, `src/components/settings/SessionRulesSettings.tsx`)

- Canonical defaults/normalizers for `TemporalConfig` (all EVENT_TAXONOMY §5 thresholds, normalized ranges and hysteresis/persistence invariants), `FocusScoreConfig`, `AlertsConfig`, head-orientation thresholds, sampler dimension and retention value; `SessionConfigSnapshot` captures immutable copies (temporal, score, alerts, preferred camera, sampler) at session start; mid-session settings changes never mutate the active snapshot.
- `InMemorySettingsStore` merges nested patches, clamps through normalizers and notifies subscribers (Phase 7 replaces it with the persisted store).
- Settings page now has a **real Phase 6 rules card**: explicit sound enable/unlock (user-gesture `AudioService.unlock()` with failure message), volume slider, per-event enabled/visual/sound/cooldown controls (cooldown presets 15/30/60/120/300/600 s), experimental temporal/score thresholds with commit-on-blur and automatic clamping, optional head-orientation toggle (default off). Remaining camera/data/appearance cards stay clearly labeled demo previews for Phase 7.

### 1.5 SessionManager and Session UI (`src/application/session-manager.ts`, `src/domain/session.ts`, `src/app/providers/`, `src/components/session/SessionWorkspace.tsx`)

- **Session state machine** `idle → starting → active ⇄ paused → stopping → completed`, plus `error → starting (retry) / idle (discard)` and initial `starting → idle (cancel)`. Invalid transitions are rejected with `SESSION_INVALID_TRANSITION`; concurrent starts with `SESSION_ALREADY_ACTIVE`.
- **SessionManager** coordinates camera, classic vision worker, `FrameSampler`, `FocusEngine`, `AlertManager`, Focus Score metrics and settings snapshot:
  - explicit start validates the draft (`subject` 1–60 chars, `objective` ≤ 200 optional, `plannedDurationMin` integer 1–600 optional), snapshots settings, starts camera + worker, enters `active` only when sampling is actually running (`monitoring` true only then);
  - active time uses a **monotonic clock** and accrues only in `active`; pause reasons `user` / `tab_hidden` / `camera_stopped` stop sampling, release the camera, close open events at the boundary, keep the worker resident (paused) and freeze the timer; resume requires an explicit call and returns with a new generation without reinitializing models;
  - hidden-tab `visibilitychange` auto-pauses with `tab_hidden` and never auto-resumes; the shell "Arrêter la caméra" control during an active session pauses through SessionManager (`camera_stopped`);
  - end closes open events at the boundary, stops worker/camera, waits for pending alert evaluations, computes final metrics/score and builds an **in-memory** completed summary (`endReason: 'user'`);
  - runtime worker/camera errors close events, release camera/worker, exclude error time from active time and enter `error`; `retryFromError()` restarts infrastructure in the same session with preserved accumulators and fresh temporal windows; `discardError()` clears to idle; `cancelStart()` is available only before the session has ever been active;
  - leaving the page does not stop an active session: sampling continues via the app-level hidden sampling video; the page preview re-binds on return; alerts remain global through `AlertHost`.
- **SessionWorkspace UI**: real draft form with validation, state panels (starting/active/paused/stopping/error), persistent page camera preview with overlays, active/remaining/overtime timer, live provisional score + events + counters, dismissible alerts, and a completed summary with subject/objective, active/paused/planned times, full score panel, confirmed events, issued alerts with channel outcomes, explicit “Limites à garder en tête”, and a memory-only disclosure. Demo banner is scoped to Phase 6 (session/alerts/score real; nothing persisted).

### 1.6 Explicitly not implemented in Phase 6

- IndexedDB persistence / checkpoints / recovery, real History/Analytics data, export/delete (Phase 7).
- AI Study Coach logic and assistant (Phase 8).
- Cross-tab active-session lock (proposed OQ-28; Phase 7 with persistence).
- Real persisted settings or retention pruning (Phase 7).

## 2. Phase 6 implementation choices presented for Gate 6 confirmation

These do not require a new architecture direction but should be explicitly acknowledged or adjusted by the owner at Gate 6:

1. **Experimental thresholds for the opt-in head-orientation indicator** (feature still **disabled by default**): `yawThresholdDeg 30`, `pitchThresholdDeg 25`, `rollThresholdDeg 30`, `minDurationMs 1500`, `releaseMs 250`, reliable poses required. These are configurable in code/settings; the event remains indicator-only, has zero score impact and its alert rule defaults OFF. OQ-09 remains open for any broader role.
2. **Settings shape normalization**: stale/gap timing fields live only in `vision: TemporalConfig`; `AppSettings.sampler` holds only `sampleMaxDimension` and `toSamplerConfig()` derives the sampler config. This avoids the duplicate `staleObservationThresholdMs` / `observationGapResetMs` entries listed in `DATA_MODEL.md` §3.2 and should be reflected when Phase 7 finalizes the persisted `SettingsRecord`.
3. **AlertManager `onEvents()` is async** because sound outcome (`played` / `failed_not_unlocked` / `failed_other`) is awaited for the `AlertRecord`; visual alerts remain independent and non-blocking on audio failure.
4. **In-memory boundaries**: SettingsStore, completed session summaries, events, alerts and metrics are memory-only in Phase 6 and are explicitly labeled as such in the UI; a reload resets them.
5. **Pause keeps the worker resident** (models loaded) while camera tracks are released; resume reuses the worker and requests a fresh camera stream (ADR-0010 approved behavior).
6. **Score defaults unchanged** (30 s / 10 s / 20 %, weights 60/40). To keep browser validation short, the harness changes the in-memory `minScorableActiveMs` to 5 s and `minFaceObservedMs` to 1 s through the real Settings UI; defaults remain unchanged in code.

## 3. Automated tests

Run on 2026-12-25 (`npm run test`, Vitest 5.1.2 + jsdom 31.3.0, **21 files / 240 tests passed, 0 failed**). Other gates: `npm run typecheck` passed; `npm run lint` passed (0 problems); `npm run format:check` passed; `npm run build` passed (Vite 8.4.6; main chunk 411.90 kB / 127.76 kB gzip, session page ~28 kB, settings page ~14 kB, chart chunk unchanged ~430 kB).

| Test file | Tests | Focus / trace |
| --- | --- | --- |
| `src/domain/focus-engine.test.ts` | 22 | Normal blink no event; prolonged closure confirm/end boundary with canonical details; intermittent closure; blink-only evidence; missing eye signal; absence suspense; isolated/2-frame/below-threshold phone; 3/5 confirm + aggregate update + 3-negative clear; no-overlap re-confirm; pause boundary close; phone continuing during face absence; face absence confirm/update/end; eyes closed on first absent sample; gap reset; duplicate/out-of-order/foreign session; faceObserved accumulation; engine reset; head orientation disabled/enabled/release/unreliable/absence; uncertain diagnostics (`T-EYE-01..04`, `T-PHONE-01..04`, `T-FACE-01/02/06`, `T-FE-01..03/05`, `T-EYE-04`). |
| `src/domain/session.test.ts` | 43 | Draft validation and normalization (subject/objective/duration boundaries); state machine legal normal/error/cancel paths and a 24-case invalid-transition matrix (`T-SESS-01/06/08`). |
| `src/domain/focus-score.test.ts` | 15 | Worked examples A–E, exact 30 s boundary, clamping, partial reasons, rounding, non-finite inputs, custom config, weight/coverage normalization (`T-FE-04/06`). |
| `src/domain/settings.test.ts` | 11 | Temporal defaults, low/high range clamping for every threshold, hysteresis invariants, phone persistence invariants, alert matrix defaults/clamping, snapshot immutability, sampler derivation. |
| `src/domain/session-metrics.test.ts` | 4 | Confirmed-only aggregation, duration clamping, uncertain events ignored, active event null duration, insufficient-data score via metrics (`T-FE-04/06`). |
| `src/application/alert-manager.test.ts` | 16 | Visual default with sound preference off; sound played when enabled+unlocked; failed_not_unlocked / failed_other non-fatal; sound-only rules; no channel configured; uncertain ignored; disabled rules; one alert per occurrence; per-type cooldown and re-alert after cooldown; duplicate suppression; expiry timer; dismiss; clear vs end session; no-session ignore (`T-ALERT-01..05`). |
| `src/application/audio-service.test.ts` | 6 | Locked until gesture unlock, context resume failure, silent unlock oscillator, tone synthesis/gain clamping, suspended context, synthesis failure (`T-ALERT-03`, ADR-0012). |
| `src/application/settings-store.test.ts` | 5 | Defaults, nested patch merge/normalization, clamping, subscriber notifications, reset, immutable snapshots. |
| `src/application/session-manager.test.ts` | 15 | Start snapshot/camera/worker; invalid draft/concurrent transitions; missing video error; phone event → alert → pause/clear visual/resume generation/complete summary; available score with face coverage; partial score with phone exposure and reasons; hidden-tab auto-pause and no auto-resume; immediate camera stop; sound-enabled alert; camera/worker/resume failure → error → retry same session; error time excluded; runtime camera error; discard; cancel initial start with pending init gate (`T-SESS-02..08`, `T-ALERT-*`, `T-CAM-05`, `T-FACE-05`). |
| `src/application/false-positive-protocol.test.ts` | 1 | Deterministic 7-negative-scenario-hour protocol through real FocusEngine + AlertManager + positive controls; writes evidence JSON (see §4). |
| `src/i18n/copy-guardrails.test.ts` | 4 | Forbidden claim regex audit (phone use/distraction, sleep diagnosis, attention score), cautious wording presence, head-orientation optional/disabled wording, memory-only disclosure checks (`T-UI-06`, BR-03/05, ADR-0011). |
| `src/pages/StudySessionPage.test.tsx` | 8 | Form validation & draft flow; real active UI, phone alert with played sound, dismiss, pause/freeze, resume (worker reused), end summary with events/alerts/limits, new session reset; shell camera stop → paused; hidden-tab visibilitychange auto-pause; error → retry same session & error-time exclusion; cancel start with pending init; available score summary with explainable components. |
| `src/pages/SettingsPage.test.tsx` | 6 | Scoped banner, default rules/thresholds; explicit sound unlock success/failure/retry; volume; rule toggles/auto-visual/cooldown presets; threshold commit/clamp/invariants; head-orientation toggle; demo previews for remaining cards. |
| Existing Phase 4/5 tests (`App`, `ErrorBoundary`, `camera-service`, `frame-sampler`, `vision-worker-client`, `face-metrics`, `phone-metrics`, `network-guard`) | 84 | Unchanged behavior still passing after provider/layout/engine integration (App tests now wrap `AppProviders`; settings banner title updated). |

Note: `jsdom` environment startup took ~44 s of aggregate worker time across 21 files; `vitest.config.ts` now sets 15 s test/hook timeouts and `configure({ asyncUtilTimeout: 5000 })` to keep parallel runs stable.

## 4. False-positive-alert protocol (Gate 6 measurement)

Documented deterministic **virtual-time** protocol executed by `src/application/false-positive-protocol.test.ts`; raw evidence in `research/technical-discovery/evidence/phase6/false-positive-protocol.json`.

- **Setup**: approved default `TemporalConfig` and `AlertsConfig`; 4 Hz observation stream (250 ms spacing), one virtual hour (14,400 observations) per negative scenario, processed through the real `FocusEngine` and `AlertManager`. Any confirmed event or issued alert in a ground-truth-negative scenario counts as a false positive.
- **Negative scenario-hours (7 total, 100,800 samples) and results**:

| Scenario | Ground truth | Samples | Confirmed events | Alerts |
| --- | --- | --- | --- | --- |
| `clean_open_face` — open eyes/face every frame, no phone | no phone, no closure, no absence | 14,400 | 0 | 0 |
| `normal_blinks_every_4s` — 500 ms blink every 4 s | normal blinks must not confirm | 14,400 | 0 | 0 |
| `isolated_phone_glitches_every_10s` — one 0.75 frame every 10 s | below 3/5 persistence | 14,400 | 0 | 0 |
| `two_frame_phone_noise_every_15s` — two 0.68 frames every 15 s | below 3/5 persistence | 14,400 | 0 | 0 |
| `continuous_sub_threshold_phone_score` — 0.19 every frame | below 0.20 threshold | 14,400 | 0 | 0 |
| `brief_face_absences_and_missing_analyzer` — 1 s absences every 20 s + single `face: null` frames every 7 s | below 1.5 s absence confirmation; missing analyzer ignored | 14,400 | 0 | 0 |
| `head_orientation_movements_feature_disabled` — ±45° reliable yaw every 5 s, feature default off | disabled feature never emits | 14,400 | 0 | 0 |

- **Totals**: `falsePositiveConfirmedEvents = 0`, `falsePositiveAlerts = 0`, **false-positive alerts per hour = 0.0** across 7 negative scenario-hours.
- **Positive controls** (same pipeline): 3 consecutive positive phone frames (0.8) → 1 confirmed `phone_detected` event `[startedAt 0, confirmedAt 500, endedAt 750 ms]` and 1 alert (visual shown, sound not configured because preference off); 3 open warm-up frames + sustained closed frames → 1 confirmed `eyes_closed_prolonged` event at `confirmedAt 2500 ms` (startedAt 1000 ms) and 1 alert. This proves the zeros are not caused by an inactive pipeline.
- **Honest limitations**: this is a synthetic protocol on a deterministic observation stream, not a field measurement on real users/recordings. It cannot capture real-world false positives from unusual lighting, reflections, TV/phone-like objects, glasses or camera placement; OQ-20 (larger corpus) and Phase 9 user/recording validation remain required. Short browser fixture runs in §5 provided a complementary real-MediaPipe check: the clean face fixture produced 0 alerts over 21 frames; the annotated phone-positive fixture produced 1 true-positive phone alert (expected by fixture label) and no alert for the default-disabled face-absent rule.

## 5. Real-browser validation (production build, strict CSP)

Harness: `scripts/validation/phase6-browser-validation.cjs` against `npm run preview` in Microsoft Edge **159.0.4402.78** with fake camera fixtures (`face_open_obama.y4m`, `phone_burst_hold.y4m`). **Result: 20/20 assertions passed.** Raw evidence: `browser-face-session.json`, `browser-phone-session.json`, `browser-summary.json`, and 7 screenshots in `research/technical-discovery/evidence/phase6/`.

### 5.1 Face fixture — clean session, pause/resume, available score, hidden-tab pause

- Set `minScorableActiveMs = 5000` and `minFaceObservedMs = 1000` through the real Settings inputs (commit on blur; verified displayed values); client-side navigation preserved the in-memory settings (the harness avoids full reloads between Settings and Session; a reload intentionally resets in-memory Phase 6 settings, documented in UI).
- Started subject “Mathématiques”, objective “Réviser le chapitre 4”, planned 25 min → active card, camera preview 640×480 live, shell indicator, 4 Hz sampling. At live capture: score **100 / Estimation comportementale**, active `00:05`, face observed `00:05`, coverage **98.3 %**, 21 frames, 0 events, 0 alerts; score components/weights (`Téléphone 60 % · Yeux 40 %`) and disclaimer visible.
- **Pause**: “Session en pause”, reason “Vous avez mis la session en pause.”, camera track `ended`, shell indicator removed, elapsed display `00:05` unchanged after 1.3 s wait (timer frozen), worker not stopped.
- **Resume**: second explicit `getUserMedia` call, previous track remains `ended`, new track `live`, preview reattached, elapsed continues (`00:06` before end), worker/models reused.
- **End**: summary shows active `00:06`, paused `00:01`, planned `25 min`, final score **100 / Estimation comportementale**, coverage **93.3 %**, derived estimated focus `00:06`, “Aucun événement confirmé…” and “Aucune alerte émise…”, limits block, memory-only disclosures; all acquired camera tracks ended; live panel removed; indicator removed.
- **Hidden tab** (new session after “Nouvelle session”): dispatching `visibilitychange` with `visibilityState = hidden` auto-paused with “Onglet inactif…” reason, released the third stream's track (`ended`), removed the indicator; setting visibility back to `visible` did **not** auto-resume; ending from paused produced a summary; all 3 streams ended.
- Network/CSP: zero external requests, guard blocked 0, no page errors, no unexpected console errors; 16 checked worker/WASM/model responses carried strict CSP + COOP/COEP.

### 5.2 Phone fixture — real sound unlock/playback, alert, partial score

- In Settings, clicked the sound enable checkbox (explicit user gesture) → real Web Audio `AudioContext` unlocked; UI showed “Son activé sur cette page.”, toggle checked, no error; thresholds applied (5000 ms active / 1000 ms face).
- Started session “Test téléphone”: real MediaPipe confirmed the annotated phone-positive fixture; **one** visual alert appeared with title “Téléphone détecté”, cautious message “Un téléphone est visible dans le champ de la caméra. Cela ne signifie pas qu’il est utilisé.” and **“Son joué.”**; `role="alert"`, alert counter 1, no “en cours d’utilisation” phrase anywhere in the page. No alert was issued for the simultaneously confirmed face-absence event (default rule disabled).
- Dismissed the alert via its accessible “Fermer l’alerte” button; it stayed absent for the same occurrence.
- Live score became **Estimation partielle** with weights `Téléphone 100 % · Yeux 0 %` and phone exposure > 50 % after 5 s active (no face in fixture → face component unavailable; face-observed coverage 0 %).
- Summary: partial score `0` (phone visible essentially the entire 5 s active window → penalty ≈ 99.97 points; consistent with the documented formula, not an error), active `00:05`, face observed `00:00`, coverage `0.0 %`, phone exposure `100.0 %`, eye exposure “—”, partial reasons (“temps avec visage observé insuffisant, couverture d’observation du visage insuffisante”), events list with ended “Téléphone détecté” (score max 0.801, 5/5 positive samples) and ended “Visage non détecté (indicateurs faciaux en pause)”; alerts list with “Téléphone détecté — Affichée · Son : Joué”; limits block present; camera track ended; zero external requests; strict headers present; guard 0; no app console/page errors (only MediaPipe TFLite INFO logs printed through `console.error`).

## 6. Gate 6 assessment

| Gate 6 expectation | Evidence | Status |
| --- | --- | --- |
| Session state machine `idle/starting/active/paused/stopping/completed/error` | `session.test.ts` (43 tests incl. full normal/error/cancel paths and invalid matrix), `session-manager.test.ts`, browser pause/resume/error/cancel scenarios | Verified |
| Temporal engine turns observations into confirmed/uncertain events | `focus-engine.test.ts` (22 tests: hysteresis, smoothing, persistence, gaps, ordering, uncertainty diagnostics) | Verified |
| All four event types implemented; head orientation optional/cautious/disabled default | Engine tests for app/eyes/phone/head; head thresholds experimental & feature default off; no score/alert by default; settings toggle | Verified (per opt-in design) |
| Focus Score transparent, testable and configurable | `focus-score.test.ts` examples A–E + boundaries + normalization; metrics tests; ScorePanel exposes all components/weights/reasons/version; browser live + final score panels; disclaimer assertions | Verified |
| AlertManager visual + sound, preferences, cooldown, repetition prevention | `alert-manager.test.ts` 16 tests, `audio-service.test.ts` 6 tests, UI alert tests, browser phone alert (real Web Audio unlock + played), one alert per occurrence, cooldown unit tests | Verified |
| Audio obeys browser gesture policy | Settings toggle calls `unlock()` inside click; failure UI path; `failed_not_unlocked` outcome keeps visual alert; browser unlock succeeded in headless Edge | Verified |
| Normal and edge scenario tests | 240 unit/integration tests across draft/validation, transitions, concurrency/races (cancel, resume failure, crash/retry), pause/hidden-tab, isolation, cooldown/duplicate, timer/clock, clamping, bad input, browser scenarios | Passed |
| False-positive rate measured on a documented protocol | 7 virtual scenario-hours / 100,800 observations → **0 false-positive alerts/hour** (plus 2 positive controls); protocol documented in §4; synthetic limitations stated | Passed (synthetic protocol; real-world study still OQ-20/Phase 9) |
| Wording and privacy guardrails | `copy-guardrails.test.ts`; UI/browser checks; zero external requests/CSP headers; no persistence/network added | Passed for Phase 6 scope |

## 7. Known limits, gaps and residual risks

- **Not persisted yet:** session summaries, events, alerts, settings and scores are in-memory only and disappear on reload; History/Analytics/Dashboard remain labeled demo pages. Phase 7 must implement IndexedDB v1, settings persistence, checkpoints/recovery, export/delete and history/analytics.
- **Synthetic false-positive protocol:** measured 0 FP/hour on synthetic streams with perfect ground truth; it does not cover real-world camera artifacts (reflections, posters, TVs, other rectangular objects, glasses glare, unusual lighting) or real phone-use behaviors. No numeric real-world KPI targets exist yet (OQ-16); OQ-20 expanded corpus and Phase 9 QA remain required.
- **Head orientation:** only unit-tested with synthetic poses; no real head-pose validation in browser; thresholds are new experimental defaults subject to Gate 6 confirmation; feature remains opt-in/disabled by default and has no score/alert default. OQ-09 remains open.
- **Audio validation:** headless Edge reported successful `AudioContext` unlock and `playAlertTone` scheduling (`played`); no audible speaker output was verified and no tones were listened to in this environment. Browser autoplay policies may still block on other configurations; the UI/record fall back to `failed_not_unlocked` with visual alerts intact.
- **Browser coverage:** Edge 159 (Chromium engine) headless only; Firefox/Safari remain untested Tier-2. The hidden-tab test emulated `document.visibilityState` and dispatched `visibilitychange` rather than switching real OS tabs; the handler path is identical but real tab throttling was not measured.
- **Defaults vs browser harness:** browser scenarios use in-memory thresholds 5 s/1 s to keep runs short; the default 30 s minimum score was verified with deterministic clock unit tests, not a 30 s browser run. Dedicated 60 s/1 h browser sessions are Phase 9 work.
- **Real integrated webcam / long sessions / resource usage** were not re-tested here (Phase 2/5 evidence still applies); no profiling of CPU/memory during full sessions yet.
- **Remaining UX caveats:** leaving the Session page while active keeps monitoring on (intentional, app-level session; shell camera indicator remains visible) but there is no global session timer/status outside the page beyond camera indicator + alerts; the hidden-tab auto-pause is the only automatic pause. A page refresh loses the in-memory session without persistence (Phase 7 recovery).
- **Bundle size:** main JS chunk grew from 334.94 kB to 411.90 kB (127.76 kB gzip) with the Phase 6 engine/score/alerts/session UI; still modest for a desktop app, but code-splitting can be revisited in Phase 9 if performance budgets require it.

## 8. Reproduction

```powershell
npm run typecheck
npm run lint
npm run format:check
npm run test          # 21 files / 240 tests; rewrites evidence/phase6/false-positive-protocol.json
npm run build
python scripts/validation/make-phase5-y4m.py
npm run preview       # terminal A, http://127.0.0.1:4173
# terminal B (global Playwright):
$env:NODE_PATH = "$env:APPDATA\npm\node_modules"
node scripts/validation/phase6-browser-validation.cjs
```

The browser harness fails with a non-zero exit code if any assertion fails and rewrites the Phase 6 browser evidence/screenshots.

## 9. Files created / modified in Phase 6

- **Domain:** `src/domain/events.ts`, `alerts.ts`, `focus-score.ts`, `focus-engine.ts`, `session.ts`, `session-metrics.ts`, `settings.ts`, `version.ts`; updated `errors.ts` (session error codes) and `vision.ts` (removed obsolete Phase 5 stabilizer types/constants).
- **Application:** `src/application/{audio-service,alert-manager,settings-store,session-manager}.ts` plus tests.
- **Adapters/lib:** no new adapter; `src/lib/format.ts` adds clock-duration formatting.
- **App/UI:** `src/app/providers/{AppProviders,SessionProvider,SettingsProvider}.tsx`, `{session-context,settings-context}.ts`; `src/components/alerts/AlertHost.tsx`; `src/components/session/{SessionWorkspace,ScorePanel,SessionEventsList}.tsx`; `src/components/settings/SessionRulesSettings.tsx`; updated `src/app/layout/AppShell.tsx`, `src/App.tsx`, `src/pages/StudySessionPage.tsx`, `src/pages/SettingsPage.tsx`; expanded `src/i18n/fr.ts`, `src/i18n/errors.ts`; new `src/i18n/copy-guardrails.test.ts`; updated `src/test/{test-utils.tsx,setup.ts,session-fakes.ts}`, `src/app/App.test.tsx`.
- **Removed:** `src/domain/vision-stabilizer.ts` + test, `src/components/session/{LiveVisionSection,VisionDiagnosticsCard}.tsx`, old Phase 5 `src/pages/StudySessionPage.test.tsx` (coverage migrated/expanded into `focus-engine.test.ts` and the new session UI tests).
- **Config/version:** `package.json` 0.6.0 (description Phase 6), `package-lock.json`, `vitest.config.ts` (test/hook timeouts).
- **Validation/evidence:** `scripts/validation/phase6-browser-validation.cjs`, `research/technical-discovery/evidence/phase6/*`, this report.
- **Docs:** `REQUIREMENTS_TRACEABILITY.md`, `OPEN_QUESTIONS.md`, `docs/README.md`, `research/technical-discovery/LICENSE_AUDIT.md` (Phase 6 note), status headers in Phase 5 validation report.
