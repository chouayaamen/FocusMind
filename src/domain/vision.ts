export type TimestampMs = number;

export interface NormalizedBox {
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
}

/** Normalized (0..1) image-space point used by the on-device camera analysis overlay. */
export interface NormalizedPoint {
  x: number;
  y: number;
}

/** MediaPipe Face Landmarker eye-ring contours (subject's left and right eye), normalized 0..1. */
export interface EyeContours {
  left: NormalizedPoint[];
  right: NormalizedPoint[];
}

export interface HeadPoseObservation {
  yawDeg: number | null;
  pitchDeg: number | null;
  rollDeg: number | null;
  /** Heuristic quality flag; pose is an optional cautious indicator and never proof of distraction. */
  reliable: boolean;
}

export interface FaceObservation {
  status: 'detected' | 'absent';
  faceCount: number;
  eyeBlinkLeft: number | null;
  eyeBlinkRight: number | null;
  eyeBlinkAvg: number | null;
  earAvg: number | null;
  earA?: number | null;
  earB?: number | null;
  poseMatrixPresent: boolean;
  headPose: HeadPoseObservation | null;
  inferenceMs: number;
  /**
   * Ephemeral on-device eye outline landmarks for the live camera overlay. Never persisted,
   * exported or sent over the network; absent on older fixtures/observations.
   */
  eyeContours?: EyeContours | null;
}

export interface PhoneObservation {
  detected: boolean;
  maxScore: number;
  box?: NormalizedBox | null;
  inferenceMs: number;
}

export interface VisionIssue {
  code:
    | 'FACE_INFERENCE_FAILED'
    | 'PHONE_INFERENCE_FAILED'
    | 'FRAME_INVALID'
    | 'PHONE_MODEL_UNAVAILABLE'
    | 'FACE_MODEL_UNAVAILABLE';
  recoverable: boolean;
  message?: string;
}

export interface FrameObservation {
  protocol: 'fm-vision-v1';
  sessionId: string;
  generation: number;
  frameId: number;
  capturedAt: TimestampMs;
  processedAt: TimestampMs;
  processingMs: number;
  face: FaceObservation | null;
  phone: PhoneObservation | null;
  issues: VisionIssue[];
}

export interface VisionWorkerConfig {
  wasmBaseUrl: string;
  faceModelUrl: string;
  phoneModelUrl: string;
  delegate: 'CPU';
  faceConfidence: { detection: number; presence: number; tracking: number };
  /** Observation flag threshold; max confidence score is always returned. Default 0.20 (experimental). */
  phoneScoreThreshold: number;
}

export interface VisionWorkerInitInfo {
  initMs: number;
  faceInitMs: number;
  phoneInitMs: number;
  workerProtocol: 'classic';
}

export interface VisionWorkerFrameRequest {
  protocol: 'fm-vision-v1';
  type: 'frame';
  sessionId: string;
  generation: number;
  frameId: number;
  capturedAt: TimestampMs;
  bitmap: ImageBitmap;
  width: number;
  height: number;
}

/** Meta included in worker observation messages (before main-thread bookkeeping). */
export interface VisionWorkerObservationMeta {
  frameId: number;
  roundTripMs: number;
  lastFaceInferenceMs: number | null;
  lastPhoneInferenceMs: number | null;
}

/** Compact worker error payload; mapped to `AppError` on the main thread. */
export interface WorkerIssueError {
  code: string;
  message: string;
  recoverable: boolean;
}

export type MainToVisionWorker =
  | {
      protocol: 'fm-vision-v1';
      type: 'init';
      requestId: string;
      config: VisionWorkerConfig;
    }
  | VisionWorkerFrameRequest
  | { protocol: 'fm-vision-v1'; type: 'shutdown'; requestId: string };

export type VisionWorkerToMain =
  | { protocol: 'fm-vision-v1'; type: 'ready'; requestId: string; info: VisionWorkerInitInfo }
  | {
      protocol: 'fm-vision-v1';
      type: 'observation';
      observation: FrameObservation;
      meta: VisionWorkerObservationMeta;
    }
  | {
      protocol: 'fm-vision-v1';
      type: 'issue';
      requestId?: string;
      frameId?: number;
      error: WorkerIssueError;
    }
  | { protocol: 'fm-vision-v1'; type: 'shutdown-complete'; requestId: string };

/** Main-thread bookkeeping counters summarised with every accepted observation. */
export interface ObservationMeta {
  framesCaptured: number;
  framesSkippedBackpressure: number;
  staleObservations: number;
  workerErrors: number;
  lastRoundTripMs: number | null;
  lastFaceInferenceMs: number | null;
  lastPhoneInferenceMs: number | null;
}

export const VISION_PROTOCOL = 'fm-vision-v1';
export const VISION_WORKER_URL = '/workers/vision.worker.js';

export const DEFAULT_VISION_WORKER_CONFIG: VisionWorkerConfig = {
  wasmBaseUrl: '/wasm/mediapipe',
  faceModelUrl: '/models/face_landmarker.task',
  phoneModelUrl: '/models/efficientdet_lite0_int8.tflite',
  delegate: 'CPU',
  faceConfidence: { detection: 0.5, presence: 0.5, tracking: 0.5 },
  phoneScoreThreshold: 0.2,
};

export interface SamplerConfig {
  /** 250 ms = 4 Hz default; clamped 100..2000 ms. */
  analysisIntervalMs: number;
  /** Longest source dimension after downscale before inference; default 640. */
  sampleMaxDimension: number;
  /** Results older than this are discarded without updating temporal state; default 1000 ms. */
  staleObservationThresholdMs: number;
  /** Temporal windows reset after a gap longer than this; default 1000 ms. */
  observationGapResetMs: number;
}

export const DEFAULT_SAMPLER_CONFIG: SamplerConfig = {
  analysisIntervalMs: 250,
  sampleMaxDimension: 640,
  staleObservationThresholdMs: 1000,
  observationGapResetMs: 1000,
};

export const SAMPLER_INTERVAL_MIN_MS = 100;
export const SAMPLER_INTERVAL_MAX_MS = 2000;
export const SAMPLER_MAX_DIMENSION_MIN = 160;
export const SAMPLER_MAX_DIMENSION_MAX = 1280;

export function normalizeSamplerConfig(partial?: Partial<SamplerConfig>): SamplerConfig {
  const clamp = (value: number | undefined, fallback: number, min: number, max: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.min(max, Math.max(min, Math.round(value)))
      : fallback;
  return {
    analysisIntervalMs: clamp(
      partial?.analysisIntervalMs,
      DEFAULT_SAMPLER_CONFIG.analysisIntervalMs,
      SAMPLER_INTERVAL_MIN_MS,
      SAMPLER_INTERVAL_MAX_MS,
    ),
    sampleMaxDimension: clamp(
      partial?.sampleMaxDimension,
      DEFAULT_SAMPLER_CONFIG.sampleMaxDimension,
      SAMPLER_MAX_DIMENSION_MIN,
      SAMPLER_MAX_DIMENSION_MAX,
    ),
    staleObservationThresholdMs: clamp(
      partial?.staleObservationThresholdMs,
      DEFAULT_SAMPLER_CONFIG.staleObservationThresholdMs,
      100,
      10_000,
    ),
    observationGapResetMs: clamp(
      partial?.observationGapResetMs,
      DEFAULT_SAMPLER_CONFIG.observationGapResetMs,
      100,
      10_000,
    ),
  };
}

// Generous default: first-time startup downloads and initializes the self-hosted WASM runtime
// and both local models (~22 MB uncompressed) before the worker can report ready.
export const WORKER_STARTUP_TIMEOUT_MS = 60000;
export const WORKER_SHUTDOWN_TIMEOUT_MS = 2000;
