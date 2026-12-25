import type { HeadPoseObservation } from './vision';

// MediaPipe FaceMesh canonical eye contour indices (image-space landmark order).
const EYES = {
  a: { corners: [33, 133], upper: [159, 158], lower: [145, 153] },
  b: { corners: [362, 263], upper: [386, 385], lower: [374, 380] },
} as const;

export interface Point2D {
  x?: number;
  y?: number;
  z?: number;
}

function dist2d(p: Point2D | undefined, q: Point2D | undefined): number | null {
  if (!p || !q || typeof p.x !== 'number' || typeof p.y !== 'number') return null;
  if (typeof q.x !== 'number' || typeof q.y !== 'number') return null;
  return Math.hypot(p.x - q.x, p.y - q.y);
}

function earForEye(landmarks: readonly Point2D[], eye: (typeof EYES)['a'] | (typeof EYES)['b']) {
  const maxIndex = Math.max(...eye.corners, ...eye.upper, ...eye.lower);
  if (landmarks.length <= maxIndex) return null;
  const [c1, c2] = eye.corners;
  const [u1, u2] = eye.upper;
  const [l1, l2] = eye.lower;
  const horizontal = dist2d(landmarks[c1], landmarks[c2]);
  if (!horizontal) return null;
  const v1 = dist2d(landmarks[u1], landmarks[l1]);
  const v2 = dist2d(landmarks[u2], landmarks[l2]);
  if (v1 === null || v2 === null) return null;
  return (v1 + v2) / (2 * horizontal);
}

export function computeEar(landmarks: readonly Point2D[]): {
  earA: number | null;
  earB: number | null;
  earAvg: number | null;
} {
  const earA = earForEye(landmarks, EYES.a);
  const earB = earForEye(landmarks, EYES.b);
  const valid = [earA, earB].filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v),
  );
  return {
    earA,
    earB,
    earAvg: valid.length > 0 ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null,
  };
}

export function extractBlendshapeMap(
  classifications:
    | ReadonlyArray<{ categories?: ReadonlyArray<{ categoryName?: string; score?: number }> }>
    | undefined,
): Record<string, number> {
  const categories = classifications?.[0]?.categories ?? [];
  const map: Record<string, number> = {};
  for (const category of categories) {
    if (typeof category.categoryName === 'string' && typeof category.score === 'number') {
      map[category.categoryName] = category.score;
    }
  }
  return map;
}

export interface MediaPipeMatrixLike {
  rows?: number;
  columns?: number;
  data?: number[];
}

function asMatrixData(
  matrix: MediaPipeMatrixLike | readonly number[] | null | undefined,
): number[] | null {
  if (!matrix) return null;
  if (Array.isArray(matrix)) {
    return matrix.length === 16 && matrix.every((v) => typeof v === 'number') ? [...matrix] : null;
  }
  const candidate = matrix as MediaPipeMatrixLike;
  if (candidate.rows === 4 && candidate.columns === 4 && Array.isArray(candidate.data)) {
    return candidate.data.length === 16 && candidate.data.every((v) => typeof v === 'number')
      ? [...candidate.data]
      : null;
  }
  return null;
}

const toDeg = (radians: number) => (radians * 180) / Math.PI;
const round1 = (value: number) => Math.round(value * 10) / 10;

/**
 * Derives cautious yaw/pitch/roll estimates (degrees) from MediaPipe's 4x4 row-major facial
 * transformation matrix (upper-left 3x3 is rotation; translation in last row).
 *
 * LIMITS: sensitive to face angle/occlusion/roll convention, mirroring and extreme poses.
 * This is an optional experimental indicator only — never proof of distraction and never used
 * for alerts or the Focus Score by default.
 */
export function computeHeadPoseFromMatrix(
  matrix: MediaPipeMatrixLike | readonly number[] | null | undefined,
): HeadPoseObservation | null {
  const d = asMatrixData(matrix);
  if (!d) return null;
  const r00 = d[0]!;
  const r02 = d[2]!;
  const r10 = d[4]!;
  const r21 = d[9]!;
  const r22 = d[10]!;
  // Row-major rotation matrix: roll (Z), yaw (Y), pitch (X) approximations; see worker mirror.
  const yaw = toDeg(Math.atan2(r02, r22));
  const pitch = toDeg(Math.atan2(r21, r22));
  const roll = toDeg(Math.atan2(r10, r00));
  if (![yaw, pitch, roll].every((value) => Number.isFinite(value))) return null;
  const reliable = Math.abs(yaw) <= 80 && Math.abs(pitch) <= 60 && Math.abs(roll) <= 90;
  return {
    yawDeg: round1(yaw),
    pitchDeg: round1(pitch),
    rollDeg: round1(roll),
    reliable,
  };
}
