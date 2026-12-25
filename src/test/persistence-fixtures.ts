import type { AlertRecord } from '../domain/alerts';
import {
  emptyEventCounts,
  type EventDetails,
  type EventRecord,
  type EventType,
} from '../domain/events';
import { toSubjectKey, type SessionRecord } from '../domain/persistence';
import { computeSessionMetrics } from '../domain/session-metrics';
import {
  createDefaultAppSettings,
  createSessionConfigSnapshot,
  normalizeAppSettings,
  type AppSettingsInput,
  type SessionConfigSnapshot,
} from '../domain/settings';
import { APP_VERSION } from '../domain/version';

export const FIXTURE_TIME = new Date(2026, 11, 21, 10, 0, 0).getTime(); // Monday 2026-12-21 10:00 local

export interface FixtureOptions {
  events?: readonly EventRecord[];
  alerts?: readonly AlertRecord[];
  faceObservedMs?: number;
  framesCaptured?: number;
}

export function makeConfigSnapshot(settings?: AppSettingsInput): SessionConfigSnapshot {
  const normalized = normalizeAppSettings({
    ...createDefaultAppSettings(),
    ...settings,
    focusScore: {
      minScorableActiveMs: 30_000,
      minFaceObservedMs: 10_000,
      minFaceCoverageRatio: 0.2,
      ...settings?.focusScore,
    },
  });
  return createSessionConfigSnapshot(normalized);
}

export function makeSessionRecord(
  overrides: Partial<SessionRecord> = {},
  options: FixtureOptions = {},
): SessionRecord {
  const createdAt = overrides.createdAt ?? FIXTURE_TIME;
  const draft = overrides.draft ?? {
    subject: 'Mathématiques',
    objective: 'Réviser les intégrales',
    plannedDurationMin: 25,
  };
  const state = overrides.state ?? 'completed';
  const activeMs = overrides.activeMs ?? 600_000;
  const pausedMs = overrides.pausedMs ?? 0;
  const startedAt =
    overrides.startedAt !== undefined
      ? overrides.startedAt
      : state === 'starting'
        ? null
        : createdAt;
  const endedAt =
    overrides.endedAt !== undefined
      ? overrides.endedAt
      : state === 'completed' || state === 'error'
        ? createdAt + activeMs + pausedMs
        : null;
  const updatedAt = overrides.updatedAt ?? endedAt ?? createdAt + activeMs;
  const configSnapshot = overrides.configSnapshot ?? makeConfigSnapshot();
  const events = options.events ?? [];
  const alerts = options.alerts ?? [];
  const faceObservedMs = options.faceObservedMs ?? Math.round(Math.min(activeMs, activeMs * 0.8));
  const metrics =
    overrides.metrics ??
    computeSessionMetrics({
      activeMs,
      pausedMs,
      faceObservedMs,
      events,
      alerts,
      framesCaptured: options.framesCaptured ?? 20,
      framesSkippedBackpressure: 0,
      staleObservations: 0,
      workerErrors: 0,
      focusScoreConfig: configSnapshot.focusScore,
      computedAt: endedAt ?? updatedAt,
    });
  return {
    id: overrides.id ?? 'session-1',
    state,
    source: overrides.source ?? 'user',
    draft,
    subjectKey: overrides.subjectKey ?? toSubjectKey(draft.subject),
    createdAt,
    updatedAt,
    startedAt,
    endedAt,
    activeMs,
    pausedMs,
    endReason:
      overrides.endReason !== undefined
        ? overrides.endReason
        : state === 'completed'
          ? 'user'
          : null,
    recoveredAt: overrides.recoveredAt ?? null,
    error: overrides.error ?? null,
    configSnapshot,
    metrics,
    lastCheckpointAt:
      overrides.lastCheckpointAt !== undefined ? overrides.lastCheckpointAt : updatedAt,
    appVersion: overrides.appVersion ?? APP_VERSION,
  };
}

export interface EventFixtureOptions {
  id?: string;
  sessionId?: string;
  startedAt?: number;
  confirmedAt?: number;
  endedAt?: number | null;
  durationMs?: number | null;
  lifecycle?: 'active' | 'ended';
  certainty?: 'confirmed' | 'uncertain';
  details?: EventDetails;
  configVersion?: string;
  createdAt?: number;
}

export function makeEventRecord(type: EventType, options: EventFixtureOptions = {}): EventRecord {
  const sessionId = options.sessionId ?? 'session-1';
  const startedAt = options.startedAt ?? FIXTURE_TIME;
  const confirmedAt = options.confirmedAt ?? startedAt + 1_500;
  const lifecycle =
    options.lifecycle ??
    (options.endedAt !== undefined || options.durationMs != null ? 'ended' : 'active');
  const endedAt =
    options.endedAt !== undefined
      ? options.endedAt
      : lifecycle === 'ended'
        ? startedAt + 3_000
        : null;
  const durationMs =
    options.durationMs !== undefined
      ? options.durationMs
      : endedAt !== null
        ? endedAt - startedAt
        : null;
  const base = {
    id: options.id ?? `${type}-${startedAt}`,
    sessionId,
    type,
    certainty: options.certainty ?? ('confirmed' as const),
    lifecycle,
    startedAt,
    confirmedAt,
    endedAt,
    durationMs,
    createdAt: options.createdAt ?? confirmedAt,
    updatedAt: endedAt ?? confirmedAt,
    configVersion: options.configVersion ?? 'event-config-v1',
  };
  let details: EventDetails;
  if (options.details) {
    details = options.details;
  } else if (type === 'face_absent') {
    details = {
      kind: 'face_absent',
      lastFaceSeenAt: startedAt - 1_000,
      absentSamples: 6,
      confirmationThresholdMs: 1_500,
      note: 'suspended_face_indicators',
    };
  } else if (type === 'eyes_closed_prolonged') {
    details = {
      kind: 'eyes_closed_prolonged',
      closedSince: startedAt,
      observedDurationAtConfirmMs: 1_500,
      observedDurationAtEndMs: endedAt !== null ? endedAt - startedAt : null,
      peakEyeBlinkAvg: 0.7,
      minEarAvg: 0.08,
      meanEyeBlinkAvg: 0.62,
      sampleCount: 12,
      thresholds: {
        eyeBlinkClosedThreshold: 0.55,
        eyeClosureEarThreshold: 0.12,
        eyeSmoothingWindow: 3,
        prolongedClosureMs: 1_500,
        eyeReleaseMs: 250,
      },
    };
  } else if (type === 'phone_detected') {
    details = {
      kind: 'phone_detected',
      maxScore: 0.72,
      meanScore: 0.6,
      supportingSamples: 3,
      windowSamples: 5,
      positiveScores: [0.6, 0.72, 0.61],
      thresholds: {
        phoneScoreThreshold: 0.2,
        phoneMinPositiveSamples: 3,
        phoneWindowSamples: 5,
        phoneClearSamples: 3,
      },
    };
  } else {
    details = {
      kind: 'head_orientation_changed',
      indicatorOnly: true,
      poseAvailable: true,
      yawDeg: 35,
      pitchDeg: 5,
      rollDeg: 4,
      reliable: true,
      note: 'optional_cautious_indicator',
    };
  }
  return { ...base, type, details } as EventRecord;
}

export function makeAlertRecord(overrides: Partial<AlertRecord> = {}): AlertRecord {
  const triggeredAt = overrides.triggeredAt ?? FIXTURE_TIME + 1_500;
  return {
    id: overrides.id ?? `alert-${triggeredAt}`,
    sessionId: overrides.sessionId ?? 'session-1',
    eventId: overrides.eventId ?? 'phone_detected-1',
    eventType: overrides.eventType ?? 'phone_detected',
    triggeredAt,
    channels: overrides.channels ?? { visual: 'shown', sound: 'not_configured' },
    cooldownMs: overrides.cooldownMs ?? 60_000,
    configVersion: overrides.configVersion ?? 'alerts-config-v1',
    createdAt: overrides.createdAt ?? triggeredAt,
  };
}

export function emptyCounts() {
  return emptyEventCounts();
}
