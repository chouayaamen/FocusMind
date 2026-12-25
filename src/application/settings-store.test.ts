import { describe, expect, it, vi } from 'vitest';
import { InMemorySettingsStore, mergeAppSettings } from './settings-store';
import { createDefaultAppSettings, normalizeAppSettings } from '../domain/settings';

describe('InMemorySettingsStore', () => {
  it('starts with normalized defaults and timestamps them', () => {
    const store = new InMemorySettingsStore({ now: () => 1_000 });
    const settings = store.getSettings();
    expect(settings).toMatchObject({
      camera: { preferredDeviceId: null },
      sampler: { sampleMaxDimension: 640 },
      focusScore: { formulaVersion: 'focus-score-v1', weights: { phone: 60, eyes: 40 } },
      alerts: { audioEnabledByPreference: false, volume: 0.7 },
      privacy: { retentionDays: null },
      updatedAt: 1_000,
    });
    expect(settings.vision.headOrientation.enabled).toBe(false);
  });

  it('merges nested patches, validates/clamps, timestamps and notifies subscribers', () => {
    let wall = 1_000;
    const store = new InMemorySettingsStore({ now: () => wall });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    wall = 2_000;
    const updated = store.updateSettings({
      camera: { preferredDeviceId: ' cam-2 ' },
      vision: {
        prolongedClosureMs: 2000,
        headOrientation: { enabled: true, yawThresholdDeg: 40 },
      },
      sampler: { sampleMaxDimension: 9999 },
      focusScore: { weights: { phone: 70, eyes: 70 }, minScorableActiveMs: 10_000 },
      alerts: {
        audioEnabledByPreference: true,
        volume: 2,
        rules: {
          face_absent: { enabledForAlerts: true, visual: true, sound: false, cooldownMs: 1 },
        },
      },
      privacy: { retentionDays: 30 },
    });

    expect(updated).toMatchObject({
      camera: { preferredDeviceId: 'cam-2' },
      vision: {
        prolongedClosureMs: 2000,
        // Unspecified fields retained from defaults.
        faceAbsentConfirmMs: 1500,
        eyeBlinkClosedThreshold: 0.55,
        headOrientation: {
          enabled: true,
          yawThresholdDeg: 40,
          pitchThresholdDeg: 25,
          minDurationMs: 1500,
        },
      },
      sampler: { sampleMaxDimension: 1280 },
      focusScore: {
        weights: { phone: 50, eyes: 50 },
        minScorableActiveMs: 10_000,
        minFaceObservedMs: 10_000,
      },
      alerts: {
        audioEnabledByPreference: true,
        volume: 1,
        rules: {
          phone_detected: { enabledForAlerts: true, visual: true, sound: true, cooldownMs: 60_000 },
          eyes_closed_prolonged: {
            enabledForAlerts: true,
            visual: true,
            sound: true,
            cooldownMs: 60_000,
          },
          face_absent: {
            enabledForAlerts: true,
            visual: true,
            sound: false,
            cooldownMs: 15_000,
          },
          head_orientation_changed: {
            enabledForAlerts: false,
            visual: false,
            sound: false,
            cooldownMs: 120_000,
          },
        },
      },
      privacy: { retentionDays: 30 },
      updatedAt: 2_000,
    });
    expect(store.getSettings()).toBe(updated);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(updated);

    // A later partial patch keeps earlier values.
    wall = 3_000;
    const second = store.updateSettings({ vision: { prolongedClosureMs: 2500 } });
    expect(second.vision.prolongedClosureMs).toBe(2500);
    expect(second.camera.preferredDeviceId).toBe('cam-2');
    expect(second.alerts.audioEnabledByPreference).toBe(true);
    expect(second.updatedAt).toBe(3_000);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    store.updateSettings({ camera: { preferredDeviceId: null } });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('reset() restores defaults and notifies subscribers', () => {
    const store = new InMemorySettingsStore({ now: () => 500 });
    const listener = vi.fn();
    store.subscribe(listener);
    store.updateSettings({
      alerts: { audioEnabledByPreference: true },
      privacy: { retentionDays: 30 },
    });
    listener.mockClear();
    store.reset();
    expect(store.getSettings()).toMatchObject({
      alerts: { audioEnabledByPreference: false },
      privacy: { retentionDays: null },
      updatedAt: 500,
    });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('accepts initial seed settings, normalizing them', () => {
    const store = new InMemorySettingsStore({
      initial: { vision: { prolongedClosureMs: 9999 }, alerts: { audioEnabledByPreference: true } },
      now: () => 42,
    });
    expect(store.getSettings().vision.prolongedClosureMs).toBe(5000);
    expect(store.getSettings().alerts.audioEnabledByPreference).toBe(true);
    expect(store.getSettings().updatedAt).toBe(42);
  });
});

describe('mergeAppSettings', () => {
  it('returns a plain input compatible with normalizeAppSettings without mutating base', () => {
    const base = createDefaultAppSettings();
    const merged = mergeAppSettings(base, {
      focusScore: { weights: { phone: 70, eyes: 30 } },
      alerts: { rules: { phone_detected: { cooldownMs: 30_000 } } },
    });
    const normalized = normalizeAppSettings(merged);
    expect(normalized.focusScore.weights).toEqual({ phone: 70, eyes: 30 });
    expect(normalized.alerts.rules.phone_detected.cooldownMs).toBe(30_000);
    expect(normalized.alerts.rules.eyes_closed_prolonged.cooldownMs).toBe(60_000);
    expect(base.focusScore.weights).toEqual({ phone: 60, eyes: 40 });
    expect(base.alerts.rules.phone_detected.cooldownMs).toBe(60_000);
  });
});
