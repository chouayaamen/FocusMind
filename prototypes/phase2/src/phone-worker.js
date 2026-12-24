// Phase 2 YOLOS-tiny object detection worker (isolated prototype).
// MediaPipe EfficientDet path runs in public/workers/mediapipe-classic-worker.js.
import { RawImage, env, pipeline } from '@huggingface/transformers';

let yolosDetector = null;

function roundBox(box) {
  return {
    xmin: Math.round(box.xmin * 100) / 100,
    ymin: Math.round(box.ymin * 100) / 100,
    xmax: Math.round(box.xmax * 100) / 100,
    ymax: Math.round(box.ymax * 100) / 100,
  };
}

async function initYolos(options) {
  const device = options.device === 'webgpu' ? 'webgpu' : 'wasm';
  const dtype = options.dtype || (device === 'webgpu' ? 'fp16' : 'q8');

  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = '/models/';
  env.useBrowserCache = false;
  env.useWasmCache = false;
  env.backends.onnx.wasm.proxy = false;
  env.backends.onnx.wasm.wasmPaths = '/wasm/transformers/';
  if (typeof options.threads === 'number') {
    env.backends.onnx.wasm.numThreads = options.threads;
  }

  const t0 = performance.now();
  yolosDetector = await pipeline('object-detection', 'Xenova/yolos-tiny', { device, dtype });
  const initMs = performance.now() - t0;
  return {
    initMs,
    engine: 'yolos',
    device,
    dtype,
    supportedDevices: env.backends.onnx.getSupportedDevices?.(),
    localModelPath: env.localModelPath,
    wasmPaths: env.backends.onnx.wasm.wasmPaths,
    threads: env.backends.onnx.wasm.numThreads,
  };
}

async function detectYolos(bitmap) {
  const t0 = performance.now();
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0);
  const raw = RawImage.fromCanvas(canvas);
  bitmap.close?.();
  const rawResults = await yolosDetector(raw, { threshold: 0.01, percentage: false });
  const detectMs = performance.now() - t0;
  const detections = (Array.isArray(rawResults) ? rawResults : [])
    .map((d) => ({
      label: d.label,
      score: Number(Number(d.score).toFixed(4)),
      box: roundBox(d.box),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 25);
  return { detections, detectMs };
}

self.onmessage = async (event) => {
  const msg = event.data;
  try {
    if (msg.type === 'init') {
      const info = await initYolos(msg.options || {});
      self.postMessage({ id: msg.id, ok: true, info });
    } else if (msg.type === 'detect') {
      const out = await detectYolos(msg.bitmap);
      self.postMessage({ id: msg.id, ok: true, ...out });
    } else if (msg.type === 'close') {
      try {
        await yolosDetector?.dispose?.();
      } catch {
        // ignore
      }
      yolosDetector = null;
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
