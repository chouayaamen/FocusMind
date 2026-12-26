import type { TemporalConfig } from './settings';
import type {
  EyeContours,
  FrameObservation,
  NormalizedBox,
  NormalizedPoint,
  PhoneObservation,
} from './vision';

/**
 * Derived, ephemeral data for the live camera analysis overlay. Never persisted, exported
 * or sent over the network: it only mirrors the latest accepted in-memory observation.
 */
export interface CameraOverlayState {
  eyeContours: EyeContours | null;
  /** Smoothed both-eyes state (green when open, red when sustained closure). */
  eyesClosed: boolean;
  /** Stabilized phone bounding box (red contour), or null when no phone is shown. */
  phoneBox: NormalizedBox | null;
}

export type CameraOverlayTemporalConfig = Pick<
  TemporalConfig,
  | 'eyeBlinkClosedThreshold'
  | 'eyeClosureEarThreshold'
  | 'eyeBlinkOpenThreshold'
  | 'eyeOpenEarThreshold'
  | 'eyeSmoothingWindow'
  | 'observationGapResetMs'
  | 'eyeReleaseMs'
>;

/**
 * Minimum sustained closure before eyes turn red. With the 4 Hz sampler and median-of-3
 * smoothing, a short blink (<= 2 closed frames) stays green; eyes turn red after ~1 s closed.
 */
export const EYE_OVERLAY_CLOSED_HOLD_MS = 500;
/** Consecutive positive phone detections required before drawing the red phone box. */
export const PHONE_OVERLAY_CONFIRM_SAMPLES = 2;
/** Consecutive missed phone detections required before hiding the red phone box. */
export const PHONE_OVERLAY_CLEAR_SAMPLES = 2;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? null;
  const lower = sorted[middle - 1];
  const upper = sorted[middle];
  return isFiniteNumber(lower) && isFiniteNumber(upper) ? (lower + upper) / 2 : null;
}

function cloneBox(box: NormalizedBox): NormalizedBox {
  return { xMin: box.xMin, yMin: box.yMin, xMax: box.xMax, yMax: box.yMax };
}

function validContours(contours: EyeContours | null | undefined): EyeContours | null {
  if (!contours) return null;
  if (!Array.isArray(contours.left) || !Array.isArray(contours.right)) return null;
  if (contours.left.length < 3 || contours.right.length < 3) return null;
  const valid = [...contours.left, ...contours.right].every(
    (point) => isFiniteNumber(point?.x) && isFiniteNumber(point?.y),
  );
  return valid ? contours : null;
}

function emptyOverlay(): CameraOverlayState {
  return { eyeContours: null, eyesClosed: false, phoneBox: null };
}

/**
 * Derives the live camera overlay state from accepted frame observations.
 *
 * Eyes (both colored together):
 * - reuses FocusEngine's median-of-N + hysteresis thresholds (closed 0.55/0.12, open 0.35/0.20);
 * - requires closure to persist for EYE_OVERLAY_CLOSED_HOLD_MS and reopening for eyeReleaseMs,
 *   so normal blinks never flash red.
 * Phone:
 * - requires PHONE_OVERLAY_CONFIRM_SAMPLES consecutive detections before showing a red box and
 *   hides it after PHONE_OVERLAY_CLEAR_SAMPLES misses, reducing single-frame flicker.
 */
export class CameraOverlayTracker {
  private readonly windowSize: number;
  private readonly closedHoldMs: number;
  private readonly openHoldMs: number;

  private blinkWindow: number[] = [];
  private earWindow: number[] = [];
  private eyesClosed = false;
  private closedSince: number | null = null;
  private openSince: number | null = null;
  private eyeContours: EyeContours | null = null;

  private phonePositive = 0;
  private phoneNegative = 0;
  private phoneBox: NormalizedBox | null = null;

  private lastTimestamp: number | null = null;

  constructor(private readonly config: CameraOverlayTemporalConfig) {
    this.windowSize = Math.max(1, Math.round(config.eyeSmoothingWindow));
    this.closedHoldMs = EYE_OVERLAY_CLOSED_HOLD_MS;
    this.openHoldMs = Math.max(0, config.eyeReleaseMs);
  }

  reset(): void {
    this.blinkWindow = [];
    this.earWindow = [];
    this.eyesClosed = false;
    this.closedSince = null;
    this.openSince = null;
    this.eyeContours = null;
    this.phonePositive = 0;
    this.phoneNegative = 0;
    this.phoneBox = null;
    this.lastTimestamp = null;
  }

  update(observation: FrameObservation): CameraOverlayState {
    const t = observation.capturedAt;
    if (
      this.lastTimestamp !== null &&
      (t < this.lastTimestamp || t - this.lastTimestamp > this.config.observationGapResetMs)
    ) {
      this.resetEyeState();
      this.removePhoneBox();
    }
    this.lastTimestamp = t;

    this.updateEyes(observation.face, t);
    this.updatePhone(observation.phone);
    return this.snapshot();
  }

  private resetEyeState(): void {
    this.blinkWindow = [];
    this.earWindow = [];
    this.eyesClosed = false;
    this.closedSince = null;
    this.openSince = null;
    this.eyeContours = null;
  }

  private removePhoneBox(): void {
    this.phonePositive = 0;
    this.phoneNegative = 0;
    this.phoneBox = null;
  }

  private updateEyes(face: FrameObservation['face'], t: number): void {
    if (!face || face.status !== 'detected') {
      this.resetEyeState();
      return;
    }
    this.eyeContours = validContours(face.eyeContours);

    let hasSignal = false;
    if (isFiniteNumber(face.eyeBlinkAvg)) {
      this.blinkWindow.push(face.eyeBlinkAvg);
      while (this.blinkWindow.length > this.windowSize) this.blinkWindow.shift();
      hasSignal = true;
    }
    if (isFiniteNumber(face.earAvg)) {
      this.earWindow.push(face.earAvg);
      while (this.earWindow.length > this.windowSize) this.earWindow.shift();
      hasSignal = true;
    }
    if (!hasSignal) return;

    const smoothedBlink = median(this.blinkWindow);
    const smoothedEar = median(this.earWindow);
    const hasBlink = smoothedBlink !== null;
    const hasEar = smoothedEar !== null;
    if (!hasBlink && !hasEar) return;

    const closedEvidence =
      hasBlink && hasEar
        ? (smoothedBlink as number) >= this.config.eyeBlinkClosedThreshold &&
          (smoothedEar as number) <= this.config.eyeClosureEarThreshold
        : hasBlink
          ? (smoothedBlink as number) >= this.config.eyeBlinkClosedThreshold
          : (smoothedEar as number) <= this.config.eyeClosureEarThreshold;

    const openEvidence =
      hasBlink && hasEar
        ? (smoothedBlink as number) <= this.config.eyeBlinkOpenThreshold &&
          (smoothedEar as number) >= this.config.eyeOpenEarThreshold
        : hasBlink
          ? (smoothedBlink as number) <= this.config.eyeBlinkOpenThreshold
          : (smoothedEar as number) >= this.config.eyeOpenEarThreshold;

    if (this.eyesClosed) {
      if (openEvidence) {
        if (this.openSince === null) this.openSince = t;
        if (t - this.openSince >= this.openHoldMs) {
          this.eyesClosed = false;
          this.openSince = null;
          this.closedSince = null;
        }
      } else {
        this.openSince = null;
      }
      return;
    }

    if (closedEvidence) {
      if (this.closedSince === null) this.closedSince = t;
      if (t - this.closedSince >= this.closedHoldMs) {
        this.eyesClosed = true;
        this.closedSince = null;
        this.openSince = null;
      }
    } else {
      this.closedSince = null;
    }
  }

  private updatePhone(phone: PhoneObservation | null): void {
    const box = phone && phone.detected && phone.box ? phone.box : null;
    if (!box) {
      this.phonePositive = 0;
      this.phoneNegative += 1;
      if (this.phoneNegative >= PHONE_OVERLAY_CLEAR_SAMPLES) this.phoneBox = null;
      return;
    }
    this.phoneNegative = 0;
    this.phonePositive += 1;
    if (this.phoneBox !== null) {
      // Already visible: follow the target box immediately on every positive frame.
      this.phoneBox = cloneBox(box);
    } else if (this.phonePositive >= PHONE_OVERLAY_CONFIRM_SAMPLES) {
      this.phoneBox = cloneBox(box);
    }
  }

  private snapshot(): CameraOverlayState {
    if (this.eyeContours === null) {
      return { ...emptyOverlay(), phoneBox: this.phoneBox ? cloneBox(this.phoneBox) : null };
    }
    return {
      eyeContours: this.eyeContours,
      eyesClosed: this.eyesClosed,
      phoneBox: this.phoneBox ? cloneBox(this.phoneBox) : null,
    };
  }
}

export interface CoverMapping {
  /** Scaled video width/height in overlay CSS pixels. */
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
}

/**
 * Mirrors CSS `object-fit: cover` for a video inside an overlay container, so normalized
 * landmarks/boxes map onto the visible cropped area. Missing video dimensions fall back to
 * the container size (identity mapping for smoke tests).
 */
export function computeCoverMapping(
  containerWidth: number,
  containerHeight: number,
  videoWidth: number,
  videoHeight: number,
): CoverMapping {
  if (
    !isFiniteNumber(containerWidth) ||
    !isFiniteNumber(containerHeight) ||
    containerWidth <= 0 ||
    containerHeight <= 0
  ) {
    return { width: 0, height: 0, offsetX: 0, offsetY: 0 };
  }
  const vw = isFiniteNumber(videoWidth) && videoWidth > 0 ? videoWidth : containerWidth;
  const vh = isFiniteNumber(videoHeight) && videoHeight > 0 ? videoHeight : containerHeight;
  const scale = Math.max(containerWidth / vw, containerHeight / vh);
  const width = vw * scale;
  const height = vh * scale;
  return {
    width,
    height,
    offsetX: (containerWidth - width) / 2,
    offsetY: (containerHeight - height) / 2,
  };
}

/** Maps a normalized (0..1) image-space point to overlay CSS pixels. */
export function mapPointToOverlay(
  point: NormalizedPoint,
  mapping: CoverMapping,
): { x: number; y: number } {
  return {
    x: mapping.offsetX + point.x * mapping.width,
    y: mapping.offsetY + point.y * mapping.height,
  };
}
