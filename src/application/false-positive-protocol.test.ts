import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { AlertManager } from './alert-manager';
import { normalizeAlertsConfig, type AlertRecord } from '../domain/alerts';
import type { EventRecord, EventType } from '../domain/events';
import { FocusEngine } from '../domain/focus-engine';
import { normalizeTemporalConfig } from '../domain/settings';
import type { FaceObservation, FrameObservation, PhoneObservation } from '../domain/vision';
import { FakeAudioService } from '../test/session-fakes';
import {
  absentFace,
  closedFace,
  makeObservation,
  openFace,
  phoneObservation,
  poseObservation,
} from '../test/vision-fixtures';

/**
 * PHASE 6 FALSE-POSITIVE-ALERT PROTOCOL (deterministic virtual time)
 *
 * Ground-truth-negative scenarios are simulated for one virtual hour each at 4 Hz
 * (14,400 observations, 250 ms spacing) through the real FocusEngine + AlertManager using
 * the approved default TemporalConfig and AlertsConfig. Any confirmed event or alert issued
 * in a negative scenario counts as a false positive. Positive controls verify the pipeline
 * actually issues events/alerts (so the zero is not caused by a dead pipeline).
 *
 * Evidence JSON is written to research/technical-discovery/evidence/phase6/.
 * This is a synthetic protocol, not a field study with real user recordings.
 */

const OUT_FILE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../research/technical-discovery/evidence/phase6/false-positive-protocol.json',
);
const STEP_MS = 250;
const DURATION_MS = 3_600_000;
const SAMPLES = DURATION_MS / STEP_MS;
const EPOCH = 1_700_000_000_000;

const EMPTY_COUNTS: Record<EventType, number> = {
  face_absent: 0,
  eyes_closed_prolonged: 0,
  phone_detected: 0,
  head_orientation_changed: 0,
};

interface ScenarioRunResult {
  confirmedEvents: EventRecord[];
  confirmedCounts: Record<EventType, number>;
  alerts: AlertRecord[];
  alertCounts: Record<EventType, number>;
}

const negative = (score = 0.02): PhoneObservation =>
  phoneObservation({ maxScore: score, detected: false });
const positive = (score = 0.72): PhoneObservation =>
  phoneObservation({ maxScore: score, detected: true });

async function runSequence(
  scenarioId: string,
  sessionId: string,
  observations: FrameObservation[],
  endAt: number,
): Promise<ScenarioRunResult> {
  let eventSeq = 0;
  let alertSeq = 0;
  const engine = new FocusEngine({
    sessionId,
    config: normalizeTemporalConfig(),
    idFactory: () => `${scenarioId}-event-${++eventSeq}`,
    now: () => EPOCH,
  });
  const alertManager = new AlertManager({
    audio: new FakeAudioService(true),
    now: () => EPOCH,
    idFactory: () => `${scenarioId}-alert-${++alertSeq}`,
  });
  alertManager.beginSession(sessionId, normalizeAlertsConfig());

  const confirmedEvents: EventRecord[] = [];
  const alerts: AlertRecord[] = [];

  for (const observation of observations) {
    const output = engine.applyObservation(observation);
    const confirmed = output.updates
      .filter((update) => update.action === 'confirmed')
      .map((update) => update.event);
    if (confirmed.length === 0) continue;
    confirmedEvents.push(...confirmed);
    const alertOutput = await alertManager.onEvents(confirmed, observation.capturedAt);
    alerts.push(...alertOutput.records);
  }
  engine.closeOpenEvents(endAt, 'session_ended');
  alertManager.endSession();

  const finalEvents = engine.getConfirmedEvents();
  const confirmedCounts = { ...EMPTY_COUNTS };
  for (const event of finalEvents) confirmedCounts[event.type] += 1;
  const alertCounts = { ...EMPTY_COUNTS };
  for (const alert of alerts) alertCounts[alert.eventType] += 1;
  return { confirmedEvents: finalEvents, confirmedCounts, alerts, alertCounts };
}

function buildHourObservations(
  sessionId: string,
  describe: (
    index: number,
    time: number,
  ) => {
    face?: FaceObservation | null;
    phone?: PhoneObservation;
  },
): FrameObservation[] {
  const observations: FrameObservation[] = [];
  for (let index = 0; index < SAMPLES; index += 1) {
    const time = EPOCH + index * STEP_MS;
    const parts = describe(index, time);
    observations.push(
      makeObservation(time, {
        sessionId,
        frameId: index + 1,
        face: parts.face === undefined ? openFace() : parts.face,
        phone: parts.phone ?? negative(),
      }),
    );
  }
  return observations;
}

afterEach(() => {
  // No shared timers in this protocol (AlertManager sessions are ended per run).
});

describe('Phase 6 false-positive-alert protocol (7 negative scenario-hours + positive controls)', () => {
  it('issues zero false-positive events or alerts over seven documented negative scenario-hours', async () => {
    const scenarios: Array<{
      id: string;
      description: string;
      groundTruth: string;
      describe: (index: number) => {
        face?: FaceObservation | null;
        phone?: PhoneObservation;
      };
    }> = [
      {
        id: 'clean_open_face',
        description: 'Open-eyed, face detected in every frame, no phone object (score 0.02).',
        groundTruth: 'No phone exposure, no prolonged eye closure, no face absence.',
        describe: () => ({ face: openFace(), phone: negative(0.02) }),
      },
      {
        id: 'normal_blinks_every_4s',
        description: 'Normal blink (2 closed samples = 500 ms) every 4 s, open face otherwise.',
        groundTruth:
          'Normal blinks (< prolongedClosureMs) must never confirm an eye-closure event.',
        describe: (index) => ({
          face: index % 16 === 8 || index % 16 === 9 ? closedFace() : openFace(),
          phone: negative(),
        }),
      },
      {
        id: 'isolated_phone_glitches_every_10s',
        description: 'One isolated high-score phone frame (0.75) every 10 s, negative otherwise.',
        groundTruth: 'Single-frame phone detection is below multi-frame persistence.',
        describe: (index) => ({
          face: openFace(),
          phone: index % 40 === 10 ? positive(0.75) : negative(),
        }),
      },
      {
        id: 'two_frame_phone_noise_every_15s',
        description: 'Two consecutive positive phone frames (0.68) every 15 s, negative otherwise.',
        groundTruth: 'Two positives are below the approved 3-of-5 persistence threshold.',
        describe: (index) => {
          const offset = index % 60;
          return {
            face: openFace(),
            phone: offset === 20 || offset === 21 ? positive(0.68) : negative(),
          };
        },
      },
      {
        id: 'continuous_sub_threshold_phone_score',
        description: 'Every frame has phone score 0.19 (just below the 0.20 threshold).',
        groundTruth: 'Sub-threshold scores never count as positive evidence.',
        describe: () => ({ face: openFace(), phone: negative(0.19) }),
      },
      {
        id: 'brief_face_absences_and_missing_analyzer',
        description:
          '1 s face-absence runs every 20 s plus isolated missing-analyzer frames (face=null) every 7 s; no phone.',
        groundTruth:
          'Absences shorter than faceAbsentConfirmMs (1.5 s) and missing frames must not confirm face_absent or any eye alert.',
        describe: (index) => {
          if (index % 28 === 5) return { face: null, phone: negative() };
          const offset = index % 80;
          return {
            face: offset >= 30 && offset <= 33 ? absentFace() : openFace(),
            phone: negative(),
          };
        },
      },
      {
        id: 'head_orientation_movements_feature_disabled',
        description:
          'Repeated large head-pose deviations (yaw ±45°, reliable) every 5 s while the optional feature is disabled by default.',
        groundTruth: 'head_orientation_changed is disabled by default: no event, no alert.',
        describe: (index) => {
          const offset = index % 20;
          const deviated = offset >= 8 && offset <= 15;
          return {
            face: openFace({
              headPose: deviated
                ? poseObservation({ yawDeg: offset % 2 === 0 ? 45 : -45, pitchDeg: 0, rollDeg: 0 })
                : poseObservation({ yawDeg: 2, pitchDeg: 0, rollDeg: 0 }),
            }),
            phone: negative(),
          };
        },
      },
    ];

    const negativeResults: Array<{
      id: string;
      description: string;
      groundTruth: string;
      samples: number;
      confirmedEventCounts: Record<EventType, number>;
      alertsIssued: number;
      alertsByType: Record<EventType, number>;
    }> = [];
    let totalFalsePositiveEvents = 0;
    let totalFalsePositiveAlerts = 0;

    for (const scenario of scenarios) {
      const sessionId = `protocol-${scenario.id}`;
      const observations = buildHourObservations(sessionId, scenario.describe);
      expect(observations).toHaveLength(SAMPLES);
      const result = await runSequence(scenario.id, sessionId, observations, EPOCH + DURATION_MS);
      const confirmedSum = Object.values(result.confirmedCounts).reduce((a, b) => a + b, 0);
      totalFalsePositiveEvents += confirmedSum;
      totalFalsePositiveAlerts += result.alerts.length;

      // Every confirmed event / alert in these ground-truth-negative hours is a false positive.
      expect(result.confirmedEvents).toEqual([]);
      expect(result.alerts).toEqual([]);
      negativeResults.push({
        id: scenario.id,
        description: scenario.description,
        groundTruth: scenario.groundTruth,
        samples: SAMPLES,
        confirmedEventCounts: result.confirmedCounts,
        alertsIssued: result.alerts.length,
        alertsByType: result.alertCounts,
      });
    }

    // Positive controls: the same pipeline must produce confirmed events and alerts.
    const phoneObservations = [0, 250, 500, 750, 1000, 1250, 1500].map((offset) =>
      makeObservation(EPOCH + offset, {
        sessionId: 'protocol-positive-phone',
        frameId: offset / 250 + 1,
        face: openFace(),
        phone: offset <= 500 ? positive(0.8) : negative(),
      }),
    );
    const phoneControl = await runSequence(
      'positive_phone_control',
      'protocol-positive-phone',
      phoneObservations,
      EPOCH + 1750,
    );

    const eyeTimes = [0, 250, 500, ...Array.from({ length: 9 }, (_, i) => 750 + i * 250)];
    const eyeObservations = eyeTimes.map((offset, index) =>
      makeObservation(EPOCH + offset, {
        sessionId: 'protocol-positive-eyes',
        frameId: index + 1,
        face: offset >= 750 ? closedFace() : openFace(),
        phone: negative(),
      }),
    );
    const eyeControl = await runSequence(
      'positive_eyes_control',
      'protocol-positive-eyes',
      eyeObservations,
      EPOCH + 3250,
    );

    expect(phoneControl.confirmedCounts.phone_detected).toBe(1);
    expect(phoneControl.alerts).toHaveLength(1);
    expect(phoneControl.alerts[0]).toMatchObject({
      eventType: 'phone_detected',
      channels: { visual: 'shown', sound: 'not_configured' },
    });
    expect(phoneControl.confirmedEvents[0]).toMatchObject({
      type: 'phone_detected',
      certainty: 'confirmed',
      startedAt: EPOCH,
      confirmedAt: EPOCH + 500,
      endedAt: EPOCH + 750,
    });

    expect(eyeControl.confirmedCounts.eyes_closed_prolonged).toBe(1);
    expect(eyeControl.alerts).toHaveLength(1);
    expect(eyeControl.alerts[0]).toMatchObject({
      eventType: 'eyes_closed_prolonged',
      channels: { visual: 'shown', sound: 'not_configured' },
    });
    expect(eyeControl.confirmedEvents[0]).toMatchObject({
      type: 'eyes_closed_prolonged',
      certainty: 'confirmed',
      startedAt: EPOCH + 1000,
      confirmedAt: EPOCH + 2500,
    });

    const negativeHours = scenarios.length;
    const summary = {
      protocolVersion: 'phase6-alert-fp-v1',
      generatedAt: new Date().toISOString(),
      description:
        'Deterministic virtual-time protocol: ground-truth-negative scenarios simulated for one hour each at 4 Hz through the real FocusEngine + AlertManager with approved default configs. Zero false-positive events/alerts expected. Synthetic protocol, not a field study with real users.',
      simulation: {
        samplingHz: 1000 / STEP_MS,
        observationIntervalMs: STEP_MS,
        durationPerScenarioMs: DURATION_MS,
        samplesPerScenario: SAMPLES,
        temporalConfig: normalizeTemporalConfig(),
        alertsConfig: normalizeAlertsConfig(),
        deterministic: true,
      },
      negativeScenarios: negativeResults,
      positiveControls: [
        {
          id: 'positive_phone_control',
          description: 'Three consecutive positive phone frames (0.8) followed by negatives.',
          expectedEventType: 'phone_detected',
          confirmedEventCounts: phoneControl.confirmedCounts,
          alertsIssued: phoneControl.alerts.length,
          alertsByType: phoneControl.alertCounts,
          firstEvent: phoneControl.confirmedEvents[0] ?? null,
          firstAlert: phoneControl.alerts[0] ?? null,
        },
        {
          id: 'positive_eyes_control',
          description:
            'Three open warm-up frames followed by 8 closed frames (median-smoothed); confirm at 1500 ms.',
          expectedEventType: 'eyes_closed_prolonged',
          confirmedEventCounts: eyeControl.confirmedCounts,
          alertsIssued: eyeControl.alerts.length,
          alertsByType: eyeControl.alertCounts,
          firstEvent: eyeControl.confirmedEvents[0] ?? null,
          firstAlert: eyeControl.alerts[0] ?? null,
        },
      ],
      totals: {
        negativeScenarioHours: negativeHours,
        negativeSamples: negativeHours * SAMPLES,
        falsePositiveConfirmedEvents: totalFalsePositiveEvents,
        falsePositiveAlerts: totalFalsePositiveAlerts,
        falsePositiveAlertsPerHour: totalFalsePositiveAlerts / negativeHours,
      },
    };

    mkdirSync(dirname(OUT_FILE), { recursive: true });
    writeFileSync(OUT_FILE, `${JSON.stringify(summary, null, 2)}\n`, 'utf-8');

    expect(summary.totals).toEqual({
      negativeScenarioHours: 7,
      negativeSamples: 7 * SAMPLES,
      falsePositiveConfirmedEvents: 0,
      falsePositiveAlerts: 0,
      falsePositiveAlertsPerHour: 0,
    });
  });
});
