import { describe, expect, it } from 'vitest';
import type { AlertRecord } from './alerts';
import type { EventRecord } from './events';
import { DEFAULT_FOCUS_SCORE_CONFIG } from './focus-score';
import { computeSessionMetrics } from './session-metrics';

const T = 1_767_225_600_000;

function baseEvent(
  partial: Pick<EventRecord, 'id' | 'type' | 'details'> &
    Partial<
      Pick<
        EventRecord,
        'startedAt' | 'confirmedAt' | 'endedAt' | 'durationMs' | 'lifecycle' | 'certainty'
      >
    >,
): EventRecord {
  const startedAt = partial.startedAt ?? 0;
  const endedAt = partial.endedAt ?? 10_000;
  const lifecycle = partial.lifecycle ?? 'ended';
  return {
    sessionId: 'session-1',
    certainty: partial.certainty ?? 'confirmed',
    lifecycle,
    startedAt,
    confirmedAt: partial.confirmedAt ?? startedAt + 1000,
    endedAt: lifecycle === 'ended' ? endedAt : null,
    durationMs:
      partial.durationMs !== undefined
        ? partial.durationMs
        : lifecycle === 'ended'
          ? endedAt - startedAt
          : null,
    createdAt: T,
    updatedAt: T,
    configVersion: 'event-config-v1',
    ...partial,
  } as EventRecord;
}

const phoneEvent = baseEvent({
  id: 'e-phone',
  type: 'phone_detected',
  startedAt: 1_000,
  endedAt: 6_000,
  durationMs: 5_000,
  details: {
    kind: 'phone_detected',
    maxScore: 0.8,
    meanScore: 0.7,
    supportingSamples: 3,
    windowSamples: 5,
    positiveScores: [0.6, 0.7, 0.8],
    thresholds: {
      phoneScoreThreshold: 0.2,
      phoneMinPositiveSamples: 3,
      phoneWindowSamples: 5,
      phoneClearSamples: 3,
    },
  },
});

const eyesEvent = baseEvent({
  id: 'e-eyes',
  type: 'eyes_closed_prolonged',
  startedAt: 10_000,
  endedAt: 14_000,
  durationMs: 4_000,
  details: {
    kind: 'eyes_closed_prolonged',
    closedSince: 10_000,
    observedDurationAtConfirmMs: 1500,
    observedDurationAtEndMs: 4_000,
    peakEyeBlinkAvg: 0.7,
    minEarAvg: 0.05,
    meanEyeBlinkAvg: 0.68,
    sampleCount: 8,
    thresholds: {
      eyeBlinkClosedThreshold: 0.55,
      eyeClosureEarThreshold: 0.12,
      eyeSmoothingWindow: 3,
      prolongedClosureMs: 1500,
      eyeReleaseMs: 250,
    },
  },
});

const faceAbsentEvent = baseEvent({
  id: 'e-absent',
  type: 'face_absent',
  startedAt: 20_000,
  endedAt: 28_000,
  durationMs: 8_000,
  details: {
    kind: 'face_absent',
    lastFaceSeenAt: 19_750,
    absentSamples: 8,
    confirmationThresholdMs: 1500,
    note: 'suspended_face_indicators',
  },
});

const headEvent = baseEvent({
  id: 'e-head',
  type: 'head_orientation_changed',
  startedAt: 30_000,
  endedAt: 32_000,
  durationMs: 2_000,
  details: {
    kind: 'head_orientation_changed',
    indicatorOnly: true,
    poseAvailable: true,
    yawDeg: 35,
    reliable: true,
    note: 'optional_cautious_indicator',
  },
});

const uncertainEvent = baseEvent({
  id: 'e-uncertain',
  type: 'phone_detected',
  certainty: 'uncertain',
  startedAt: 0,
  endedAt: 90_000,
  durationMs: 90_000,
  details: phoneEvent.details,
});

const alerts: AlertRecord[] = [
  {
    id: 'a1',
    sessionId: 'session-1',
    eventId: 'e-phone',
    eventType: 'phone_detected',
    triggeredAt: 2_000,
    channels: { visual: 'shown', sound: 'not_configured' },
    cooldownMs: 60_000,
    configVersion: 'alerts-config-v1',
    createdAt: T,
  },
  {
    id: 'a2',
    sessionId: 'session-1',
    eventId: 'e-eyes',
    eventType: 'eyes_closed_prolonged',
    triggeredAt: 11_500,
    channels: { visual: 'shown', sound: 'failed_not_unlocked' },
    cooldownMs: 60_000,
    configVersion: 'alerts-config-v1',
    createdAt: T,
  },
];

describe('computeSessionMetrics', () => {
  it('sums confirmed event durations/counts, excludes uncertain events and computes the score', () => {
    const metrics = computeSessionMetrics({
      activeMs: 120_000,
      pausedMs: 15_000,
      faceObservedMs: 100_000,
      events: [phoneEvent, eyesEvent, faceAbsentEvent, headEvent, uncertainEvent],
      alerts,
      framesCaptured: 480,
      framesSkippedBackpressure: 12.6,
      staleObservations: 2,
      workerErrors: 1,
      focusScoreConfig: DEFAULT_FOCUS_SCORE_CONFIG,
      computedAt: T,
    });

    expect(metrics.activeMs).toBe(120_000);
    expect(metrics.pausedMs).toBe(15_000);
    expect(metrics.faceObservedMs).toBe(100_000);
    expect(metrics.phoneDetectedMs).toBe(5_000);
    expect(metrics.prolongedEyesClosedMs).toBe(4_000);
    expect(metrics.faceAbsentMs).toBe(8_000);
    expect(metrics.eventCounts).toEqual({
      phone_detected: 1,
      eyes_closed_prolonged: 1,
      face_absent: 1,
      head_orientation_changed: 1,
    });
    expect(metrics.alertCount).toBe(2);
    expect(metrics.framesCaptured).toBe(480);
    expect(metrics.framesSkippedBackpressure).toBe(13);
    expect(metrics.staleObservations).toBe(2);
    expect(metrics.workerErrors).toBe(1);
    expect(metrics.faceCoverageRatio).toBeCloseTo(100_000 / 120_000, 10);
    expect(metrics.score.status).toBe('available');
    // Phone: 60 * 5000/120000 = 2.5; Eyes: 40 * 4000/100000 = 1.6; total 4.1 -> score 96.
    expect(metrics.score.score).toBe(96);
    expect(metrics.score.penalty.phonePoints).toBeCloseTo(2.5, 10);
    expect(metrics.score.penalty.eyePoints).toBeCloseTo(1.6, 10);
    expect(metrics.score.estimatedFocusMs).toBe(115_200);
    expect(metrics.computedAt).toBe(T);
    expect(metrics.score.computedAt).toBe(T);
  });

  it('clamps summed durations into [0, activeMs] and eye closure into face-observed time', () => {
    const hugePhone = { ...phoneEvent, id: 'e-phone-2', durationMs: 500_000 };
    const hugeEyes = { ...eyesEvent, id: 'e-eyes-2', durationMs: 500_000 };
    const metrics = computeSessionMetrics({
      activeMs: 60_000,
      pausedMs: 0,
      faceObservedMs: 30_000,
      events: [hugePhone, hugeEyes],
      alerts: [],
      framesCaptured: 0,
      framesSkippedBackpressure: 0,
      staleObservations: 0,
      workerErrors: 0,
      focusScoreConfig: DEFAULT_FOCUS_SCORE_CONFIG,
      computedAt: T,
    });
    expect(metrics.phoneDetectedMs).toBe(60_000);
    expect(metrics.prolongedEyesClosedMs).toBe(30_000);
    expect(metrics.score.phoneExposure).toBe(1);
    expect(metrics.score.eyeClosureExposure).toBe(1);
    expect(metrics.score.score).toBe(0);
  });

  it('handles active events with null durations and negative counters defensively', () => {
    const activePhone = baseEvent({
      id: 'e-active',
      type: 'phone_detected',
      lifecycle: 'active',
      startedAt: 1_000,
      endedAt: 5_000,
      durationMs: null,
      confirmedAt: 2_000,
      details: phoneEvent.details,
    });
    const metrics = computeSessionMetrics({
      activeMs: 30_000,
      pausedMs: -100,
      faceObservedMs: -5,
      events: [activePhone],
      alerts: [],
      framesCaptured: -10,
      framesSkippedBackpressure: Number.NaN,
      staleObservations: 0,
      workerErrors: 0,
      focusScoreConfig: DEFAULT_FOCUS_SCORE_CONFIG,
      computedAt: T,
    });
    expect(metrics.phoneDetectedMs).toBe(0);
    expect(metrics.eventCounts.phone_detected).toBe(1);
    expect(metrics.pausedMs).toBe(0);
    expect(metrics.faceObservedMs).toBe(0);
    expect(metrics.framesCaptured).toBe(0);
    expect(metrics.framesSkippedBackpressure).toBe(0);
    expect(metrics.score.status).toBe('partial');
    expect(metrics.score.score).toBe(100);
    expect(metrics.score.faceCoverageRatio).toBe(0);
  });

  it('returns insufficient_data metrics for a session shorter than 30 s via computeSessionMetrics', () => {
    const metrics = computeSessionMetrics({
      activeMs: 12_000,
      pausedMs: 0,
      faceObservedMs: 10_000,
      events: [phoneEvent],
      alerts: [],
      framesCaptured: 48,
      framesSkippedBackpressure: 0,
      staleObservations: 0,
      workerErrors: 0,
      focusScoreConfig: DEFAULT_FOCUS_SCORE_CONFIG,
      computedAt: T,
    });
    expect(metrics.score.status).toBe('insufficient_data');
    expect(metrics.score.score).toBeNull();
    expect(metrics.score.estimatedFocusMs).toBeNull();
    expect(metrics.eventCounts.phone_detected).toBe(1);
  });
});
