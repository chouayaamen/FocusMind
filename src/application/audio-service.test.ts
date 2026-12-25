import { describe, expect, it, vi } from 'vitest';
import { ALERT_TONES } from '../domain/alerts';
import { WebAudioService } from './audio-service';

class FakeGainNode {
  gain = {
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
  connect = vi.fn();
}

class FakeOscillatorNode {
  type: OscillatorType = 'sine';
  frequency = { setValueAtTime: vi.fn() };
  connect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

class FakeAudioContext {
  state: AudioContextState = 'suspended';
  currentTime = 1;
  destination = {};
  oscillators: FakeOscillatorNode[] = [];
  gains: FakeGainNode[] = [];
  resume = vi.fn(async () => {
    this.state = 'running';
  });
  createGain = vi.fn(() => {
    const node = new FakeGainNode();
    this.gains.push(node);
    return node;
  });
  createOscillator = vi.fn(() => {
    const node = new FakeOscillatorNode();
    this.oscillators.push(node);
    return node;
  });
}

function asAudioContext(fake: FakeAudioContext): AudioContext {
  return fake as unknown as AudioContext;
}

describe('WebAudioService', () => {
  it('starts locked, unlocks only inside a successful user gesture, and reports unlock state', async () => {
    const fake = new FakeAudioContext();
    const service = new WebAudioService({ createAudioContext: () => asAudioContext(fake) });
    expect(service.isUnlocked()).toBe(false);
    expect(fake.oscillators).toHaveLength(0);
    expect(fake.createGain).not.toHaveBeenCalled();

    await expect(service.unlock()).resolves.toBe(true);
    expect(fake.resume).toHaveBeenCalledTimes(1);
    expect(service.isUnlocked()).toBe(true);
    // Silent zero-gain oscillator was scheduled inside the gesture to unlock playback.
    expect(fake.oscillators).toHaveLength(1);
    expect(fake.oscillators[0]?.start).toHaveBeenCalledTimes(1);
    expect(fake.oscillators[0]?.stop).toHaveBeenCalledTimes(1);
    expect(fake.gains[0]?.gain.setValueAtTime).toHaveBeenCalledWith(0, expect.any(Number));

    // Already running: no second context is created and unlock still succeeds.
    await expect(service.unlock()).resolves.toBe(true);
    expect(fake.oscillators).toHaveLength(2);
  });

  it('reports failure when no AudioContext implementation exists or creation/resume fails', async () => {
    const unavailable = new WebAudioService({ createAudioContext: () => null });
    await expect(unavailable.unlock()).resolves.toBe(false);
    expect(unavailable.isUnlocked()).toBe(false);

    const throwing = new WebAudioService({
      createAudioContext: () => {
        throw new Error('no audio device');
      },
    });
    await expect(throwing.unlock()).resolves.toBe(false);

    const stuck = new FakeAudioContext();
    stuck.state = 'suspended';
    stuck.resume = vi.fn(async () => {
      // Context remains suspended (e.g. blocked by autoplay policy).
    });
    const blocked = new WebAudioService({ createAudioContext: () => asAudioContext(stuck) });
    await expect(blocked.unlock()).resolves.toBe(false);
    expect(blocked.isUnlocked()).toBe(false);
  });

  it('does not attempt playback before unlock (failed_not_unlocked)', async () => {
    const fake = new FakeAudioContext();
    const service = new WebAudioService({ createAudioContext: () => asAudioContext(fake) });
    await expect(service.playAlertTone(ALERT_TONES.phone_detected, 0.7)).resolves.toBe(
      'failed_not_unlocked',
    );
    expect(fake.createOscillator).not.toHaveBeenCalled();
  });

  it('synthesizes the configured tone notes locally with a clamped gain', async () => {
    const fake = new FakeAudioContext();
    const service = new WebAudioService({ createAudioContext: () => asAudioContext(fake) });
    await service.unlock();
    fake.oscillators = [];
    fake.gains = [];

    await expect(service.playAlertTone(ALERT_TONES.phone_detected, 0.7)).resolves.toBe('played');
    // phone tone = two notes -> two oscillators + one master gain + two note gains.
    expect(fake.oscillators).toHaveLength(2);
    expect(fake.gains).toHaveLength(3);
    expect(fake.oscillators[0]?.type).toBe('triangle');
    expect(fake.oscillators[0]?.frequency.setValueAtTime).toHaveBeenCalledWith(880, 1.01);
    expect(fake.oscillators[1]?.frequency.setValueAtTime).toHaveBeenCalledWith(880, 1.21);
    // Master gain level = volume * 0.22.
    expect(fake.gains[0]?.gain.setValueAtTime).toHaveBeenCalledWith(0.7 * 0.22, 1.01);
    for (const oscillator of fake.oscillators) {
      expect(oscillator.start).toHaveBeenCalledTimes(1);
      expect(oscillator.stop).toHaveBeenCalledTimes(1);
    }

    await expect(service.playAlertTone(ALERT_TONES.eyes_closed_prolonged, 5)).resolves.toBe(
      'played',
    );
    // Volume input above 1 is clamped to 1 -> master gain 0.22.
    const masterGain = fake.gains[3];
    expect(masterGain?.gain.setValueAtTime).toHaveBeenCalledWith(0.22, 1.01);

    await expect(service.playAlertTone(ALERT_TONES.eyes_closed_prolonged, -2)).resolves.toBe(
      'played',
    );
    expect(fake.gains[6]?.gain.setValueAtTime).toHaveBeenCalledWith(0, 1.01);
  });

  it('returns failed_not_unlocked if the context is no longer running and failed_other on synthesis errors', async () => {
    const fake = new FakeAudioContext();
    const service = new WebAudioService({ createAudioContext: () => asAudioContext(fake) });
    await service.unlock();
    fake.state = 'suspended';
    expect(service.isUnlocked()).toBe(false);
    await expect(service.playAlertTone(ALERT_TONES.phone_detected, 0.7)).resolves.toBe(
      'failed_not_unlocked',
    );

    fake.state = 'running';
    fake.createOscillator.mockImplementationOnce(() => {
      throw new Error('node creation failed');
    });
    await expect(service.playAlertTone(ALERT_TONES.phone_detected, 0.7)).resolves.toBe(
      'failed_other',
    );
  });

  it('stores a clamped default volume without network or asset access', () => {
    const service = new WebAudioService({ createAudioContext: () => null });
    expect(service.getVolume()).toBe(0.7);
    service.setVolume(2);
    expect(service.getVolume()).toBe(1);
    service.setVolume(-1);
    expect(service.getVolume()).toBe(0);
    service.setVolume(Number.NaN);
    expect(service.getVolume()).toBe(0);
  });
});
