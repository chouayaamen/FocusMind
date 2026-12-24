import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { summarizeFaceResult } from './face-metrics.js';

const WASM_PATH = '/wasm/mediapipe';
const MODEL_PATH = '/models/face_landmarker.task';
const CANVAS_SIZE = 512;
const statusEl = document.querySelector('#status');
const outEl = document.querySelector('#out');

function setStatus(text, cls = '') {
  statusEl.textContent = text;
  statusEl.className = `status ${cls}`;
}

async function loadManifest() {
  const res = await fetch('/fixtures/manifest.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`Fixture manifest unavailable (${res.status})`);
  return res.json();
}

function fixtureUrl(entry) {
  return entry.file.startsWith('/') ? entry.file : `/fixtures/${entry.file}`;
}

function createWorkerClient() {
  // Classic Worker required for MediaPipe 1.5.0 WASM loader (importScripts attaches ModuleFactory).
  const worker = new Worker('/workers/mediapipe-classic-worker.js');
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
    async init({ delegate, runningMode, wasmPath = WASM_PATH, modelPath = MODEL_PATH }) {
      const msg = await call({ type: 'init', engine: 'face', delegate, runningMode, wasmPath, modelPath });
      return msg.info;
    },
    async detect(bitmap, timestampMs = 0) {
      const msg = await call({ type: 'detect', bitmap, timestampMs }, [bitmap]);
      return { summary: msg.summary, inferenceMs: msg.inferenceMs };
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

async function createMainEngine({ delegate = 'CPU', runningMode = 'IMAGE' } = {}) {
  const t0 = performance.now();
  const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
  const options = {
    baseOptions: { modelAssetPath: MODEL_PATH, delegate },
    runningMode,
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  };
  if (delegate === 'GPU') {
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_SIZE;
    canvas.height = CANVAS_SIZE;
    options.canvas = canvas;
  }
  const landmarker = await FaceLandmarker.createFromOptions(vision, options);
  const initMs = performance.now() - t0;
  return {
    initMs,
    runningMode,
    delegate,
    async detect(source, timestampMs = 0) {
      const t = performance.now();
      const result = runningMode === 'VIDEO'
        ? landmarker.detectForVideo(source, timestampMs)
        : landmarker.detect(source);
      return { summary: summarizeFaceResult(result), inferenceMs: performance.now() - t };
    },
    async close() {
      landmarker.close();
    },
  };
}

async function createEngine({ mode = 'worker', delegate = 'CPU', runningMode = 'IMAGE' }) {
  if (mode === 'main') return createMainEngine({ delegate, runningMode });
  const client = createWorkerClient();
  const info = await client.init({ delegate, runningMode });
  return { ...client, initMs: info.initMs, runningMode, delegate };
}

function renderVariant(sourceBitmap, variant = {}) {
  const W = CANVAS_SIZE;
  const H = CANVAS_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  ctx.fillStyle = variant.background || '#8a8a8a';
  ctx.fillRect(0, 0, W, H);

  const imgW = sourceBitmap.width;
  const imgH = sourceBitmap.height;
  const baseFit = Math.min((W * 0.86) / imgW, (H * 0.86) / imgH);
  const scale = baseFit * (variant.scale ?? 1);
  const dx = (variant.dx ?? 0) * W;
  const dy = (variant.dy ?? 0) * H;

  ctx.save();
  ctx.translate(W / 2 + dx, H / 2 + dy);
  ctx.rotate(((variant.rotateDeg ?? 0) * Math.PI) / 180);
  const brightness = variant.brightness ?? 1;
  const blur = variant.blurPx ?? 0;
  const filters = [];
  if (brightness !== 1) filters.push(`brightness(${brightness})`);
  if (blur > 0) filters.push(`blur(${blur}px)`);
  if (filters.length) ctx.filter = filters.join(' ');
  ctx.drawImage(sourceBitmap, (-imgW * scale) / 2, (-imgH * scale) / 2, imgW * scale, imgH * scale);
  ctx.restore();
  return canvas;
}

async function loadFixtureBitmap(entry, cache) {
  if (cache.has(entry.id)) return cache.get(entry.id);
  const res = await fetch(fixtureUrl(entry));
  if (!res.ok) throw new Error(`Fixture ${entry.id} not found (${res.status})`);
  const blob = await res.blob();
  const bitmap = await createImageBitmap(blob);
  cache.set(entry.id, bitmap);
  return bitmap;
}

async function runImageMatrix({
  fixtures, // [{ id, variants: [{ name, ...transform }] }]
  mode = 'worker',
  delegate = 'CPU',
  runningMode = 'IMAGE',
} = {}) {
  const manifest = await loadManifest();
  const byId = new Map((manifest.fixtures || []).map((f) => [f.id, f]));
  const engine = await createEngine({ mode, delegate, runningMode });
  const results = [];
  const cache = new Map();
  try {
    for (const job of fixtures) {
      const entry = byId.get(job.id);
      if (!entry) throw new Error(`Unknown fixture id: ${job.id}`);
      let sourceBitmap;
      try {
        sourceBitmap = await loadFixtureBitmap(entry, cache);
      } catch (error) {
        results.push({ fixtureId: job.id, variant: '(load)', ok: false, error: String(error) });
        continue;
      }
      const variants = job.variants?.length ? job.variants : [{ name: 'baseline' }];
      for (const variant of variants) {
        const variantName = variant.name || 'variant';
        try {
          const canvas = renderVariant(sourceBitmap, variant);
          let det;
          if (mode === 'main') {
            det = await engine.detect(canvas, 0);
          } else {
            const bmp = await createImageBitmap(canvas);
            det = await engine.detect(bmp, 0);
          }
          results.push({
            fixtureId: job.id,
            variant: variantName,
            ok: true,
            metadata: { width: sourceBitmap.width, height: sourceBitmap.height },
            ...det,
          });
        } catch (error) {
          results.push({
            fixtureId: job.id,
            variant: variantName,
            ok: false,
            error: { name: error?.name, message: String(error?.message ?? error) },
          });
        }
      }
    }
  } finally {
    await engine.close();
  }
  return {
    run: {
      createdAt: new Date().toISOString(),
      mode,
      delegate,
      runningMode,
      initMs: engine.initMs,
      fixtureCount: fixtures.length,
    },
    results,
  };
}

async function runVideoSequence({
  openFixture,
  closedFixture,
  durationMs = 2600,
  intervalMs = 100,
  closedStartMs = 700,
  closedEndMs = 2000,
  mode = 'worker',
  delegate = 'CPU',
  variant = {},
} = {}) {
  const manifest = await loadManifest();
  const byId = new Map((manifest.fixtures || []).map((f) => [f.id, f]));
  const openEntry = byId.get(openFixture);
  const closedEntry = byId.get(closedFixture);
  if (!openEntry) throw new Error(`Unknown open fixture: ${openFixture}`);
  if (!closedEntry) throw new Error(`Unknown closed fixture: ${closedFixture}`);
  const engine = await createEngine({ mode, delegate, runningMode: 'VIDEO' });
  const cache = new Map();
  const openBitmap = await loadFixtureBitmap(openEntry, cache);
  const closedBitmap = await loadFixtureBitmap(closedEntry, cache);
  const timeline = [];
  const frames = [];
  try {
    for (let t = 0; t <= durationMs; t += intervalMs) {
      const isClosedFrame = t >= closedStartMs && t < closedEndMs;
      const canvas = renderVariant(isClosedFrame ? closedBitmap : openBitmap, variant);
      const source = mode === 'main' ? canvas : await createImageBitmap(canvas);
      const frameType = isClosedFrame ? 'closed_fixture' : 'open_fixture';
      try {
        const det = mode === 'main'
          ? await engine.detect(source, t)
          : await engine.detect(source, t);
        timeline.push({ timestampMs: t, frameType, ok: true, ...det });
      } catch (error) {
        timeline.push({
          timestampMs: t,
          frameType,
          ok: false,
          error: { name: error?.name, message: String(error?.message ?? error) },
        });
      }
    }
  } finally {
    await engine.close();
    for (const b of cache.values()) {
      try {
        b.close?.();
      } catch {
        // ignore
      }
    }
  }
  return {
    run: {
      createdAt: new Date().toISOString(),
      mode,
      delegate,
      runningMode: 'VIDEO',
      initMs: engine.initMs,
      openFixture,
      closedFixture,
      durationMs,
      intervalMs,
      closedStartMs,
      closedEndMs,
    },
    frames: timeline,
  };
}

async function quickBaseline() {
  setStatus('Running baseline face check (worker, CPU)…');
  try {
    const manifest = await loadManifest();
    const entry = (manifest.fixtures || []).find((f) => f.group === 'face_open') || manifest.fixtures?.[0];
    if (!entry) throw new Error('No face fixture in manifest');
    const res = await runImageMatrix({
      fixtures: [{ id: entry.id, variants: [{ name: 'baseline' }] }],
      mode: 'worker',
      delegate: 'CPU',
    });
    outEl.textContent = JSON.stringify(res, null, 2);
    setStatus(`Done: ${res.results[0]?.summary?.faceCount ?? 0} face(s) detected`, 'ok');
  } catch (error) {
    setStatus(`Error: ${error?.message || error}`, 'error');
    outEl.textContent = String(error?.stack || error);
  }
}

document.querySelector('#run-baseline')?.addEventListener('click', quickBaseline);

loadManifest()
  .then((m) => setStatus(`Ready. Fixture manifest has ${m.fixtures?.length ?? 0} entries.`))
  .catch((e) => setStatus(`Manifest error: ${e.message}`, 'error'));

window.faceProto = {
  environment: () => ({
    secureContext: globalThis.isSecureContext,
    crossOriginIsolated: globalThis.crossOriginIsolated,
    hasWebGPU: 'gpu' in navigator,
    userAgent: navigator.userAgent,
    hardwareConcurrency: navigator.hardwareConcurrency,
  }),
  loadManifest,
  runImageMatrix,
  runVideoSequence,
};
