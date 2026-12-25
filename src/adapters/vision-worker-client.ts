import { createAppError, type AppError, type AppErrorCode } from '../domain/errors';
import {
  DEFAULT_VISION_WORKER_CONFIG,
  VISION_PROTOCOL,
  VISION_WORKER_URL,
  WORKER_SHUTDOWN_TIMEOUT_MS,
  WORKER_STARTUP_TIMEOUT_MS,
  normalizeSamplerConfig,
  type FrameObservation,
  type MainToVisionWorker,
  type ObservationMeta,
  type SamplerConfig,
  type VisionWorkerConfig,
  type VisionWorkerInitInfo,
  type VisionWorkerObservationMeta,
  type VisionWorkerToMain,
  type WorkerIssueError,
} from '../domain/vision';
import { FrameSampler, type CaptureFrameFn, type FrameSamplerStats } from './frame-sampler';

export type ClientPhase =
  'idle' | 'initializing' | 'ready' | 'running' | 'paused' | 'stopping' | 'stopped' | 'crashed';

export type ObservationListener = (observation: FrameObservation, meta: ObservationMeta) => void;
export type ErrorListener = (error: AppError) => void;

export interface VisionWorkerClientOptions {
  createWorker?: () => Worker;
  captureFrame?: CaptureFrameFn;
  now?: () => number;
  startupTimeoutMs?: number;
  shutdownTimeoutMs?: number;
  workerUrl?: string;
}

const KNOWN_APP_ERROR_CODES: ReadonlySet<string> = new Set<AppErrorCode>([
  'VISION_WORKER_START_FAILED',
  'VISION_WORKER_TIMEOUT',
  'VISION_WORKER_CRASHED',
  'VISION_WORKER_NOT_READY',
  'VISION_WORKER_INVALID_STATE',
  'VISION_WORKER_START_CANCELLED',
  'VISION_WORKER_PROTOCOL_ERROR',
  'VISION_WORKER_SHUTDOWN_TIMEOUT',
  'VISION_MODEL_UNAVAILABLE',
  'VISION_MODEL_LOAD_FAILED',
  'VISION_MODEL_INVALID',
  'VISION_FRAME_FAILED',
  'VISION_INFERENCE_FAILED',
  'VISION_ASSET_NETWORK_BLOCKED',
  'NETWORK_BLOCKED',
]);

interface PendingInit {
  requestId: string;
  resolve: (info: VisionWorkerInitInfo) => void;
  reject: (error: AppError) => void;
  timer: ReturnType<typeof setTimeout>;
  settled: boolean;
}

interface PendingFrame {
  frameId: number;
  resolve: () => void;
}

interface PendingShutdown {
  requestId: string;
  finish: () => void;
}

function mapWorkerIssue(raw: unknown, fallback: AppErrorCode): AppError {
  const issue = (raw && typeof raw === 'object' ? raw : {}) as Partial<WorkerIssueError>;
  const code =
    typeof issue.code === 'string' && KNOWN_APP_ERROR_CODES.has(issue.code)
      ? (issue.code as AppErrorCode)
      : fallback;
  const message =
    typeof issue.message === 'string' && issue.message.trim().length > 0
      ? issue.message
      : 'Vision worker reported an error.';
  return createAppError(code, message, issue.recoverable === true, { causeName: 'WorkerIssue' });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

function isWorkerMessage(value: unknown): value is VisionWorkerToMain {
  return isRecord(value) && value.protocol === VISION_PROTOCOL && typeof value.type === 'string';
}

function closeBitmap(bitmap: ImageBitmap | null | undefined): void {
  try {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
  } catch {
    // ignore
  }
}

/**
 * Main-thread adapter for the classic vision worker (ARCHITECTURE §4.2, ADR-0003/0006).
 *
 * - Loads the worker as a **classic** worker (no `type: 'module'`), because MediaPipe 1.5.0
 *   cannot initialize inside an ES-module worker.
 * - Owns the frame sampler: at most one frame in flight, no queue; results for obsolete
 *   generations/sessions or older than `staleObservationThresholdMs` are discarded and counted.
 * - Never performs inference on the main thread and never retains image data.
 */
export class VisionWorkerClient {
  private readonly createWorkerFn: () => Worker;
  private readonly captureFrame?: CaptureFrameFn;
  private readonly now: () => number;
  private readonly startupTimeoutMs: number;
  private readonly shutdownTimeoutMs: number;

  private phase: ClientPhase = 'idle';
  private worker: Worker | null = null;
  private readonly observationListeners = new Set<ObservationListener>();
  private readonly errorListeners = new Set<ErrorListener>();

  private pendingInit: PendingInit | null = null;
  private pendingFrame: PendingFrame | null = null;
  private pendingShutdown: PendingShutdown | null = null;
  private stopPromise: Promise<void> | null = null;

  private sessionId = '';
  private generation = 0;
  private sampler: FrameSampler | null = null;
  private samplerConfig: SamplerConfig = normalizeSamplerConfig();
  private requestSeq = 0;
  private staleObservations = 0;
  private workerErrors = 0;

  private readonly onMessage = (event: MessageEvent): void => {
    this.handleMessage(event.data);
  };

  private readonly onWorkerError = (event: ErrorEvent): void => {
    const detail = typeof event.message === 'string' && event.message ? event.message : '';
    this.handleFatal(
      this.phase === 'initializing' || this.pendingInit
        ? createAppError(
            'VISION_WORKER_START_FAILED',
            detail || 'The vision worker failed to start.',
            true,
            { causeName: 'WorkerError' },
          )
        : createAppError('VISION_WORKER_CRASHED', detail || 'The vision worker crashed.', true, {
            causeName: 'WorkerError',
          }),
    );
  };

  private readonly onMessageError = (): void => {
    this.handleFatal(
      createAppError(
        'VISION_WORKER_PROTOCOL_ERROR',
        'The vision worker sent a message that could not be deserialized.',
        true,
        { causeName: 'MessageError' },
      ),
    );
  };

  constructor(options: VisionWorkerClientOptions = {}) {
    const workerUrl = options.workerUrl ?? VISION_WORKER_URL;
    // IMPORTANT: no options argument -> classic worker (MediaPipe requirement, ADR-0003).
    this.createWorkerFn = options.createWorker ?? (() => new Worker(workerUrl));
    this.captureFrame = options.captureFrame;
    this.now = options.now ?? (() => Date.now());
    this.startupTimeoutMs = options.startupTimeoutMs ?? WORKER_STARTUP_TIMEOUT_MS;
    this.shutdownTimeoutMs = options.shutdownTimeoutMs ?? WORKER_SHUTDOWN_TIMEOUT_MS;
  }

  getPhase(): ClientPhase {
    return this.phase;
  }

  onObservation(listener: ObservationListener): () => void {
    this.observationListeners.add(listener);
    return () => {
      this.observationListeners.delete(listener);
    };
  }

  onError(listener: ErrorListener): () => void {
    this.errorListeners.add(listener);
    return () => {
      this.errorListeners.delete(listener);
    };
  }

  async init(
    config: VisionWorkerConfig = DEFAULT_VISION_WORKER_CONFIG,
  ): Promise<VisionWorkerInitInfo> {
    if (this.phase !== 'idle' && this.phase !== 'stopped') {
      throw createAppError(
        'VISION_WORKER_INVALID_STATE',
        `Cannot initialize the vision worker from phase "${this.phase}".`,
        true,
      );
    }
    this.resetBookkeeping();
    this.phase = 'initializing';

    let worker: Worker;
    try {
      worker = this.createWorkerFn();
    } catch (cause) {
      this.phase = 'stopped';
      throw createAppError(
        'VISION_WORKER_START_FAILED',
        cause instanceof Error ? cause.message : 'The vision worker could not be created.',
        true,
        { causeName: 'WorkerConstructorError' },
      );
    }
    this.worker = worker;
    worker.addEventListener('message', this.onMessage as EventListener);
    worker.addEventListener('error', this.onWorkerError as EventListener);
    worker.addEventListener('messageerror', this.onMessageError as EventListener);

    const requestId = `init-${++this.requestSeq}`;
    return new Promise<VisionWorkerInitInfo>((resolve, reject) => {
      const timer = setTimeout(() => {
        const pending = this.pendingInit;
        if (!pending || pending.settled) return;
        this.rejectPendingInit(
          createAppError(
            'VISION_WORKER_TIMEOUT',
            `The vision worker did not become ready within ${this.startupTimeoutMs} ms.`,
            true,
          ),
        );
        this.cleanupWorker();
        this.phase = 'stopped';
      }, this.startupTimeoutMs);
      this.pendingInit = { requestId, resolve, reject, timer, settled: false };
      this.postToWorker({
        protocol: VISION_PROTOCOL,
        type: 'init',
        requestId,
        config: { ...config, faceConfidence: { ...config.faceConfidence } },
      });
    });
  }

  /** Starts sampling generation `generation` into the ready worker. */
  async start(
    sessionId: string,
    generation: number,
    samplerConfig: Partial<SamplerConfig>,
    video: HTMLVideoElement,
  ): Promise<void> {
    if (this.phase === 'running') {
      throw createAppError(
        'VISION_WORKER_INVALID_STATE',
        'Vision sampling is already running; pause or stop it first.',
        true,
      );
    }
    if (this.phase !== 'ready') {
      throw createAppError(
        'VISION_WORKER_NOT_READY',
        `The vision worker is not ready (phase "${this.phase}").`,
        true,
      );
    }
    this.sessionId = sessionId;
    this.generation = generation;
    this.samplerConfig = normalizeSamplerConfig(samplerConfig);
    this.sampler = new FrameSampler({
      video,
      config: this.samplerConfig,
      capture: this.captureFrame,
      now: this.now,
      // Generation/session are read at execution time so resume(generation) reuses the sampler safely.
      onFrame: (frame) => this.handleSampledFrame(frame),
    });
    this.phase = 'running';
    this.sampler.start();
  }

  /** Stops sampling immediately, invalidates in-flight results and keeps models resident. */
  pause(): void {
    if (this.phase !== 'running') return;
    this.phase = 'paused';
    this.generation += 1;
    this.sampler?.stop();
    this.resolvePendingFrame();
  }

  /** Resumes sampling with a new generation token; old in-flight results stay ignored. */
  async resume(generation: number): Promise<void> {
    if (this.phase !== 'paused' || !this.sampler) {
      throw createAppError(
        'VISION_WORKER_INVALID_STATE',
        `Cannot resume vision sampling from phase "${this.phase}".`,
        true,
      );
    }
    this.generation = generation;
    this.phase = 'running';
    this.sampler.start();
  }

  /** Halts sampling, asks the worker to close tasks and terminates it (bounded wait). */
  async stop(): Promise<void> {
    if (this.stopPromise) return this.stopPromise;
    if (!this.worker) {
      this.phase = 'stopped';
      return;
    }
    if (this.phase === 'crashed') {
      this.cleanupWorker();
      this.sampler = null;
      this.phase = 'stopped';
      return;
    }

    this.phase = 'stopping';
    this.generation += 1;
    this.sampler?.stop();
    this.resolvePendingFrame();
    if (this.pendingInit) {
      this.rejectPendingInit(
        createAppError(
          'VISION_WORKER_START_CANCELLED',
          'Worker initialization was cancelled.',
          true,
        ),
      );
    }

    const requestId = `shutdown-${++this.requestSeq}`;
    const stopPromise = new Promise<void>((resolveStop) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (this.pendingShutdown?.requestId === requestId) this.pendingShutdown = null;
        this.cleanupWorker();
        this.sampler = null;
        this.phase = 'stopped';
        this.stopPromise = null;
        resolveStop();
      };
      const timer = setTimeout(finish, this.shutdownTimeoutMs);
      this.pendingShutdown = { requestId, finish };
      const posted = this.postToWorker({
        protocol: VISION_PROTOCOL,
        type: 'shutdown',
        requestId,
      });
      if (!posted) finish();
    });
    this.stopPromise = stopPromise;
    return stopPromise;
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  private resetBookkeeping(): void {
    this.sessionId = '';
    this.generation = 0;
    this.sampler = null;
    this.pendingFrame = null;
    this.pendingShutdown = null;
    this.staleObservations = 0;
    this.workerErrors = 0;
  }

  private postToWorker(message: MainToVisionWorker, transfer?: Transferable[]): boolean {
    const worker = this.worker;
    if (!worker) return false;
    try {
      if (transfer && transfer.length > 0) worker.postMessage(message, transfer);
      else worker.postMessage(message);
      return true;
    } catch {
      return false;
    }
  }

  private handleSampledFrame(frame: {
    frameId: number;
    capturedAt: number;
    bitmap: ImageBitmap;
    width: number;
    height: number;
  }): Promise<void> {
    if (this.phase !== 'running' || !this.sessionId) {
      closeBitmap(frame.bitmap);
      return Promise.resolve();
    }
    const sessionId = this.sessionId;
    const generation = this.generation;
    return new Promise<void>((resolve) => {
      this.pendingFrame = { frameId: frame.frameId, resolve };
      const message: MainToVisionWorker = {
        protocol: VISION_PROTOCOL,
        type: 'frame',
        sessionId,
        generation,
        frameId: frame.frameId,
        capturedAt: frame.capturedAt,
        bitmap: frame.bitmap,
        width: frame.width,
        height: frame.height,
      };
      const posted = this.postToWorker(message, [frame.bitmap]);
      if (!posted) {
        this.resolvePendingFrame(frame.frameId);
        this.workerErrors += 1;
        closeBitmap(frame.bitmap);
        // Keep the sampler alive for the next interval instead of crashing the UI.
      }
    });
  }

  private resolvePendingFrame(frameId?: number): void {
    const pending = this.pendingFrame;
    if (!pending) return;
    if (frameId !== undefined && pending.frameId !== frameId) return;
    this.pendingFrame = null;
    pending.resolve();
  }

  private rejectPendingInit(error: AppError): void {
    const pending = this.pendingInit;
    if (!pending || pending.settled) return;
    pending.settled = true;
    clearTimeout(pending.timer);
    this.pendingInit = null;
    pending.reject(error);
  }

  private handleMessage(raw: unknown): void {
    if (!isWorkerMessage(raw)) return;
    const message = raw;

    if (message.type === 'ready') {
      const pending = this.pendingInit;
      if (!pending || pending.settled || message.requestId !== pending.requestId) return;
      pending.settled = true;
      clearTimeout(pending.timer);
      this.pendingInit = null;
      this.phase = 'ready';
      pending.resolve(message.info);
      return;
    }

    if (message.type === 'issue') {
      const appError = mapWorkerIssue(
        message.error,
        message.requestId ? 'VISION_WORKER_START_FAILED' : 'VISION_INFERENCE_FAILED',
      );
      if (message.requestId && this.pendingInit?.requestId === message.requestId) {
        this.rejectPendingInit(appError);
        this.cleanupWorker();
        this.phase = 'stopped';
        return;
      }
      if (message.frameId !== undefined && this.pendingFrame?.frameId === message.frameId) {
        this.resolvePendingFrame(message.frameId);
      }
      if (appError.recoverable) {
        this.workerErrors += 1;
        return;
      }
      this.handleFatal(appError);
      return;
    }

    if (message.type === 'observation') {
      this.handleObservation(message.observation, message.meta);
      return;
    }

    if (message.type === 'shutdown-complete') {
      if (this.pendingShutdown?.requestId === message.requestId) {
        this.pendingShutdown.finish();
      }
    }
  }

  private handleObservation(
    observation: FrameObservation,
    workerMeta: VisionWorkerObservationMeta,
  ): void {
    if (!isRecord(observation) || observation.protocol !== VISION_PROTOCOL) return;
    const matchesGeneration =
      this.phase === 'running' &&
      observation.sessionId === this.sessionId &&
      observation.generation === this.generation;

    this.resolvePendingFrame(workerMeta?.frameId ?? observation.frameId);

    if (!matchesGeneration) {
      this.staleObservations += 1;
      return;
    }
    if (Array.isArray(observation.issues) && observation.issues.length > 0) {
      this.workerErrors += observation.issues.length;
    }
    if (this.now() - observation.capturedAt > this.samplerConfig.staleObservationThresholdMs) {
      this.staleObservations += 1;
      return;
    }

    const meta = this.buildMeta(workerMeta, observation);
    for (const listener of [...this.observationListeners]) {
      try {
        listener(observation, meta);
      } catch {
        // A faulty UI listener must not break the worker message loop.
      }
    }
  }

  private buildMeta(
    workerMeta: VisionWorkerObservationMeta | undefined,
    observation: FrameObservation,
  ): ObservationMeta {
    const stats: FrameSamplerStats | null = this.sampler?.getStats() ?? null;
    return {
      framesCaptured: stats?.framesCaptured ?? 0,
      framesSkippedBackpressure: stats?.framesSkippedBackpressure ?? 0,
      staleObservations: this.staleObservations,
      workerErrors: this.workerErrors,
      lastRoundTripMs:
        workerMeta && typeof workerMeta.roundTripMs === 'number'
          ? workerMeta.roundTripMs
          : Math.max(0, this.now() - observation.capturedAt),
      lastFaceInferenceMs: workerMeta?.lastFaceInferenceMs ?? observation.face?.inferenceMs ?? null,
      lastPhoneInferenceMs:
        workerMeta?.lastPhoneInferenceMs ?? observation.phone?.inferenceMs ?? null,
    };
  }

  private handleFatal(error: AppError): void {
    if (this.phase === 'stopped' || this.phase === 'idle') return;
    const wasInitializing = this.phase === 'initializing' || Boolean(this.pendingInit);
    this.phase = 'crashed';
    this.generation += 1;
    this.sampler?.stop();
    this.resolvePendingFrame();
    this.sampler = null;
    if (this.pendingInit) {
      this.rejectPendingInit(error);
    }
    this.cleanupWorker();
    if (!wasInitializing) {
      this.workerErrors += 1;
      for (const listener of [...this.errorListeners]) {
        try {
          listener(error);
        } catch {
          // ignore listener failures
        }
      }
    } else {
      this.phase = 'stopped';
    }
  }

  private cleanupWorker(): void {
    const worker = this.worker;
    this.worker = null;
    if (!worker) return;
    worker.removeEventListener('message', this.onMessage as EventListener);
    worker.removeEventListener('error', this.onWorkerError as EventListener);
    worker.removeEventListener('messageerror', this.onMessageError as EventListener);
    try {
      worker.terminate();
    } catch {
      // ignore
    }
  }
}
