import { describe, expect, it } from 'vitest';
import { computeEar, computeHeadPoseFromMatrix, extractBlendshapeMap } from './face-metrics';

interface Point {
  x: number;
  y: number;
}

function landmarksWith(overrides: Record<number, Point>): Point[] {
  const points: Point[] = Array.from({ length: 468 }, () => ({ x: 0, y: 0 }));
  for (const [index, point] of Object.entries(overrides)) {
    points[Number(index)] = point;
  }
  return points;
}

const OPEN_EYES: Record<number, Point> = {
  // Left eye (canonical MediaPipe indices): horizontal 10, two vertical openings of 2.
  33: { x: 0, y: 0 },
  133: { x: 10, y: 0 },
  159: { x: 0, y: 2 },
  145: { x: 0, y: 4 },
  158: { x: 10, y: 2 },
  153: { x: 10, y: 4 },
  // Right eye: same geometry translated.
  362: { x: 20, y: 0 },
  263: { x: 30, y: 0 },
  386: { x: 20, y: 3 },
  374: { x: 20, y: 1 },
  385: { x: 30, y: 3 },
  380: { x: 30, y: 1 },
};

const CLOSED_EYES: Record<number, Point> = {
  ...OPEN_EYES,
  // Vertical openings shrink to 0.25 → EAR = (0.25 + 0.25) / (2 * 10) = 0.025.
  159: { x: 0, y: 4.75 },
  145: { x: 0, y: 5 },
  158: { x: 10, y: 4.75 },
  153: { x: 10, y: 5 },
  386: { x: 20, y: 1.25 },
  374: { x: 20, y: 1 },
  385: { x: 30, y: 1.25 },
  380: { x: 30, y: 1 },
};

// Real matrix measured in Phase 2 for face_open_obama (row-major 4x4, slight pose).
const PHASE2_MATRIX = [
  0.999049, 0.018275, -0.03958, 0, -0.016393, 0.998744, 0.047354, 0, 0.040395, -0.04666, 0.998094,
  0, -0.468556, 22.554993, -75.971748, 1,
];

describe('computeEar', () => {
  it('computes the eye aspect ratio from the canonical eye contour landmarks', () => {
    const open = computeEar(landmarksWith(OPEN_EYES));
    expect(open.earA).toBeCloseTo(0.2, 6);
    expect(open.earB).toBeCloseTo(0.2, 6);
    expect(open.earAvg).toBeCloseTo(0.2, 6);

    const closed = computeEar(landmarksWith(CLOSED_EYES));
    expect(closed.earA).toBeCloseTo(0.025, 6);
    expect(closed.earB).toBeCloseTo(0.025, 6);
    expect(closed.earAvg).toBeCloseTo(0.025, 6);
  });

  it('returns nulls when landmarks are missing or degenerate', () => {
    const empty = computeEar([{ x: 0, y: 0 }]);
    expect(empty).toEqual({ earA: null, earB: null, earAvg: null });

    const degenerate = computeEar(
      landmarksWith({
        ...OPEN_EYES,
        133: { x: 0, y: 0 },
      }),
    );
    // Left eye horizontal distance is zero, right eye stays valid.
    expect(degenerate.earA).toBeNull();
    expect(degenerate.earB).toBeCloseTo(0.2, 6);
    expect(degenerate.earAvg).toBeCloseTo(0.2, 6);
  });
});

describe('extractBlendshapeMap', () => {
  it('maps blendshape category names to scores', () => {
    const map = extractBlendshapeMap([
      {
        categories: [
          { categoryName: 'eyeBlinkLeft', score: 0.68 },
          { categoryName: 'eyeBlinkRight', score: 0.7 },
          { categoryName: 'ignored' },
        ],
      },
    ]);
    expect(map).toEqual({ eyeBlinkLeft: 0.68, eyeBlinkRight: 0.7 });
  });

  it('returns an empty map when classifications are absent', () => {
    expect(extractBlendshapeMap(undefined)).toEqual({});
    expect(extractBlendshapeMap([])).toEqual({});
  });
});

describe('computeHeadPoseFromMatrix', () => {
  it('returns zero angles for an identity rotation', () => {
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    expect(computeHeadPoseFromMatrix(identity)).toEqual({
      yawDeg: 0,
      pitchDeg: 0,
      rollDeg: 0,
      reliable: true,
    });
  });

  it('accepts the MediaPipe Matrix object shape and computes cautious angles', () => {
    const pose = computeHeadPoseFromMatrix({ rows: 4, columns: 4, data: PHASE2_MATRIX });
    expect(pose).not.toBeNull();
    expect(pose?.yawDeg).toBeCloseTo(-2.3, 1);
    expect(pose?.pitchDeg).toBeCloseTo(-2.7, 1);
    expect(pose?.rollDeg).toBeCloseTo(-0.9, 1);
    expect(pose?.reliable).toBe(true);
  });

  it('flags large rotations as unreliable (optional indicator only)', () => {
    const rad = (85 * Math.PI) / 180;
    const yaw85 = [
      1,
      0,
      Math.sin(rad),
      0,
      0,
      1,
      0,
      0,
      -Math.sin(rad),
      0,
      Math.cos(rad),
      0,
      0,
      0,
      0,
      1,
    ];
    const pose = computeHeadPoseFromMatrix(yaw85);
    expect(pose?.yawDeg).toBeCloseTo(85, 0);
    expect(pose?.reliable).toBe(false);
  });

  it('returns null for missing, malformed or non-finite matrices', () => {
    expect(computeHeadPoseFromMatrix(null)).toBeNull();
    expect(computeHeadPoseFromMatrix(undefined)).toBeNull();
    expect(computeHeadPoseFromMatrix([1, 2, 3])).toBeNull();
    expect(computeHeadPoseFromMatrix({ rows: 3, columns: 3, data: PHASE2_MATRIX })).toBeNull();
    const nonFinite = [...PHASE2_MATRIX];
    nonFinite[0] = Number.NaN;
    expect(computeHeadPoseFromMatrix(nonFinite)).toBeNull();
  });
});
