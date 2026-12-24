# FocusMind AI — Event Taxonomy & Temporal Rules (Phase 3)

| Field | Value |
| --- | --- |
| Phase | 3 — Architecture et conception détaillée |
| Status | **Approved at Gate 3 (owner, 2026-12-25).** Thresholds remain experimental, configurable initial values — not scientific truths or product defaults validated by research. |
| Date | 2026-12-25 |
| Related | `ARCHITECTURE.md` §4/§7; `DATA_MODEL.md`; `FOCUS_SCORING_SPEC.md`; PRD §5–§7; Roadmap Phase 6; Phase 2 face/object evidence |

## 1. Design principles

1. **Observations are not events.** Worker messages at 4 Hz are raw, transient `FrameObservation`s. Only `FocusEngine` turns a sequence of observations into domain events. Observations are never persisted.
2. **Temporal persistence and confidence are mandatory.** An isolated frame/detection never confirms an event or triggers an alert (PRD §6, BR-01).
3. **Confirmed vs uncertain:** every domain event has `certainty: 'confirmed' | 'uncertain'`.
   - **Confirmed** events satisfy persistence/threshold rules below. They are persisted, can trigger alerts (if enabled), appear in timeline/reports, and may affect the Focus Score.
   - **Uncertain** events are partial/borderline candidates (e.g., eye closure ≥50% but <100% of the prolonged threshold, or phone positives below confirmation count). They **never** trigger alerts, **never** affect score/interruption counts and are **not persisted by default in v1** (kept only in memory for diagnostics/calibration). The schema supports them for future calibration displays.
4. **Face absence suspends face indicators** and is not automatically a distraction (BR-04). Phone detection may continue during absence because it depends only on phone visibility.
5. **Head orientation** is an optional, cautious indicator; it is never automatically a distraction and is disabled by default until Phase 5/6 validation (BR-05, OQ-09).
6. **No identity/emotion/diagnosis:** event details contain only behavioral measurements derived from permitted MediaPipe outputs; no face embeddings, identity templates, emotion labels or medical interpretations.
7. **Wording:** `phone_detected` is displayed as “Téléphone détecté” / “Phone detected” (localized key), never “phone in use”; `eyes_closed_prolonged` is “Yeux fermés de façon prolongée” (observation), never “drowsiness/sleep detected”; `head_orientation_changed` is a cautious “orientation de la tête” indicator, never “regard détourné = distraction”.

## 2. Live observations (worker → main; transient, never stored)

```ts
export type TimestampMs = number; // Unix epoch milliseconds UTC
export type EntityId = string;    // UUID v4 (see DATA_MODEL.md)

export interface FrameObservation {
  protocol: 'fm-vision-v1';
  sessionId: string;
  generation: number;
  frameId: number;
  capturedAt: TimestampMs;
  processedAt: TimestampMs;
  processingMs: number;
  face: FaceObservation | null;   // null when face analyzer unavailable/failed this frame
  phone: PhoneObservation | null; // null when phone analyzer unavailable/failed this frame
  issues: VisionIssue[];
}

export interface FaceObservation {
  status: 'detected' | 'absent';
  faceCount: number;              // 0 or 1 (numFaces:1)
  eyeBlinkLeft: number | null;    // MediaPipe blendshape score [0..1]
  eyeBlinkRight: number | null;
  eyeBlinkAvg: number | null;     // mean of available eyeBlink sides
  earAvg: number | null;          // landmark-derived eye aspect ratio (normalized)
  earA?: number | null;
  earB?: number | null;
  poseMatrixPresent: boolean;     // optional 4x4 pose matrix availability; head orientation disabled by default
  headPose?: HeadPoseObservation | null; // populated only when head orientation feature is explicitly enabled and verified
  inferenceMs: number;
}

export interface HeadPoseObservation {
  yawDeg?: number;
  pitchDeg?: number;
  rollDeg?: number;
  reliable: boolean;              // algorithm-specific reliability; never used as proof of distraction
}

export interface PhoneObservation {
  detected: boolean;              // true when max cell-phone score >= phoneScoreThreshold used at observation time
  maxScore: number;               // highest 'cell phone' score in [0..1] (0 if none); always returned for FocusEngine
  box?: NormalizedBox | null;     // optional normalized box for diagnostics only; not persisted by default
  inferenceMs: number;
}

export interface NormalizedBox { xMin: number; yMin: number; xMax: number; yMax: number; }

export type VisionIssueCode =
  | 'FACE_INFERENCE_FAILED' | 'PHONE_INFERENCE_FAILED' | 'FRAME_INVALID'
  | 'PHONE_MODEL_UNAVAILABLE' | 'FACE_MODEL_UNAVAILABLE';

export interface VisionIssue { code: VisionIssueCode; recoverable: boolean; message?: string; }
```

### 2.1 Observation rules
- Worker runs FaceAnalyzer first then ObjectDetector on the same `ImageBitmap`, closes the bitmap in `finally`, and returns only these compact structures.
- `face.status === 'absent'` means Face Landmarker returned zero faces on that sampled frame; it is not yet a `face_absent` event.
- If `face === null` or `phone === null` (analyzer failure for that frame), `FocusEngine` treats it as **missing observation**, not as absent/no-phone evidence; existing temporal windows are retained only within `observationGapResetMs`, otherwise reset.
- `PhoneObservation.maxScore` is always provided so the threshold can be tuned and tested without changing detector output. `box` is optional diagnostic and never persisted by default.

## 3. Domain event types (persisted, typed discriminated union)

```ts
export type EventType =
  | 'face_absent'
  | 'eyes_closed_prolonged'
  | 'phone_detected'
  | 'head_orientation_changed';

export type EventCertainty = 'confirmed' | 'uncertain';
export type EventLifecycle = 'active' | 'ended';

export interface EventRecordBase {
  id: EntityId;                  // UUID v4
  sessionId: EntityId;
  type: EventType;
  certainty: EventCertainty;
  lifecycle: EventLifecycle;     // 'active' while condition continues; 'ended' after endedAt
  startedAt: TimestampMs;        // onset of the observed condition (first supporting sample/interval start)
  confirmedAt: TimestampMs;      // when temporal rule was satisfied (alert eligibility time)
  endedAt: TimestampMs | null;   // null while active; closed at pause/stop/end
  durationMs: number | null;     // endedAt - startedAt when ended; recomputed on update
  createdAt: TimestampMs;        // record creation time
  updatedAt: TimestampMs;
  configVersion: string;         // e.g. 'event-config-v1'
  details: EventDetails;         // narrowed by type via discriminated union below
}

export interface FaceAbsentDetails {
  kind: 'face_absent';
  lastFaceSeenAt: TimestampMs | null;
  absentSamples: number;         // consecutive absent observations supporting confirmation
  confirmationThresholdMs: number;
  note: 'suspended_face_indicators'; // explicit non-distraction semantics
}

export interface EyesClosedProlongedDetails {
  kind: 'eyes_closed_prolonged';
  closedSince: TimestampMs;
  observedDurationAtConfirmMs: number;
  observedDurationAtEndMs: number | null;
  peakEyeBlinkAvg: number;
  minEarAvg: number | null;
  meanEyeBlinkAvg: number;
  sampleCount: number;
  thresholds: {
    eyeBlinkClosedThreshold: number;
    eyeClosureEarThreshold: number;
    eyeSmoothingWindow: number;
    prolongedClosureMs: number;
    eyeReleaseMs: number;
  };
  uncertaintyReason?: string;    // e.g. 'below_duration_threshold' | 'insufficient_samples' when certainty='uncertain'
}

export interface PhoneDetectedDetails {
  kind: 'phone_detected';
  maxScore: number;              // highest cell-phone score in supporting window
  meanScore: number;             // mean of positive supporting samples
  supportingSamples: number;
  windowSamples: number;
  positiveScores: number[];      // up to phoneWindowSamples latest positive scores (rounded 4 decimals)
  thresholds: {
    phoneScoreThreshold: number;
    phoneMinPositiveSamples: number;
    phoneWindowSamples: number;
    phoneClearSamples: number;
  };
  uncertaintyReason?: string;    // e.g. 'below_persistence' when certainty='uncertain'
}

export interface HeadOrientationChangedDetails {
  kind: 'head_orientation_changed';
  indicatorOnly: true;           // never automatically a distraction
  poseAvailable: boolean;
  yawDeg?: number;
  pitchDeg?: number;
  rollDeg?: number;
  reliable: boolean;
  note: 'optional_cautious_indicator';
}

export type FaceAbsentEvent = EventRecordBase & {
  type: 'face_absent';
  details: FaceAbsentDetails;
};
export type EyesClosedProlongedEvent = EventRecordBase & {
  type: 'eyes_closed_prolonged';
  details: EyesClosedProlongedDetails;
};
export type PhoneDetectedEvent = EventRecordBase & {
  type: 'phone_detected';
  details: PhoneDetectedDetails;
};
export type HeadOrientationChangedEvent = EventRecordBase & {
  type: 'head_orientation_changed';
  details: HeadOrientationChangedDetails;
};

export type EventRecord =
  | FaceAbsentEvent
  | EyesClosedProlongedEvent
  | PhoneDetectedEvent
  | HeadOrientationChangedEvent;

export type EventDetails =
  | FaceAbsentDetails
  | EyesClosedProlongedDetails
  | PhoneDetectedDetails
  | HeadOrientationChangedDetails;
```

### 3.1 Event semantics table

| Event type | Confirmed when | Starts (`startedAt`) | Ends (`endedAt`) | Alert eligible (if enabled) | Focus Score impact | User-facing wording (keys) |
| --- | --- | --- | --- | --- | --- | --- |
| `face_absent` | No face in consecutive samples covering ≥ `faceAbsentConfirmMs` (with missing-frame gap rules) | First absent sample of confirming run | First detected face after confirmation (or pause/stop end) | Optional; default OFF | **None** (not distraction; suspends face indicators) | “Visage non détecté” / informational; time shown as unobserved |
| `eyes_closed_prolonged` | Sustained eye-closure evidence (hysteresis + smoothing) for ≥ `prolongedClosureMs` while face present, confirmed after `eyeReleaseMs` not needed for confirm | `closedSince` (closure candidate onset, first closed sample after smoothing) | When open evidence persists for ≥ `eyeReleaseMs` or face becomes absent or session pauses/stops | **Yes**, default visual+conditional sound | Yes: duration counts as prolonged closure exposure | “Yeux fermés de façon prolongée” (observation only; no drowsiness/sleep diagnosis) |
| `phone_detected` | ≥ `phoneMinPositiveSamples` positive samples (score ≥ `phoneScoreThreshold`) within last `phoneWindowSamples` valid observations | First positive sample of the confirming window | After `phoneClearSamples` consecutive valid samples with score < threshold, or pause/stop | **Yes**, default visual+conditional sound | Yes: interval duration counts as phone-visible exposure | “Téléphone détecté” / “Phone detected” (object visible, never phone “use”) |
| `head_orientation_changed` | Feature explicitly enabled and pose indicator exceeds configured experimental deviation for required samples (Phase 5/6 definition; TBD) | First qualifying sample | Return within hysteresis or pause/stop | Optional; default OFF/feature disabled | **None** by default (never auto-distraction) | Cautious optional indicator; never “regard détourné = distraction” |

### 3.2 Event lifecycle rules
- Only confirmed events trigger alerts and score contributions. Active events are updated until ended; a pause/stop boundary closes any active event at the boundary time (`endedAt = boundary`, `durationMs = endedAt-startedAt`, `lifecycle='ended'`) so unobserved paused time is never counted.
- Alert is evaluated at `confirmedAt` only, once per event occurrence. An event that ends and re-confirms later is a **new event** (new id) and is subject to cooldown.
- If a session ends/pauses while an event is active, close it at the boundary; do not extend duration beyond last valid observation or boundary, whichever is earlier.
- IDs are UUID v4 via `crypto.randomUUID()`; timestamps numeric epoch ms; duration is `Math.max(0, endedAt - startedAt)`. `durationMs` for active events is `null` until ended (UI may compute live elapsed but persisted metrics use closed events/boundary closes).

## 4. Classification algorithms (deterministic; Phase 6 implementation)

This section defines the intended temporal state machines so Phase 5/6 can implement and unit-test them. Exact helper pseudocode is illustrative; normative behavior is in the rules.

### 4.1 Common observation intake
For each `FrameObservation` with valid session/generation and not stale:
- If `capturedAt - lastAcceptedObservationAt > observationGapResetMs` (1000 ms default), **reset all temporal windows/state** (close any active events at `lastAcceptedObservationAt`? Active events should already end only on explicit signals; on a long gap we close active events at last accepted observation time and emit updates; then reset) before processing current observation.
- Missing analyzer (`face===null` or `phone===null`): skip that analyzer's update for this observation; do not treat as negative evidence. Keep scanner state but subject to gap reset.
- Late/out-of-order observation (`capturedAt <= lastAcceptedObservationAt`)? Ignore and count; timestamps must be monotonic per engine.

### 4.2 Face presence / `face_absent`
State: `facePresence: 'present' | 'absent'`, `absentSince`, `absentSamples`, `lastFaceSeenAt`, `activeFaceAbsentEventId`.
For each valid `FaceObservation`:
- If `status === 'detected'` (and `faceCount>=1`): `lastFaceSeenAt = capturedAt`; reset absent counters. If an active `face_absent` event exists, close it at `capturedAt`. Set state present.
- If `status === 'absent'`:
  - If no absence run active: `absentSince = capturedAt`, `absentSamples = 1`; else increment `absentSamples`.
  - If no active `face_absent` event and `capturedAt - absentSince >= faceAbsentConfirmMs`: create confirmed `face_absent` event (`startedAt=absentSince`, `confirmedAt=capturedAt`, `details.lastFaceSeenAt`, `absentSamples`, `confirmationThresholdMs`).
  - While active, update `absentSamples` / `updatedAt` (debounced persistence).
- Face absence **suspends** eye-closure processing: on the first absent sample after a face was present, any active eye-closure candidate is cancelled; any active `eyes_closed_prolonged` event is closed at that sample's `capturedAt` (face no longer present; closure cannot be observed).
- Concise pseudocode:

```ts
// normative logic sketch
if (obs.face?.status === 'detected') {
  closeActive(face_absent, at = obs.capturedAt);
  resetAbsence();
  lastFaceSeenAt = obs.capturedAt;
} else if (obs.face?.status === 'absent') {
  cancelEyeClosureCandidate(); // face-based signal suspended
  closeActive(eyes_closed_prolonged, at = obs.capturedAt);
  if (!absenceRun) { absenceRun = { since: obs.capturedAt, samples: 0 }; }
  absenceRun.samples++;
  if (!activeEvent(face_absent) && obs.capturedAt - absenceRun.since >= cfg.faceAbsentConfirmMs) {
    emitConfirmed(face_absent, startedAt = absenceRun.since, confirmedAt = obs.capturedAt);
  }
}
```

### 4.3 Eye closure / `eyes_closed_prolonged` (only while face detected)

Inputs per valid detected face observation: `eyeBlinkAvg` (mean of available left/right blendshape scores), `earAvg` (landmark-derived), optional missing values.

1. **Smoothing:** keep last `eyeSmoothingWindow` (default 3) valid `eyeBlinkAvg` values (and EAR values separately) while face is present. `smoothedBlink = median(last ≤3 eyeBlinkAvg)`; `smoothedEar = median(last ≤3 earAvg)` if available. Missing values reduce effective window; if fewer than `ceil(window/2)`? For v1 use whatever valid values up to window (median of 1..3) after face present; require at least `min(2, window)`? Define: smoothing window uses available up to 3; first sample can be evaluated after median of 1? To align Phase 2 prototype which used median of last up to 3; use median of available values after first valid sample; confidence detail `sampleCount`.
2. **Closed evidence** (hysteresis):
   - With both signals available: `isClosedEvidence = smoothedBlink >= eyeBlinkClosedThreshold (0.55) AND smoothedEar <= eyeClosureEarThreshold (0.12)`.
   - If only blendshape available: `smoothedBlink >= eyeBlinkClosedThreshold`.
   - If only EAR available: `smoothedEar <= eyeClosureEarThreshold`.
   - If neither available: treat as missing observation (no update).
   - **Open evidence:** with both available: `smoothedBlink <= eyeBlinkOpenThreshold (0.35) AND smoothedEar >= eyeOpenEarThreshold (0.20)`; if only one signal available use its open condition (`smoothedBlink <= eyeBlinkOpenThreshold` or `smoothedEar >= eyeOpenEarThreshold`). Values in the hysteresis band neither open nor closed; they preserve current closure state (do not reset closed timer; do not extend? They count as continuing closure if already candidate because face still present and evidence not open; for confirmation elapsed time is wall/observation time from `closedSince`). Hmm strictly a sample in band shouldn't confirm new closure; since only closed evidence starts candidate.
3. **State machine:**
   - `open`: on closed evidence → start candidate `closedSince = capturedAt` (if smoothing median spans previous samples, could set onset earlier; keep at first sample where smoothed closed evidence holds for deterministic docs), `peakBlink`, `minEar`, `closedSampleCount`.
   - `candidate`: accumulate `closedSampleCount`; update peaks; if open evidence persists for ≥ `eyeReleaseMs` (250 ms) → reset candidate (short closure; optionally emit `uncertain`/`blink_short` diagnostic in memory only). If closed evidence continues and `capturedAt - closedSince >= prolongedClosureMs` (1500 ms) → **confirm** `eyes_closed_prolonged` event:
     - `startedAt = closedSince`, `confirmedAt = capturedAt`, details (observedDurationAtConfirmMs, peakEyeBlinkAvg, minEarAvg, meanEyeBlinkAvg over closed samples, sampleCount, thresholds); state → `confirmed_open_event`.
     - Emit alert eligibility at confirmation.
   - `confirmed_open_event`: continue updating event details (duration via closing endpoint), until:
     - open evidence persists continuously for ≥ `eyeReleaseMs` → close event at first open evidence timestamp of that release run? Simpler close at timestamp when release duration satisfied (`capturedAt`), durationMs = capturedAt - startedAt. To avoid overcounting open time, set `endedAt = openRunStart` (timestamp of first open evidence in the release run), clamp ≥ startedAt; update metrics accordingly. Good define endedAt = first open-evidence timestamp of the release sequence; because open evidence started there. Similarly for face absent close at first absent sample. Document.
     - face becomes absent (status absent) → close at that sample capturedAt.
     - pause/stop boundary → close at boundary timestamp (bounded by last observation time). 
   - On open evidence for ≥ release before closure confirmed: reset candidate.
4. `eyeReleaseMs` release resets pending candidate/short closure; normal blink lasting 100–300 ms at 4 Hz should yield at most 1–2 closed samples and never reach 1500 ms; smoothing median further suppresses single-frame noise.
5. Face absent cancels eye candidate and closes active event; face reacquisition starts fresh (no stale samples from before absence).

### 4.4 Phone detection / `phone_detected` (runs whenever phone analyzer returns valid observation; independent of face)
Inputs per valid `PhoneObservation`: `maxScore` (0..1), threshold `phoneScoreThreshold = 0.20`.
State: circular window of last `phoneWindowSamples` (5) valid phone observations `{capturedAt, score, positive = score >= threshold}`, `activePhoneEventId`, `clearRunCount` (consecutive negative samples since active confirmed).
Rules:
- Push `{capturedAt, score, positive}`; keep last 5 valid observations. Count positives in window.
- If no active event:
  - If positive count ≥ `phoneMinPositiveSamples` (3) **and** the latest observation is positive? (Phase 2 rule; requiring latest positive ensures confirmation is current) → confirm `phone_detected`:
    - `startedAt` = `capturedAt` of the earliest positive sample in the current confirming run/window (specifically the earliest positive among the last `phoneWindowSamples` positives); `confirmedAt = current capturedAt`; details max/mean/supporting scores/thresholds.
    - Note: requires at least 3 positive observations; a single isolated detection can never confirm. Once active, keep event open while condition persists; update details peaks/mean/updatedAt periodically (batched persistence e.g. on end/checkpoint).
- If active event:
  - Reset `clearRunCount=0` when score ≥ threshold; if score < threshold increment `clearRunCount`.
  - If `clearRunCount >= phoneClearSamples` (3) → close event at timestamp of first sample in the clear run (`endedAt`), set lifecycle ended; `durationMs = endedAt - startedAt`; keep stats.
  - While active, if positive, update max/mean/positiveScores in details (cap array size window).
- On observation gap reset or pause/stop boundary: close active phone event at last valid observation/boundary; reset window.
- This yields events only after ~3 positive samples (at 4 Hz ≈ 500 ms minimum) and ends after 3 negative samples (~750 ms), providing symmetric hysteresis and preventing chatty alerts.
- **Uncertain** diagnostics: if positive count is 1..2 (below min) in the window, keep only in-memory; do not persist/alert/score.

### 4.5 Head orientation / `head_orientation_changed` (optional, disabled by default)
- `VisionConfig.headOrientation.enabled = false` at v1. When disabled, FaceAnalyzer does not compute pose orientation and FocusEngine ignores any pose data; no events.
- When explicitly enabled after Phase 5/6 validation, requires its own thresholds and reliability gating (to be defined in a future revision/ADR); event is `certainty:'confirmed'` only after sustained qualifying samples; contributes **zero** to Focus Score and defaults alerts OFF. Never reports “distraction”; details include `indicatorOnly: true` and `reliable` flag. Phase 3 fixes only the schema/disabled default.

## 5. Temporal configuration: types and initial experimental values

```ts
export interface TemporalConfig {
  analysisIntervalMs: number;            // scheduling hint for main FrameSampler
  observationGapResetMs: number;
  staleObservationThresholdMs: number;
  workerStartupTimeoutMs: number;

  faceDetectionConfidence: number;
  facePresenceConfidence: number;
  faceTrackingConfidence: number;
  faceAbsentConfirmMs: number;

  eyeBlinkClosedThreshold: number;
  eyeClosureEarThreshold: number;
  eyeBlinkOpenThreshold: number;
  eyeOpenEarThreshold: number;
  eyeSmoothingWindow: number;
  prolongedClosureMs: number;
  eyeReleaseMs: number;

  phoneScoreThreshold: number;
  phoneMinPositiveSamples: number;
  phoneWindowSamples: number;
  phoneClearSamples: number;

  headOrientation: { enabled: boolean }; // thresholds TBD when enabled
}
```

**All values below are experimental initial defaults, configurable within ranges, stored in settings and snapshotted per session (`configVersion`). They are not scientific truths, not regulated medical values, and must be re-calibrated with approved test data (OQ-21, OQ-25, OQ-16).**

| Key | Initial default | Allowed range (validation) | Rationale / Phase 2 basis |
| --- | --- | --- | --- |
| `analysisIntervalMs` | 250 ms | 100–2000 ms | 4 Hz; Phase 2 face ~15–20 ms + EfficientDet int8 ~50 ms ≈ 66 ms per frame; 4 Hz leaves CPU headroom |
| `sampleMaxDimension` (sampler) | 640 px | 320–1280 px | Preview capture downscale; EfficientDet input is 320×320; keeps ImageBitmap transfer small |
| `observationGapResetMs` | 1000 ms | 500–5000 ms | Reset temporal windows after vision stalls/dropped samples |
| `staleObservationThresholdMs` | 1000 ms | 500–3000 ms | Discard observations captured too long ago |
| `workerStartupTimeoutMs` | 15000 ms | 3000–60000 ms | Fail session start gracefully if worker/model load hangs |
| `faceDetectionConfidence` / `facePresenceConfidence` / `faceTrackingConfidence` | 0.5 / 0.5 / 0.5 | 0.1–0.95 each | MediaPipe defaults; Phase 2 used defaults successfully on 21/22 face variants |
| `faceAbsentConfirmMs` | 1500 ms | 500–10000 ms | Avoid classifying brief loss/tracking dropout as absence; absence is informational only |
| `eyeBlinkClosedThreshold` | 0.55 | 0.30–0.90 | Phase 2 clear closed eye ~0.686 vs open 0.05–0.33; provisional |
| `eyeClosureEarThreshold` | 0.12 | 0.05–0.25 | Phase 2 clear closed eye ~0.045 vs open 0.19–0.35; provisional; occluded closed cases scored ~0.13–0.25 (would miss) |
| `eyeBlinkOpenThreshold` | 0.35 | 0.10–0.60 | Hysteresis release; must be < `eyeBlinkClosedThreshold` |
| `eyeOpenEarThreshold` | 0.20 | 0.10–0.35 | Hysteresis release; must be > `eyeClosureEarThreshold` |
| `eyeSmoothingWindow` | 3 | integer 1–5 | Median smoothing suppresses single-frame noise |
| `prolongedClosureMs` | 1500 ms | 800–5000 ms | Longer than normal blink; Phase 2 prototype worked at 800 ms but 1500 ms is proposed initial to reduce false positives at 4 Hz; requires calibration |
| `eyeReleaseMs` | 250 ms | 100–1000 ms | Open evidence must persist before reset/close |
| `phoneScoreThreshold` | 0.20 | 0.05–0.90 | EfficientDet int8 Phase 2 smoke: 3/6 positives ≥0.20, 0 FP; highest negative 0.066; tiny corpus → provisional |
| `phoneWindowSamples` | 5 | integer 3–10 | At 4 Hz ≈1.25 s window |
| `phoneMinPositiveSamples` | 3 | integer 2..`phoneWindowSamples` | Multi-frame persistence (BR-01); isolated detection never confirms |
| `phoneClearSamples` | 3 | integer 1..`phoneWindowSamples` | Clear hysteresis after 3 consecutive negative samples (~750 ms) |
| `headOrientation.enabled` | false | boolean | Feature optional/cautious; requires Phase 5/6 validation; never auto-distraction |

Validation invariants (enforced by `SettingsStore`):
- `eyeBlinkOpenThreshold < eyeBlinkClosedThreshold`; `eyeClosureEarThreshold < eyeOpenEarThreshold`.
- `2 <= phoneMinPositiveSamples <= phoneWindowSamples`; `1 <= phoneClearSamples <= phoneWindowSamples`.
- all thresholds/ranges finite numbers; integers where specified; `eyeSmoothingWindow` odd/any 1–5.
- Changing settings while a session is active does not mutate that session's snapshot; new values apply to the next session (and for alert preferences, see `AlertsConfig` snapshot policy in `DATA_MODEL.md`).

## 6. Alerts associated with events (canonical record types)

Alerts are a separate record type (never an event type) and are only generated from confirmed events that pass alert rules. Canonical alert types also live in `DATA_MODEL.md` for persistence; definitions here bridge event→alert.

```ts
export type AlertableEventType = 'phone_detected' | 'eyes_closed_prolonged' | 'face_absent' | 'head_orientation_changed';

export interface EventAlertRule {
  eventType: AlertableEventType;
  enabledForAlerts: boolean;      // master per-event switch
  visual: boolean;
  sound: boolean;
  cooldownMs: number;             // min interval between alerts for this event type
}

export interface AlertsConfig {
  configVersion: string;          // e.g. 'alerts-config-v1'
  audioEnabledByPreference: boolean; // user pref; actual playback requires AudioService unlock
  volume: number;                 // 0..1 default 0.7
  visualAlertDurationMs: number;  // default 6000, range 2000..30000
  rules: Record<AlertableEventType, EventAlertRule>;
  treatNewOccurrenceAfterClearOnly: true; // one alert per active occurrence
}

export type AlertChannel = 'visual' | 'sound';
export type AlertDeliveryStatus = 'shown' | 'played' | 'suppressed_cooldown' | 'suppressed_duplicate' | 'failed_not_unlocked' | 'failed_other' | 'not_configured';

export interface AlertDelivery {
  visual: AlertDeliveryStatus;
  sound: AlertDeliveryStatus;
}

export interface AlertRecord {
  id: EntityId;
  sessionId: EntityId;
  eventId: EntityId;
  eventType: AlertableEventType;
  triggeredAt: TimestampMs;        // confirmedAt normally
  channels: AlertDelivery;
  cooldownMs: number;
  configVersion: string;
  createdAt: TimestampMs;
}
```

Alert decision rules (normative):
1. Ignore events with `certainty !== 'confirmed'`.
2. For event's rule: if `!enabledForAlerts` or (`!visual && !sound`) → no alert record (not an alert).
3. **Duplicate guard:** if an alert was already triggered for this exact `eventId` active occurrence → `suppressed_duplicate` (no new UI alert; record only if diagnostics policy enables persistence of suppressed? v1: suppressed attempts are not persisted as `AlertRecord`; counters kept). For simplicity v1 persists records for attempts with `triggeredAt` that produce at least one delivery outcome (`shown/played/failed_*`); suppression is handled before record creation and tracked in in-memory metrics. Define: `AlertRecord` created when alert is actually issued (not for suppressed) — adjust doc: suppressed statuses kept for type completeness/audit if needed, but default no record for suppression. Fine.
4. **Cooldown guard:** let `lastAlertAt` be latest alert issue time for same `sessionId` + `eventType`; if `now - lastAlertAt < cooldownMs` → suppress (`suppressed_cooldown`), no new alert/record.
5. Issue: visual if `rule.visual` → UI notification `shown` (dismissible, duration config); sound if `rule.sound && audioEnabledByPreference` → attempt `AudioService.playAlertTone`; outcomes `played`, `failed_not_unlocked`, `failed_other`; if sound pref off → `not_configured`. At least one channel attempted → persist `AlertRecord`.
6. Each alert record references one event and one alert evaluation; one alert per event occurrence; new occurrence after event ended must respect cooldown timestamps from previous issued alert.
7. Default rules (experimental; proposed Gate 3 approval, OQ-08):

| Event type | `enabledForAlerts` | visual | sound | cooldownMs |
| --- | --- | --- | --- | --- |
| `phone_detected` | true | true | true (if audio pref + unlocked) | 60000 |
| `eyes_closed_prolonged` | true | true | true (if audio pref + unlocked) | 60000 |
| `face_absent` | false | false | false | 120000 |
| `head_orientation_changed` | false | false | false | 120000 |

`audioEnabledByPreference` default `false` until user explicitly enables sound (in-app toggle gesture also unlocks audio). `volume` default 0.7. Visual alert duration default 6000 ms. Sound tones are synthesized locally.

## 7. Cross-event interactions

- **Face absent and eyes closed:** on first absent sample, eye candidates cancelled and active `eyes_closed_prolonged` closed at that sample timestamp; no eye events while face absent. Face reacquisition starts fresh window.
- **Phone and face absent:** phone algorithm continues using valid `PhoneObservation`s; `face_absent` does not pause phone detection. If phone analyzer returns null due failure, phone window ages only via gap reset rule (no synthetic negatives).
- **Pause/resume/stop:** on pause/stop, close all active events with `endedAt = min(boundaryTimestamp, lastValidObservationTime?)` — define `endedAt = boundaryTimestamp` bounded below by startedAt and above by last observation/boundary; actually if boundary comes after last observation with no gap, duration includes up to boundary; for pause caused by hidden tab/SessionManager event occurs near real time; use boundary captured at transition. On long observation gap >1000ms, close at last accepted observation timestamp (not extend through unobserved gap). Reset temporal windows on pause; resume starts fresh. New events after resume get new IDs.
- **Scoring boundary:** `FocusEngine` outputs confirmed event updates; `SessionManager`/scoring consume closed event durations at end/boundary; active events are closed at pause/stop before scoring. No overlap double counting for same event type (state machine prevents two active events of same type).

## 8. Gate 3 approval items for this document

- Event names/semantics and “confirmed vs uncertain” persistence policy.
- Temporal defaults & ranges in §5 (explicitly experimental/configurable).
- Alert default matrix and cooldown values in §6 (proposed OQ-08).
- Face-absence and phone-continuation behavior (proposed OQ-10), head orientation disabled by default (proposed OQ-09).
- Any changes requested by owner must be reflected here and in `ARCHITECTURE.md`/`FOCUS_SCORING_SPEC.md` before Phase 4.
