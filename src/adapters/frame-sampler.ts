import { normalizeSamplerConfig, type SamplerConfig, type TimestampMs } from '../domain/vision';

export interface CapturedFrame {
  frameId: number;
  capturedAt: TimestampMs;
  bitmap: ImageBitmap;
  width: number;
  height: number;
}

export interface CapturedImage {
  bitmap: ImageBitmap;
  width: number;
  height: number;
}

/**
 * Produces one downscaled snapshot of the current preview frame, or `null` when the
 * video is not ready yet. Kept injectable for deterministic unit tests.
 */
export type CaptureFrameFn = (
  video: HTMLVideoElement,
  maxDimension: number,
) => Promise<CapturedImage | null>;

export interface FrameSamplerStats {
  framesCaptured: number;
  framesSkippedBackpressure: number;
  framesSkippedUnavailable: number;
  framesCaptureFailed: number;
}

export interface FrameSamplerOptions {
  video: HTMLVideoElement;
  config: Partial<SamplerConfig>;
  /** Called for each sampled frame. The sampler keeps at most one call in flight. */
  onFrame: (frame: CapturedFrame) => Promise<void> | void;
  capture?: CaptureFrameFn;
  now?: () => number;
  setTimeoutFn?: (handler: () => void, delayMs: number) => TimerHandle;
  clearTimeoutFn?: (handle: TimerHandle) => void;
  firstFrameId?: number;
}

type TimerHandle = ReturnType<typeof setTimeout>;

/** Scale a source frame so its longest side is at most `maxDimension`; never upscales. */
export function computeSampleSize(
  sourceWidth: number,
  sourceHeight: number,
  maxDimension: number,
): { width: number; height: number } | null {
  if (
    !Number.isFinite(sourceWidth) ||
    !Number.isFinite(sourceHeight) ||
    sourceWidth <= 0 ||
    sourceHeight <= 0 ||
    !Number.isFinite(maxDimension) ||
    maxDimension <= 0
  ) {
    return null;
  }
  const longest = Math.max(sourceWidth, sourceHeight);
  const scale = longest > maxDimension ? maxDimension / longest : 1;
  return {
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
  };
}

interface Drawable2DContext {
  drawImage(
    image: CanvasImageSource,
    dx: number,
    dy: number,
    dWidth: number,
    dHeight: number,
  ): void;
}

/**
 * Default capture path (ARCHITECTURE §4.2, ADR-0006): draw the `<video>` preview into a
 * downscaled 2D canvas (no more than `maxDimension` on its longest side) and create an
 * `ImageBitmap` for transfer to the worker. No blob/object URL, no recording, no storage.
 */
export const captureVideoFrame: CaptureFrameFn = async (video, maxDimension) => {
  if (video.readyState < 2) return null;
  const size = computeSampleSize(video.videoWidth, video.videoHeight, maxDimension);
  if (!size) return null;

  let canvas: OffscreenCanvas | HTMLCanvasElement;
  let context: Drawable2DContext | null;
  if (typeof OffscreenCanvas !== 'undefined') {
    const offscreen = new OffscreenCanvas(size.width, size.height);
    canvas = offscreen;
    context = offscreen.getContext('2d') as Drawable2DContext | null;
  } else {
    const element = document.createElement('canvas');
    element.width = size.width;
    element.height = size.height;
    canvas = element;
    context = element.getContext('2d') as Drawable2DContext | null;
  }
  if (!context) throw new Error('A 2D canvas context is required to sample frames.');
  context.drawImage(video, 0, 0, size.width, size.height);

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(canvas);
    return { bitmap, width: size.width, height: size.height };
  }
  if (typeof OffscreenCanvas !== 'undefined' && canvas instanceof OffscreenCanvas) {
    const bitmap = canvas.transferToImageBitmap();
    return { bitmap, width: size.width, height: size.height };
  }
  throw new Error('ImageBitmap creation is not supported in this browser.');
};

/**
 * Fixed-interval (default 4 Hz) frame sampler with drift-corrected scheduling,
 * at most one in-flight frame and zero queue (ADR-0006):
 * - ticks that fire while a previous frame is still being processed are skipped and counted;
 * - if the timer is throttled, missed ticks are not replayed in a burst;
 * - `stop()` cancels the timer and closes any bitmap produced after the stop.
 */
export class FrameSampler {
  readonly config: SamplerConfig;
  private readonly video: HTMLVideoElement;
  private readonly onFrame: (frame: CapturedFrame) => Promise<void> | void;
  private readonly capture: CaptureFrameFn;
  private readonly now: () => number;
  private readonly setTimeoutFn: (handler: () => void, delayMs: number) => TimerHandle;
  private readonly clearTimeoutFn: (handle: TimerHandle) => void;
  private readonly stats: FrameSamplerStats = {
    framesCaptured: 0,
    framesSkippedBackpressure: 0,
    framesSkippedUnavailable: 0,
    framesCaptureFailed: 0,
  };
  private frameId: number;
  private running = false;
  private inFlight = false;
  private timer: TimerHandle | null = null;
  private nextTickAt = 0;

  constructor(options: FrameSamplerOptions) {
    this.video = options.video;
    this.config = normalizeSamplerConfig(options.config);
    this.onFrame = options.onFrame;
    this.capture = options.capture ?? captureVideoFrame;
    this.now = options.now ?? (() => Date.now());
    // Wrap browser timer functions so they are never invoked with the sampler as `this`
    // (Chrome throws "Illegal invocation" for unbound window.setTimeout calls).
    this.setTimeoutFn =
      options.setTimeoutFn ??
      ((handler, delayMs) => globalThis.setTimeout(handler, delayMs) as TimerHandle);
    this.clearTimeoutFn =
      options.clearTimeoutFn ??
      ((handle) => {
        (globalThis.clearTimeout as (id: TimerHandle) => void)(handle);
      });
    this.frameId = options.firstFrameId ?? 0;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    const startedAt = this.now();
    this.nextTickAt = startedAt + this.config.analysisIntervalMs;
    void this.captureTick();
    this.scheduleNext();
  }

  stop(): void {
    this.running = false;
    if (this.timer !== null) {
      this.clearTimeoutFn(this.timer);
      this.timer = null;
    }
  }

  isRunning(): boolean {
    return this.running;
  }

  isInFlight(): boolean {
    return this.inFlight;
  }

  getStats(): FrameSamplerStats {
    return { ...this.stats };
  }

  private scheduleNext(): void {
    if (!this.running) return;
    const delay = Math.max(0, this.nextTickAt - this.now());
    this.timer = this.setTimeoutFn(() => this.handleTimer(), delay);
  }

  private handleTimer(): void {
    this.timer = null;
    if (!this.running) return;
    const now = this.now();
    this.nextTickAt += this.config.analysisIntervalMs;
    if (this.nextTickAt <= now) {
      // The timer was throttled (e.g. busy tab): skip missed ticks, never burst.
      this.nextTickAt = now + this.config.analysisIntervalMs;
    }
    void this.captureTick();
    this.scheduleNext();
  }

  private async captureTick(): Promise<void> {
    if (!this.running) return;
    if (this.inFlight) {
      this.stats.framesSkippedBackpressure += 1;
      return;
    }
    this.inFlight = true;
    try {
      let captured: CapturedImage | null;
      try {
        captured = await this.capture(this.video, this.config.sampleMaxDimension);
      } catch {
        this.stats.framesCaptureFailed += 1;
        return;
      }
      if (!captured) {
        this.stats.framesSkippedUnavailable += 1;
        return;
      }
      if (!this.running) {
        closeBitmap(captured.bitmap);
        return;
      }
      this.frameId += 1;
      this.stats.framesCaptured += 1;
      const frame: CapturedFrame = {
        frameId: this.frameId,
        capturedAt: this.now(),
        bitmap: captured.bitmap,
        width: captured.width,
        height: captured.height,
      };
      try {
        await this.onFrame(frame);
      } catch {
        // The frame consumer owns the bitmap once onFrame is invoked and reports its own errors.
      }
    } finally {
      this.inFlight = false;
    }
  }
}

function closeBitmap(bitmap: ImageBitmap): void {
  try {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
  } catch {
    // ignore
  }
}
