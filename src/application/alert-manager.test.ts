import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALERT_TONES,
  DEFAULT_ALERTS_CONFIG,
  type AlertsConfig,
  type AlertsConfigInput,
} from '../domain/alerts';
import type { EventRecord, EventType } from '../domain/events';
import type { AudioService, AlertToneOutcome } from './audio-service';
import { AlertManager } from './alert-manager';

class FakeAudioService implements AudioService {
  unlocked: boolean;
  nextOutcome: AlertToneOutcome | null = null;
  calls: Array<{ tone: unknown; volume: number }> = [];
  unlockCalls = 0;
  volume = 0.7;

  constructor(unlocked = false) {
    this.unlocked = unlocked;
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  async unlock(): Promise<boolean> {
    this.unlockCalls += 1;
    this.unlocked = true;
    return true;
  }

  async playAlertTone(tone: unknown, volume: number): Promise<AlertToneOutcome> {
    this.calls.push({ tone, volume });
    if (this.nextOutcome) return this.nextOutcome;
    return this.unlocked ? 'played' : 'failed_not_unlocked';
  }

  setVolume(volume: number): void {
    this.volume = volume;
  }
}

function makeEvent(
  type: EventType,
  id: string,
  confirmedAt: number,
  overrides: Partial<Pick<EventRecord, 'certainty' | 'sessionId' | 'lifecycle'>> = {},
): EventRecord {
  const base = {
    id,
    sessionId: overrides.sessionId ?? 'session-1',
    type,
    certainty: overrides.certainty ?? ('confirmed' as const),
    lifecycle: overrides.lifecycle ?? ('active' as const),
    startedAt: confirmedAt - 1500,
    confirmedAt,
    endedAt: null,
    durationMs: null,
    createdAt: confirmedAt,
    updatedAt: confirmedAt,
    configVersion: 'event-config-v1',
  };
  switch (type) {
    case 'phone_detected':
      return {
        ...base,
        type,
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
      };
    case 'eyes_closed_prolonged':
      return {
        ...base,
        type,
        details: {
          kind: 'eyes_closed_prolonged',
          closedSince: confirmedAt - 1500,
          observedDurationAtConfirmMs: 1500,
          observedDurationAtEndMs: null,
          peakEyeBlinkAvg: 0.7,
          minEarAvg: 0.05,
          meanEyeBlinkAvg: 0.68,
          sampleCount: 7,
          thresholds: {
            eyeBlinkClosedThreshold: 0.55,
            eyeClosureEarThreshold: 0.12,
            eyeSmoothingWindow: 3,
            prolongedClosureMs: 1500,
            eyeReleaseMs: 250,
          },
        },
      };
    case 'face_absent':
      return {
        ...base,
        type,
        details: {
          kind: 'face_absent',
          lastFaceSeenAt: confirmedAt - 1750,
          absentSamples: 7,
          confirmationThresholdMs: 1500,
          note: 'suspended_face_indicators',
        },
      };
    case 'head_orientation_changed':
      return {
        ...base,
        type,
        details: {
          kind: 'head_orientation_changed',
          indicatorOnly: true,
          poseAvailable: true,
          yawDeg: 35,
          reliable: true,
          note: 'optional_cautious_indicator',
        },
      };
  }
}

function alertsConfig(overrides: AlertsConfigInput = {}): AlertsConfig {
  return {
    ...DEFAULT_ALERTS_CONFIG,
    ...overrides,
    rules: {
      ...DEFAULT_ALERTS_CONFIG.rules,
      ...(overrides.rules ?? {}),
    },
  } as AlertsConfig;
}

function managerWith(audio: FakeAudioService, idStart = 0) {
  let seq = idStart;
  const manager = new AlertManager({
    audio,
    now: () => 1_000,
    idFactory: () => `id-${++seq}`,
  });
  return { manager, nextId: () => `id-${seq + 1}` };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('AlertManager — channels, defaults and delivery statuses', () => {
  it('issues one visual alert per confirmed event with sound preference off by default', async () => {
    const audio = new FakeAudioService(true);
    const { manager } = managerWith(audio);
    const listener = vi.fn();
    manager.subscribe(listener);
    manager.beginSession('session-1', DEFAULT_ALERTS_CONFIG);
    expect(listener).toHaveBeenCalledTimes(1);

    const phone = makeEvent('phone_detected', 'event-1', 1_000);
    const output = await manager.onEvents([phone], 1_000);

    expect(output.suppressed).toEqual([]);
    expect(output.records).toEqual([
      {
        id: 'id-1',
        sessionId: 'session-1',
        eventId: 'event-1',
        eventType: 'phone_detected',
        triggeredAt: 1_000,
        channels: { visual: 'shown', sound: 'not_configured' },
        cooldownMs: 60_000,
        configVersion: 'alerts-config-v1',
        createdAt: 1_000,
      },
    ]);
    expect(output.visualAlerts).toEqual([
      {
        id: 'id-2',
        alertId: 'id-1',
        sessionId: 'session-1',
        eventId: 'event-1',
        eventType: 'phone_detected',
        triggeredAt: 1_000,
        expiresAt: 7_000,
        sound: 'not_configured',
        dismissible: true,
      },
    ]);
    // Sound preference is OFF by default -> audio is never asked to play.
    expect(audio.calls).toEqual([]);
    const state = manager.getState();
    expect(state.sessionId).toBe('session-1');
    expect(state.activeVisualAlerts).toHaveLength(1);
    expect(state.counters).toMatchObject({
      confirmedEventsEvaluated: 1,
      alertsIssued: 1,
      visualShown: 1,
      soundPlayed: 0,
      soundFailedNotUnlocked: 0,
      soundFailedOther: 0,
    });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('attempts synthesized sound only when preference is on and records played', async () => {
    const audio = new FakeAudioService(true);
    const { manager } = managerWith(audio);
    manager.beginSession(
      'session-1',
      alertsConfig({ audioEnabledByPreference: true, volume: 0.55 }),
    );
    const phone = makeEvent('phone_detected', 'event-1', 1_000);
    const output = await manager.onEvents([phone], 1_000);

    expect(output.records[0]?.channels).toEqual({ visual: 'shown', sound: 'played' });
    expect(audio.calls).toHaveLength(1);
    expect(audio.calls[0]).toEqual({ tone: ALERT_TONES.phone_detected, volume: 0.55 });
    expect(manager.getState().counters).toMatchObject({
      soundPlayed: 1,
      soundFailedNotUnlocked: 0,
      visualShown: 1,
    });
  });

  it('keeps the visual alert and persists failed_not_unlocked / failed_other without throwing', async () => {
    const lockedAudio = new FakeAudioService(false);
    const { manager } = managerWith(lockedAudio);
    manager.beginSession('session-1', alertsConfig({ audioEnabledByPreference: true }));
    const eyes = makeEvent('eyes_closed_prolonged', 'event-1', 2_000);
    const locked = await manager.onEvents([eyes], 2_000);
    expect(locked.records[0]?.channels).toEqual({
      visual: 'shown',
      sound: 'failed_not_unlocked',
    });
    expect(locked.visualAlerts).toHaveLength(1);
    expect(manager.getState().counters).toMatchObject({
      soundFailedNotUnlocked: 1,
      visualShown: 1,
    });

    const failingAudio = new FakeAudioService(true);
    failingAudio.nextOutcome = 'failed_other';
    const { manager: manager2 } = managerWith(failingAudio);
    manager2.beginSession('session-1', alertsConfig({ audioEnabledByPreference: true }));
    const failed = await manager2.onEvents([makeEvent('phone_detected', 'event-9', 3_000)], 3_000);
    expect(failed.records[0]?.channels).toEqual({ visual: 'shown', sound: 'failed_other' });
    expect(failed.visualAlerts).toHaveLength(1);
    expect(manager2.getState().counters.soundFailedOther).toBe(1);
  });

  it('supports sound-only rules when visual is disabled', async () => {
    const audio = new FakeAudioService(true);
    const { manager } = managerWith(audio);
    manager.beginSession(
      'session-1',
      alertsConfig({
        audioEnabledByPreference: true,
        rules: {
          phone_detected: {
            eventType: 'phone_detected',
            enabledForAlerts: true,
            visual: false,
            sound: true,
            cooldownMs: 60_000,
          },
        },
      }),
    );
    const output = await manager.onEvents([makeEvent('phone_detected', 'event-1', 1_000)], 1_000);
    expect(output.records[0]?.channels).toEqual({ visual: 'not_configured', sound: 'played' });
    expect(output.visualAlerts).toEqual([]);
    expect(manager.getState().activeVisualAlerts).toEqual([]);
    expect(manager.getState().counters).toMatchObject({ visualShown: 0, soundPlayed: 1 });
  });

  it('issues nothing when a rule has no deliverable channel (no visual, or sound preference off)', async () => {
    const audio = new FakeAudioService(true);
    const { manager } = managerWith(audio);
    manager.beginSession(
      'session-1',
      alertsConfig({
        audioEnabledByPreference: false,
        rules: {
          phone_detected: {
            eventType: 'phone_detected',
            enabledForAlerts: true,
            visual: false,
            sound: true,
            cooldownMs: 60_000,
          },
        },
      }),
    );
    const output = await manager.onEvents([makeEvent('phone_detected', 'event-1', 1_000)], 1_000);
    expect(output.records).toEqual([]);
    expect(output.visualAlerts).toEqual([]);
    expect(output.suppressed).toEqual([
      { eventId: 'event-1', eventType: 'phone_detected', reason: 'no_channel_configured' },
    ]);
    expect(audio.calls).toEqual([]);
    expect(manager.getState().counters.noChannelConfigured).toBe(1);
  });
});

describe('AlertManager — eligibility, duplicates and cooldown', () => {
  it('ignores uncertain events completely (no alert record, visual, sound or cooldown side effect)', async () => {
    const audio = new FakeAudioService(true);
    const { manager } = managerWith(audio);
    manager.beginSession(
      'session-1',
      alertsConfig({ audioEnabledByPreference: true, volume: 0.7 }),
    );
    const uncertain = makeEvent('phone_detected', 'event-u', 1_000, { certainty: 'uncertain' });
    const output = await manager.onEvents([uncertain], 1_000);
    expect(output.records).toEqual([]);
    expect(output.visualAlerts).toEqual([]);
    expect(output.suppressed).toEqual([
      { eventId: 'event-u', eventType: 'phone_detected', reason: 'not_confirmed' },
    ]);
    expect(audio.calls).toEqual([]);
    expect(manager.getState().counters).toMatchObject({ ignoredUncertain: 1, alertsIssued: 0 });
    // Cooldown was not consumed: a real confirmed event at the same time still alerts.
    const confirmed = await manager.onEvents(
      [makeEvent('phone_detected', 'event-c', 1_000)],
      1_000,
    );
    expect(confirmed.records).toHaveLength(1);
  });

  it('does not alert for rules disabled by default (face_absent, head_orientation_changed)', async () => {
    const audio = new FakeAudioService(true);
    const { manager } = managerWith(audio);
    manager.beginSession('session-1', alertsConfig({ audioEnabledByPreference: true }));
    const output = await manager.onEvents(
      [
        makeEvent('face_absent', 'event-face', 1_000),
        makeEvent('head_orientation_changed', 'event-head', 1_000),
      ],
      1_000,
    );
    expect(output.records).toEqual([]);
    expect(output.visualAlerts).toEqual([]);
    expect(output.suppressed.map((entry) => entry.reason)).toEqual([
      'rule_disabled',
      'rule_disabled',
    ]);
    expect(audio.calls).toEqual([]);
    expect(manager.getState().counters.ignoredDisabledRule).toBe(2);
  });

  it('issues visual-only alerts when optional rules are explicitly enabled', async () => {
    const audio = new FakeAudioService(true);
    const { manager } = managerWith(audio);
    manager.beginSession(
      'session-1',
      alertsConfig({
        audioEnabledByPreference: true,
        rules: {
          face_absent: {
            eventType: 'face_absent',
            enabledForAlerts: true,
            visual: true,
            sound: false,
            cooldownMs: 120_000,
          },
        },
      }),
    );
    const output = await manager.onEvents([makeEvent('face_absent', 'event-face', 1_000)], 1_000);
    expect(output.records[0]).toMatchObject({
      eventType: 'face_absent',
      channels: { visual: 'shown', sound: 'not_configured' },
      cooldownMs: 120_000,
    });
    expect(output.visualAlerts[0]).toMatchObject({ eventType: 'face_absent' });
    expect(audio.calls).toEqual([]);
  });

  it('never issues a second alert for re-evaluation of the same event occurrence', async () => {
    const audio = new FakeAudioService(true);
    const { manager } = managerWith(audio);
    manager.beginSession('session-1', alertsConfig({ audioEnabledByPreference: true }));
    const phone = makeEvent('phone_detected', 'event-1', 1_000);
    expect((await manager.onEvents([phone], 1_000)).records).toHaveLength(1);
    // Same id later, even well after cooldown: duplicate suppression, no new record/visual/sound.
    const duplicate = await manager.onEvents([phone], 120_000);
    expect(duplicate.records).toEqual([]);
    expect(duplicate.visualAlerts).toEqual([]);
    expect(duplicate.suppressed).toEqual([
      { eventId: 'event-1', eventType: 'phone_detected', reason: 'suppressed_duplicate' },
    ]);
    expect(audio.calls).toHaveLength(1);
    expect(manager.getState().counters).toMatchObject({
      alertsIssued: 1,
      suppressedDuplicate: 1,
    });
  });

  it('suppresses a new occurrence of the same type within cooldown, independent per event type', async () => {
    const audio = new FakeAudioService(true);
    const { manager } = managerWith(audio);
    manager.beginSession('session-1', alertsConfig({ audioEnabledByPreference: true }));

    const first = await manager.onEvents([makeEvent('phone_detected', 'p1', 1_000)], 1_000);
    expect(first.records).toHaveLength(1);
    // 30 s later: new phone occurrence still inside the 60 s cooldown -> suppressed.
    const suppressed = await manager.onEvents([makeEvent('phone_detected', 'p2', 31_000)], 31_000);
    expect(suppressed.records).toEqual([]);
    expect(suppressed.visualAlerts).toEqual([]);
    expect(suppressed.suppressed).toEqual([
      { eventId: 'p2', eventType: 'phone_detected', reason: 'suppressed_cooldown' },
    ]);
    expect(audio.calls).toHaveLength(1);
    // Eyes cooldown is tracked separately: same time still alerts.
    const eyes = await manager.onEvents([makeEvent('eyes_closed_prolonged', 'e1', 31_000)], 31_000);
    expect(eyes.records).toHaveLength(1);
    expect(eyes.records[0]?.channels).toEqual({ visual: 'shown', sound: 'played' });
    expect(audio.calls).toHaveLength(2);
    // Exactly at 60 s after the first phone alert, a new phone occurrence alerts again.
    const afterCooldown = await manager.onEvents(
      [makeEvent('phone_detected', 'p3', 61_000)],
      61_000,
    );
    expect(afterCooldown.records).toHaveLength(1);
    expect(manager.getState().counters).toMatchObject({
      alertsIssued: 3,
      suppressedCooldown: 1,
      visualShown: 3,
      soundPlayed: 3,
    });
  });

  it('does not consume cooldown when the only attempted channel fails to be configured', async () => {
    const audio = new FakeAudioService(false);
    const { manager } = managerWith(audio);
    manager.beginSession(
      'session-1',
      alertsConfig({
        audioEnabledByPreference: false,
        rules: {
          phone_detected: {
            eventType: 'phone_detected',
            enabledForAlerts: true,
            visual: false,
            sound: true,
            cooldownMs: 60_000,
          },
        },
      }),
    );
    const noChannel = await manager.onEvents([makeEvent('phone_detected', 'p1', 1_000)], 1_000);
    expect(noChannel.records).toEqual([]);
    const enabledLater = await manager.onEvents([makeEvent('phone_detected', 'p2', 2_000)], 2_000);
    expect(enabledLater.records).toEqual([]);
    // lastAlertAt was never updated, so the attempt is suppressed as no-channel again, not cooldown.
    expect(enabledLater.suppressed[0]?.reason).toBe('no_channel_configured');
  });
});

describe('AlertManager — visual alert lifecycle and session boundaries', () => {
  it('auto-expires visual alerts after visualAlertDurationMs and notifies subscribers', async () => {
    const audio = new FakeAudioService(false);
    const { manager } = managerWith(audio);
    manager.beginSession('session-1', alertsConfig({ visualAlertDurationMs: 6_000 }));
    const listener = vi.fn();
    manager.subscribe(listener);
    await manager.onEvents([makeEvent('phone_detected', 'p1', 1_000)], 1_000);
    expect(manager.getState().activeVisualAlerts).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(1);
    const visualId = manager.getState().activeVisualAlerts[0]!.id;

    await vi.advanceTimersByTimeAsync(5_999);
    expect(manager.getState().activeVisualAlerts).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(manager.getState().activeVisualAlerts).toHaveLength(0);
    expect(listener).toHaveBeenCalledTimes(2);
    // Expiring twice is harmless.
    manager.dismissAlert(visualId);
    expect(manager.getState().activeVisualAlerts).toEqual([]);
  });

  it('dismisses a visual alert by id while keeping counters and cooldown history', async () => {
    const audio = new FakeAudioService(true);
    const { manager } = managerWith(audio);
    manager.beginSession('session-1', alertsConfig({ audioEnabledByPreference: true }));
    await manager.onEvents([makeEvent('phone_detected', 'p1', 1_000)], 1_000);
    const visualId = manager.getState().activeVisualAlerts[0]!.id;
    manager.dismissAlert(visualId);
    expect(manager.getState().activeVisualAlerts).toEqual([]);
    expect(manager.getState().counters.alertsIssued).toBe(1);
    // Cooldown persists after dismissal.
    const second = await manager.onEvents([makeEvent('phone_detected', 'p2', 2_000)], 2_000);
    expect(second.suppressed[0]?.reason).toBe('suppressed_cooldown');
    manager.dismissAlert('unknown-id');
  });

  it('clearVisualAlerts keeps cooldown/dedupe state and endSession resets session context', async () => {
    const audio = new FakeAudioService(false);
    const { manager } = managerWith(audio);
    manager.beginSession('session-1', alertsConfig());
    await manager.onEvents([makeEvent('phone_detected', 'p1', 1_000)], 1_000);
    expect(manager.getState().activeVisualAlerts).toHaveLength(1);

    manager.clearVisualAlerts();
    expect(manager.getState().activeVisualAlerts).toEqual([]);
    const withinCooldown = await manager.onEvents(
      [makeEvent('phone_detected', 'p2', 2_000)],
      2_000,
    );
    expect(withinCooldown.suppressed[0]?.reason).toBe('suppressed_cooldown');
    expect(manager.getState().counters.alertsIssued).toBe(1);

    manager.endSession();
    expect(manager.getState()).toMatchObject({ sessionId: null, activeVisualAlerts: [] });
    const afterEnd = await manager.onEvents([makeEvent('phone_detected', 'p3', 3_000)], 3_000);
    expect(afterEnd.records).toEqual([]);

    // Starting a new session resets duplicates, cooldowns, visuals and counters.
    manager.beginSession('session-2', alertsConfig());
    await manager.onEvents([makeEvent('phone_detected', 'p1', 1_000)], 1_000);
    expect(manager.getState().counters.alertsIssued).toBe(1);
    expect(manager.getState().activeVisualAlerts).toHaveLength(1);
  });

  it('clears pending expiry timers when a session ends or a new one begins', async () => {
    const audio = new FakeAudioService(false);
    const { manager } = managerWith(audio);
    manager.beginSession('session-1', alertsConfig());
    await manager.onEvents([makeEvent('phone_detected', 'p1', 1_000)], 1_000);
    manager.endSession();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(manager.getState().activeVisualAlerts).toEqual([]);

    manager.beginSession('session-2', alertsConfig());
    await manager.onEvents([makeEvent('phone_detected', 'p2', 1_000)], 1_000);
    manager.beginSession('session-3', alertsConfig());
    expect(manager.getState().activeVisualAlerts).toEqual([]);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(manager.getState().activeVisualAlerts).toEqual([]);
  });

  it('ignores events when no session has begun', async () => {
    const audio = new FakeAudioService(true);
    const { manager } = managerWith(audio);
    const output = await manager.onEvents([makeEvent('phone_detected', 'p1', 1_000)], 1_000);
    expect(output).toEqual({ records: [], visualAlerts: [], suppressed: [] });
    expect(manager.getState()).toMatchObject({ sessionId: null, activeVisualAlerts: [] });
    expect(manager.getState().counters.alertsIssued).toBe(0);
  });
});
