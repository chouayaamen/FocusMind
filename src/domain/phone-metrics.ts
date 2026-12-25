import type { NormalizedBox, PhoneObservation } from './vision';

export interface DetectorCategoryLike {
  categoryName?: string;
  displayName?: string;
  score?: number;
}

export interface DetectorBoundingBoxLike {
  originX?: number;
  originY?: number;
  width?: number;
  height?: number;
}

export interface DetectionLike {
  categories?: readonly DetectorCategoryLike[];
  boundingBox?: DetectorBoundingBoxLike;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

/**
 * Pure reduction of MediaPipe ObjectDetector output to a single phone observation.
 * Only the COCO class `cell phone` is retained; all other classes are discarded. The maximum
 * score is always returned, while `detected` only reflects the configured threshold.
 * Presence of a visible phone is an observation ("phone detected"), never proof of phone use.
 */
export function summarizePhoneDetections(
  detections: readonly DetectionLike[] | undefined,
  threshold: number,
  dimensions?: { width: number; height: number },
): PhoneObservation {
  const safeThreshold = Number.isFinite(threshold) ? clamp01(threshold) : 0.2;
  const width = dimensions && dimensions.width > 0 ? dimensions.width : null;
  const height = dimensions && dimensions.height > 0 ? dimensions.height : null;
  let maxScore = 0;
  let box: NormalizedBox | null = null;

  for (const detection of detections ?? []) {
    for (const category of detection.categories ?? []) {
      const name = category.categoryName ?? category.displayName;
      if (name !== 'cell phone') continue;
      const score =
        typeof category.score === 'number' && Number.isFinite(category.score) ? category.score : 0;
      if (score > maxScore) {
        maxScore = score;
        const raw = detection.boundingBox;
        if (raw && width !== null && height !== null) {
          const x = Math.min(Math.max(raw.originX ?? 0, 0), width);
          const y = Math.min(Math.max(raw.originY ?? 0, 0), height);
          const w = Math.max(0, raw.width ?? 0);
          const h = Math.max(0, raw.height ?? 0);
          box = {
            xMin: round4(clamp01(x / width)),
            yMin: round4(clamp01(y / height)),
            xMax: round4(clamp01((x + w) / width)),
            yMax: round4(clamp01((y + h) / height)),
          };
        } else {
          box = null;
        }
      }
    }
  }

  return {
    detected: maxScore >= safeThreshold,
    maxScore: round4(maxScore),
    box,
    inferenceMs: 0,
  };
}
