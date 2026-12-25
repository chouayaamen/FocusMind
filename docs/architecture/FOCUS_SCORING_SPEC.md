# FocusMind AI — Focus Score Specification (v1, Phase 3)

| Field | Value |
| --- | --- |
| Phase | 3 — Architecture et conception détaillée |
| Status | **Approved at Gate 3 (owner, 2026-12-25).** Behavioral heuristic v1; not a scientific measure of attention, fatigue or mental state. |
| Date | 2026-12-25 |
| Formula version | `focus-score-v1` |
| Related | `ARCHITECTURE.md`; `DATA_MODEL.md` §3.1; `EVENT_TAXONOMY.md`; PRD §5 FR-06/FR-08, §6 BR-06, §11 AC-10; ADR-0009 |

## 1. Purpose, claims and boundaries

- FocusMind's **Focus Score** is an **explainable behavioral estimate** for a single study session, built only from observed, persisted session events and observation coverage.
- It **does not measure attention, concentration, fatigue, sleepiness, mental state or learning**. It does not diagnose anything. UI/reports/coach must display a persistent disclaimer alongside every score: e.g. *“Estimation comportementale basée sur les événements observés — ne mesure pas l'attention.”*
- It is deterministic from its inputs and configuration; the formula is fully documented and its components are shown to the user. No ML model, no opaque weights.
- Inputs are intentionally limited to two behavioral exposures:
  1. **Phone-visible time** from confirmed `phone_detected` events (object visible in camera; never claims phone “use”).
  2. **Prolonged eye-closure time** from confirmed `eyes_closed_prolonged` events, measured relative to **face-observed time**.
- **Not penalized:** `face_absent` (unobserved, not distraction), `head_orientation_changed` (optional cautious indicator, not proof of distraction), uncertain events (never included), notifications/alerts.
- No event-based “points per event” jumps: duration/exposure is used so brief vs sustained occurrences scale transparently.

## 2. Inputs and measurement definitions

All durations are milliseconds within the session's **active time** (paused/starting/stopping/error time excluded). Confirmed events only (`certainty === 'confirmed'`); open events are closed at pause/stop/end boundaries before scoring.

| Quantity | Definition |
| --- | --- |
| `activeMs` | Total session time in `active` state measured by monotonic clock (excludes paused/starting/stopping/error and unobserved gaps). |
| `phoneDetectedMs` | Sum of durations of all confirmed `phone_detected` events in the session, intersected with active time, clamped to `[0, activeMs]`. Intervals never overlap within the same type; overlapping between event types is allowed but scored separately. |
| `prolongedEyesClosedMs` | Sum of durations of all confirmed `eyes_closed_prolonged` events, clamped to `[0, faceObservedMs]` when face-observed is available. |
| `faceObservedMs` | Active time credited as **face observable**. Accumulated during active state: for each valid `FrameObservation` accepted by `FocusEngine`, let `gap = capturedAt - previousAcceptedObservation.capturedAt` (capped/ignored if `gap > observationGapResetMs`). If the current observation's face `status === 'detected'`, add `gap` to `faceObservedMs`; absent/missing-face observations add 0. First observation of a session/after gap adds 0. Pause/stop/error stops accumulation. |
| `faceAbsentMs` | Sum of durations of confirmed `face_absent` events (informational; not included in penalty). |
| `faceCoverageRatio` | `activeMs > 0 ? clamp(faceObservedMs / activeMs, 0, 1) : null`. Reported to user as observation coverage. |

Notes:
- Missing frames (dropped/stale) do not credit face-observed time; coverage reflects real observation density.
- Face absence before confirmation (up to `faceAbsentConfirmMs`) is not credited to faceObserved and not counted in faceAbsent; it simply lowers coverage. This is intentionally conservative and transparent.
- Durations from event intervals use `endedAt - startedAt`; a pause/stop boundary closes active events at the boundary as defined in `EVENT_TAXONOMY.md` §3.2. Observation gaps > `observationGapResetMs` close events at last accepted observation time (no unobserved time counted).

## 3. Canonical configuration and result types

```ts
export interface FocusScoreConfig {
  formulaVersion: 'focus-score-v1';
  weights: {
    phone: number;   // default 60
    eyes: number;    // default 40
  };                 // weights must sum to 100
  minScorableActiveMs: number;      // default 30000 (30 s)
  minFaceObservedMs: number;        // default 10000 (10 s)
  minFaceCoverageRatio: number;     // default 0.20 (20% of activeMs)
}

export interface FocusScoreCoverage {
  activeMs: number;
  faceObservedMs: number;
  faceCoverageRatio: number | null;
  faceComponentAvailable: boolean;
  faceComponentReasons: Array<
    | 'face_observed_below_min_ms'
    | 'face_coverage_below_min_ratio'
    | 'face_component_available'
  >;
}

export interface FocusScoreResult {
  score: number | null;             // integer 0..100; null when status = 'insufficient_data'
  status: 'available' | 'partial' | 'insufficient_data';
  formulaVersion: 'focus-score-v1';
  inputs: {
    activeMs: number;
    faceObservedMs: number;
    phoneDetectedMs: number;
    prolongedEyesClosedMs: number;
  };
  faceCoverageRatio: number | null;
  phoneExposure: number | null;     // null when insufficient_data
  eyeClosureExposure: number | null; // null when face component unavailable or insufficient_data
  effectiveWeights: { phone: number; eyes: number }; // weights actually used (sum 100)
  penalty: {
    phonePoints: number;
    eyePoints: number;
    totalPoints: number;
  };
  coverage: FocusScoreCoverage;
  estimatedFocusMs: number | null;  // derived estimate; null when insufficient_data
  computedAt: TimestampMs;
}
```

Default configuration (`focus-score-v1`):

| Field | Default | Allowed range | Notes |
| --- | --- | --- | --- |
| `formulaVersion` | `'focus-score-v1'` | fixed string | Stored on every result/session; changing formula requires new version + ADR |
| `weights.phone` | 60 | 0–100 | Experimental; UI/explanation shows weights |
| `weights.eyes` | 40 | 0–100 | `weights.phone + weights.eyes === 100`; at least one > 0 |
| `minScorableActiveMs` | 30000 | 5000–300000 | Below this → `insufficient_data` |
| `minFaceObservedMs` | 10000 | 0–minScorable? any ≥0 | Face component unavailable below this |
| `minFaceCoverageRatio` | 0.20 | 0–1 | Face component unavailable below ratio |

All defaults are **experimental initial values** intended for Phase 6/9 calibration with real test protocol; they are configurable via `SettingsStore` and snapshotted per session. They are not scientifically derived.

## 4. Algorithm (`focus-score-v1`)

Inputs: closed confirmed events of the session + accumulated `activeMs` and `faceObservedMs` from the session runtime (persisted in checkpoint metrics for recovery; see §6). No raw frames or observations are needed at scoring time.

```text
function computeFocusScore(input, cfg):
  activeMs = max(0, input.activeMs)
  faceObservedMs = clamp(input.faceObservedMs, 0, activeMs)
  phoneDetectedMs = clamp(input.phoneDetectedMs, 0, activeMs)
  prolongedEyesClosedMs = clamp(input.prolongedEyesClosedMs, 0, activeMs)
  if prolongedEyesClosedMs > faceObservedMs: prolongedEyesClosedMs = faceObservedMs

  faceCoverageRatio = activeMs > 0 ? faceObservedMs / activeMs : null
  faceReasons = []
  if faceObservedMs < cfg.minFaceObservedMs: faceReasons.push('face_observed_below_min_ms')
  if faceCoverageRatio == null or faceCoverageRatio < cfg.minFaceCoverageRatio: faceReasons.push('face_coverage_below_min_ratio')
  faceComponentAvailable = faceReasons.length == 0

  coverage = { activeMs, faceObservedMs, faceCoverageRatio, faceComponentAvailable,
               faceComponentReasons: faceComponentAvailable ? ['face_component_available'] : faceReasons }

  if activeMs < cfg.minScorableActiveMs:
    return {
      score: null, status: 'insufficient_data', formulaVersion: cfg.formulaVersion,
      inputs: { activeMs, faceObservedMs, phoneDetectedMs, prolongedEyesClosedMs },
      faceCoverageRatio,
      phoneExposure: null, eyeClosureExposure: null,
      effectiveWeights: { phone: cfg.weights.phone, eyes: cfg.weights.eyes },
      penalty: { phonePoints: 0, eyePoints: 0, totalPoints: 0 },
      coverage, estimatedFocusMs: null, computedAt: now()
    }

  phoneExposure = clamp(phoneDetectedMs / activeMs, 0, 1) // activeMs >= min > 0

  if faceComponentAvailable:
    effectiveWeights = { phone: cfg.weights.phone, eyes: cfg.weights.eyes }
    eyeClosureExposure = clamp(prolongedEyesClosedMs / faceObservedMs, 0, 1) // faceObservedMs >= minFaceObservedMs > 0; if minFaceObservedMs == 0 handle faceObservedMs==0 -> unavailable (guard)
    status = 'available'
  else:
    // renormalize weights over available component (phone only) so score spans 0..100
    effectiveWeights = { phone: 100, eyes: 0 }
    eyeClosureExposure = null
    status = 'partial'

  phonePoints = effectiveWeights.phone * phoneExposure
  eyePoints = faceComponentAvailable ? effectiveWeights.eyes * eyeClosureExposure : 0
  totalPoints = clamp(phonePoints + eyePoints, 0, 100)
  score = clamp(Math.round(100 - totalPoints), 0, 100)
  estimatedFocusMs = Math.round(activeMs * (score / 100))

  return { score, status, formulaVersion: cfg.formulaVersion,
           inputs: {...}, faceCoverageRatio, phoneExposure, eyeClosureExposure,
           effectiveWeights, penalty: { phonePoints, eyePoints, totalPoints },
           coverage, estimatedFocusMs, computedAt: now() }
```

Normative details:
- Inputs are clamped as above; if `minFaceObservedMs === 0`, require `faceObservedMs > 0` to consider face component available (guard division by zero) — validation in SettingsStore requires `minFaceObservedMs >= 1000` for v1 to avoid degenerate configuration.
- `Math.round` is standard JS rounding; final score is integer in `[0,100]`; points in result may be fractional (store/report to 2 decimals in UI, preserve full precision in JSON for reproducibility).
- **Status semantics:**
  - `available`: both phone and eye components used with default weights (60/40).
  - `partial`: activeMs sufficient but face component unavailable (below `minFaceObservedMs` or `minFaceCoverageRatio`); weights renormalized to phone 100 / eyes 0; UI must show a “partial estimate / insufficient face observation” note and why.
  - `insufficient_data`: `activeMs < minScorableActiveMs`; `score:null`, `estimatedFocusMs:null`; UI shows “Données insuffisantes” and minimum threshold, never a numeric score.
- **No hidden penalties:** alerts, pauses, face absence, head orientation and uncertain events never directly affect the score. Face absence only influences whether the eye component is available via coverage; it is never converted into a penalty.
- **Estimated focus time** (`estimatedFocusMs`) is a derived display/analytics estimate proportional to the behavioral score, not a measured attention duration. It is null when score is null. Reports must label it as an estimate derived from Focus Score.

## 5. Worked examples (illustrative — invented inputs, not test results)

| Example | Inputs | Computation | Result |
| --- | --- | --- | --- |
| A — typical complete coverage | active 600,000 ms (10 min); faceObserved 540,000 ms (90%); phoneDetected 30,000 ms (5%); prolongedEyesClosed 12,000 ms (2.22% of face observed) | phoneExposure 0.05; eyeExposure 0.02222; points 60×0.05 = 3.0 + 40×0.02222 = 0.889 → total 3.889; score round(96.111) = 96; estimatedFocusMs = round(600,000×0.96) = 576,000 ms | **96 / available** |
| B — lower coverage with sustained phone | active 900,000 ms (15 min); faceObserved 810,000 ms (90%); phoneDetected 90,000 ms (10%); prolongedEyesClosed 40,500 ms (5% of face observed) | phone 60×0.10 = 6.0; eyes 40×0.05 = 2.0; total 8.0; score 92; estimatedFocusMs = 828,000 ms | **92 / available** |
| C — face largely unobserved | active 600,000 ms; faceObserved 60,000 ms (10%, below 20% coverage); phoneDetected 60,000 ms (10%); prolongedEyesClosed 20,000 ms (not used) | face component unavailable → partial; effective weights phone 100 / eyes 0; phone points 100×0.10 = 10.0; eye 0; score 90; estimatedFocusMs 540,000 ms | **90 / partial** (face coverage reason shown) |
| D — too short | active 20,000 ms (< 30,000 ms min) | score null; estimatedFocusMs null; reason active below minimum | **null / insufficient_data** |
| E — no events, full coverage | active 600,000 ms; faceObserved 540,000 ms; phone 0; closure 0 | phone 0; eye 0; score 100 | **100 / available** (explain “no penalized events observed”; does not mean perfect attention scientifically) |

Example E is intentionally transparent: a short clean session with no observed penalized events yields 100; UI text must still frame it as a behavioral estimate limited to the two tracked observations, not a claim of attention.

## 6. Lifecycle, persistence and recovery integration

- **Session start:** `SessionManager` snapshots `FocusScoreConfig` + `TemporalConfig` + `AlertsConfig` in `SessionRecord.configSnapshot`; active session scoring always uses that snapshot even if user changes settings mid-session.
- **During session:** `FocusEngine`/`SessionManager` accumulate `activeMs`, `faceObservedMs`, event intervals, and counters. Every checkpoint (5 s) and on event/state changes, a provisional `SessionMetrics` + `FocusScoreResult` is computed for the current closed/open status so the UI can show live components. For active open events, live estimate may count elapsed time up to the last observation/current time, but **persisted final score** at stop/end uses closed event durations only. The UI labels live values as provisional.
- **Stop/end:** close open events at boundary; compute final `SessionMetrics` and `FocusScoreResult`; persist atomically with session `completed`. No further score mutation unless migration/formula version explicitly recomputes (not in v1).
- **Pause/error:** close open events at pause/error boundary; checkpoint metrics/score of active time so far. Resume continues accumulating; paused/error periods never counted. If session ends in `error`, metrics/score reflect completed active segments; status/label shows interruption; UI may show session failed state.
- **Startup recovery of interrupted session (ADR-0010):** record was last checkpointed; open events in DB are closed at last checkpoint timestamp (`updatedAt`/`lastCheckpointAt`); preserve checkpointed `activeMs`, `faceObservedMs`, `pausedMs` and counters as factual record of observed time up to checkpoint; recompute `phoneDetectedMs`/`prolongedEyesClosedMs`/eventCounts/score from closed events and preserved `faceObservedMs`/`activeMs` using the session's `configSnapshot.focusScore`; set `recoveredAt`, `endReason:'interrupted'`, state `completed`. Do **not** extrapolate unobserved time. Show “session interrompue / récupérée” in history.
- **Storage/report:** SessionRecord.metrics.score holds the final `FocusScoreResult`; SessionReport displays score, status, coverage, inputs, effective weights, penalty breakdown, formulaVersion, and disclaimer. Export JSON includes full metrics/score + config snapshot.

## 7. Daily/weekly aggregation (proposed OQ-12; analytics, Phase 7)

To keep analytics consistent with session semantics, the following is the proposed initial aggregation rule (pending Gate 3 owner confirmation alongside analytics definitions):

- Consider sessions with `metrics.score.status` in `available` or `partial` and `metrics.score.score != null` within the requested local calendar range (proposed: local timezone; week starts Monday).
- **Period Focus Score** = weighted average of session scores weighted by each session's `activeMs`: `round(sum(score_i × activeMs_i) / sum(activeMs_i))`, reported with:
  - count of scored sessions, total active time, total face-observed coverage ratio, count/percentage of partial sessions;
  - if no scored sessions with activeMs > 0 → null (“Données insuffisantes”).
- **Estimated focused time** = `sum(metrics.score.estimatedFocusMs_i)` over scored sessions; labeled estimate derived from Focus Score, not measured attention.
- **Tracked time** = `sum(activeMs)`; **phone-detected time** and **prolonged eye-closure time** sums are shown separately so the user can see exact components. Interruption counts = counts of confirmed events (not uncertain).
- Recovered/interrupted sessions are included with their recovered/checkpoint data and flagged in the period coverage footnote.
- Sessions with `insufficient_data` are excluded from score averages and focused-time sums, counted in an “unscored sessions” note.
- Trends compare the same computed metrics across periods; no invented data and no hidden smoothing.

These definitions are explicitly marked proposed until owner confirms `OQ-12`; Phase 7 implements after Gate 3 approval.

**Phase 7 implementation note (2026-12-25):** confirmed at Gate 3 and implemented in `src/application/analytics-service.ts` (`aggregateSessions`, `aggregatePeriod`, `buildDailySeries`, `buildWeeklySeries`, `computeSessionReport`, `compareSessions`). Sessions are assigned to the local day/ISO week of their `createdAt`; the weighted period score only includes `available`/`partial` sessions with `activeMs > 0`, while `insufficient_data`/zero-active sessions are excluded and counted. Recovery recomputation follows §6 (`activeMs`/`faceObservedMs` preserved from the checkpoint, event durations/score recomputed at the checkpoint boundary).

## 8. Explainability & UI copy requirements

Every place the score is shown (dashboard, session summary, history detail, analytics, coach/report):
- Show the integer score with the status/qualifier (`Estimation comportementale`, `Estimation partielle` when partial, no number when insufficient).
- Show a persistent/bordering disclaimer: *“Estimation comportementale basée sur les événements observés. Ne mesure pas l'attention, la fatigue ou l'état mental.”* (localized key; final UI language per OQ-03).
- Make components visible (at least one click/tap away): active time, face-observed coverage %, phone-detected time, prolonged eye-closure time, weights used, penalty points breakdown, formula version. Show reasons when partial or insufficient.
- No color-only encoding; accessible labels/aria; numeric formatting localized.
- Never say “attention score”, “concentration scientifically measured”, “focus level scientifically validated”, “sleep score”, “productivity guarantee”. Never hide the estimate nature behind a headline number without qualifier.
- Reports/session summaries show events as observations (e.g., “Téléphone détecté”, “Yeux fermés de façon prolongée”) with cautious wording; no diagnosis or phone-use claim.

## 9. Calibration, validation and safety

- Defaults (weights 60/40, thresholds, coverage minima) are initial heuristic parameters; Phase 6 scenario tests and Phase 9 QA/test-user protocol should evaluate interpretability, false-positive/negative behavior, and wording; adjustments require updating defaults/config documentation and tests, and if formula/meaning changes, bump `formulaVersion` (e.g., `focus-score-v2`) while preserving old session results with their stored version.
- Score is computed deterministically from stored events/counters; unit tests with synthetic event/coverage fixtures verify boundary rounding, clamping, unavailable component behavior, status transitions, examples A–E, and version snapshot behavior.
- Limitations to document in user/dev docs: only two observed behaviors (visible phone, prolonged eye closure) influence the score; camera field of view limits phone detection; face absence/coverage reduces eye component availability; occlusions/glasses/lighting degrade signals; a clean score session may still contain unobserved distractions outside camera view; score is not validated as a psychometric instrument and must never be used for high-stakes decisions.

## 10. Gate 3 approval items for this document

- Behavioral heuristic formula, weights (phone 60 / eyes 40), coverage thresholds (30 s active, 10 s face observed, 20% coverage), partial-score renormalization, estimatedFocusMs derivation.
- Persistence/recovery behavior of score/metrics.
- Proposed daily/weekly aggregation definitions (OQ-12).
- Explainability/UI wording requirements and formula versioning policy.
- Explicit understanding that all values are experimental and not scientific attention measurement.
