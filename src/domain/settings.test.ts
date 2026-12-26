import { describe, expect, it } from 'vitest';
import { DEFAULT_ALERTS_CONFIG, normalizeAlertsConfig, type AlertsConfigInput } from './alerts';
import {
  createDefaultAppSettings,
  createSessionConfigSnapshot,
  normalizeAppSettings,
  normalizeTemporalConfig,
  toSamplerConfig,
} from './settings';

describe('normalizeTemporalConfig', () => {
  it('returns the approved experimental defaults', () => {
    const config = normalizeTemporalConfig();
    expect(config).toMatchObject({
      analysisIntervalMs: 250,
      observationGapResetMs: 1000,
      staleObservationThresholdMs: 1000,
      workerStartupTimeoutMs: 15000,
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
      headOrientation: {
        enabled: false,
        yawThresholdDeg: 30,
        pitchThresholdDeg: 25,
        rollThresholdDeg: 30,
        minDurationMs: 1500,
        releaseMs: 250,
      },
    });
  });

  it('clamps every numeric threshold to its documented range', () => {
    const low = normalizeTemporalConfig({
      analysisIntervalMs: 1,
      observationGapResetMs: 1,
      staleObservationThresholdMs: 1,
      workerStartupTimeoutMs: 1,
      faceDetectionConfidence: 0,
      facePresenceConfidence: 0,
      faceTrackingConfidence: 0,
      faceAbsentConfirmMs: 1,
      eyeBlinkClosedThreshold: 0.1,
      eyeClosureEarThreshold: 0,
      eyeBlinkOpenThreshold: 0,
      eyeOpenEarThreshold: 0,
      eyeSmoothingWindow: 0,
      prolongedClosureMs: 100,
      eyeReleaseMs: 1,
      phoneScoreThreshold: 0,
      phoneWindowSamples: 1,
      phoneMinPositiveSamples: 0,
      phoneClearSamples: 0,
      headOrientation: {
        yawThresholdDeg: 0,
        pitchThresholdDeg: 0,
        rollThresholdDeg: 0,
        minDurationMs: 0,
        releaseMs: 0,
      },
    });
    expect(low).toMatchObject({
      analysisIntervalMs: 100,
      observationGapResetMs: 500,
      staleObservationThresholdMs: 500,
      workerStartupTimeoutMs: 3000,
      faceDetectionConfidence: 0.1,
      facePresenceConfidence: 0.1,
      faceTrackingConfidence: 0.1,
      faceAbsentConfirmMs: 500,
      eyeBlinkClosedThreshold: 0.3,
      eyeClosureEarThreshold: 0.05,
      eyeBlinkOpenThreshold: 0.1,
      eyeOpenEarThreshold: 0.1,
      eyeSmoothingWindow: 1,
      prolongedClosureMs: 800,
      eyeReleaseMs: 100,
      phoneScoreThreshold: 0.05,
      phoneWindowSamples: 3,
      phoneMinPositiveSamples: 2,
      phoneClearSamples: 1,
      headOrientation: {
        yawThresholdDeg: 10,
        pitchThresholdDeg: 10,
        rollThresholdDeg: 10,
        minDurationMs: 500,
        releaseMs: 100,
      },
    });

    const high = normalizeTemporalConfig({
      analysisIntervalMs: 99999,
      observationGapResetMs: 99999,
      staleObservationThresholdMs: 99999,
      workerStartupTimeoutMs: 99999,
      faceDetectionConfidence: 5,
      facePresenceConfidence: 5,
      faceTrackingConfidence: 5,
      faceAbsentConfirmMs: 99999,
      eyeBlinkClosedThreshold: 5,
      eyeClosureEarThreshold: 5,
      eyeBlinkOpenThreshold: 5,
      eyeOpenEarThreshold: 5,
      eyeSmoothingWindow: 99,
      prolongedClosureMs: 99999,
      eyeReleaseMs: 99999,
      phoneScoreThreshold: 5,
      phoneWindowSamples: 99,
      phoneMinPositiveSamples: 99,
      phoneClearSamples: 99,
      headOrientation: {
        yawThresholdDeg: 999,
        pitchThresholdDeg: 999,
        rollThresholdDeg: 999,
        minDurationMs: 99999,
        releaseMs: 99999,
      },
    });
    expect(high).toMatchObject({
      analysisIntervalMs: 2000,
      observationGapResetMs: 5000,
      staleObservationThresholdMs: 3000,
      workerStartupTimeoutMs: 60000,
      faceDetectionConfidence: 0.95,
      facePresenceConfidence: 0.95,
      faceTrackingConfidence: 0.95,
      faceAbsentConfirmMs: 10000,
      eyeBlinkClosedThreshold: 0.9,
      eyeClosureEarThreshold: 0.25,
      eyeSmoothingWindow: 5,
      prolongedClosureMs: 5000,
      eyeReleaseMs: 1000,
      phoneScoreThreshold: 0.9,
      phoneWindowSamples: 10,
      phoneMinPositiveSamples: 10,
      phoneClearSamples: 10,
      headOrientation: {
        yawThresholdDeg: 90,
        pitchThresholdDeg: 90,
        rollThresholdDeg: 90,
        minDurationMs: 10000,
        releaseMs: 2000,
      },
    });
    // Invariants still hold after clamping.
    expect(high.eyeBlinkOpenThreshold).toBeLessThan(high.eyeBlinkClosedThreshold);
    expect(high.eyeOpenEarThreshold).toBeGreaterThan(high.eyeClosureEarThreshold);
  });

  it('enforces hysteresis invariants (open blink < closed blink; closure EAR < open EAR)', () => {
    const blink = normalizeTemporalConfig({
      eyeBlinkClosedThreshold: 0.4,
      eyeBlinkOpenThreshold: 0.6,
    });
    expect(blink.eyeBlinkClosedThreshold).toBe(0.4);
    expect(blink.eyeBlinkOpenThreshold).toBeCloseTo(0.35, 5);
    expect(blink.eyeBlinkOpenThreshold).toBeLessThan(blink.eyeBlinkClosedThreshold);

    const ear = normalizeTemporalConfig({
      eyeClosureEarThreshold: 0.25,
      eyeOpenEarThreshold: 0.1,
    });
    expect(ear.eyeClosureEarThreshold).toBe(0.25);
    expect(ear.eyeOpenEarThreshold).toBeGreaterThan(ear.eyeClosureEarThreshold);
    expect(ear.eyeOpenEarThreshold).toBeLessThanOrEqual(0.35);
  });

  it('enforces phone persistence invariants and integer rounding', () => {
    const a = normalizeTemporalConfig({
      phoneWindowSamples: 4.4,
      phoneMinPositiveSamples: 9,
      phoneClearSamples: 0,
    });
    expect(a.phoneWindowSamples).toBe(4);
    expect(a.phoneMinPositiveSamples).toBe(4);
    expect(a.phoneClearSamples).toBe(1);

    const b = normalizeTemporalConfig({
      phoneWindowSamples: 3,
      phoneMinPositiveSamples: 2,
      phoneClearSamples: 3,
    });
    expect(b.phoneWindowSamples).toBe(3);
    expect(b.phoneMinPositiveSamples).toBe(2);
    expect(b.phoneClearSamples).toBe(3);
  });

  it('falls back to defaults for non-finite values and preserves boolean flags', () => {
    const config = normalizeTemporalConfig({
      analysisIntervalMs: Number.NaN,
      eyeSmoothingWindow: Number.POSITIVE_INFINITY,
      headOrientation: { enabled: true },
    });
    expect(config.analysisIntervalMs).toBe(250);
    expect(config.eyeSmoothingWindow).toBe(3);
    expect(config.headOrientation.enabled).toBe(true);
  });
});

describe('normalizeAlertsConfig', () => {
  it('returns the approved experimental alert matrix and audio defaults', () => {
    const config = normalizeAlertsConfig();
    expect(config).toEqual(DEFAULT_ALERTS_CONFIG);
    expect(config.audioEnabledByPreference).toBe(false);
    expect(config.volume).toBe(0.7);
    expect(config.visualAlertDurationMs).toBe(6000);
    expect(config.rules.phone_detected).toEqual({
      eventType: 'phone_detected',
      enabledForAlerts: true,
      visual: true,
      sound: true,
      cooldownMs: 60000,
    });
    expect(config.rules.eyes_closed_prolonged).toEqual({
      eventType: 'eyes_closed_prolonged',
      enabledForAlerts: true,
      visual: true,
      sound: true,
      cooldownMs: 60000,
    });
    expect(config.rules.face_absent).toMatchObject({
      enabledForAlerts: false,
      visual: false,
      sound: false,
      cooldownMs: 120000,
    });
    expect(config.rules.head_orientation_changed).toMatchObject({
      enabledForAlerts: false,
      visual: false,
      sound: false,
      cooldownMs: 120000,
    });
  });

  it('clamps volume, visual duration and cooldown values', () => {
    const config = normalizeAlertsConfig({
      volume: 5,
      visualAlertDurationMs: 500,
      audioEnabledByPreference: true,
      rules: {
        phone_detected: { cooldownMs: 1, enabledForAlerts: true, visual: true, sound: true },
        eyes_closed_prolonged: { cooldownMs: 9_999_999, visual: false },
      },
    });
    expect(config.volume).toBe(1);
    expect(config.visualAlertDurationMs).toBe(2000);
    expect(config.audioEnabledByPreference).toBe(true);
    expect(config.rules.phone_detected.cooldownMs).toBe(15000);
    expect(config.rules.eyes_closed_prolonged.cooldownMs).toBe(600000);
    expect(config.rules.eyes_closed_prolonged.visual).toBe(false);
    // Omitted fields keep defaults.
    expect(config.rules.eyes_closed_prolonged.sound).toBe(true);
    expect(config.rules.eyes_closed_prolonged.enabledForAlerts).toBe(true);
    expect(config.rules.face_absent).toEqual(DEFAULT_ALERTS_CONFIG.rules.face_absent);

    expect(normalizeAlertsConfig({ volume: -2 }).volume).toBe(0);
    expect(normalizeAlertsConfig({ visualAlertDurationMs: 99_999 }).visualAlertDurationMs).toBe(
      30000,
    );
  });

  it('does not let callers change eventType via rule input or disable the occurrence guard', () => {
    const input = {
      rules: { phone_detected: { eventType: 'face_absent' } },
      treatNewOccurrenceAfterClearOnly: true,
    } as unknown as AlertsConfigInput;
    const config = normalizeAlertsConfig(input);
    expect(config.rules.phone_detected.eventType).toBe('phone_detected');
    expect(config.treatNewOccurrenceAfterClearOnly).toBe(true);
    expect(config.configVersion).toBe('alerts-config-v1');
  });
});

describe('AppSettings and session config snapshot', () => {
  it('creates complete defaults with sound disabled and retention null', () => {
    const settings = createDefaultAppSettings();
    expect(settings.camera.preferredDeviceId).toBeNull();
    expect(settings.sampler.sampleMaxDimension).toBe(640);
    expect(settings.focusScore.weights).toEqual({ phone: 60, eyes: 40 });
    expect(settings.alerts.audioEnabledByPreference).toBe(false);
    expect(settings.privacy.retentionDays).toBeNull();
    expect(settings.vision.headOrientation.enabled).toBe(false);
  });

  it('normalizes settings patches and clamps sampler/retention values', () => {
    const settings = normalizeAppSettings({
      camera: { preferredDeviceId: '  cam-1  ' },
      sampler: { sampleMaxDimension: 2000 },
      privacy: { retentionDays: 3 },
      vision: { prolongedClosureMs: 9999 },
      alerts: { audioEnabledByPreference: true, volume: 0.4 },
      updatedAt: 1234,
    });
    expect(settings.camera.preferredDeviceId).toBe('cam-1');
    expect(settings.sampler.sampleMaxDimension).toBe(1280);
    expect(settings.privacy.retentionDays).toBe(7);
    expect(settings.vision.prolongedClosureMs).toBe(5000);
    expect(settings.alerts.audioEnabledByPreference).toBe(true);
    expect(settings.alerts.volume).toBe(0.4);
    expect(settings.updatedAt).toBe(1234);

    expect(
      normalizeAppSettings({ privacy: { retentionDays: null } }).privacy.retentionDays,
    ).toBeNull();
    expect(
      normalizeAppSettings({ camera: { preferredDeviceId: '   ' } }).camera.preferredDeviceId,
    ).toBeNull();
  });

  it('takes an immutable per-session snapshot and derives sampler config from one source', () => {
    const settings = createDefaultAppSettings();
    settings.camera.preferredDeviceId = 'cam-1';
    const snapshot = createSessionConfigSnapshot(settings);
    expect(snapshot).toMatchObject({
      configVersion: 'config-v1',
      appVersion: '2.0.0',
      preferredCameraDeviceId: 'cam-1',
      sampleMaxDimension: 640,
    });
    expect(snapshot.sampler).toEqual({
      analysisIntervalMs: 250,
      sampleMaxDimension: 640,
      staleObservationThresholdMs: 1000,
      observationGapResetMs: 1000,
    });
    expect(toSamplerConfig(settings)).toEqual(snapshot.sampler);

    // Later settings changes must not mutate the session snapshot.
    settings.vision.prolongedClosureMs = 4000;
    settings.vision.analysisIntervalMs = 500;
    settings.alerts.audioEnabledByPreference = true;
    settings.focusScore.weights.phone = 80;
    expect(snapshot.temporal.prolongedClosureMs).toBe(1500);
    expect(snapshot.temporal.analysisIntervalMs).toBe(250);
    expect(snapshot.alerts.audioEnabledByPreference).toBe(false);
    expect(snapshot.focusScore.weights).toEqual({ phone: 60, eyes: 40 });
  });
});
