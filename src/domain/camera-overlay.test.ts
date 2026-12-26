import { describe, expect, it } from 'vitest';
import {
  CameraOverlayTracker,
  EYE_OVERLAY_CLOSED_HOLD_MS,
  computeCoverMapping,
  mapPointToOverlay,
} from './camera-overlay';
import { DEFAULT_TEMPORAL_CONFIG } from './settings';
import type { EyeContours, FaceObservation, FrameObservation, PhoneObservation } from './vision';

const CONTOURS: EyeContours = {
  left: [
    { x: 0.6, y: 0.4 },
    { x: 0.62, y: 0.39 },
    { x: 0.64, y: 0.4 },
    { x: 0.62, y: 0.41 },
  ],
  right: [
    { x: 0.36, y: 0.4 },
    { x: 0.38, y: 0.39 },
    { x: 0.4, y: 0.4 },
    { x: 0.38, y: 0.41 },
  ],
};

function face(
  eyes: 'open' | 'closed' | 'absent',
  contours: EyeContours | null = CONTOURS,
): FaceObservation {
  if (eyes === 'absent') {
    return {
      status: 'absent',
      faceCount: 0,
      eyeBlinkLeft: null,
      eyeBlinkRight: null,
      eyeBlinkAvg: null,
      earAvg: null,
      earA: null,
      earB: null,
      poseMatrixPresent: false,
      headPose: null,
      inferenceMs: 5,
      eyeContours: null,
    };
  }
  const closed = eyes === 'closed';
  return {
    status: 'detected',
    faceCount: 1,
    eyeBlinkLeft: closed ? 0.69 : 0.11,
    eyeBlinkRight: closed ? 0.69 : 0.11,
    eyeBlinkAvg: closed ? 0.69 : 0.11,
    earAvg: closed ? 0.05 : 0.28,
    earA: closed ? 0.05 : 0.28,
    earB: closed ? 0.05 : 0.28,
    poseMatrixPresent: true,
    headPose: { yawDeg: 0, pitchDeg: 0, rollDeg: 0, reliable: true },
    inferenceMs: 5,
    eyeContours: contours,
  };
}

function phone(
  detected: boolean,
  box: PhoneObservation['box'] = { xMin: 0.3, yMin: 0.25, xMax: 0.55, yMax: 0.7 },
): PhoneObservation {
  return {
    detected,
    maxScore: detected ? 0.8 : 0.05,
    box,
    inferenceMs: 20,
  };
}

function observation(
  at: number,
  eyes: 'open' | 'closed' | 'absent',
  phoneObs: PhoneObservation = phone(false, null),
): FrameObservation {
  return {
    protocol: 'fm-vision-v1',
    sessionId: 'overlay-session',
    generation: 1,
    frameId: Math.round(at / 250),
    capturedAt: at,
    processedAt: at + 60,
    processingMs: 55,
    face: face(eyes),
    phone: phoneObs,
    issues: [],
  };
}

describe('CameraOverlayTracker', () => {
  it('starts green, ignores short blinks, turns red only for sustained closure, then returns green', () => {
    const tracker = new CameraOverlayTracker(DEFAULT_TEMPORAL_CONFIG);
    let t = 0;
    const feed = (eyes: 'open' | 'closed' | 'absent') => {
      const state = tracker.update(observation(t, eyes));
      t += 250;
      return state;
    };

    // Open eyes: contours exposed, both eyes green (eyesClosed false).
    expect(feed('open')).toMatchObject({
      eyeContours: CONTOURS,
      eyesClosed: false,
      phoneBox: null,
    });
    expect(feed('open').eyesClosed).toBe(false);
    expect(feed('open').eyesClosed).toBe(false);

    // Single-frame blink: stays open (median filter + hold time).
    expect(feed('closed').eyesClosed).toBe(false);
    expect(feed('open').eyesClosed).toBe(false);
    expect(feed('open').eyesClosed).toBe(false);
    expect(feed('open').eyesClosed).toBe(false);

    // Two-frame blink (500 ms): must still not turn red.
    expect(feed('closed').eyesClosed).toBe(false);
    expect(feed('closed').eyesClosed).toBe(false);
    expect(feed('open').eyesClosed).toBe(false);
    expect(feed('open').eyesClosed).toBe(false);
    expect(feed('open').eyesClosed).toBe(false);

    // Sustained closure: red only after the hold time has elapsed.
    expect(feed('closed').eyesClosed).toBe(false);
    expect(feed('closed').eyesClosed).toBe(false);
    expect(feed('closed').eyesClosed).toBe(false);
    const red = feed('closed');
    expect(red.eyesClosed).toBe(true);
    expect(red.eyeContours).toBe(CONTOURS);
    expect(EYE_OVERLAY_CLOSED_HOLD_MS).toBe(500);

    // Sustained reopening: stays red while the median window still remembers closure,
    // then returns green once reopening has been sustained for eyeReleaseMs (250 ms).
    expect(feed('open').eyesClosed).toBe(true);
    expect(feed('open').eyesClosed).toBe(true);
    expect(feed('open').eyesClosed).toBe(false);
  });

  it('clears eye contours when no face is detected and starts green when a face returns', () => {
    const tracker = new CameraOverlayTracker(DEFAULT_TEMPORAL_CONFIG);
    tracker.update(observation(0, 'open'));
    tracker.update(observation(250, 'closed'));
    tracker.update(observation(500, 'closed'));
    tracker.update(observation(750, 'closed'));
    expect(tracker.update(observation(1000, 'closed')).eyesClosed).toBe(true);

    const absent = tracker.update(observation(1250, 'absent'));
    expect(absent.eyeContours).toBeNull();
    expect(absent.eyesClosed).toBe(false);

    const back = tracker.update(observation(1500, 'open'));
    expect(back.eyeContours).toBe(CONTOURS);
    expect(back.eyesClosed).toBe(false);
  });

  it('resets eye smoothing after an observation gap longer than the reset threshold', () => {
    const tracker = new CameraOverlayTracker(DEFAULT_TEMPORAL_CONFIG);
    tracker.update(observation(0, 'closed'));
    tracker.update(observation(250, 'closed'));
    tracker.update(observation(500, 'closed'));
    expect(tracker.update(observation(750, 'closed')).eyesClosed).toBe(true);

    const gap = tracker.update(observation(3000, 'closed'));
    expect(gap.eyesClosed).toBe(false);
  });

  it('shows the red phone box after two consecutive detections and clears it after two misses', () => {
    const tracker = new CameraOverlayTracker(DEFAULT_TEMPORAL_CONFIG);
    const box = { xMin: 0.3, yMin: 0.25, xMax: 0.55, yMax: 0.7 };
    expect(tracker.update(observation(0, 'open', phone(true, box))).phoneBox).toBeNull();
    expect(tracker.update(observation(250, 'open', phone(true, box))).phoneBox).toEqual(box);
    expect(
      tracker.update(observation(500, 'open', phone(true, { ...box, xMin: 0.32 }))).phoneBox,
    ).toMatchObject({ xMin: 0.32 });
    expect(tracker.update(observation(750, 'open', phone(false, null))).phoneBox).not.toBeNull();
    expect(tracker.update(observation(1000, 'open', phone(false, null))).phoneBox).toBeNull();
  });

  it('treats a below-threshold phone detection (even with a box) as a miss', () => {
    const tracker = new CameraOverlayTracker(DEFAULT_TEMPORAL_CONFIG);
    tracker.update(observation(0, 'open', phone(true)));
    const notDetected = tracker.update(observation(250, 'open', phone(false)));
    expect(notDetected.phoneBox).toBeNull();
  });
});

describe('camera overlay coordinate mapping', () => {
  it('mirrors object-fit: cover cropping for a 4:3 camera in a 16:9 container', () => {
    const mapping = computeCoverMapping(1280, 720, 640, 480);
    expect(mapping).toEqual({ width: 1280, height: 960, offsetX: 0, offsetY: -120 });
    expect(mapPointToOverlay({ x: 0.5, y: 0.5 }, mapping)).toEqual({ x: 640, y: 360 });
    expect(mapPointToOverlay({ x: 0, y: 0 }, mapping)).toEqual({ x: 0, y: -120 });
    expect(mapPointToOverlay({ x: 1, y: 1 }, mapping)).toEqual({ x: 1280, y: 840 });
  });

  it('crops left/right when the container is narrower than the camera image', () => {
    const mapping = computeCoverMapping(640, 640, 1280, 720);
    expect(mapping.height).toBe(640);
    expect(mapping.width).toBeCloseTo(1137.7778, 3);
    expect(mapping.offsetY).toBe(0);
    expect(mapping.offsetX).toBeCloseTo(-248.8889, 3);
    expect(mapPointToOverlay({ x: 0, y: 0.5 }, mapping)).toEqual({
      x: mapping.offsetX,
      y: 320,
    });
  });

  it('falls back to an identity mapping when video/container dimensions are unavailable', () => {
    expect(computeCoverMapping(0, 0, 640, 480)).toEqual({
      width: 0,
      height: 0,
      offsetX: 0,
      offsetY: 0,
    });
    expect(computeCoverMapping(320, 180, 0, 0)).toEqual({
      width: 320,
      height: 180,
      offsetX: 0,
      offsetY: 0,
    });
  });
});
