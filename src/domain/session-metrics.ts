import type { AlertRecord } from './alerts';
import { emptyEventCounts, isConfirmedEvent, type EventCounts, type EventRecord } from './events';
import { computeFocusScore, type FocusScoreConfig, type FocusScoreResult } from './focus-score';
import type { TimestampMs } from './vision';

export interface SessionMetrics {
  activeMs: number;
  pausedMs: number;
  /** Active time credited as face observable (see FOCUS_SCORING_SPEC §2). */
  faceObservedMs: number;
  faceCoverageRatio: number | null;
  faceAbsentMs: number;
  phoneDetectedMs: number;
  prolongedEyesClosedMs: number;
  /** Counts of confirmed events only (uncertain candidates excluded). */
  eventCounts: EventCounts;
  alertCount: number;
  framesCaptured: number;
  framesSkippedBackpressure: number;
  staleObservations: number;
  workerErrors: number;
  score: FocusScoreResult;
  computedAt: TimestampMs;
}

export interface SessionMetricsInput {
  activeMs: number;
  pausedMs: number;
  faceObservedMs: number;
  /** Confirmed events; active events should have projected durations (or 0 when not closed). */
  events: readonly EventRecord[];
  alerts: readonly AlertRecord[];
  framesCaptured: number;
  framesSkippedBackpressure: number;
  staleObservations: number;
  workerErrors: number;
  focusScoreConfig: FocusScoreConfig;
  computedAt: TimestampMs;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteNonNegative(value: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;
}

/**
 * Pure metrics + Focus Score aggregation from confirmed events and accumulated counters
 * (FOCUS_SCORING_SPEC.md §2/§4, DATA_MODEL.md §3.1). No media, observations or hidden penalties.
 */
export function computeSessionMetrics(input: SessionMetricsInput): SessionMetrics {
  const activeMs = finiteNonNegative(input.activeMs);
  const pausedMs = finiteNonNegative(input.pausedMs);
  const faceObservedMs = clamp(finiteNonNegative(input.faceObservedMs), 0, activeMs);

  const eventCounts = emptyEventCounts();
  let phoneSum = 0;
  let eyesSum = 0;
  let faceAbsentSum = 0;

  for (const event of input.events) {
    if (!isConfirmedEvent(event)) continue;
    const duration = clamp(finiteNonNegative(event.durationMs ?? 0), 0, activeMs);
    eventCounts[event.type] += 1;
    if (event.type === 'phone_detected') phoneSum += duration;
    else if (event.type === 'eyes_closed_prolonged') eyesSum += duration;
    else if (event.type === 'face_absent') faceAbsentSum += duration;
  }

  const phoneDetectedMs = clamp(phoneSum, 0, activeMs);
  const prolongedEyesClosedMs = clamp(eyesSum, 0, faceObservedMs);
  const faceAbsentMs = clamp(faceAbsentSum, 0, activeMs);

  const score = computeFocusScore(
    { activeMs, faceObservedMs, phoneDetectedMs, prolongedEyesClosedMs },
    input.focusScoreConfig,
    input.computedAt,
  );

  return {
    activeMs,
    pausedMs,
    faceObservedMs,
    faceCoverageRatio: score.faceCoverageRatio,
    faceAbsentMs,
    phoneDetectedMs,
    prolongedEyesClosedMs,
    eventCounts,
    alertCount: input.alerts.length,
    framesCaptured: Math.max(0, Math.round(finiteNonNegative(input.framesCaptured))),
    framesSkippedBackpressure: Math.max(
      0,
      Math.round(finiteNonNegative(input.framesSkippedBackpressure)),
    ),
    staleObservations: Math.max(0, Math.round(finiteNonNegative(input.staleObservations))),
    workerErrors: Math.max(0, Math.round(finiteNonNegative(input.workerErrors))),
    score,
    computedAt: input.computedAt,
  };
}
