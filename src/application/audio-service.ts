import type { AlertTone } from '../domain/alerts';

export type AlertToneOutcome = 'played' | 'failed_not_unlocked' | 'failed_other';

export interface AudioService {
  isUnlocked(): boolean;
  /** Must be called directly from an explicit user gesture handler. */
  unlock(): Promise<boolean>;
  /** Synthesized local tone; no third-party audio assets. */
  playAlertTone(tone: AlertTone, volume: number): Promise<AlertToneOutcome>;
  setVolume(volume: number): void;
}

export interface WebAudioServiceOptions {
  /** Test seam; defaults to `new AudioContext()` / webkit prefix when available. */
  createAudioContext?: () => AudioContext | null;
  initialVolume?: number;
}

type AudioContextConstructor = new () => AudioContext;

function defaultCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const scope = window as unknown as {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  const Ctor = scope.AudioContext ?? scope.webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * Local Web Audio adapter (ADR-0012). Synthesizes short alert tones with oscillators and
 * gain envelopes; no sound files are bundled or fetched. Audio stays locked until `unlock()`
 * is called from a genuine user gesture, and playback failures never block visual alerts.
 */
export class WebAudioService implements AudioService {
  private readonly createAudioContext: () => AudioContext | null;
  private context: AudioContext | null = null;
  private unlocked = false;
  private volume: number;

  constructor(options: WebAudioServiceOptions = {}) {
    this.createAudioContext = options.createAudioContext ?? defaultCreateAudioContext;
    this.volume = clamp01(options.initialVolume ?? 0.7);
  }

  isUnlocked(): boolean {
    return this.unlocked && this.context !== null && this.context.state === 'running';
  }

  async unlock(): Promise<boolean> {
    try {
      if (!this.context) this.context = this.createAudioContext();
      const context = this.context;
      if (!context) {
        this.unlocked = false;
        return false;
      }
      if (context.state === 'suspended') {
        await context.resume();
      }
      if (context.state !== 'running') {
        this.unlocked = false;
        return false;
      }
      // Silent, zero-gain oscillator scheduled inside the gesture unlocks playback on
      // browsers that require a concrete source to have been started from user input.
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, now);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.01);
      this.unlocked = true;
      return true;
    } catch {
      this.unlocked = false;
      return false;
    }
  }

  async playAlertTone(tone: AlertTone, volume: number): Promise<AlertToneOutcome> {
    const context = this.context;
    if (!this.unlocked || !context || context.state !== 'running') {
      return 'failed_not_unlocked';
    }
    try {
      const level = clamp01(volume) * 0.22;
      const base = context.currentTime + 0.01;
      const master = context.createGain();
      master.gain.setValueAtTime(level, base);
      master.connect(context.destination);
      for (const note of tone.notes) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const start = base + note.startMs / 1000;
        const end = start + note.durationMs / 1000;
        const attack = Math.min(0.015, note.durationMs / 3000);
        oscillator.type = note.wave;
        oscillator.frequency.setValueAtTime(note.frequencyHz, start);
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(1, start + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        oscillator.connect(gain);
        gain.connect(master);
        oscillator.start(start);
        oscillator.stop(end + 0.02);
      }
      return 'played';
    } catch {
      return 'failed_other';
    }
  }

  setVolume(volume: number): void {
    this.volume = clamp01(volume);
  }

  /** Exposes the last configured default volume (alerts pass their config volume per call). */
  getVolume(): number {
    return this.volume;
  }
}
