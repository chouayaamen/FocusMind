import {
  ALERTS_CONFIG_VERSION,
  DEFAULT_ALERTS_CONFIG,
  normalizeAlertsConfig,
  type AlertsConfig,
  type AlertsConfigInput,
} from './alerts';
import {
  DEFAULT_FOCUS_SCORE_CONFIG,
  normalizeFocusScoreConfig,
  type FocusScoreConfig,
  type FocusScoreConfigInput,
} from './focus-score';
import { normalizeSamplerConfig, type SamplerConfig, type TimestampMs } from './vision';
import { APP_VERSION, CONFIG_SNAPSHOT_VERSION } from './version';

export interface HeadOrientationConfig {
  /** Optional cautious indicator; disabled by default (OQ-09). Never feeds score or default alerts. */
  enabled: boolean;
  yawThresholdDeg: number;
  pitchThresholdDeg: number;
  rollThresholdDeg: number;
  minDurationMs: number;
  releaseMs: number;
}

export const HEAD_ORIENTATION_DEFAULTS: HeadOrientationConfig = {
  enabled: false,
  yawThresholdDeg: 30,
  pitchThresholdDeg: 25,
  rollThresholdDeg: 30,
  minDurationMs: 1500,
  releaseMs: 250,
};

export interface TemporalConfig {
  analysisIntervalMs: number;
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

  headOrientation: HeadOrientationConfig;
}

export const TEMPORAL_CONFIG_VERSION = 'temporal-config-v1';

/**
 * Experimental initial thresholds approved at Gate 3 (EVENT_TAXONOMY §5).
 * They are configurable defaults, not scientific truths; Phase 6/9 calibration remains required.
 */
export const DEFAULT_TEMPORAL_CONFIG: TemporalConfig = {
  analysisIntervalMs: 250,
  observationGapResetMs: 1000,
  staleObservationThresholdMs: 1000,
  workerStartupTimeoutMs: 60000,
  faceDetectionConfidence: 0.5,
  facePresenceConfidence: 0.5,
  faceTrackingConfidence: 0.5,
  faceAbsentConfirmMs: 1500,
  eyeBlinkClosedThreshold: 0.55,
  eyeClosureEarThreshold: 0.12,
  eyeBlinkOpenThreshold: 0.35,
  eyeOpenEarThreshold: 0.2,
  eyeSmoothingWindow: 3,
  prolongedClosureMs: 1500,
  eyeReleaseMs: 250,
  phoneScoreThreshold: 0.2,
  phoneMinPositiveSamples: 3,
  phoneWindowSamples: 5,
  phoneClearSamples: 3,
  headOrientation: { ...HEAD_ORIENTATION_DEFAULTS },
};

export interface HeadOrientationConfigInput {
  enabled?: boolean;
  yawThresholdDeg?: number;
  pitchThresholdDeg?: number;
  rollThresholdDeg?: number;
  minDurationMs?: number;
  releaseMs?: number;
}

export interface TemporalConfigInput {
  analysisIntervalMs?: number;
  observationGapResetMs?: number;
  staleObservationThresholdMs?: number;
  workerStartupTimeoutMs?: number;
  faceDetectionConfidence?: number;
  facePresenceConfidence?: number;
  faceTrackingConfidence?: number;
  faceAbsentConfirmMs?: number;
  eyeBlinkClosedThreshold?: number;
  eyeClosureEarThreshold?: number;
  eyeBlinkOpenThreshold?: number;
  eyeOpenEarThreshold?: number;
  eyeSmoothingWindow?: number;
  prolongedClosureMs?: number;
  eyeReleaseMs?: number;
  phoneScoreThreshold?: number;
  phoneMinPositiveSamples?: number;
  phoneWindowSamples?: number;
  phoneClearSamples?: number;
  headOrientation?: HeadOrientationConfigInput;
}

function clampNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
  integer = false,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const clamped = Math.min(max, Math.max(min, value));
  return integer ? Math.round(clamped) : clamped;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function normalizeHeadOrientationConfig(
  input?: HeadOrientationConfigInput,
): HeadOrientationConfig {
  const d = HEAD_ORIENTATION_DEFAULTS;
  return {
    enabled: typeof input?.enabled === 'boolean' ? input.enabled : d.enabled,
    yawThresholdDeg: round3(clampNumber(input?.yawThresholdDeg, d.yawThresholdDeg, 10, 90)),
    pitchThresholdDeg: round3(clampNumber(input?.pitchThresholdDeg, d.pitchThresholdDeg, 10, 90)),
    rollThresholdDeg: round3(clampNumber(input?.rollThresholdDeg, d.rollThresholdDeg, 10, 90)),
    minDurationMs: Math.round(clampNumber(input?.minDurationMs, d.minDurationMs, 500, 10_000)),
    releaseMs: Math.round(clampNumber(input?.releaseMs, d.releaseMs, 100, 2_000)),
  };
}

/** Validates and clamps temporal rules, enforcing hysteresis and persistence invariants. */
export function normalizeTemporalConfig(input?: TemporalConfigInput): TemporalConfig {
  const d = DEFAULT_TEMPORAL_CONFIG;
  const blinkClosed = round3(
    clampNumber(input?.eyeBlinkClosedThreshold, d.eyeBlinkClosedThreshold, 0.3, 0.9),
  );
  const blinkOpenRaw = round3(
    clampNumber(input?.eyeBlinkOpenThreshold, d.eyeBlinkOpenThreshold, 0.1, 0.6),
  );
  // Invariant: eyeBlinkOpenThreshold < eyeBlinkClosedThreshold.
  const blinkOpen =
    blinkOpenRaw >= blinkClosed ? round3(Math.max(0.1, blinkClosed - 0.05)) : blinkOpenRaw;

  const earClosed = round3(
    clampNumber(input?.eyeClosureEarThreshold, d.eyeClosureEarThreshold, 0.05, 0.25),
  );
  const earOpenRaw = round3(
    clampNumber(input?.eyeOpenEarThreshold, d.eyeOpenEarThreshold, 0.1, 0.35),
  );
  // Invariant: eyeClosureEarThreshold < eyeOpenEarThreshold.
  const earOpen = earOpenRaw <= earClosed ? round3(Math.min(0.35, earClosed + 0.05)) : earOpenRaw;

  const phoneWindowSamples = Math.round(
    clampNumber(input?.phoneWindowSamples, d.phoneWindowSamples, 3, 10, true),
  );
  const phoneMinPositiveSamples = Math.round(
    clampNumber(
      input?.phoneMinPositiveSamples,
      d.phoneMinPositiveSamples,
      2,
      phoneWindowSamples,
      true,
    ),
  );
  const phoneClearSamples = Math.round(
    clampNumber(input?.phoneClearSamples, d.phoneClearSamples, 1, phoneWindowSamples, true),
  );

  return {
    analysisIntervalMs: Math.round(
      clampNumber(input?.analysisIntervalMs, d.analysisIntervalMs, 100, 2000),
    ),
    observationGapResetMs: Math.round(
      clampNumber(input?.observationGapResetMs, d.observationGapResetMs, 500, 5000),
    ),
    staleObservationThresholdMs: Math.round(
      clampNumber(input?.staleObservationThresholdMs, d.staleObservationThresholdMs, 500, 3000),
    ),
    workerStartupTimeoutMs: Math.round(
      clampNumber(input?.workerStartupTimeoutMs, d.workerStartupTimeoutMs, 3000, 60_000),
    ),
    faceDetectionConfidence: round3(
      clampNumber(input?.faceDetectionConfidence, d.faceDetectionConfidence, 0.1, 0.95),
    ),
    facePresenceConfidence: round3(
      clampNumber(input?.facePresenceConfidence, d.facePresenceConfidence, 0.1, 0.95),
    ),
    faceTrackingConfidence: round3(
      clampNumber(input?.faceTrackingConfidence, d.faceTrackingConfidence, 0.1, 0.95),
    ),
    faceAbsentConfirmMs: Math.round(
      clampNumber(input?.faceAbsentConfirmMs, d.faceAbsentConfirmMs, 500, 10_000),
    ),
    eyeBlinkClosedThreshold: blinkClosed,
    eyeClosureEarThreshold: earClosed,
    eyeBlinkOpenThreshold: blinkOpen,
    eyeOpenEarThreshold: earOpen,
    eyeSmoothingWindow: Math.round(
      clampNumber(input?.eyeSmoothingWindow, d.eyeSmoothingWindow, 1, 5, true),
    ),
    prolongedClosureMs: Math.round(
      clampNumber(input?.prolongedClosureMs, d.prolongedClosureMs, 800, 5000),
    ),
    eyeReleaseMs: Math.round(clampNumber(input?.eyeReleaseMs, d.eyeReleaseMs, 100, 1000)),
    phoneScoreThreshold: round3(
      clampNumber(input?.phoneScoreThreshold, d.phoneScoreThreshold, 0.05, 0.9),
    ),
    phoneMinPositiveSamples,
    phoneWindowSamples,
    phoneClearSamples,
    headOrientation: normalizeHeadOrientationConfig(input?.headOrientation),
  };
}

export interface AppSettings {
  camera: { preferredDeviceId: string | null };
  vision: TemporalConfig;
  /** Non-duplicated sampler field; timing thresholds live once in `vision`. */
  sampler: { sampleMaxDimension: number };
  focusScore: FocusScoreConfig;
  alerts: AlertsConfig;
  privacy: { retentionDays: number | null };
  updatedAt: TimestampMs;
}

export interface AppSettingsInput {
  camera?: { preferredDeviceId?: string | null };
  vision?: TemporalConfigInput;
  sampler?: { sampleMaxDimension?: number };
  focusScore?: FocusScoreConfigInput;
  alerts?: AlertsConfigInput;
  privacy?: { retentionDays?: number | null };
  updatedAt?: TimestampMs;
}

export function createDefaultAppSettings(): AppSettings {
  return {
    camera: { preferredDeviceId: null },
    vision: normalizeTemporalConfig(),
    sampler: { sampleMaxDimension: 640 },
    focusScore: normalizeFocusScoreConfig(DEFAULT_FOCUS_SCORE_CONFIG),
    alerts: normalizeAlertsConfig(DEFAULT_ALERTS_CONFIG),
    privacy: { retentionDays: null },
    updatedAt: 0,
  };
}

/** Validates/clamps all settings; retention accepts null or an integer >= 7 days. */
export function normalizeAppSettings(input?: AppSettingsInput): AppSettings {
  const rawPreferred =
    typeof input?.camera?.preferredDeviceId === 'string'
      ? input.camera.preferredDeviceId.trim()
      : '';
  const preferred = rawPreferred.length > 0 ? rawPreferred : null;
  const rawRetention = input?.privacy?.retentionDays;
  const retentionDays =
    typeof rawRetention === 'number' && Number.isFinite(rawRetention)
      ? Math.max(7, Math.round(rawRetention))
      : null;
  return {
    camera: { preferredDeviceId: preferred },
    vision: normalizeTemporalConfig(input?.vision),
    sampler: {
      sampleMaxDimension: Math.round(
        clampNumber(input?.sampler?.sampleMaxDimension, 640, 320, 1280, true),
      ),
    },
    focusScore: normalizeFocusScoreConfig(input?.focusScore),
    alerts: normalizeAlertsConfig(input?.alerts),
    privacy: { retentionDays },
    updatedAt:
      typeof input?.updatedAt === 'number' && Number.isFinite(input.updatedAt)
        ? input.updatedAt
        : 0,
  };
}

/** Derives sampler configuration from the single source of truth in settings. */
export function toSamplerConfig(settings: AppSettings): SamplerConfig {
  return normalizeSamplerConfig({
    analysisIntervalMs: settings.vision.analysisIntervalMs,
    sampleMaxDimension: settings.sampler.sampleMaxDimension,
    staleObservationThresholdMs: settings.vision.staleObservationThresholdMs,
    observationGapResetMs: settings.vision.observationGapResetMs,
  });
}

/** Immutable per-session snapshot; changing settings mid-session never mutates it. */
export interface SessionConfigSnapshot {
  configVersion: string;
  appVersion: string;
  temporal: TemporalConfig;
  focusScore: FocusScoreConfig;
  alerts: AlertsConfig;
  preferredCameraDeviceId: string | null;
  sampleMaxDimension: number;
  sampler: SamplerConfig;
}

export function createSessionConfigSnapshot(settings: AppSettings): SessionConfigSnapshot {
  const snapshot: SessionConfigSnapshot = {
    configVersion: CONFIG_SNAPSHOT_VERSION,
    appVersion: APP_VERSION,
    temporal: normalizeTemporalConfig(settings.vision),
    focusScore: normalizeFocusScoreConfig(settings.focusScore),
    alerts: normalizeAlertsConfig(settings.alerts),
    preferredCameraDeviceId: settings.camera.preferredDeviceId,
    sampleMaxDimension: settings.sampler.sampleMaxDimension,
    sampler: normalizeSamplerConfig({
      analysisIntervalMs: settings.vision.analysisIntervalMs,
      sampleMaxDimension: settings.sampler.sampleMaxDimension,
      staleObservationThresholdMs: settings.vision.staleObservationThresholdMs,
      observationGapResetMs: settings.vision.observationGapResetMs,
    }),
  };
  return snapshot;
}

export { ALERTS_CONFIG_VERSION };
