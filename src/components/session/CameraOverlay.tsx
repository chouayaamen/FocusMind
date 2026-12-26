import { useEffect, useRef, type RefObject } from 'react';
import {
  computeCoverMapping,
  mapPointToOverlay,
  type CameraOverlayState,
} from '../../domain/camera-overlay';
import type { EyeContours, NormalizedBox, NormalizedPoint } from '../../domain/vision';

interface CameraOverlayProps {
  overlay: CameraOverlayState | null;
  videoRef: RefObject<HTMLVideoElement | null>;
}

interface TargetOverlay {
  eyeContours: EyeContours | null;
  eyesClosed: boolean;
  phoneBox: NormalizedBox | null;
}

interface RenderState {
  left: NormalizedPoint[] | null;
  right: NormalizedPoint[] | null;
  eyeAlpha: number;
  /** 0 = open (green), 1 = closed (red), interpolated for a smooth transition. */
  closedMix: number;
  phoneBox: NormalizedBox | null;
  phoneAlpha: number;
}

const OPEN_RGB = [34, 197, 94] as const;
const CLOSED_RGB = [239, 68, 68] as const;
const PHONE_RGB = [239, 68, 68] as const;
const HALO_COLOR = 'rgba(2, 6, 23, 0.82)';
const POINT_EPS = 0.0006;
const BOX_EPS = 0.0008;
const MORPH_FACTOR = 0.35;
const ALPHA_FACTOR = 0.28;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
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

function targetFrom(overlay: CameraOverlayState | null): TargetOverlay {
  if (!overlay) return { eyeContours: null, eyesClosed: false, phoneBox: null };
  const box = overlay.phoneBox;
  const validBox =
    box && [box.xMin, box.yMin, box.xMax, box.yMax].every(isFiniteNumber) ? box : null;
  return {
    eyeContours: validContours(overlay.eyeContours),
    eyesClosed: overlay.eyesClosed === true,
    phoneBox: validBox,
  };
}

function copyPoint(point: NormalizedPoint): NormalizedPoint {
  return { x: point.x, y: point.y };
}

function stepPoints(
  current: NormalizedPoint[],
  target: readonly NormalizedPoint[],
  instant: boolean,
): boolean {
  let settled = true;
  for (let index = 0; index < current.length; index += 1) {
    const from = current[index];
    const to = target[index];
    if (!from || !to) continue;
    if (instant) {
      from.x = to.x;
      from.y = to.y;
      continue;
    }
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    if (Math.abs(dx) <= POINT_EPS && Math.abs(dy) <= POINT_EPS) {
      from.x = to.x;
      from.y = to.y;
      continue;
    }
    from.x += dx * MORPH_FACTOR;
    from.y += dy * MORPH_FACTOR;
    settled = false;
  }
  return settled;
}

function stepBox(
  current: NormalizedBox | null,
  target: NormalizedBox | null,
  instant: boolean,
): { box: NormalizedBox | null; settled: boolean } {
  if (!target) return { box: current, settled: current === null };
  if (!current || instant) {
    return { box: { ...target }, settled: true };
  }
  let settled = true;
  const keys: ReadonlyArray<keyof NormalizedBox> = ['xMin', 'yMin', 'xMax', 'yMax'];
  for (const key of keys) {
    const diff = target[key] - current[key];
    if (Math.abs(diff) <= BOX_EPS) {
      current[key] = target[key];
    } else {
      current[key] += diff * MORPH_FACTOR;
      settled = false;
    }
  }
  return { box: current, settled };
}

function stepAlpha(
  current: number,
  target: number,
  instant: boolean,
): { value: number; settled: boolean } {
  if (instant) return { value: target, settled: true };
  if (Math.abs(target - current) < 0.01) return { value: target, settled: true };
  const value = current + (target - current) * ALPHA_FACTOR;
  if (Math.abs(target - value) < 0.01) return { value: target, settled: true };
  return { value, settled: false };
}

/** Advances the interpolated render state toward the latest target; returns true when settled. */
function stepRender(render: RenderState, target: TargetOverlay, instant: boolean): boolean {
  let settled = true;

  if (target.eyeContours) {
    const targetLeft = target.eyeContours.left;
    const targetRight = target.eyeContours.right;
    const sameShape =
      render.left !== null &&
      render.right !== null &&
      render.left.length === targetLeft.length &&
      render.right.length === targetRight.length;
    if (!sameShape) {
      render.left = targetLeft.map(copyPoint);
      render.right = targetRight.map(copyPoint);
    } else {
      const leftSettled = stepPoints(render.left as NormalizedPoint[], targetLeft, instant);
      const rightSettled = stepPoints(render.right as NormalizedPoint[], targetRight, instant);
      if (!leftSettled || !rightSettled) settled = false;
    }
    const alpha = stepAlpha(render.eyeAlpha, 1, instant);
    render.eyeAlpha = alpha.value;
    if (!alpha.settled) settled = false;
    const mix = stepAlpha(render.closedMix, target.eyesClosed ? 1 : 0, instant);
    render.closedMix = mix.value;
    if (!mix.settled) settled = false;
  } else {
    if (render.eyeAlpha > 0) {
      const alpha = stepAlpha(render.eyeAlpha, 0, instant);
      render.eyeAlpha = alpha.value;
      if (!alpha.settled) settled = false;
    }
    if (render.eyeAlpha === 0) {
      render.left = null;
      render.right = null;
    }
  }

  if (target.phoneBox) {
    const box = stepBox(render.phoneBox, target.phoneBox, instant);
    render.phoneBox = box.box;
    if (!box.settled) settled = false;
    const alpha = stepAlpha(render.phoneAlpha, 1, instant);
    render.phoneAlpha = alpha.value;
    if (!alpha.settled) settled = false;
  } else {
    if (render.phoneAlpha > 0) {
      const alpha = stepAlpha(render.phoneAlpha, 0, instant);
      render.phoneAlpha = alpha.value;
      if (!alpha.settled) settled = false;
    }
    if (render.phoneAlpha === 0) render.phoneBox = null;
  }

  return settled;
}

function rgba(rgb: readonly [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function mixRgb(
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  mix: number,
): [number, number, number] {
  const t = Math.min(1, Math.max(0, mix));
  return [
    Math.round(from[0] + (to[0] - from[0]) * t),
    Math.round(from[1] + (to[1] - from[1]) * t),
    Math.round(from[2] + (to[2] - from[2]) * t),
  ];
}

function traceLoop(
  ctx: CanvasRenderingContext2D,
  points: readonly NormalizedPoint[],
  mapping: ReturnType<typeof computeCoverMapping>,
): void {
  ctx.beginPath();
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    if (!point) continue;
    const mapped = mapPointToOverlay(point, mapping);
    if (index === 0) ctx.moveTo(mapped.x, mapped.y);
    else ctx.lineTo(mapped.x, mapped.y);
  }
  ctx.closePath();
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  dpr: number,
  mapping: ReturnType<typeof computeCoverMapping>,
  render: RenderState,
): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  if (mapping.width <= 0 || mapping.height <= 0) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Both eyes share one smoothed state: green when open, red when sustained closure.
  if (render.left && render.right && render.eyeAlpha > 0) {
    const color = mixRgb(OPEN_RGB, CLOSED_RGB, render.closedMix);
    for (const contour of [render.left, render.right]) {
      // Dark halo keeps the contour readable on both bright and dark video.
      traceLoop(ctx, contour, mapping);
      ctx.save();
      ctx.globalAlpha = render.eyeAlpha;
      ctx.shadowBlur = 0;
      ctx.strokeStyle = HALO_COLOR;
      ctx.lineWidth = 5.5;
      ctx.stroke();
      // Colored core with a subtle glow.
      ctx.strokeStyle = rgba(color, 1);
      ctx.lineWidth = 2.6;
      ctx.shadowColor = rgba(color, 0.9);
      ctx.shadowBlur = 9;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Phone: red rounded box.
  if (render.phoneBox && render.phoneAlpha > 0) {
    const topLeft = mapPointToOverlay(
      { x: render.phoneBox.xMin, y: render.phoneBox.yMin },
      mapping,
    );
    const bottomRight = mapPointToOverlay(
      { x: render.phoneBox.xMax, y: render.phoneBox.yMax },
      mapping,
    );
    const width = Math.max(0, bottomRight.x - topLeft.x);
    const height = Math.max(0, bottomRight.y - topLeft.y);
    if (width > 0 && height > 0) {
      traceRoundedRect(
        ctx,
        topLeft.x,
        topLeft.y,
        width,
        height,
        Math.min(16, width * 0.18, height * 0.18),
      );
      ctx.save();
      ctx.globalAlpha = render.phoneAlpha;
      ctx.shadowBlur = 0;
      ctx.strokeStyle = HALO_COLOR;
      ctx.lineWidth = 5.5;
      ctx.stroke();
      ctx.strokeStyle = rgba(PHONE_RGB, 1);
      ctx.lineWidth = 2.8;
      ctx.shadowColor = rgba(PHONE_RGB, 0.9);
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.restore();
    }
  }
}

/**
 * Live on-device camera analysis overlay drawn above the session preview:
 * - both eye outlines green when open, red when sustained closure (smoothed; normal blinks stay green);
 * - red rounded contour around a detected phone.
 *
 * Coordinates are normalized landmarks mapped to the same `object-fit: cover` area as the video.
 * The canvas and preview are both CSS-mirrored for a selfie view. Rendering is local-only and
 * nothing here is persisted or transmitted.
 */
export function CameraOverlay({ overlay, videoRef }: CameraOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderRef = useRef<RenderState>({
    left: null,
    right: null,
    eyeAlpha: 0,
    closedMix: 0,
    phoneBox: null,
    phoneAlpha: 0,
  });

  useEffect(() => {
    const target = targetFrom(overlay);
    const render = renderRef.current;
    const hasTarget = Boolean(target.eyeContours || target.phoneBox);
    const hasContent = Boolean(
      render.left || render.phoneBox || render.eyeAlpha > 0 || render.phoneAlpha > 0,
    );
    if (!hasTarget && !hasContent) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const paint = (instant: boolean): boolean => {
      const currentCanvas = canvasRef.current;
      if (!currentCanvas) return true;
      const ctx = currentCanvas.getContext('2d');
      if (!ctx) return true;

      const host = currentCanvas.parentElement;
      const cssWidth = host?.clientWidth ?? 0;
      const cssHeight = host?.clientHeight ?? 0;
      const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const pixelWidth = Math.max(0, Math.round(cssWidth * dpr));
      const pixelHeight = Math.max(0, Math.round(cssHeight * dpr));
      if (currentCanvas.width !== pixelWidth || currentCanvas.height !== pixelHeight) {
        currentCanvas.width = pixelWidth;
        currentCanvas.height = pixelHeight;
      }

      const video = videoRef.current;
      const mapping = computeCoverMapping(
        cssWidth,
        cssHeight,
        video?.videoWidth ?? 0,
        video?.videoHeight ?? 0,
      );
      const settled = stepRender(renderRef.current, target, instant);
      drawOverlay(ctx, pixelWidth, pixelHeight, dpr, mapping, renderRef.current);
      return settled;
    };

    if (reducedMotion || typeof requestAnimationFrame !== 'function') {
      paint(true);
      return;
    }

    let cancelled = false;
    let rafId = 0;
    const frame = () => {
      if (cancelled) return;
      const settled = paint(false);
      if (!settled) rafId = requestAnimationFrame(frame);
    };
    frame();
    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [overlay, videoRef]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="session-camera-overlay"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full [transform:scaleX(-1)]"
    />
  );
}
