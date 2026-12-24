// Phase 2 phone detection harness page (isolated prototype; not production code).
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

function createDetectionWorker(engine) {
  const worker =
    engine === 'efficientdet'
      ? new Worker('/workers/mediapipe-classic-worker.js')
      : new Worker(new URL('./phone-worker.js', import.meta.url), { type: 'module' });
  let seq = 0;
  const pending = new Map();
  worker.onmessage = (event) => {
    const msg = event.data;
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    if (msg.ok) p.resolve(msg);
    else {
      const err = new Error(msg.error?.message || 'Worker error');
      err.name = msg.error?.name || 'WorkerError';
      err.stack = msg.error?.stack;
      p.reject(err);
    }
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
      const msg = await call({ type: 'init', engine, options });
      return msg.info;
    },
    async detect(bitmap, meta = {}) {
      const msg = await call({ type: 'detect', bitmap, meta }, [bitmap]);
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

async function loadFixtureBitmaps(entries) {
  const map = new Map();
  for (const entry of entries) {
    const res = await fetch(fixtureUrl(entry));
    if (!res.ok) throw new Error(`Fixture ${entry.id} not found (${res.status})`);
    const blob = await res.blob();
    map.set(entry.id, await createImageBitmap(blob));
  }
  return map;
}

async function runFixtures({ engine, options = {}, fixtureIds = null, fixtures = null } = {}) {
  const manifest = await loadManifest();
  const all = manifest.fixtures || [];
  let selected;
  if (Array.isArray(fixtureIds)) {
    selected = fixtureIds.map((id) => all.find((f) => f.id === id)).filter(Boolean);
  } else {
    selected = fixtures
      ? fixtures.map((id) => all.find((f) => f.id === id)).filter(Boolean)
      : all.filter((f) => f.group === 'phone' || f.group === 'negative' || f.group === 'hard_negative');
  }
  const client = createDetectionWorker(engine);
  let info;
  const results = [];
  try {
    info = await client.init(engine, options);
    for (const entry of selected) {
      const res = await fetch(fixtureUrl(entry));
      if (!res.ok) {
        results.push({ fixtureId: entry.id, ok: false, error: `HTTP ${res.status}` });
        continue;
      }
      const blob = await res.blob();
      const bitmap = await createImageBitmap(blob);
      try {
        const out = await client.detect(bitmap, { fixtureId: entry.id });
        results.push({
          fixtureId: entry.id,
          group: entry.group,
          ok: true,
          expectedPhone: entry.expectedPhone,
          width: entry.width,
          height: entry.height,
          ...out,
        });
      } catch (error) {
        results.push({
          fixtureId: entry.id,
          group: entry.group,
          ok: false,
          error: { name: error?.name, message: String(error?.message ?? error) },
        });
      }
    }
  } finally {
    try {
      await client.close();
    } catch {
      // ignore
    }
  }
  return { run: { createdAt: new Date().toISOString(), engine, options, init: info, fixtureCount: results.length }, results };
}

async function benchmark({
  engine,
  options = {},
  fixtureIds = null,
  warmup = 2,
  iterations = 12,
} = {}) {
  const manifest = await loadManifest();
  const all = manifest.fixtures || [];
  let selected;
  if (Array.isArray(fixtureIds) && fixtureIds.length) {
    selected = fixtureIds.map((id) => all.find((f) => f.id === id)).filter(Boolean);
  } else {
    selected = all.filter((f) => f.group === 'phone' || f.group === 'negative' || f.group === 'hard_negative');
  }
  if (!selected.length) throw new Error('No fixtures selected for benchmark');
  const bitmaps = await loadFixtureBitmaps(selected);
  const client = createDetectionWorker(engine);
  const samples = [];
  let info;
  const memBefore = getHeap();
  try {
    info = await client.init(engine, options);
    // warm-up (excluded from timing), sending fresh ImageBitmaps as in real usage
    for (let i = 0; i < warmup; i++) {
      const entry = selected[i % selected.length];
      const bmp = await createImageBitmap(bitmaps.get(entry.id));
      await client.detect(bmp, { phase: 'warmup', fixtureId: entry.id });
    }
    const memAfterInit = getHeap();
    const hb = startHeartbeat(10);
    for (let i = 0; i < iterations; i++) {
      const entry = selected[i % selected.length];
      const bmp = await createImageBitmap(bitmaps.get(entry.id));
      const out = await client.detect(bmp, { phase: 'bench', fixtureId: entry.id });
      samples.push({
        i,
        fixtureId: entry.id,
        detectMs: out.detectMs,
        detectionCount: out.detections.length,
        phoneScores: out.detections.filter((d) => /phone/i.test(d.label || '')).map((d) => d.score),
      });
    }
    const heartbeat = hb.stop();
    const memAfter = getHeap();
    return {
      run: { createdAt: new Date().toISOString(), engine, options, init: info, warmup, iterations },
      heartbeat,
      memory: { before: memBefore, afterInit: memAfterInit, after: memAfter, metric: 'performance.memory JS heap (not total process RSS)' },
      samples,
    };
  } finally {
    try {
      await client.close();
    } catch {
      // ignore
    }
    for (const b of bitmaps.values()) {
      try {
        b.close?.();
      } catch {
        // ignore
      }
    }
  }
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

async function quickYolos() {
  setStatus('Running YOLOS-tiny quick fixture pass (worker, WASM)…');
  try {
    const res = await runFixtures({ engine: 'yolos', options: { device: 'wasm', dtype: 'q8' } });
    outEl.textContent = JSON.stringify(res, null, 2);
    const ok = res.results.filter((r) => r.ok).length;
    setStatus(`Done: ${ok}/${res.results.length} fixtures processed.`, 'ok');
  } catch (error) {
    setStatus(`Error: ${error?.message || error}`, 'error');
    outEl.textContent = String(error?.stack || error);
  }
}

document.querySelector('#run-eastern')?.addEventListener('click', quickYolos);

loadManifest()
  .then((m) => setStatus(`Ready. Fixture manifest has ${m.fixtures?.length ?? 0} entries.`))
  .catch((e) => setStatus(`Manifest error: ${e.message}`, 'error'));

window.phoneProto = {
  environment: () => ({
    secureContext: globalThis.isSecureContext,
    crossOriginIsolated: globalThis.crossOriginIsolated,
    hasWebGPU: 'gpu' in navigator,
    userAgent: navigator.userAgent,
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: navigator.deviceMemory ?? null,
  }),
  loadManifest,
  runFixtures,
  benchmark,
};
