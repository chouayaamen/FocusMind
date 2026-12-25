import {
  EVENT_CONFIG_VERSION,
  type EngineEventUpdate,
  type EventDetails,
  type EventRecord,
  type EventType,
  type EventUpdateReason,
  type EyesClosedProlongedDetails,
  type FaceAbsentDetails,
  type FaceAbsentEvent,
  type HeadOrientationChangedDetails,
  type PhoneDetectedDetails,
  type PhoneDetectedEvent,
  type EyesClosedProlongedEvent,
  type HeadOrientationChangedEvent,
} from './events';
import { normalizeTemporalConfig, type TemporalConfig, type TemporalConfigInput } from './settings';
import type { FaceObservation, FrameObservation, TimestampMs } from './vision';

export interface FocusEngineOptions {
  sessionId: string;
  config?: TemporalConfigInput;
  configVersion?: string;
  idFactory?: () => string;
  now?: () => TimestampMs;
}

export type IgnoredObservationReason = 'out_of_order' | 'invalid_session';

export type UncertainReason = 'below_duration_threshold' | 'below_persistence' | 'absence_pending';

/** In-memory diagnostic only: never persisted, never an alert or score input in v1. */
export interface UncertainCandidate {
  type: EventType;
  startedAt: TimestampMs;
  observedMs: number;
  samples: number;
  reason: UncertainReason;
}

export interface FocusEngineOutput {
  accepted: boolean;
  ignoredReason: IgnoredObservationReason | null;
  /** Confirmed event starts/updates/ends caused by this observation or gap reset. */
  updates: EngineEventUpdate[];
  /** Current partial/borderline candidates (diagnostics only). */
  uncertain: UncertainCandidate[];
}

export interface FocusEngineState {
  lastObservationAt: TimestampMs | null;
  acceptedObservations: number;
  faceObservedMs: number;
  faceDetected: boolean;
  faceAbsentConfirmed: boolean;
  lastFaceSeenAt: TimestampMs | null;
  eyeClosure: {
    phase: 'open' | 'candidate' | 'confirmed';
    closedSince: TimestampMs | null;
    observedMs: number;
    smoothedBlinkAvg: number | null;
    smoothedEarAvg: number | null;
  };
  phone: {
    latestScore: number | null;
    positivesInWindow: number;
    windowSize: number;
    confirmed: boolean;
  };
  headOrientation: {
    enabled: boolean;
    phase: 'idle' | 'candidate' | 'confirmed';
    since: TimestampMs | null;
    observedMs: number;
    yawDeg: number | null;
    pitchDeg: number | null;
    rollDeg: number | null;
  };
}

interface PhoneWindowSample {
  capturedAt: TimestampMs;
  score: number;
  positive: boolean;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function defaultIdFactory(): string {
  return globalThis.crypto.randomUUID();
}

/**
 * Deterministic FocusEngine (EVENT_TAXONOMY.md §4, ADR-0007).
 *
 * Pure stateful reducer over accepted `FrameObservation`s: no timers, DOM, persistence,
 * alerts or MediaPipe imports. Time comes from observation timestamps (wall-clock `now`
 * is used only for record createdAt/updatedAt metadata). Timeout/close decisions are
 * driven exclusively by `applyObservation` and explicit `closeOpenEvents` boundaries.
 *
 * Confirmed events are exposed through `updates`; partial/uncertain candidates are
 * returned separately in `uncertain` for in-memory diagnostics and never affect alerts or score.
 */
export class FocusEngine {
  readonly sessionId: string;
  readonly config: TemporalConfig;
  readonly configVersion: string;

  private readonly idFactory: () => string;
  private readonly wallNow: () => TimestampMs;
  private readonly events = new Map<string, EventRecord>();

  private lastAcceptedAt: TimestampMs | null = null;
  private acceptedObservations = 0;
  private faceObservedMs = 0;
  private lastFaceSeenAt: TimestampMs | null = null;
  private faceDetected = false;

  // Face absence
  private activeFaceAbsentId: string | null = null;
  private absenceSince: TimestampMs | null = null;
  private absentSamples = 0;

  // Eye closure
  private eyePhase: 'open' | 'candidate' | 'confirmed' = 'open';
  private activeEyesId: string | null = null;
  private eyeClosedSince: TimestampMs | null = null;
  private eyeOpenSince: TimestampMs | null = null;
  private eyeClosedSamples = 0;
  private eyeBlinkSum = 0;
  private eyePeakBlink: number | null = null;
  private eyeMinEar: number | null = null;
  private blinkWindow: number[] = [];
  private earWindow: number[] = [];

  // Phone
  private activePhoneId: string | null = null;
  private phoneWindow: PhoneWindowSample[] = [];
  private phoneClearRun = 0;
  private phoneClearRunStart: TimestampMs | null = null;

  // Head orientation (optional, disabled by default)
  private activeHeadId: string | null = null;
  private headCandidateSince: TimestampMs | null = null;
  private headCandidateSamples = 0;
  private headReleaseSince: TimestampMs | null = null;
  private headLastPose: { yawDeg: number; pitchDeg: number; rollDeg: number } | null = null;

  constructor(options: FocusEngineOptions) {
    this.sessionId = options.sessionId;
    this.config = normalizeTemporalConfig(options.config);
    this.configVersion = options.configVersion ?? EVENT_CONFIG_VERSION;
    this.idFactory = options.idFactory ?? defaultIdFactory;
    this.wallNow = options.now ?? (() => Date.now());
  }

  /**
   * Process one frame observation. Out-of-order/duplicate timestamps and foreign sessions
   * are ignored without mutating state. A gap > `observationGapResetMs` closes active
   * events at the last accepted timestamp, resets temporal windows, then processes the frame.
   */
  applyObservation(observation: FrameObservation): FocusEngineOutput {
    const updates: EngineEventUpdate[] = [];
    if (observation.sessionId !== this.sessionId) {
      return {
        accepted: false,
        ignoredReason: 'invalid_session',
        updates,
        uncertain: [],
      };
    }
    const t = observation.capturedAt;
    if (!Number.isFinite(t)) {
      return { accepted: false, ignoredReason: 'out_of_order', updates, uncertain: [] };
    }
    if (this.lastAcceptedAt !== null && t <= this.lastAcceptedAt) {
      return {
        accepted: false,
        ignoredReason: 'out_of_order',
        updates,
        uncertain: this.buildUncertainCandidates(this.lastAcceptedAt),
      };
    }

    // Observation gap > reset threshold: close active events at the last accepted time,
    // reset temporal windows, never extrapolate over the unobserved gap.
    if (
      this.lastAcceptedAt !== null &&
      t - this.lastAcceptedAt > this.config.observationGapResetMs
    ) {
      this.closeAllActive(this.lastAcceptedAt, updates, 'gap_reset');
      this.resetTemporalWindows();
    }

    // Face observation coverage: only gaps <= observationGapResetMs between accepted samples
    // are credited, and only when the current sample has a detected face.
    if (this.lastAcceptedAt !== null && observation.face?.status === 'detected') {
      this.faceObservedMs += t - this.lastAcceptedAt;
    }
    this.lastAcceptedAt = t;
    this.acceptedObservations += 1;

    if (observation.face !== null) {
      this.processFace(observation.face, t, updates);
    }
    if (observation.phone !== null) {
      this.processPhone(observation.phone, t, updates);
    }

    return {
      accepted: true,
      ignoredReason: null,
      updates,
      uncertain: this.buildUncertainCandidates(t),
    };
  }

  /**
   * Close all active events at a pause/stop/error boundary and clear temporal windows.
   * Accumulated `faceObservedMs` and confirmed event history remain intact for scoring.
   */
  closeOpenEvents(
    at: TimestampMs,
    reason: Extract<EventUpdateReason, 'paused' | 'session_ended' | 'error'>,
  ): EngineEventUpdate[] {
    const updates: EngineEventUpdate[] = [];
    this.closeAllActive(at, updates, reason);
    this.resetTemporalWindows();
    return updates;
  }

  /** Full engine reset (new/invalidated session); clears history and accumulators. */
  reset(): void {
    this.events.clear();
    this.lastAcceptedAt = null;
    this.acceptedObservations = 0;
    this.faceObservedMs = 0;
    this.lastFaceSeenAt = null;
    this.faceDetected = false;
    this.activeFaceAbsentId = null;
    this.activeEyesId = null;
    this.activePhoneId = null;
    this.activeHeadId = null;
    this.resetTemporalWindows();
  }

  getConfirmedEvents(): EventRecord[] {
    return [...this.events.values()].sort(
      (a, b) => a.startedAt - b.startedAt || a.createdAt - b.createdAt || a.id.localeCompare(b.id),
    );
  }

  getFaceObservedMs(): number {
    return this.faceObservedMs;
  }

  getState(): FocusEngineState {
    const t = this.lastAcceptedAt ?? 0;
    const smoothedBlink = median(this.blinkWindow);
    const smoothedEar = median(this.earWindow);
    const inClosure = this.eyePhase !== 'open' && this.eyeClosedSince !== null;
    const positives = this.phoneWindow.filter((sample) => sample.positive);
    const headSince = this.headCandidateSince;
    const headConfirmed = this.activeHeadId !== null;
    return {
      lastObservationAt: this.lastAcceptedAt,
      acceptedObservations: this.acceptedObservations,
      faceObservedMs: this.faceObservedMs,
      faceDetected: this.faceDetected,
      faceAbsentConfirmed: this.activeFaceAbsentId !== null,
      lastFaceSeenAt: this.lastFaceSeenAt,
      eyeClosure: {
        phase: this.eyePhase,
        closedSince: this.eyeClosedSince,
        observedMs:
          inClosure && this.eyeClosedSince !== null ? Math.max(0, t - this.eyeClosedSince) : 0,
        smoothedBlinkAvg: smoothedBlink === null ? null : round(smoothedBlink, 3),
        smoothedEarAvg: smoothedEar === null ? null : round(smoothedEar, 3),
      },
      phone: {
        latestScore:
          this.phoneWindow.length > 0 ? this.phoneWindow[this.phoneWindow.length - 1]!.score : null,
        positivesInWindow: positives.length,
        windowSize: this.phoneWindow.length,
        confirmed: this.activePhoneId !== null,
      },
      headOrientation: {
        enabled: this.config.headOrientation.enabled,
        phase: headConfirmed ? 'confirmed' : headSince !== null ? 'candidate' : 'idle',
        since: headSince,
        observedMs: headSince !== null ? Math.max(0, t - headSince) : 0,
        yawDeg: this.headLastPose ? round(this.headLastPose.yawDeg, 1) : null,
        pitchDeg: this.headLastPose ? round(this.headLastPose.pitchDeg, 1) : null,
        rollDeg: this.headLastPose ? round(this.headLastPose.rollDeg, 1) : null,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Face, eyes and optional head orientation
  // ---------------------------------------------------------------------------

  private processFace(face: FaceObservation, t: TimestampMs, updates: EngineEventUpdate[]): void {
    if (face.status === 'detected') {
      if (this.activeFaceAbsentId !== null) {
        this.endEvent(this.activeFaceAbsentId, t, updates, 'face_returned');
        this.activeFaceAbsentId = null;
      }
      this.faceDetected = true;
      this.lastFaceSeenAt = t;
      this.absenceSince = null;
      this.absentSamples = 0;
      this.processEyes(face, t, updates);
      this.processHeadOrientation(face, t, updates);
      return;
    }

    // Face absent: suspend face-derived indicators and close active eye/head events.
    this.faceDetected = false;
    if (this.activeEyesId !== null) {
      this.endEvent(this.activeEyesId, t, updates, 'face_absent');
      this.activeEyesId = null;
    }
    this.resetEyeTemporalState();
    if (this.activeHeadId !== null) {
      this.endEvent(this.activeHeadId, t, updates, 'face_absent');
      this.activeHeadId = null;
    }
    this.resetHeadTemporalState();

    if (this.absenceSince === null) {
      this.absenceSince = t;
      this.absentSamples = 0;
    }
    this.absentSamples += 1;

    if (this.activeFaceAbsentId !== null) {
      const current = this.events.get(this.activeFaceAbsentId);
      if (
        current &&
        current.type === 'face_absent' &&
        current.lifecycle === 'active' &&
        current.details.absentSamples !== this.absentSamples
      ) {
        const updated: FaceAbsentEvent = {
          ...current,
          updatedAt: this.wallNow(),
          details: { ...current.details, absentSamples: this.absentSamples },
        };
        this.replaceEvent(updated, updates, 'updated');
      }
    } else if (t - this.absenceSince >= this.config.faceAbsentConfirmMs) {
      const details: FaceAbsentDetails = {
        kind: 'face_absent',
        lastFaceSeenAt: this.lastFaceSeenAt,
        absentSamples: this.absentSamples,
        confirmationThresholdMs: this.config.faceAbsentConfirmMs,
        note: 'suspended_face_indicators',
      };
      const event = this.createFaceAbsentEvent(this.absenceSince, t, details);
      this.activeFaceAbsentId = event.id;
      updates.push({ action: 'confirmed', event });
    }
  }

  private processEyes(face: FaceObservation, t: TimestampMs, updates: EngineEventUpdate[]): void {
    const windowSize = Math.max(1, Math.round(this.config.eyeSmoothingWindow));
    let hasCurrentSignal = false;
    if (isFiniteNumber(face.eyeBlinkAvg)) {
      this.blinkWindow.push(face.eyeBlinkAvg);
      while (this.blinkWindow.length > windowSize) this.blinkWindow.shift();
      hasCurrentSignal = true;
    }
    if (isFiniteNumber(face.earAvg)) {
      this.earWindow.push(face.earAvg);
      while (this.earWindow.length > windowSize) this.earWindow.shift();
      hasCurrentSignal = true;
    }
    // Neither eye signal available on this sample: missing observation, no update.
    if (!hasCurrentSignal) return;
    const hasBlink = this.blinkWindow.length > 0;
    const hasEar = this.earWindow.length > 0;
    if (!hasBlink && !hasEar) return;

    const smoothedBlink = median(this.blinkWindow);
    const smoothedEar = median(this.earWindow);

    const closedEvidence =
      hasBlink && hasEar
        ? (smoothedBlink as number) >= this.config.eyeBlinkClosedThreshold &&
          (smoothedEar as number) <= this.config.eyeClosureEarThreshold
        : hasBlink
          ? (smoothedBlink as number) >= this.config.eyeBlinkClosedThreshold
          : (smoothedEar as number) <= this.config.eyeClosureEarThreshold;

    const openEvidence =
      hasBlink && hasEar
        ? (smoothedBlink as number) <= this.config.eyeBlinkOpenThreshold &&
          (smoothedEar as number) >= this.config.eyeOpenEarThreshold
        : hasBlink
          ? (smoothedBlink as number) <= this.config.eyeBlinkOpenThreshold
          : (smoothedEar as number) >= this.config.eyeOpenEarThreshold;

    if (closedEvidence) {
      this.eyeOpenSince = null;
      if (this.eyePhase === 'open') {
        this.eyePhase = 'candidate';
        this.eyeClosedSince = t;
        this.eyeClosedSamples = 0;
        this.eyeBlinkSum = 0;
        this.eyePeakBlink = null;
        this.eyeMinEar = null;
      }
      if (this.eyePhase === 'candidate' && this.eyeClosedSince !== null) {
        this.eyeClosedSamples += 1;
        const blinkValue = smoothedBlink ?? face.eyeBlinkAvg ?? 0;
        this.eyeBlinkSum += blinkValue;
        this.eyePeakBlink =
          this.eyePeakBlink === null ? blinkValue : Math.max(this.eyePeakBlink, blinkValue);
        if (isFiniteNumber(smoothedEar)) {
          this.eyeMinEar =
            this.eyeMinEar === null ? smoothedEar : Math.min(this.eyeMinEar, smoothedEar);
        }
        if (t - this.eyeClosedSince >= this.config.prolongedClosureMs) {
          this.eyePhase = 'confirmed';
          const meanBlink = this.eyeBlinkSum / Math.max(1, this.eyeClosedSamples);
          const details: EyesClosedProlongedDetails = {
            kind: 'eyes_closed_prolonged',
            closedSince: this.eyeClosedSince,
            observedDurationAtConfirmMs: t - this.eyeClosedSince,
            observedDurationAtEndMs: null,
            peakEyeBlinkAvg: round(this.eyePeakBlink ?? meanBlink, 3),
            minEarAvg: this.eyeMinEar === null ? null : round(this.eyeMinEar, 3),
            meanEyeBlinkAvg: round(meanBlink, 3),
            sampleCount: this.eyeClosedSamples,
            thresholds: {
              eyeBlinkClosedThreshold: this.config.eyeBlinkClosedThreshold,
              eyeClosureEarThreshold: this.config.eyeClosureEarThreshold,
              eyeSmoothingWindow: this.config.eyeSmoothingWindow,
              prolongedClosureMs: this.config.prolongedClosureMs,
              eyeReleaseMs: this.config.eyeReleaseMs,
            },
          };
          const event: EyesClosedProlongedEvent = {
            ...this.baseEvent('eyes_closed_prolonged', this.eyeClosedSince, t),
            type: 'eyes_closed_prolonged',
            details,
          };
          this.activeEyesId = event.id;
          this.events.set(event.id, event);
          updates.push({ action: 'confirmed', event });
        }
      }
      return;
    }

    if (openEvidence) {
      if (this.eyePhase === 'open') return;
      if (this.eyeOpenSince === null) this.eyeOpenSince = t;
      if (t - this.eyeOpenSince >= this.config.eyeReleaseMs) {
        const releaseStart = this.eyeOpenSince;
        if (this.eyePhase === 'confirmed' && this.activeEyesId !== null) {
          this.endEvent(this.activeEyesId, releaseStart, updates, 'condition_resolved');
          this.activeEyesId = null;
        }
        // Candidate or already-ended event: short closure is discarded (diagnostic only).
        this.resetEyeCandidateState();
      }
      return;
    }

    // Hysteresis band: hold current state; any open release run is interrupted.
    if (this.eyePhase !== 'open') this.eyeOpenSince = null;
  }

  private processHeadOrientation(
    face: FaceObservation,
    t: TimestampMs,
    updates: EngineEventUpdate[],
  ): void {
    const cfg = this.config.headOrientation;
    if (!cfg.enabled) return;

    const pose = face.headPose;
    const poseUsable =
      pose !== null &&
      pose !== undefined &&
      pose.reliable === true &&
      isFiniteNumber(pose.yawDeg) &&
      isFiniteNumber(pose.pitchDeg) &&
      isFiniteNumber(pose.rollDeg);
    const qualifies =
      poseUsable &&
      (Math.abs(pose.yawDeg as number) >= cfg.yawThresholdDeg ||
        Math.abs(pose.pitchDeg as number) >= cfg.pitchThresholdDeg ||
        Math.abs(pose.rollDeg as number) >= cfg.rollThresholdDeg);

    if (this.activeHeadId !== null) {
      if (qualifies) {
        this.headReleaseSince = null;
        this.headLastPose = {
          yawDeg: pose.yawDeg as number,
          pitchDeg: pose.pitchDeg as number,
          rollDeg: pose.rollDeg as number,
        };
      } else {
        if (this.headReleaseSince === null) this.headReleaseSince = t;
        if (t - this.headReleaseSince >= cfg.releaseMs) {
          this.endEvent(this.activeHeadId, this.headReleaseSince, updates, 'condition_resolved');
          this.activeHeadId = null;
          this.headReleaseSince = null;
          this.headCandidateSince = null;
          this.headCandidateSamples = 0;
        }
      }
      return;
    }

    if (qualifies) {
      if (this.headCandidateSince === null) {
        this.headCandidateSince = t;
        this.headCandidateSamples = 0;
      }
      this.headCandidateSamples += 1;
      this.headLastPose = {
        yawDeg: pose.yawDeg as number,
        pitchDeg: pose.pitchDeg as number,
        rollDeg: pose.rollDeg as number,
      };
      if (t - this.headCandidateSince >= cfg.minDurationMs) {
        const details: HeadOrientationChangedDetails = {
          kind: 'head_orientation_changed',
          indicatorOnly: true,
          poseAvailable: true,
          yawDeg: round(this.headLastPose.yawDeg, 1),
          pitchDeg: round(this.headLastPose.pitchDeg, 1),
          rollDeg: round(this.headLastPose.rollDeg, 1),
          reliable: true,
          note: 'optional_cautious_indicator',
        };
        const event: HeadOrientationChangedEvent = {
          ...this.baseEvent('head_orientation_changed', this.headCandidateSince, t),
          type: 'head_orientation_changed',
          details,
        };
        this.activeHeadId = event.id;
        this.headReleaseSince = null;
        this.events.set(event.id, event);
        updates.push({ action: 'confirmed', event });
      }
    } else {
      this.headCandidateSince = null;
      this.headCandidateSamples = 0;
      this.headLastPose = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Phone
  // ---------------------------------------------------------------------------

  private processPhone(
    phone: NonNullable<FrameObservation['phone']>,
    t: TimestampMs,
    updates: EngineEventUpdate[],
  ): void {
    const rawScore = isFiniteNumber(phone.maxScore) ? phone.maxScore : 0;
    const score = clamp(rawScore, 0, 1);
    const positive = score >= this.config.phoneScoreThreshold;
    this.phoneWindow.push({ capturedAt: t, score, positive });
    while (this.phoneWindow.length > this.config.phoneWindowSamples) this.phoneWindow.shift();

    if (this.activePhoneId === null) {
      const positives = this.phoneWindow.filter((sample) => sample.positive);
      if (positive && positives.length >= this.config.phoneMinPositiveSamples) {
        const scores = positives.map((sample) => sample.score);
        const details: PhoneDetectedDetails = {
          kind: 'phone_detected',
          maxScore: round(Math.max(...scores), 4),
          meanScore: round(
            scores.reduce((sum, value) => sum + value, 0) / Math.max(1, scores.length),
            4,
          ),
          supportingSamples: positives.length,
          windowSamples: this.config.phoneWindowSamples,
          positiveScores: scores.map((value) => round(value, 4)),
          thresholds: {
            phoneScoreThreshold: this.config.phoneScoreThreshold,
            phoneMinPositiveSamples: this.config.phoneMinPositiveSamples,
            phoneWindowSamples: this.config.phoneWindowSamples,
            phoneClearSamples: this.config.phoneClearSamples,
          },
        };
        const event: PhoneDetectedEvent = {
          ...this.baseEvent('phone_detected', positives[0]!.capturedAt, t),
          type: 'phone_detected',
          details,
        };
        this.activePhoneId = event.id;
        this.phoneClearRun = 0;
        this.phoneClearRunStart = null;
        this.events.set(event.id, event);
        updates.push({ action: 'confirmed', event });
      }
      return;
    }

    const active = this.events.get(this.activePhoneId);
    if (!active || active.type !== 'phone_detected' || active.lifecycle !== 'active') {
      this.activePhoneId = null;
      return;
    }

    if (positive) {
      this.phoneClearRun = 0;
      this.phoneClearRunStart = null;
      this.refreshActivePhone(active, updates);
      return;
    }

    if (this.phoneClearRun === 0) this.phoneClearRunStart = t;
    this.phoneClearRun += 1;
    if (this.phoneClearRun >= this.config.phoneClearSamples) {
      const endedAt = this.phoneClearRunStart ?? t;
      this.endEvent(this.activePhoneId, endedAt, updates, 'condition_resolved');
      this.activePhoneId = null;
      this.phoneClearRun = 0;
      this.phoneClearRunStart = null;
      // Prevent a later stale positive from the closed occurrence's window from re-confirming.
      this.phoneWindow = [];
    }
  }

  private refreshActivePhone(active: PhoneDetectedEvent, updates: EngineEventUpdate[]): void {
    const positives = this.phoneWindow.filter((sample) => sample.positive);
    if (positives.length === 0) return;
    const scores = positives.map((sample) => sample.score);
    const positiveScores = scores.map((value) => round(value, 4));
    const maxScore = round(Math.max(...scores), 4);
    const meanScore = round(
      scores.reduce((sum, value) => sum + value, 0) / Math.max(1, scores.length),
      4,
    );
    const previous = active.details;
    const unchanged =
      previous.maxScore === maxScore &&
      previous.meanScore === meanScore &&
      previous.supportingSamples === positives.length &&
      previous.positiveScores.length === positiveScores.length &&
      previous.positiveScores.every((value, index) => value === positiveScores[index]);
    if (unchanged) return;
    const updated: PhoneDetectedEvent = {
      ...active,
      updatedAt: this.wallNow(),
      details: {
        ...previous,
        maxScore,
        meanScore,
        supportingSamples: positives.length,
        positiveScores,
      },
    };
    this.replaceEvent(updated, updates, 'updated');
  }

  // ---------------------------------------------------------------------------
  // Events, closing and resets
  // ---------------------------------------------------------------------------

  private baseEvent(
    type: EventType,
    startedAt: TimestampMs,
    confirmedAt: TimestampMs,
  ): {
    id: string;
    sessionId: string;
    type: EventType;
    certainty: 'confirmed';
    lifecycle: 'active';
    startedAt: TimestampMs;
    confirmedAt: TimestampMs;
    endedAt: null;
    durationMs: null;
    createdAt: TimestampMs;
    updatedAt: TimestampMs;
    configVersion: string;
  } {
    const createdAt = this.wallNow();
    return {
      id: this.idFactory(),
      sessionId: this.sessionId,
      type,
      certainty: 'confirmed',
      lifecycle: 'active',
      startedAt,
      confirmedAt,
      endedAt: null,
      durationMs: null,
      createdAt,
      updatedAt: createdAt,
      configVersion: this.configVersion,
    };
  }

  private createFaceAbsentEvent(
    startedAt: TimestampMs,
    confirmedAt: TimestampMs,
    details: FaceAbsentDetails,
  ): FaceAbsentEvent {
    const event: FaceAbsentEvent = {
      ...this.baseEvent('face_absent', startedAt, confirmedAt),
      type: 'face_absent',
      details,
    };
    this.events.set(event.id, event);
    return event;
  }

  private replaceEvent(event: EventRecord, updates: EngineEventUpdate[], action: 'updated'): void {
    this.events.set(event.id, event);
    updates.push({ action, event });
  }

  private endEvent(
    id: string,
    endedAt: TimestampMs,
    updates: EngineEventUpdate[],
    reason: EventUpdateReason,
  ): void {
    const current = this.events.get(id);
    if (!current || current.lifecycle === 'ended') return;
    const safeEnd = Math.max(current.startedAt, endedAt);
    const durationMs = Math.max(0, safeEnd - current.startedAt);
    let details: EventDetails = current.details;
    if (current.details.kind === 'eyes_closed_prolonged') {
      details = { ...current.details, observedDurationAtEndMs: durationMs };
    }
    const ended = {
      ...current,
      lifecycle: 'ended',
      endedAt: safeEnd,
      durationMs,
      updatedAt: this.wallNow(),
      details,
    } as EventRecord;
    this.events.set(id, ended);
    updates.push({ action: 'ended', event: ended, reason });
  }

  private closeAllActive(
    at: TimestampMs,
    updates: EngineEventUpdate[],
    reason: EventUpdateReason,
  ): void {
    if (this.activeFaceAbsentId !== null) {
      this.endEvent(this.activeFaceAbsentId, at, updates, reason);
      this.activeFaceAbsentId = null;
    }
    if (this.activeEyesId !== null) {
      this.endEvent(this.activeEyesId, at, updates, reason);
      this.activeEyesId = null;
    }
    if (this.activePhoneId !== null) {
      this.endEvent(this.activePhoneId, at, updates, reason);
      this.activePhoneId = null;
    }
    if (this.activeHeadId !== null) {
      this.endEvent(this.activeHeadId, at, updates, reason);
      this.activeHeadId = null;
    }
  }

  private resetEyeCandidateState(): void {
    this.eyePhase = 'open';
    this.eyeClosedSince = null;
    this.eyeOpenSince = null;
    this.eyeClosedSamples = 0;
    this.eyeBlinkSum = 0;
    this.eyePeakBlink = null;
    this.eyeMinEar = null;
  }

  private resetEyeTemporalState(): void {
    this.blinkWindow = [];
    this.earWindow = [];
    this.resetEyeCandidateState();
  }

  private resetHeadTemporalState(): void {
    this.headCandidateSince = null;
    this.headCandidateSamples = 0;
    this.headReleaseSince = null;
    this.headLastPose = null;
  }

  /** Resets all temporal windows/state after a pause, stop, error or gap reset. */
  private resetTemporalWindows(): void {
    this.lastAcceptedAt = null;
    this.faceDetected = false;
    this.absenceSince = null;
    this.absentSamples = 0;
    this.activeFaceAbsentId = null;
    this.activeEyesId = null;
    this.activePhoneId = null;
    this.activeHeadId = null;
    this.resetEyeTemporalState();
    this.resetHeadTemporalState();
    this.phoneWindow = [];
    this.phoneClearRun = 0;
    this.phoneClearRunStart = null;
  }

  // ---------------------------------------------------------------------------
  // In-memory uncertain candidates (diagnostics only; never persisted/alerts/score)
  // ---------------------------------------------------------------------------

  private buildUncertainCandidates(t: TimestampMs): UncertainCandidate[] {
    const candidates: UncertainCandidate[] = [];
    const cfg = this.config;

    if (this.eyePhase === 'candidate' && this.eyeClosedSince !== null) {
      const elapsed = Math.max(0, t - this.eyeClosedSince);
      if (elapsed >= Math.floor(cfg.prolongedClosureMs / 2)) {
        candidates.push({
          type: 'eyes_closed_prolonged',
          startedAt: this.eyeClosedSince,
          observedMs: elapsed,
          samples: this.eyeClosedSamples,
          reason: 'below_duration_threshold',
        });
      }
    }

    if (this.activePhoneId === null) {
      const positives = this.phoneWindow.filter((sample) => sample.positive);
      if (positives.length > 0 && positives.length < cfg.phoneMinPositiveSamples) {
        const startedAt = positives[0]!.capturedAt;
        candidates.push({
          type: 'phone_detected',
          startedAt,
          observedMs: Math.max(0, t - startedAt),
          samples: positives.length,
          reason: 'below_persistence',
        });
      }
    }

    if (
      cfg.headOrientation.enabled &&
      this.activeHeadId === null &&
      this.headCandidateSince !== null
    ) {
      const elapsed = Math.max(0, t - this.headCandidateSince);
      if (elapsed >= Math.floor(cfg.headOrientation.minDurationMs / 2)) {
        candidates.push({
          type: 'head_orientation_changed',
          startedAt: this.headCandidateSince,
          observedMs: elapsed,
          samples: this.headCandidateSamples,
          reason: 'below_duration_threshold',
        });
      }
    }

    if (
      this.activeFaceAbsentId === null &&
      this.absenceSince !== null &&
      this.absentSamples > 0 &&
      t - this.absenceSince >= Math.floor(cfg.faceAbsentConfirmMs / 2)
    ) {
      candidates.push({
        type: 'face_absent',
        startedAt: this.absenceSince,
        observedMs: t - this.absenceSince,
        samples: this.absentSamples,
        reason: 'absence_pending',
      });
    }

    return candidates;
  }
}
