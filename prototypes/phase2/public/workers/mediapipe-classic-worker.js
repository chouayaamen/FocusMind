/* eslint-disable no-undef */
// Phase 2 classic MediaPipe worker prototype.
// Why classic? @mediapipe/tasks-vision 1.5.0's WASM loader loads its Emscripten factory via
// importScripts(); ES-module workers do not attach `ModuleFactory` to the global scope, which
// makes the task fail with "ModuleFactory not set." A classic worker works because importScripts
// executes the Emscripten factory in global scope.
importScripts('/wasm/mediapipe/vision_bundle.js');

const { FaceLandmarker, FilesetResolver, ObjectDetector } = self.Vision;

let faceLandmarker = null;
let objectDetector = null;
let faceMode = 'IMAGE';
let engineer = null;
let taskKind = null;

// ---- Face metrics (prototype-only duplicate of src/face-metrics.js for classic worker use) ----
const EYES = {
  a: { corners: [33, 133], upper: [159, 158], lower: [145, 153] },
  b: { corners: [362, 263], upper: [386, 385], lower: [374, 380] },
};
function dist2d(p, q) {
  if (!p || !q) return null;
  return Math.hypot((p.x ?? 0) - (q.x ?? 0), (p.y ?? 0) - (q.y ?? 0));
}
function earForEye(landmarks, eye) {
  if (!landmarks || landmarks.length <= 386) return null;
  const [c1, c2] = eye.corners;
  const [u1, u2] = eye.upper;
  const [l1, l2] = eye.lower;
  const horizontal = dist2d(landmarks[c1], landmarks[c2]);
  if (!horizontal) return null;
  const v1 = dist2d(landmarks[u1], landmarks[l1]);
  const v2 = dist2d(landmarks[u2], landmarks[l2]);
  return (v1 + v2) / (2 * horizontal);
}
function summarizeFaceResult(result) {
  const faceCount = result?.faceLandmarks?.length ?? 0;
  const landmarks = result?.faceLandmarks?.[0] ?? [];
  const faceShapes = result?.faceBlendshapes?.[0];
  const categories = faceShapes?.categories ?? faceShapes ?? [];
  const map = {};
  for (const c of categories) {
    const name = c.categoryName ?? c.category_name ?? c.displayName;
    if (name != null) map[name] = c.score;
  }
  const eyeKeys = Object.keys(map).filter((k) => /eyeBlink/i.test(k));
  const eyeBlinkLeft = map.eyeBlinkLeft ?? null;
  const eyeBlinkRight = map.eyeBlinkRight ?? null;
  const eyeScores = [eyeBlinkLeft, eyeBlinkRight].filter((v) => typeof v === 'number');
  const eyeBlinkAvg = eyeScores.length ? eyeScores.reduce((a, b) => a + b, 0) / eyeScores.length : null;
  const earA = earForEye(landmarks, EYES.a);
  const earB = earForEye(landmarks, EYES.b);
  const valid = [earA, earB].filter((v) => typeof v === 'number' && Number.isFinite(v));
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
    blendshapeCount: Object.keys(map).length,
    eyeBlinkKeys: eyeKeys,
    eyeBlinkLeft,
    eyeBlinkRight,
    eyeBlinkAvg,
    earA,
    earB,
    earAvg: valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null,
    matrixPresent: Boolean(matrix),
    matrix: matrixValues,
  };
}

async function initFace(msg) {
  faceMode = msg.runningMode === 'VIDEO' ? 'VIDEO' : 'IMAGE';
  const delegate = msg.delegate === 'GPU' ? 'GPU' : 'CPU';
  const t0 = performance.now();
  const vision = await FilesetResolver.forVisionTasks(msg.wasmPath || '/wasm/mediapipe');
  const options = {
    baseOptions: { modelAssetPath: msg.modelPath || '/models/face_landmarker.task', delegate },
    runningMode: faceMode,
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  };
  if (delegate === 'GPU') options.canvas = new OffscreenCanvas(512, 512);
  faceLandmarker = await FaceLandmarker.createFromOptions(vision, options);
  return { initMs: performance.now() - t0, runningMode: faceMode, delegate };
}

async function initObjectDetector(msg) {
  const optionsIn = msg.options || {};
  const delegate = optionsIn.delegate === 'GPU' ? 'GPU' : 'CPU';
  const t0 = performance.now();
  const vision = await FilesetResolver.forVisionTasks(msg.wasmPath || '/wasm/mediapipe');
  const opts = {
    baseOptions: {
      modelAssetPath: optionsIn.modelPath || '/models/efficientdet_lite0_float16.tflite',
      delegate,
    },
    runningMode: 'IMAGE',
    scoreThreshold: optionsIn.scoreThreshold ?? 0.01,
    maxResults: optionsIn.maxResults ?? 20,
  };
  if (delegate === 'GPU') opts.canvas = new OffscreenCanvas(320, 320);
  objectDetector = await ObjectDetector.createFromOptions(vision, opts);
  return {
    initMs: performance.now() - t0,
    engine: 'efficientdet',
    delegate,
    modelPath: opts.baseOptions.modelAssetPath,
  };
}

self.onmessage = async (event) => {
  const msg = event.data;
  try {
    if (msg.type === 'init') {
      const engine = msg.engine || 'face';
      taskKind = engine;
      engineer = engine;
      const info =
        engine === 'efficientdet'
          ? await initObjectDetector(msg)
          : await initFace(msg);
      self.postMessage({ id: msg.id, ok: true, info });
    } else if (msg.type === 'detect') {
      if (taskKind === 'efficientdet') {
        const t0 = performance.now();
        const result = objectDetector.detect(msg.bitmap);
        const detectMs = performance.now() - t0;
        msg.bitmap.close?.();
        const detections = (result.detections || [])
          .map((d) => {
            const cat = d.categories?.[0];
            const b = d.boundingBox || {};
            return {
              label: cat?.categoryName ?? cat?.displayName ?? null,
              score: Number(Number(cat?.score ?? 0).toFixed(4)),
              box: {
                xmin: b.originX,
                ymin: b.originY,
                xmax: (b.originX ?? 0) + (b.width ?? 0),
                ymax: (b.originY ?? 0) + (b.height ?? 0),
              },
            };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 25);
        self.postMessage({ id: msg.id, ok: true, detections, detectMs });
      } else {
        const t0 = performance.now();
        const result =
          faceMode === 'VIDEO'
            ? faceLandmarker.detectForVideo(msg.bitmap, msg.timestampMs)
            : faceLandmarker.detect(msg.bitmap);
        const inferenceMs = performance.now() - t0;
        const summary = summarizeFaceResult(result);
        msg.bitmap.close?.();
        self.postMessage({ id: msg.id, ok: true, summary, inferenceMs });
      }
    } else if (msg.type === 'close') {
      try {
        faceLandmarker?.close?.();
      } catch {}
      try {
        objectDetector?.close?.();
      } catch {}
      faceLandmarker = null;
      objectDetector = null;
      self.postMessage({ id: msg.id, ok: true });
    } else {
      throw new Error(`Unknown message type: ${msg.type}`);
    }
  } catch (error) {
    self.postMessage({
      id: msg.id,
      ok: false,
      error: {
        name: error?.name || 'Error',
        message: String(error?.message ?? error),
        stack: error?.stack ? String(error.stack).slice(0, 2000) : undefined,
      },
    });
  }
};
