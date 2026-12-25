import type { VisionSessionClient } from '../application/session-manager';
import type { AudioService, AlertToneOutcome } from '../application/audio-service';
import type { CameraDeviceInfo, CameraService, CameraStatus } from '../domain/camera';
import type { AppError } from '../domain/errors';
import type {
  FrameObservation,
  ObservationMeta,
  SamplerConfig,
  VisionWorkerConfig,
  VisionWorkerInitInfo,
} from '../domain/vision';

export const FAKE_INIT_INFO: VisionWorkerInitInfo = {
  initMs: 120,
  faceInitMs: 80,
  phoneInitMs: 40,
  workerProtocol: 'classic',
};

export class FakeVisionClient implements VisionSessionClient {
  initCalls = 0;
  initConfigs: Array<VisionWorkerConfig | undefined> = [];
  startCalls: Array<{
    sessionId: string;
    generation: number;
    sampler: SamplerConfig | Partial<SamplerConfig>;
    video: HTMLVideoElement;
  }> = [];
  resumeCalls: number[] = [];
  pauseCalls = 0;
  stopCalls = 0;
  phase: 'new' | 'ready' | 'running' | 'paused' | 'stopped' = 'new';
  failInit: AppError | null = null;
  failStart: AppError | null = null;
  failResume: AppError | null = null;
  initGate: Promise<void> | null = null;
  startGate: Promise<void> | null = null;
  resumeGate: Promise<void> | null = null;

  private observationCb: ((observation: FrameObservation, meta: ObservationMeta) => void) | null =
    null;
  private errorCb: ((error: AppError) => void) | null = null;
  private autoFrames = 0;

  async init(config?: VisionWorkerConfig): Promise<VisionWorkerInitInfo> {
    this.initCalls += 1;
    this.initConfigs.push(config);
    if (this.initGate) await this.initGate;
    if (this.failInit) throw this.failInit;
    this.phase = 'ready';
    return { ...FAKE_INIT_INFO };
  }

  async start(
    sessionId: string,
    generation: number,
    sampler: SamplerConfig | Partial<SamplerConfig>,
    video: HTMLVideoElement,
  ): Promise<void> {
    this.startCalls.push({ sessionId, generation, sampler, video });
    if (this.startGate) await this.startGate;
    if (this.failStart) throw this.failStart;
    this.phase = 'running';
  }

  pause(): void {
    this.pauseCalls += 1;
    this.phase = 'paused';
  }

  async resume(generation: number): Promise<void> {
    this.resumeCalls.push(generation);
    if (this.resumeGate) await this.resumeGate;
    if (this.failResume) throw this.failResume;
    this.phase = 'running';
  }

  async stop(): Promise<void> {
    this.stopCalls += 1;
    this.phase = 'stopped';
  }

  onObservation(
    callback: (observation: FrameObservation, meta: ObservationMeta) => void,
  ): () => void {
    this.observationCb = callback;
    return () => {
      if (this.observationCb === callback) this.observationCb = null;
    };
  }

  onError(callback: (error: AppError) => void): () => void {
    this.errorCb = callback;
    return () => {
      if (this.errorCb === callback) this.errorCb = null;
    };
  }

  emitObservation(observation: FrameObservation, meta: Partial<ObservationMeta> = {}): void {
    this.autoFrames += 1;
    const fullMeta: ObservationMeta = {
      framesCaptured: this.autoFrames,
      framesSkippedBackpressure: 0,
      staleObservations: 0,
      workerErrors: 0,
      lastRoundTripMs: 70,
      lastFaceInferenceMs: 16,
      lastPhoneInferenceMs: 48,
      ...meta,
    };
    this.observationCb?.(observation, fullMeta);
  }

  emitError(error: AppError): void {
    this.errorCb?.(error);
  }

  hasListeners(): boolean {
    return this.observationCb !== null || this.errorCb !== null;
  }
}

export class FakeCameraService implements CameraService {
  status: CameraStatus = { phase: 'idle' };
  startCalls: Array<string | null | undefined> = [];
  stopCalls = 0;
  attachCalls: Array<{ video: HTMLVideoElement; stream: MediaStream }> = [];
  failStartError: AppError | null = null;
  readonly stream = { id: 'fake-media-stream' } as unknown as MediaStream;
  private readonly track = { id: 'fake-track' } as unknown as MediaStreamTrack;
  private readonly listeners = new Set<(status: CameraStatus) => void>();

  getStatus(): CameraStatus {
    return this.status;
  }

  isSupported(): boolean {
    return true;
  }

  async listDevices(): Promise<CameraDeviceInfo[]> {
    return [];
  }

  async start(deviceId?: string | null): Promise<CameraStatus & { phase: 'active' }> {
    this.startCalls.push(deviceId);
    if (this.failStartError) {
      const error = this.failStartError;
      this.setStatus({ phase: 'error', error });
      throw error;
    }
    const active: CameraStatus & { phase: 'active' } = {
      phase: 'active',
      stream: this.stream,
      track: this.track,
      deviceLabel: 'Caméra factice',
      settings: { width: 640, height: 480 },
    };
    this.setStatus(active);
    return active;
  }

  async stop(): Promise<void> {
    this.stopCalls += 1;
    this.setStatus({ phase: 'stopped' });
  }

  subscribe(listener: (status: CameraStatus) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async attachPreview(video: HTMLVideoElement, stream: MediaStream): Promise<void> {
    this.attachCalls.push({ video, stream });
    video.srcObject = stream;
  }

  /** Simulates an asynchronous camera error (e.g. track `ended`). */
  emitCameraError(error: AppError): void {
    this.setStatus({ phase: 'error', error });
  }

  private setStatus(next: CameraStatus): void {
    this.status = next;
    for (const listener of [...this.listeners]) listener(next);
  }
}

export class FakeAudioService implements AudioService {
  unlocked: boolean;
  unlockOutcome = true;
  nextOutcome: AlertToneOutcome | null = null;
  calls: Array<{ tone: unknown; volume: number }> = [];
  unlockCalls = 0;
  volume = 0.7;

  constructor(unlocked = true) {
    this.unlocked = unlocked;
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  async unlock(): Promise<boolean> {
    this.unlockCalls += 1;
    this.unlocked = this.unlockOutcome;
    return this.unlockOutcome;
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

export function fakeSamplingVideo(): HTMLVideoElement {
  return { srcObject: null } as unknown as HTMLVideoElement;
}
