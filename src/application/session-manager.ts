import { VisionWorkerClient } from '../adapters/vision-worker-client';
import type { CameraService } from '../domain/camera';
import { createAppError, toAppError, type AppError } from '../domain/errors';
import { EVENT_CONFIG_VERSION, type EventRecord } from '../domain/events';
import { CameraOverlayTracker, type CameraOverlayState } from '../domain/camera-overlay';
import { FocusEngine, type FocusEngineOutput } from '../domain/focus-engine';
import {
  DEFAULT_VISION_WORKER_CONFIG,
  type FrameObservation,
  type ObservationMeta,
  type SamplerConfig,
  type TimestampMs,
  type VisionWorkerConfig,
  type VisionWorkerInitInfo,
} from '../domain/vision';
import {
  normalizeSessionDraft,
  SessionStateMachine,
  type SessionDraft,
  type SessionDraftInput,
  type SessionEndReason,
  type SessionPausedReason,
  type SessionState,
} from '../domain/session';
import { computeSessionMetrics, type SessionMetrics } from '../domain/session-metrics';
import {
  createSessionConfigSnapshot,
  type AppSettings,
  type SessionConfigSnapshot,
  type TemporalConfig,
} from '../domain/settings';
import type { AlertManager } from './alert-manager';
import type { AlertRecord } from '../domain/alerts';
import type { SessionLock } from './session-lock';
import {
  toSubjectKey,
  type PersistedSessionState,
  type PersistenceRepository,
  type SessionErrorSnapshot,
  type SessionRecord,
} from '../domain/persistence';
import { APP_VERSION } from '../domain/version';

/** Subset of VisionWorkerClient used by SessionManager (fakeable in tests). */
export interface VisionSessionClient {
  init(config?: VisionWorkerConfig): Promise<VisionWorkerInitInfo>;
  start(
    sessionId: string,
    generation: number,
    samplerConfig: SamplerConfig | Partial<SamplerConfig>,
    video: HTMLVideoElement,
  ): Promise<void>;
  pause(): void;
  resume(generation: number): Promise<void>;
  stop(): Promise<void>;
  onObservation(
    callback: (observation: FrameObservation, meta: ObservationMeta) => void,
  ): () => void;
  onError(callback: (error: AppError) => void): () => void;
}

export interface CompletedSessionSummary {
  sessionId: string;
  draft: SessionDraft;
  startedAt: TimestampMs | null;
  endedAt: TimestampMs;
  endReason: SessionEndReason;
  activeMs: number;
  pausedMs: number;
  events: readonly EventRecord[];
  alerts: readonly AlertRecord[];
  metrics: SessionMetrics;
  configSnapshot: SessionConfigSnapshot;
  /** True only when the final completed record was persisted successfully. */
  persisted: boolean;
  storageError: AppError | null;
}

export interface SessionSnapshot {
  state: SessionState;
  sessionId: string | null;
  draft: SessionDraft | null;
  configSnapshot: SessionConfigSnapshot | null;
  startedAt: TimestampMs | null;
  /** Active time accumulated so far (projected live while active). */
  activeMs: number;
  pausedMs: number;
  pausedReason: SessionPausedReason | null;
  /** True only in `active` state when camera, worker and sampler are all running. */
  monitoring: boolean;
  error: AppError | null;
  events: readonly EventRecord[];
  alerts: readonly AlertRecord[];
  metrics: SessionMetrics | null;
  /**
   * Ephemeral live camera overlay data (eye contours + smoothed eye state + phone box) while
   * a session is actively monitoring; null in every other state. Never persisted/exported.
   */
  cameraOverlay: CameraOverlayState | null;
  /** Final summary; present only when state === 'completed'. */
  lastSummary: CompletedSessionSummary | null;
  /** True when the latest intended local persistence write succeeded. */
  persisted: boolean;
  /** Last persistence error (storage degraded); in-memory session continues. */
  storageError: AppError | null;
  /** Wall time of the last successful checkpoint write. */
  lastCheckpointAt: TimestampMs | null;
}

export interface SessionManagerOptions {
  camera: CameraService;
  alertManager: AlertManager;
  /** Reads the current settings; snapshotted immutably at session start. */
  getSettings: () => AppSettings;
  createVisionClient?: (options: { startupTimeoutMs: number }) => VisionSessionClient;
  now?: () => TimestampMs;
  monotonicNow?: () => number;
  idFactory?: () => string;
  /** Optional local persistence; when omitted everything stays in memory (unit tests/legacy). */
  repository?: PersistenceRepository;
  /** Single-active-session cross-tab lock acquired before `starting`. */
  lock?: SessionLock;
  /** Waits for repository/settings initialization before starting (resolves even if degraded). */
  waitForPersistenceInit?: () => Promise<void>;
  /** Called after a completed record finalizes on disk (e.g. retention pruning + UI refresh). */
  onSessionFinalized?: (session: SessionRecord) => void | Promise<void>;
  /** Checkpoint cadence while active (default 5000 ms). */
  checkpointIntervalMs?: number;
}

type LaunchMode = 'start' | 'resume' | 'retry';

type SessionListener = (snapshot: SessionSnapshot) => void;

function defaultMonotonicNow(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function defaultIdFactory(): string {
  return globalThis.crypto.randomUUID();
}

function buildWorkerConfig(temporal: TemporalConfig): VisionWorkerConfig {
  return {
    ...DEFAULT_VISION_WORKER_CONFIG,
    faceConfidence: {
      detection: temporal.faceDetectionConfidence,
      presence: temporal.facePresenceConfidence,
      tracking: temporal.faceTrackingConfidence,
    },
    phoneScoreThreshold: temporal.phoneScoreThreshold,
  };
}

function nonNegativeInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
}

function closeRecoveredEvent(event: EventRecord, boundary: TimestampMs): EventRecord {
  if (event.lifecycle === 'ended' && event.endedAt !== null && event.durationMs !== null) {
    return event;
  }
  const endedAt = Math.max(event.startedAt, boundary);
  return {
    ...event,
    lifecycle: 'ended',
    endedAt,
    durationMs: Math.max(0, endedAt - event.startedAt),
    updatedAt: endedAt,
  } as EventRecord;
}

/**
 * Phase 6 SessionManager: deterministic session state machine + orchestration of
 * CameraService, VisionWorkerClient, FocusEngine, Focus Score metrics and AlertManager.
 *
 * - No persistence in Phase 6 (summary lives in memory); Phase 7 wires PersistenceRepository.
 * - Active time uses a monotonic clock; wall timestamps are used for event/alert records.
 * - Pause/user/hidden-tab/camera-stop releases the camera and stops sampling, closes active
 *   events at the boundary, keeps the worker resident (paused) for resume, and never counts
 *   paused/starting/stopping/error time as active.
 * - Errors close events, release camera/worker and enter `error`; `retryFromError` resumes
 *   the same session accumulators with fresh temporal windows, `discardError` returns to idle.
 */
export class SessionManager {
  private readonly camera: CameraService;
  private readonly alertManager: AlertManager;
  private readonly getSettings: () => AppSettings;
  private readonly createVisionClient: (options: {
    startupTimeoutMs: number;
  }) => VisionSessionClient;
  private readonly now: () => TimestampMs;
  private readonly monotonicNow: () => number;
  private readonly idFactory: () => string;
  private readonly repository?: PersistenceRepository;
  private readonly lock: SessionLock | null;
  private readonly waitForPersistenceInit?: () => Promise<void>;
  private readonly onSessionFinalized?: (session: SessionRecord) => void | Promise<void>;
  private readonly checkpointIntervalMs: number;

  private readonly machine = new SessionStateMachine();
  private readonly listeners = new Set<SessionListener>();
  private snapshotState: SessionSnapshot;

  private sessionId: string | null = null;
  private draft: SessionDraft | null = null;
  private configSnapshot: SessionConfigSnapshot | null = null;
  private engine: FocusEngine | null = null;
  private events = new Map<string, EventRecord>();
  private alerts: AlertRecord[] = [];
  private lastSummary: CompletedSessionSummary | null = null;

  private startedAt: TimestampMs | null = null;
  private activeAccumulatedMs = 0;
  private activeSegmentStartMono: number | null = null;
  private pausedAccumulatedMs = 0;
  private pausedSegmentStartMono: number | null = null;
  private pausedReason: SessionPausedReason | null = null;
  private monitoringFlag = false;
  private error: AppError | null = null;
  private overlayTracker: CameraOverlayTracker | null = null;
  private overlayState: CameraOverlayState | null = null;

  private clientRef: VisionSessionClient | null = null;
  private unsubscribeObservation: (() => void) | null = null;
  private unsubscribeClientError: (() => void) | null = null;
  private unsubscribeCamera: (() => void) | null = null;
  private generationCounter = 0;
  private samplingVideo: HTMLVideoElement | null = null;

  private framesCaptured = 0;
  private framesSkippedBackpressure = 0;
  private staleObservations = 0;
  private workerErrors = 0;
  private counterBase = {
    framesCaptured: 0,
    framesSkippedBackpressure: 0,
    staleObservations: 0,
    workerErrors: 0,
  };

  private opToken = 0;
  private cancelRequested = false;
  private pendingAlertTasks = new Set<Promise<void>>();
  private sessionCreatedAt: TimestampMs | null = null;
  private persisted = false;
  private storageError: AppError | null = null;
  private lastCheckpointAt: TimestampMs | null = null;
  private persistQueue: Promise<void> = Promise.resolve();
  private checkpointTimer: ReturnType<typeof setInterval> | null = null;
  private startPending = false;
  private recoveryPromise: Promise<SessionRecord[]> | null = null;
  private pendingPersistWrites = 0;

  constructor(options: SessionManagerOptions) {
    this.camera = options.camera;
    this.alertManager = options.alertManager;
    this.getSettings = options.getSettings;
    this.createVisionClient =
      options.createVisionClient ??
      ((clientOptions) =>
        new VisionWorkerClient({ startupTimeoutMs: clientOptions.startupTimeoutMs }));
    this.now = options.now ?? (() => Date.now());
    this.monotonicNow = options.monotonicNow ?? defaultMonotonicNow;
    this.idFactory = options.idFactory ?? defaultIdFactory;
    this.repository = options.repository;
    this.lock = options.lock ?? null;
    this.waitForPersistenceInit = options.waitForPersistenceInit;
    this.onSessionFinalized = options.onSessionFinalized;
    this.checkpointIntervalMs = Math.max(50, options.checkpointIntervalMs ?? 5_000);

    this.attachRuntime();
    this.snapshotState = this.buildSnapshot();
  }

  /** (Re)subscribes to camera error notifications; called on construction and provider mount. */
  attachRuntime(): void {
    if (this.unsubscribeCamera) return;
    this.unsubscribeCamera = this.camera.subscribe((status) => {
      if (status.phase === 'error' && this.machine.getState() === 'active') {
        this.failSession(status.error);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  getSnapshot(): SessionSnapshot {
    return this.snapshotState;
  }

  subscribe(listener: SessionListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getAlertManager(): AlertManager {
    return this.alertManager;
  }

  /** Preview element used for frame sampling; must remain mounted across pause/resume. */
  setSamplingVideo(video: HTMLVideoElement | null): void {
    this.samplingVideo = video;
  }

  /** Active time so far (projected from the monotonic clock while active). */
  getElapsedActiveMs(): number {
    if (this.activeSegmentStartMono === null) return this.activeAccumulatedMs;
    return (
      this.activeAccumulatedMs + Math.max(0, this.monotonicNow() - this.activeSegmentStartMono)
    );
  }

  /** Paused time so far (projected while paused). */
  getElapsedPausedMs(): number {
    if (this.pausedSegmentStartMono === null) return this.pausedAccumulatedMs;
    return (
      this.pausedAccumulatedMs + Math.max(0, this.monotonicNow() - this.pausedSegmentStartMono)
    );
  }

  setDraft(input: SessionDraftInput): void {
    const state = this.machine.getState();
    if (state !== 'idle' && state !== 'completed') {
      throw createAppError(
        'SESSION_INVALID_TRANSITION',
        `Cannot edit the draft in state "${state}".`,
        true,
      );
    }
    this.draft = normalizeSessionDraft(input);
    this.emit();
  }

  async start(draftInput?: SessionDraftInput): Promise<void> {
    const state = this.machine.getState();
    if (state === 'starting' || state === 'active' || state === 'paused' || state === 'stopping') {
      throw createAppError(
        'SESSION_ALREADY_ACTIVE',
        'A study session is already in progress.',
        true,
      );
    }
    if (state !== 'idle' && state !== 'completed') {
      throw createAppError(
        'SESSION_INVALID_TRANSITION',
        `Cannot start a session from state "${state}".`,
        true,
      );
    }
    const draft = draftInput ? normalizeSessionDraft(draftInput) : this.draft;
    if (!draft) {
      throw createAppError('SESSION_INVALID_DRAFT', 'Session subject is required.', true);
    }
    if (this.startPending) {
      throw createAppError(
        'SESSION_ALREADY_ACTIVE',
        'A study session start is already in progress.',
        true,
      );
    }
    this.startPending = true;
    let lockAcquired = false;
    try {
      if (this.waitForPersistenceInit) {
        try {
          await this.waitForPersistenceInit();
        } catch {
          // Initialization failures are surfaced through persistence status; keep the session usable.
        }
      }
      const afterWait = this.machine.getState();
      if (
        afterWait === 'starting' ||
        afterWait === 'active' ||
        afterWait === 'paused' ||
        afterWait === 'stopping'
      ) {
        throw createAppError(
          'SESSION_ALREADY_ACTIVE',
          'A study session is already in progress.',
          true,
        );
      }
      if (afterWait !== 'idle' && afterWait !== 'completed') {
        throw createAppError(
          'SESSION_INVALID_TRANSITION',
          `Cannot start a session from state "${afterWait}".`,
          true,
        );
      }
      if (this.lock) {
        const acquired = await this.lock.acquire();
        if (!acquired) {
          throw createAppError(
            'SESSION_LOCKED_BY_OTHER_TAB',
            'A study session is already active in another tab.',
            true,
          );
        }
        lockAcquired = true;
      }
      const currentState = this.machine.getState();
      if (
        currentState === 'starting' ||
        currentState === 'active' ||
        currentState === 'paused' ||
        currentState === 'stopping'
      ) {
        throw createAppError(
          'SESSION_ALREADY_ACTIVE',
          'A study session is already in progress.',
          true,
        );
      }
      if (currentState !== 'idle' && currentState !== 'completed') {
        throw createAppError(
          'SESSION_INVALID_TRANSITION',
          `Cannot start a session from state "${currentState}".`,
          true,
        );
      }

      const settings = this.getSettings();
      const snapshot = createSessionConfigSnapshot(settings);
      const createdAt = this.now();

      this.cancelRequested = false;
      this.opToken += 1;
      this.sessionId = this.idFactory();
      this.draft = { ...draft };
      this.configSnapshot = snapshot;
      this.startedAt = null;
      this.activeAccumulatedMs = 0;
      this.activeSegmentStartMono = null;
      this.pausedAccumulatedMs = 0;
      this.pausedSegmentStartMono = null;
      this.pausedReason = null;
      this.monitoringFlag = false;
      this.error = null;
      this.events = new Map();
      this.alerts = [];
      this.lastSummary = null;
      this.sessionCreatedAt = createdAt;
      this.persisted = false;
      this.storageError = null;
      this.lastCheckpointAt = null;
      this.framesCaptured = 0;
      this.framesSkippedBackpressure = 0;
      this.staleObservations = 0;
      this.workerErrors = 0;
      this.counterBase = {
        framesCaptured: 0,
        framesSkippedBackpressure: 0,
        staleObservations: 0,
        workerErrors: 0,
      };
      this.generationCounter = 0;
      this.detachClient();
      if (this.clientRef) {
        const previous = this.clientRef;
        this.clientRef = null;
        void previous.stop();
      }
      this.engine = new FocusEngine({
        sessionId: this.sessionId,
        config: snapshot.temporal,
        configVersion: EVENT_CONFIG_VERSION,
        idFactory: this.idFactory,
        now: this.now,
      });
      this.alertManager.beginSession(this.sessionId, snapshot.alerts);

      if (currentState === 'completed') this.machine.transition('idle');
      this.machine.transition('starting');
      this.startPending = false;
      const token = ++this.opToken;
      this.emit();
      if (this.repository) {
        await this.persistCurrentState('starting');
        if (token !== this.opToken || this.machine.getState() !== 'starting') {
          return;
        }
      }
      lockAcquired = false; // ownership transferred to the live session lifecycle
      await this.runInfrastructure('start', token);
    } catch (error) {
      if (lockAcquired) {
        await this.lock?.release().catch(() => undefined);
      }
      throw error;
    } finally {
      this.startPending = false;
    }
  }

  /** Cancels an initial start/retry before the session has ever been active. */
  async cancelStart(): Promise<void> {
    const state = this.machine.getState();
    if (state !== 'starting' || this.startedAt !== null) {
      throw createAppError(
        'SESSION_INVALID_TRANSITION',
        `Cannot cancel a start from state "${state}".`,
        true,
      );
    }
    this.cancelRequested = true;
    this.opToken += 1;
    this.monitoringFlag = false;
    this.clearCheckpointTimer();
    const client = this.clientRef;
    this.clientRef = null;
    this.detachClient();
    if (client) void client.stop();
    void this.camera.stop();
    this.detachSamplingVideoStream();
    this.alertManager.endSession();
    await this.flushPendingAlerts();
    const sessionId = this.sessionId;
    if (sessionId && this.repository) {
      await this.flushPersistence();
      try {
        await this.repository.deleteSessionCascade(sessionId);
      } catch (error) {
        this.storageError = toAppError(error, 'STORAGE_DELETE_FAILED');
        this.persisted = false;
      }
    }
    this.machine.transition('idle');
    this.resetSessionData();
    await this.lock?.release().catch(() => undefined);
    this.emit();
  }

  async pause(reason: SessionPausedReason = 'user'): Promise<void> {
    if (this.machine.getState() !== 'active') {
      throw createAppError(
        'SESSION_INVALID_TRANSITION',
        `Cannot pause a session from state "${this.machine.getState()}".`,
        true,
      );
    }
    const boundary = this.now();
    this.addActiveSegment();
    this.clearCheckpointTimer();
    this.pausedSegmentStartMono = this.monotonicNow();
    this.monitoringFlag = false;
    this.opToken += 1;

    this.clientRef?.pause();
    const updates = this.engine?.closeOpenEvents(boundary, 'paused') ?? [];
    this.applyEngineUpdates(updates);
    const changedEvents = updates.map((update) => update.event);
    void this.camera.stop();
    this.detachSamplingVideoStream();

    this.machine.transition('paused');
    this.pausedReason = reason;
    this.emit();

    await this.flushPendingAlerts();
    if (this.machine.getState() === 'paused') {
      this.alertManager.clearVisualAlerts();
      await this.persistCurrentState('paused', changedEvents, [], boundary);
    }
  }

  /** Immediate privacy control: stops camera sampling and moves an active session to paused. */
  async stopCameraImmediately(): Promise<void> {
    const state = this.machine.getState();
    if (state === 'active') {
      await this.pause('camera_stopped');
    } else if (state === 'starting' && this.startedAt === null) {
      await this.cancelStart();
    }
  }

  async resume(): Promise<void> {
    if (this.machine.getState() !== 'paused') {
      throw createAppError(
        'SESSION_INVALID_TRANSITION',
        `Cannot resume a session from state "${this.machine.getState()}".`,
        true,
      );
    }
    this.addPausedSegment();
    this.pausedReason = null;
    this.error = null;
    this.cancelRequested = false;
    const token = ++this.opToken;
    this.machine.transition('starting');
    this.emit();
    await this.persistCurrentState('starting');
    if (token !== this.opToken || this.machine.getState() !== 'starting') return;
    await this.runInfrastructure('resume', token);
  }

  async stop(): Promise<void> {
    const state = this.machine.getState();
    if (state === 'starting' && this.startedAt === null) {
      await this.cancelStart();
      return;
    }
    if (state !== 'active' && state !== 'paused') {
      throw createAppError(
        'SESSION_INVALID_TRANSITION',
        `Cannot end a session from state "${state}".`,
        true,
      );
    }
    const boundary = this.now();
    if (state === 'active') this.addActiveSegment();
    else this.addPausedSegment();
    this.clearCheckpointTimer();
    this.monitoringFlag = false;
    this.pausedReason = null;
    this.opToken += 1;
    this.machine.transition('stopping');

    const updates = this.engine?.closeOpenEvents(boundary, 'session_ended') ?? [];
    this.applyEngineUpdates(updates);
    this.emit();

    const client = this.clientRef;
    this.clientRef = null;
    this.detachClient();
    this.detachSamplingVideoStream();
    const clientStop = client ? client.stop() : Promise.resolve();
    const cameraStop = this.camera.stop();
    await Promise.allSettled([...this.pendingAlertTasks, clientStop, cameraStop]);
    await this.flushPendingAlerts();

    const snapshot = this.configSnapshot;
    const engine = this.engine;
    if (!snapshot || !engine || !this.sessionId || !this.draft) {
      throw createAppError('UNEXPECTED_ERROR', 'Session runtime state is unavailable.', false);
    }
    const events = this.sortedEvents();
    const alerts = [...this.alerts];
    const finalRecord = this.buildPersistedRecord('completed', boundary, 'user');
    await this.persistRecord(finalRecord, events, alerts);
    const summary: CompletedSessionSummary = {
      sessionId: this.sessionId,
      draft: { ...this.draft },
      startedAt: this.startedAt,
      endedAt: boundary,
      endReason: 'user',
      activeMs: this.activeAccumulatedMs,
      pausedMs: this.pausedAccumulatedMs,
      events,
      alerts,
      metrics: finalRecord.metrics,
      configSnapshot: snapshot,
      persisted: this.persisted,
      storageError: this.storageError,
    };
    this.lastSummary = summary;
    this.alertManager.endSession();
    this.machine.transition('completed');
    await this.lock?.release().catch(() => undefined);
    this.emit();
    if (this.onSessionFinalized) {
      try {
        void Promise.resolve(this.onSessionFinalized(finalRecord)).catch(() => undefined);
      } catch {
        // Finalization callbacks must never break completion.
      }
    }
  }

  /** After an error, explicitly restarts camera/worker within the same session accumulators. */
  async retryFromError(): Promise<void> {
    if (this.machine.getState() !== 'error') {
      throw createAppError(
        'SESSION_INVALID_TRANSITION',
        `Cannot retry from state "${this.machine.getState()}".`,
        true,
      );
    }
    this.error = null;
    this.pausedReason = null;
    this.cancelRequested = false;
    const token = ++this.opToken;
    this.machine.transition('starting');
    this.emit();
    await this.persistCurrentState('starting');
    if (token !== this.opToken || this.machine.getState() !== 'starting') return;
    await this.runInfrastructure('retry', token);
  }

  /** Error → idle: discards the in-memory runtime session for this failed attempt. */
  async discardError(): Promise<void> {
    if (this.machine.getState() !== 'error') {
      throw createAppError(
        'SESSION_INVALID_TRANSITION',
        `Cannot discard an error from state "${this.machine.getState()}".`,
        true,
      );
    }
    this.opToken += 1;
    this.cancelRequested = false;
    this.clearCheckpointTimer();
    const client = this.clientRef;
    this.clientRef = null;
    this.detachClient();
    if (client) void client.stop();
    await this.camera.stop();
    this.detachSamplingVideoStream();
    await this.flushPendingAlerts();
    await this.flushPersistence();
    this.alertManager.endSession();
    this.machine.transition('idle');
    this.resetSessionData();
    await this.lock?.release().catch(() => undefined);
    this.emit();
  }

  /** Completed → idle for a new session (clears the in-memory summary/draft). */
  returnToIdle(): void {
    if (this.machine.getState() !== 'completed') {
      throw createAppError(
        'SESSION_INVALID_TRANSITION',
        `Cannot return to idle from state "${this.machine.getState()}".`,
        true,
      );
    }
    this.machine.transition('idle');
    this.resetSessionData();
    this.emit();
  }

  /**
   * Startup recovery (ADR-0010): finalizes orphaned non-terminal sessions as
   * `completed`/`endReason:'interrupted'` from their last checkpoint without extrapolating
   * unobserved time or resuming monitoring. Returns the recovered records.
   */
  recoverOnStartup(): Promise<SessionRecord[]> {
    if (!this.repository) return Promise.resolve([]);
    if (this.recoveryPromise) return this.recoveryPromise;
    this.recoveryPromise = this.recoverOnStartupInternal().finally(() => {
      this.recoveryPromise = null;
    });
    return this.recoveryPromise;
  }

  // ---------------------------------------------------------------------------
  // Persistence helpers
  // ---------------------------------------------------------------------------

  /** ADR-0010: hidden tab auto-pauses an active session; returning never auto-resumes. */
  handleVisibilityChange(hidden: boolean): void {
    if (hidden && this.machine.getState() === 'active') {
      void this.pause('tab_hidden').catch(() => undefined);
    }
  }

  /** Application teardown: stops infrastructure and detaches listeners without emitting. */
  dispose(): void {
    this.opToken += 1;
    this.cancelRequested = true;
    this.monitoringFlag = false;
    this.clearCheckpointTimer();
    const client = this.clientRef;
    this.clientRef = null;
    this.detachClient();
    if (client) void client.stop();
    void this.camera.stop();
    this.detachSamplingVideoStream();
    this.alertManager.endSession();
    void this.lock?.release().catch(() => undefined);
    if (this.unsubscribeCamera) {
      this.unsubscribeCamera();
      this.unsubscribeCamera = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Infrastructure orchestration
  // ---------------------------------------------------------------------------

  private isStaleLaunch(token: number): boolean {
    return token !== this.opToken || this.cancelRequested || this.machine.getState() !== 'starting';
  }

  private async runInfrastructure(mode: LaunchMode, token: number): Promise<void> {
    const snapshot = this.configSnapshot;
    const sessionId = this.sessionId;
    const video = this.samplingVideo;
    if (!snapshot || !sessionId || !this.engine) return;
    if (!video) {
      this.failSession(
        createAppError(
          'SESSION_VIDEO_UNAVAILABLE',
          'The local video element is not available for sampling.',
          true,
        ),
      );
      return;
    }

    let client: VisionSessionClient | null = this.clientRef;
    try {
      if (mode !== 'resume') {
        if (client) {
          const previous = client;
          this.clientRef = null;
          this.detachClient();
          void previous.stop();
        }
        client = this.createVisionClient({
          startupTimeoutMs: snapshot.temporal.workerStartupTimeoutMs,
        });
        this.attachClient(client);
      } else if (!client) {
        throw createAppError(
          'VISION_WORKER_INVALID_STATE',
          'The vision worker is not available to resume.',
          true,
        );
      }
      const worker = client;

      await this.camera.start(snapshot.preferredCameraDeviceId);
      if (this.isStaleLaunch(token)) return;
      const cameraStatus = this.camera.getStatus();
      if (cameraStatus.phase !== 'active') {
        throw createAppError('CAMERA_INVALID_STATE', 'The camera did not become active.', true);
      }
      await this.camera.attachPreview(video, cameraStatus.stream);
      if (this.isStaleLaunch(token)) return;

      if (mode === 'resume') {
        await worker.resume(++this.generationCounter);
      } else {
        await worker.init(buildWorkerConfig(snapshot.temporal));
        if (this.isStaleLaunch(token)) {
          void worker.stop();
          return;
        }
        const generation =
          mode === 'retry' ? ++this.generationCounter : (this.generationCounter = 1);
        await worker.start(sessionId, generation, snapshot.sampler, video);
      }
      if (this.isStaleLaunch(token)) {
        void worker.stop();
        return;
      }
      await this.enterActive();
    } catch (caught) {
      if (this.isStaleLaunch(token) || this.cancelRequested) return;
      this.failSession(toAppError(caught, 'UNEXPECTED_ERROR'));
    }
  }

  private async enterActive(): Promise<void> {
    const temporal = this.configSnapshot?.temporal;
    this.overlayTracker = temporal ? new CameraOverlayTracker(temporal) : null;
    this.overlayState = null;
    this.machine.transition('active');
    if (this.startedAt === null) this.startedAt = this.now();
    this.activeSegmentStartMono = this.monotonicNow();
    this.monitoringFlag = true;
    this.pausedReason = null;
    this.error = null;
    this.emit();
    this.startCheckpointTimer();
    await this.persistCurrentState('active');
  }

  private attachClient(client: VisionSessionClient): void {
    this.clientRef = client;
    this.counterBase = {
      framesCaptured: this.framesCaptured,
      framesSkippedBackpressure: this.framesSkippedBackpressure,
      staleObservations: this.staleObservations,
      workerErrors: this.workerErrors,
    };
    this.unsubscribeObservation = client.onObservation((observation, meta) => {
      this.handleObservation(client, observation, meta);
    });
    this.unsubscribeClientError = client.onError((clientError) => {
      if (this.clientRef === client && this.machine.getState() === 'active') {
        this.failSession(clientError);
      }
    });
  }

  private detachClient(): void {
    this.unsubscribeObservation?.();
    this.unsubscribeObservation = null;
    this.unsubscribeClientError?.();
    this.unsubscribeClientError = null;
  }

  private handleObservation(
    client: VisionSessionClient,
    observation: FrameObservation,
    meta: ObservationMeta,
  ): void {
    if (this.clientRef !== client || this.machine.getState() !== 'active') return;
    const sessionId = this.sessionId;
    if (!this.engine || !sessionId || observation.sessionId !== sessionId) return;

    this.framesCaptured = this.counterBase.framesCaptured + nonNegativeInt(meta.framesCaptured);
    this.framesSkippedBackpressure =
      this.counterBase.framesSkippedBackpressure + nonNegativeInt(meta.framesSkippedBackpressure);
    this.staleObservations =
      this.counterBase.staleObservations + nonNegativeInt(meta.staleObservations);
    this.workerErrors = this.counterBase.workerErrors + nonNegativeInt(meta.workerErrors);

    const output: FocusEngineOutput = this.engine.applyObservation(observation);
    if (!output.accepted) return;
    if (this.overlayTracker) {
      this.overlayState = this.overlayTracker.update(observation);
    }
    this.applyEngineUpdates(output.updates);
    const confirmed = output.updates
      .filter((update) => update.action === 'confirmed')
      .map((update) => update.event);
    this.emit();
    if (confirmed.length > 0) this.queueAlertEvaluation(confirmed, sessionId);
    if (output.updates.length > 0) {
      const changedEvents = this.dedupeEvents(output.updates.map((update) => update.event));
      const state = this.currentPersistableState();
      if (state) {
        const boundary = this.now();
        const record = this.buildPersistedRecord(state, boundary);
        void this.persistRecord(record, changedEvents, []);
      }
    }
  }

  private applyEngineUpdates(updates: readonly { event: EventRecord }[]): void {
    for (const update of updates) {
      this.events.set(update.event.id, update.event);
    }
  }

  private queueAlertEvaluation(events: readonly EventRecord[], sessionId: string): void {
    const task = this.alertManager
      .onEvents(events, this.now())
      .then((output) => {
        if (this.sessionId !== sessionId) return;
        if (output.records.length > 0) {
          this.alerts = [...this.alerts, ...output.records];
          this.emit();
          const state = this.currentPersistableState();
          if (state) {
            const boundary = this.now();
            const record = this.buildPersistedRecord(state, boundary);
            void this.persistRecord(record, [], output.records);
          }
        }
      })
      .catch(() => undefined);
    this.pendingAlertTasks.add(task);
    void task.finally(() => {
      this.pendingAlertTasks.delete(task);
    });
  }

  private async flushPendingAlerts(): Promise<void> {
    while (this.pendingAlertTasks.size > 0) {
      await Promise.allSettled([...this.pendingAlertTasks]);
    }
  }

  private failSession(error: AppError): void {
    const state = this.machine.getState();
    if (state !== 'starting' && state !== 'active' && state !== 'paused') return;
    const boundary = this.now();
    this.clearCheckpointTimer();
    if (state === 'active') {
      this.addActiveSegment();
    } else if (state === 'paused') {
      this.addPausedSegment();
    } else {
      this.addActiveSegment();
    }
    this.monitoringFlag = false;
    this.pausedReason = null;
    this.activeSegmentStartMono = null;
    this.pausedSegmentStartMono = null;
    this.opToken += 1;

    const updates = this.engine?.closeOpenEvents(boundary, 'error') ?? [];
    this.applyEngineUpdates(updates);
    const changedEvents = this.dedupeEvents(updates.map((update) => update.event));

    const client = this.clientRef;
    this.clientRef = null;
    this.detachClient();
    if (client) void client.stop();
    void this.camera.stop();
    this.detachSamplingVideoStream();
    this.alertManager.clearVisualAlerts();

    const failedSessionId = this.sessionId;
    void this.flushPendingAlerts().then(() => {
      if (this.sessionId === failedSessionId && this.machine.getState() === 'error') {
        this.alertManager.clearVisualAlerts();
      }
    });

    this.error = error;
    try {
      this.machine.transition('error');
    } catch {
      // State guard above makes this unreachable; never throw from an error handler.
    }
    this.emit();
    if (this.currentPersistableState() === 'error') {
      const record = this.buildPersistedRecord('error', boundary);
      void this.persistRecord(record, changedEvents, []);
    }
  }

  // ---------------------------------------------------------------------------
  // Persistence implementation
  // ---------------------------------------------------------------------------

  private dedupeEvents(events: readonly EventRecord[]): EventRecord[] {
    const map = new Map<string, EventRecord>();
    for (const event of events) map.set(event.id, event);
    return [...map.values()];
  }

  private currentPersistableState(): PersistedSessionState | null {
    switch (this.machine.getState()) {
      case 'starting':
        return 'starting';
      case 'active':
        return 'active';
      case 'paused':
        return 'paused';
      case 'error':
        return 'error';
      default:
        return null;
    }
  }

  private buildPersistedRecord(
    state: PersistedSessionState,
    boundary: TimestampMs,
    endReason: SessionEndReason | null = null,
  ): SessionRecord {
    if (!this.sessionId || !this.draft || !this.configSnapshot) {
      throw createAppError('UNEXPECTED_ERROR', 'Session runtime state is unavailable.', false);
    }
    const events = this.sortedEvents();
    const alerts = [...this.alerts];
    const activeMs = this.getElapsedActiveMs();
    const pausedMs = this.getElapsedPausedMs();
    const faceObservedMs = this.engine?.getFaceObservedMs() ?? 0;
    const metrics = computeSessionMetrics({
      activeMs,
      pausedMs,
      faceObservedMs,
      events,
      alerts,
      framesCaptured: this.framesCaptured,
      framesSkippedBackpressure: this.framesSkippedBackpressure,
      staleObservations: this.staleObservations,
      workerErrors: this.workerErrors,
      focusScoreConfig: this.configSnapshot.focusScore,
      computedAt: boundary,
    });
    let errorSnapshot: SessionErrorSnapshot | null = null;
    if (state === 'error' && this.error) {
      errorSnapshot = {
        code: this.error.code,
        message: this.error.message,
        recoverable: this.error.recoverable,
        occurredAt: boundary,
        ...(this.error.context ? { context: { ...this.error.context } } : {}),
      };
    }
    const draft = { ...this.draft };
    return {
      id: this.sessionId,
      state,
      source: 'user',
      draft,
      subjectKey: toSubjectKey(draft.subject),
      createdAt: this.sessionCreatedAt ?? boundary,
      updatedAt: boundary,
      startedAt: this.startedAt,
      endedAt: state === 'completed' || state === 'error' ? boundary : null,
      activeMs,
      pausedMs,
      endReason: state === 'completed' ? (endReason ?? 'user') : null,
      recoveredAt: null,
      error: errorSnapshot,
      configSnapshot: this.configSnapshot,
      metrics,
      lastCheckpointAt: boundary,
      appVersion: APP_VERSION,
    };
  }

  private async persistCurrentState(
    state: PersistedSessionState,
    events: readonly EventRecord[] = [],
    alerts: readonly AlertRecord[] = [],
    boundary: TimestampMs = this.now(),
  ): Promise<boolean> {
    if (!this.repository) return false;
    const record = this.buildPersistedRecord(
      state,
      boundary,
      state === 'completed' ? 'user' : null,
    );
    return this.persistRecord(record, events, alerts);
  }

  private persistRecord(
    record: SessionRecord,
    events: readonly EventRecord[] = [],
    alerts: readonly AlertRecord[] = [],
  ): Promise<boolean> {
    const repository = this.repository;
    if (!repository) return Promise.resolve(false);
    const matchesCurrentSession = this.sessionId === record.id;
    if (matchesCurrentSession) {
      this.persisted = false;
      this.pendingPersistWrites += 1;
    }
    const task = this.persistQueue.then(async (): Promise<boolean> => {
      let ok = false;
      let appError: AppError | null = null;
      try {
        if (events.length > 0 || alerts.length > 0) {
          await repository.commitCheckpoint(record, events, alerts);
        } else {
          await repository.putSession(record);
        }
        ok = true;
      } catch (error) {
        appError = toAppError(error, 'STORAGE_WRITE_FAILED');
      }
      if (this.sessionId === record.id) {
        this.pendingPersistWrites = Math.max(0, this.pendingPersistWrites - 1);
        this.storageError = appError;
        if (ok) this.lastCheckpointAt = record.lastCheckpointAt;
        this.persisted = ok && this.pendingPersistWrites === 0;
        if (this.shouldEmitPersistenceUpdate()) this.emit();
      }
      return ok;
    });
    this.persistQueue = task.then(() => undefined);
    return task;
  }

  private shouldEmitPersistenceUpdate(): boolean {
    if (!this.sessionId) return false;
    const state = this.machine.getState();
    return state !== 'idle' && state !== 'stopping';
  }

  private async flushPersistence(): Promise<void> {
    await this.persistQueue;
  }

  private startCheckpointTimer(): void {
    this.clearCheckpointTimer();
    if (!this.repository) return;
    this.checkpointTimer = globalThis.setInterval(() => {
      if (this.machine.getState() !== 'active' || !this.sessionId) return;
      const boundary = this.now();
      try {
        const record = this.buildPersistedRecord('active', boundary);
        void this.persistRecord(record, [], []);
      } catch {
        // A background checkpoint must never throw.
      }
    }, this.checkpointIntervalMs);
  }

  private clearCheckpointTimer(): void {
    if (this.checkpointTimer !== null) {
      globalThis.clearInterval(this.checkpointTimer);
      this.checkpointTimer = null;
    }
  }

  private async recoverOnStartupInternal(): Promise<SessionRecord[]> {
    const repository = this.repository;
    if (!repository) return [];
    if (this.lock) {
      const acquired = await this.lock.acquire();
      if (!acquired) return [];
    }
    try {
      const recovered: SessionRecord[] = [];
      const now = this.now();
      for (let guard = 0; guard < 100; guard += 1) {
        const nonTerminal = await repository.listSessions({
          states: ['starting', 'active', 'paused', 'stopping'],
          limit: 500,
          sort: 'createdAt_asc',
        });
        if (nonTerminal.length === 0) break;
        for (const session of nonTerminal) {
          const events = await repository.listEventsBySession(session.id);
          const alerts = await repository.listAlertsBySession(session.id);
          const boundary = Math.min(
            now,
            session.lastCheckpointAt ?? session.updatedAt ?? session.createdAt,
          );
          const closedEvents = events.map((event) => closeRecoveredEvent(event, boundary));
          const activeMs = Math.max(0, session.activeMs ?? session.metrics?.activeMs ?? 0);
          const pausedMs = Math.max(0, session.pausedMs ?? session.metrics?.pausedMs ?? 0);
          const previousMetrics = session.metrics;
          const metrics = computeSessionMetrics({
            activeMs,
            pausedMs,
            faceObservedMs: previousMetrics?.faceObservedMs ?? 0,
            events: closedEvents,
            alerts,
            framesCaptured: previousMetrics?.framesCaptured ?? 0,
            framesSkippedBackpressure: previousMetrics?.framesSkippedBackpressure ?? 0,
            staleObservations: previousMetrics?.staleObservations ?? 0,
            workerErrors: previousMetrics?.workerErrors ?? 0,
            focusScoreConfig: session.configSnapshot.focusScore,
            computedAt: boundary,
          });
          const recoveredRecord: SessionRecord = {
            ...session,
            state: 'completed',
            subjectKey: session.subjectKey || toSubjectKey(session.draft.subject),
            endedAt: boundary,
            endReason: 'interrupted',
            recoveredAt: now,
            updatedAt: now,
            error: null,
            metrics,
            lastCheckpointAt: session.lastCheckpointAt,
          };
          await repository.commitCheckpoint(recoveredRecord, closedEvents, []);
          recovered.push(recoveredRecord);
        }
        if (nonTerminal.length < 500) break;
      }
      return recovered;
    } finally {
      if (this.lock) await this.lock.release().catch(() => undefined);
    }
  }

  private addActiveSegment(): void {
    if (this.activeSegmentStartMono === null) return;
    this.activeAccumulatedMs += Math.max(0, this.monotonicNow() - this.activeSegmentStartMono);
    this.activeSegmentStartMono = null;
  }

  private addPausedSegment(): void {
    if (this.pausedSegmentStartMono === null) return;
    this.pausedAccumulatedMs += Math.max(0, this.monotonicNow() - this.pausedSegmentStartMono);
    this.pausedSegmentStartMono = null;
  }

  private detachSamplingVideoStream(): void {
    if (this.samplingVideo && this.samplingVideo.srcObject) {
      this.samplingVideo.srcObject = null;
    }
  }

  private resetSessionData(): void {
    this.clearCheckpointTimer();
    this.sessionId = null;
    this.draft = null;
    this.configSnapshot = null;
    this.engine = null;
    this.overlayTracker = null;
    this.overlayState = null;
    this.events = new Map();
    this.alerts = [];
    this.lastSummary = null;
    this.startedAt = null;
    this.sessionCreatedAt = null;
    this.persisted = false;
    this.storageError = null;
    this.lastCheckpointAt = null;
    this.pendingPersistWrites = 0;
    this.activeAccumulatedMs = 0;
    this.activeSegmentStartMono = null;
    this.pausedAccumulatedMs = 0;
    this.pausedSegmentStartMono = null;
    this.pausedReason = null;
    this.monitoringFlag = false;
    this.error = null;
    this.framesCaptured = 0;
    this.framesSkippedBackpressure = 0;
    this.staleObservations = 0;
    this.workerErrors = 0;
    this.counterBase = {
      framesCaptured: 0,
      framesSkippedBackpressure: 0,
      staleObservations: 0,
      workerErrors: 0,
    };
    this.generationCounter = 0;
  }

  private sortedEvents(): EventRecord[] {
    return [...this.events.values()].sort(
      (a, b) => a.startedAt - b.startedAt || a.createdAt - b.createdAt || a.id.localeCompare(b.id),
    );
  }

  private buildSnapshot(): SessionSnapshot {
    const state = this.machine.getState();
    const events = this.sortedEvents();
    const alerts = [...this.alerts];
    let activeMs = this.getElapsedActiveMs();
    let pausedMs = this.getElapsedPausedMs();
    let metrics: SessionMetrics | null = null;

    if (state === 'completed' && this.lastSummary) {
      metrics = this.lastSummary.metrics;
      activeMs = this.lastSummary.activeMs;
      pausedMs = this.lastSummary.pausedMs;
    } else if (this.configSnapshot) {
      const wallNow = this.now();
      // Provisional live durations for still-active events (final metrics use closed events).
      const projectedEvents: EventRecord[] = events.map((event) => {
        if (event.lifecycle !== 'active') return event;
        return {
          ...event,
          durationMs: Math.max(0, wallNow - event.startedAt),
        } as EventRecord;
      });
      metrics = computeSessionMetrics({
        activeMs,
        pausedMs,
        faceObservedMs: this.engine?.getFaceObservedMs() ?? 0,
        events: projectedEvents,
        alerts,
        framesCaptured: this.framesCaptured,
        framesSkippedBackpressure: this.framesSkippedBackpressure,
        staleObservations: this.staleObservations,
        workerErrors: this.workerErrors,
        focusScoreConfig: this.configSnapshot.focusScore,
        computedAt: wallNow,
      });
    }

    return {
      state,
      sessionId: this.sessionId,
      draft: this.draft ? { ...this.draft } : null,
      configSnapshot: this.configSnapshot,
      startedAt: this.startedAt,
      activeMs,
      pausedMs,
      pausedReason: this.pausedReason,
      monitoring: state === 'active' && this.monitoringFlag,
      error: this.error,
      events,
      alerts,
      metrics,
      cameraOverlay: state === 'active' && this.monitoringFlag ? this.overlayState : null,
      lastSummary: this.lastSummary,
      persisted: this.persisted,
      storageError: this.storageError,
      lastCheckpointAt: this.lastCheckpointAt,
    };
  }

  private emit(): void {
    this.snapshotState = this.buildSnapshot();
    for (const listener of [...this.listeners]) {
      listener(this.snapshotState);
    }
  }
}
