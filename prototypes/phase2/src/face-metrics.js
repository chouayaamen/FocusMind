// Shared pure landmark/eye metric helpers for the Phase 2 face prototype.
// These are feasibility heuristics, NOT validated product thresholds.

// MediaPipe FaceMesh canonical eye contour indices (image-space convention).
const EYES = {
  a: { corners: [33, 133], upper: [159, 158], lower: [145, 153] },
  b: { corners: [362, 263], upper: [386, 385], lower: [374, 380] },
};

function dist2d(p, q) {
  if (!p || !q) return null;
  return Math.hypot((p.x ?? 0) - (q.x ?? 0), (p.y ?? 0) - (q.y ?? 0));
}

export function computeEarForEye(landmarks, eye) {
  if (!landmarks || landmarks.length <= Math.max(...eye.corners, ...eye.upper, ...eye.lower)) return null;
  const [c1, c2] = eye.corners;
  const [u1, u2] = eye.upper;
  const [l1, l2] = eye.lower;
  const horizontal = dist2d(landmarks[c1], landmarks[c2]);
  if (!horizontal) return null;
  const v1 = dist2d(landmarks[u1], landmarks[l1]);
  const v2 = dist2d(landmarks[u2], landmarks[l2]);
  if (v1 == null || v2 == null) return null;
  return (v1 + v2) / (2 * horizontal);
}

export function computeEar(landmarks) {
  const earA = computeEarForEye(landmarks, EYES.a);
  const earB = computeEarForEye(landmarks, EYES.b);
  const valid = [earA, earB].filter((v) => typeof v === 'number' && Number.isFinite(v));
  return {
    earA,
    earB,
    earAvg: valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null,
  };
}

export function extractBlendshapeMap(result) {
  const faceShapes = result?.faceBlendshapes?.[0];
  const categories = faceShapes?.categories ?? faceShapes ?? [];
  const map = {};
  for (const c of categories) {
    const name = c.categoryName ?? c.category_name ?? c.displayName;
    if (name != null) map[name] = c.score;
  }
  return map;
}

export function summarizeFaceResult(result) {
  const faceCount = result?.faceLandmarks?.length ?? 0;
  const landmarks = result?.faceLandmarks?.[0] ?? [];
  const blendshapeMap = extractBlendshapeMap(result);
  const eyeKeys = Object.keys(blendshapeMap).filter((k) => /eyeBlink/i.test(k));
  const eyeBlinkLeft = blendshapeMap.eyeBlinkLeft ?? null;
  const eyeBlinkRight = blendshapeMap.eyeBlinkRight ?? null;
  const eyeScores = [eyeBlinkLeft, eyeBlinkRight].filter((v) => typeof v === 'number');
  const eyeBlinkAvg = eyeScores.length ? eyeScores.reduce((a, b) => a + b, 0) / eyeScores.length : null;
  const ear = computeEar(landmarks);
  const matrix = result?.facialTransformationMatrixes?.[0] ?? null;
  let matrixValues = null;
  if (matrix) {
    try {
      matrixValues = Array.from(matrix, (v) => (typeof v === 'number' ? Number(v.toFixed(6)) : v));
    } catch {
      matrixValues = null;
    }
  }
  return {
    faceCount,
    landmarkCount: landmarks.length,
    blendshapeCount: Object.keys(blendshapeMap).length,
    eyeBlinkKeys: eyeKeys,
    eyeBlinkLeft,
    eyeBlinkRight,
    eyeBlinkAvg,
    ...ear,
    matrixPresent: Boolean(matrix),
    matrix: matrixValues,
  };
}
