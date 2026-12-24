// Phase 2 benchmark harness: main-thread vs Web Worker inference and heartbeat gaps.
import { RawImage, env, pipeline } from '@huggingface/transformers';

const statusEl = document.querySelector('#status');
const outEl = document.querySelector('#out');

function setStatus(text, cls = '') {
  statusEl.textContent = text;
  statusEl.className = `status ${cls}`;
}

function fixtureUrl(entry) {
  return entry.file.startsWith('/') ? entry.file : `/fixtures/${entry.file}`;
}

async function manifestEntry(fixtureId) {
  const res = await fetch('/fixtures/manifest.json', { cache: 'no-store' });
  const manifest = await res.json();
  const entry = (manifest.fixtures || []).find((f) => f.id === fixtureId);
  if (!entry) throw new Error(`Unknown fixture: ${fixtureId}`);
  return entry;
}

function createDetectionWorker() {
  const worker = new Worker(new URL('./phone-worker.js', import.meta.url), { type: 'module' });
  let seq = 0;
  const pending = new Map();
  worker.onmessage = (event) => {
    const msg = event.data;
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    if (msg.ok) p.resolve(msg);
    else p.reject(Object.assign(new Error(msg.error?.message || 'Worker error'), { name: msg.error?.name }));
  };
  worker.onerror = (event) => {
    for (const p of pending.values()) p.reject(new Error(event.message || 'Worker runtime error'));
    pending.clear();
  };
  const call = (payload, transfer = []) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      worker.postMessage({ ...payload, id }, transfer);
    });
  return {
    async init(engine, options = {}) {
      return (await call({ type: 'init', engine, options })).info;
    },
    async detect(bitmap) {
      const msg = await call({ type: 'detect', bitmap }, [bitmap]);
      return { detections: msg.detections, detectMs: msg.detectMs };
    },
    async close() {
      try {
        await call({ type: 'close' });
      } finally {
        worker.terminate();
      }
    },
  };
}

function startHeartbeat(intervalMs = 10) {
  const ticks = [];
  const start = performance.now();
  const timer = setInterval(() => ticks.push(performance.now()), intervalMs);
  return {
    stop() {
      clearInterval(timer);
      const end = performance.now();
      const gaps = [];
      for (let i = 1; i < ticks.length; i++) gaps.push(ticks[i] - ticks[i - 1]);
      const maxGapMs = gaps.length ? Math.max(...gaps) : null;
      const meanGapMs = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null;
      return {
        durationMs: end - start,
        tickCount: ticks.length,
        maxGapMs: maxGapMs == null ? null : Math.round(maxGapMs * 100) / 100,
        meanGapMs: meanGapMs == null ? null : Math.round(meanGapMs * 100) / 100,
        gapsOver50ms: gaps.filter((g) => g > 50).length,
      };
    },
  };
}

function configureTransformersEnv(device, dtype) {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = '/models/';
  env.useBrowserCache = false;
  env.useWasmCache = false;
  env.backends.onnx.wasm.proxy = false;
  env.backends.onnx.wasm.wasmPaths = '/wasm/transformers/';
  return { device, dtype };
}

function getHeap() {
  if (typeof performance !== 'undefined' && performance.memory) {
    return {
      usedJSHeapSize: performance.memory.usedJSHeapSize,
      totalJSHeapSize: performance.memory.totalJSHeapSize,
      jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
    };
  }
  return null;
}

async function workerYolos({ device = 'wasm', dtype = 'q8', fixtureId = 'phone_hand_blank', iterations = 5, warmup = 1 } = {}) {
  const entry = await manifestEntry(fixtureId);
  const imgRes = await fetch(fixtureUrl(entry));
  const blob = await imgRes.blob();
  const baseBitmap = await createImageBitmap(blob);
  const client = createDetectionWorker('yolos');
  const heapBefore = getHeap();
  try {
    const info = await client.init('yolos', { device, dtype });
    for (let i = 0; i < warmup; i++) {
      const bmp = await createImageBitmap(baseBitmap);
      await client.detect(bmp);
    }
    const heapAfterInit = getHeap();
    const hb = startHeartbeat();
    const samples = [];
    for (let i = 0; i < iterations; i++) {
      const bmp = await createImageBitmap(baseBitmap);
      const out = await client.detect(bmp);
      samples.push({ detectMs: out.detectMs, count: out.detections.length });
    }
    const heartbeat = hb.stop();
    const heapAfter = getHeap();
    baseBitmap.close?.();
    return {
      run: { mode: 'worker', device, dtype, fixtureId, warmup, iterations, init: info },
      heartbeat,
      memory: { before: heapBefore, afterInit: heapAfterInit, after: heapAfter, metric: 'performance.memory JS heap (not total process RSS)' },
      samples,
    };
  } finally {
    try {
      await client.close();
    } catch {
      // ignore
    }
  }
}

async function mainYolos({ device = 'wasm', dtype = 'q8', fixtureId = 'phone_hand_blank', iterations = 3, warmup = 1 } = {}) {
  const entry = await manifestEntry(fixtureId);
  const imgRes = await fetch(fixtureUrl(entry));
  const blob = await imgRes.blob();
  const baseBitmap = await createImageBitmap(blob);
  const heapBefore = getHeap();
  configureTransformersEnv(device, dtype);
  const t0 = performance.now();
  const detector = await pipeline('object-detection', 'Xenova/yolos-tiny', { device, dtype });
  const initMs = performance.now() - t0;
  const canvas = document.createElement('canvas');
  canvas.width = baseBitmap.width;
  canvas.height = baseBitmap.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(baseBitmap, 0, 0);
  const raw = RawImage.fromCanvas(canvas);
  for (let i = 0; i < warmup; i++) await detector(raw, { threshold: 0.01, percentage: false });
  const heapAfterInit = getHeap();
  const hb = startHeartbeat();
  const samples = [];
  for (let i = 0; i < iterations; i++) {
    const t = performance.now();
    const res = await detector(raw, { threshold: 0.01, percentage: false });
    samples.push({ detectMs: performance.now() - t, count: Array.isArray(res) ? res.length : 0 });
  }
  const heartbeat = hb.stop();
  const heapAfter = getHeap();
  baseBitmap.close?.();
  await detector.dispose?.();
  return {
    run: { mode: 'main', device, dtype, fixtureId, warmup, iterations, initMs },
    heartbeat,
    memory: { before: heapBefore, afterInit: heapAfterInit, after: heapAfter, metric: 'performance.memory JS heap (not total process RSS)' },
    samples,
  };
}

async function gpuAdapter() {
  if (!navigator.gpu) return { available: false, reason: 'navigator.gpu missing' };
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return { available: false, reason: 'requestAdapter returned null' };
    const info = adapter.info || {};
    return {
      available: true,
      info: {
        vendor: info.vendor,
        architecture: info.architecture,
        device: info.device,
        description: info.description,
      },
      features: Array.from(adapter.features || []),
    };
  } catch (e) {
    return { available: false, reason: String(e?.message ?? e) };
  }
}

async function runMatrixStep({ engine = 'yolos', mode = 'worker', options = {}, fixtureId = 'phone_hand_blank', iterations = 5 } = {}) {
  if (engine !== 'yolos') throw new Error('runMatrixStep currently supports yolos only');
  if (mode === 'main') return mainYolos({ ...options, fixtureId, iterations });
  return workerYolos({ ...options, fixtureId, iterations });
}

window.benchProto = {
  workerYolos,
  mainYolos,
  gpuAdapter,
  runMatrixStep,
  environment: () => ({
    secureContext: globalThis.isSecureContext,
    crossOriginIsolated: globalThis.crossOriginIsolated,
    hasWebGPU: 'gpu' in navigator,
    userAgent: navigator.userAgent,
    hardwareConcurrency: navigator.hardwareConcurrency,
  }),
};

setStatus('Ready.');
