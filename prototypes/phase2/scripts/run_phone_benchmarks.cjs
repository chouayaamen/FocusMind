// Phase 2 performance benchmark harness for phone candidates.
// Records real wall-clock/worker timings, main-thread heartbeat gaps, JS heap and
// browser process working-set/private bytes/CPU time sampled externally.
// Writes research/technical-discovery/evidence/phase2/phone_benchmark_results.json
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');

const BASE = process.env.PROTO_BASE_URL || 'http://127.0.0.1:4173';
const OUT_DIR = path.resolve(__dirname, '../../../research/technical-discovery/evidence/phase2');
const OUT = path.join(OUT_DIR, 'phone_benchmark_results.json');
const ODML_GLOB = 'https://odml.pa.googleapis.com/**';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readBrowserProcesses() {
  const script = [
    "$ErrorActionPreference='SilentlyContinue'",
    'Get-Process -Name chrome,msedge,chrome-headless-shell | ForEach-Object { "$($_.Id)|$($_.WorkingSet64)|$($_.PrivateMemorySize64)|$($_.TotalProcessorTime.TotalSeconds)" }',
  ].join('; ');
  const res = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf-8',
    timeout: 10000,
  });
  const out = res.stdout || '';
  const procs = [];
  for (const line of out.split(/\r?\n/)) {
    const [id, ws, priv, cpu] = line.trim().split('|');
    if (!id || !ws) continue;
    procs.push({ id: Number(id), workingSet: Number(ws), privateBytes: Number(priv), cpuSec: Number(cpu) });
  }
  return procs;
}

function summarizeProcessSamples(samples) {
  if (!samples.length) return null;
  const ws = samples.map((s) => s.workingSetMB);
  const priv = samples.map((s) => s.privateMB);
  return {
    sampleCount: samples.length,
    maxWorkingSetMB: Math.max(...ws),
    maxPrivateMB: Math.max(...priv),
    firstWorkingSetMB: ws[0],
    lastWorkingSetMB: ws[ws.length - 1],
    maxProcessCount: Math.max(...samples.map((s) => s.processCount)),
  };
}

async function measureConfig({ id, engine, options, browserName = 'msedge', launch = {}, warmup = 2, iterations = 12, fixtureIds = ['phone_hand_blank'], pagePath = '/phone.html', method = 'phoneBenchmark', notes = '' }) {
  const baseline = new Set(readBrowserProcesses().map((p) => p.id));
  const browser = await chromium.launch({ headless: true, ...(browserName === 'msedge' ? { channel: 'msedge' } : {}), ...launch });
  const context = await browser.newContext();
  const blockedOdml = [];
  const externalAttempted = [];
  await context.route(ODML_GLOB, async (route) => {
    blockedOdml.push(route.request().url());
    await route.abort();
  });
  context.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith(BASE) && !u.startsWith('blob:') && !u.startsWith('data:')) externalAttempted.push(u);
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto(`${BASE}${pagePath}`, { waitUntil: 'networkidle', timeout: 60000 });
  const browserVersion = browser.version();
  const env = await page.evaluate(() => ({
    secureContext: globalThis.isSecureContext,
    crossOriginIsolated: globalThis.crossOriginIsolated,
    hasWebGPU: 'gpu' in navigator,
    hardwareConcurrency: navigator.hardwareConcurrency,
    userAgent: navigator.userAgent,
  }));

  const sample = () => {
    const procs = readBrowserProcesses().filter((p) => !baseline.has(p.id));
    return {
      processCount: procs.length,
      workingSetMB: Math.round((procs.reduce((a, p) => a + p.workingSet, 0) / 1048576) * 10) / 10,
      privateMB: Math.round((procs.reduce((a, p) => a + p.privateBytes, 0) / 1048576) * 10) / 10,
      cpuSec: Math.round(procs.reduce((a, p) => a + p.cpuSec, 0) * 100) / 100,
    };
  };

  const before = sample();
  const samples = [];
  let done = false;
  const startedWall = Date.now();
  const sampler = (async () => {
    while (!done) {
      await sleep(500);
      if (done) break;
      const s = sample();
      samples.push({ elapsedMs: Date.now() - startedWall, ...s });
    }
  })();
  let result;
  let error = null;
  try {
    if (method === 'phoneBenchmark') {
      result = await page.evaluate(
        async ({ engine, options, fixtureIds, warmup, iterations }) =>
          await window.phoneProto.benchmark({ engine, options, fixtureIds, warmup, iterations }),
        { engine, options, fixtureIds, warmup, iterations },
      );
    } else if (method === 'workerYolos') {
      result = await page.evaluate(
        async ({ options, fixtureId, warmup, iterations }) =>
          await window.benchProto.workerYolos({ ...options, fixtureId, warmup, iterations }),
        { options, fixtureId: fixtureIds[0], warmup, iterations },
      );
    } else {
      throw new Error(`Unknown method ${method}`);
    }
  } catch (e) {
    error = String(e && e.message ? e.message : e);
  } finally {
    done = true;
    await sampler.catch(() => {});
  }
  await page.waitForTimeout(350).catch(() => {}); // allow any deferred MediaPipe telemetry post to be intercepted/recorded
  const wallMs = Date.now() - startedWall;
  const after = sample();
  await browser.close();

  const durationSamples = (result?.samples || []).map((s) => s.detectMs).filter((v) => typeof v === 'number');
  const detectMs = durationSamples.map((v) => Math.round(v * 100) / 100);
  const sorted = [...durationSamples].sort((a, b) => a - b);
  const stats = sorted.length
    ? {
        count: sorted.length,
        minMs: Math.round(sorted[0] * 100) / 100,
        medianMs: Math.round(sorted[Math.floor(sorted.length / 2)] * 100) / 100,
        meanMs: Math.round((sorted.reduce((a, b) => a + b, 0) / sorted.length) * 100) / 100,
        maxMs: Math.round(sorted[sorted.length - 1] * 100) / 100,
      }
    : null;
  return {
    id,
    engine,
    options,
    browserName,
    browserVersion,
    notes,
    environment: env,
    wallMs,
    error,
    init: result?.run?.init || null,
    detectMs,
    durationStats: stats,
    heartbeat: result?.heartbeat || null,
    jsHeap: result?.memory || null,
    processMemory: {
      baselineBeforeModel: before,
      during: summarizeProcessSamples(samples),
      after,
      note: 'External PowerShell sampling of chrome/msedge processes not present before launch; 500 ms cadence (may slightly perturb timing); includes browser/GPU/worker processes.',
    },
    telemetry: { blockedOdmlAttempts: blockedOdml.length, externalAttemptedUnique: Array.from(new Set(externalAttempted)) },
    pageErrors,
  };
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const configs = [
    {
      id: 'efficientdet_int8_CPU',
      engine: 'efficientdet',
      options: { delegate: 'CPU', modelPath: '/models/efficientdet_lite0_int8.tflite' },
      browserName: 'msedge',
      warmup: 2,
      iterations: 15,
      notes: 'MediaPipe ObjectDetector, classic worker, CPU delegate, EfficientDet-Lite0 int8, fixture phone_hand_blank.',
    },
    {
      id: 'efficientdet_fp16_CPU',
      engine: 'efficientdet',
      options: { delegate: 'CPU', modelPath: '/models/efficientdet_lite0_float16.tflite' },
      browserName: 'msedge',
      warmup: 2,
      iterations: 15,
      notes: 'MediaPipe ObjectDetector, classic worker, CPU delegate, EfficientDet-Lite0 float16, fixture phone_hand_blank.',
    },
    {
      id: 'efficientdet_fp16_GPU',
      engine: 'efficientdet',
      options: { delegate: 'GPU', modelPath: '/models/efficientdet_lite0_float16.tflite' },
      browserName: 'msedge',
      warmup: 2,
      iterations: 10,
      notes: 'MediaPipe ObjectDetector, classic worker, GPU delegate (WebGL2 legacy path), EfficientDet-Lite0 float16, fixture phone_hand_blank.',
    },
    {
      id: 'yolos_wasm_q8',
      engine: 'yolos',
      options: { device: 'wasm', dtype: 'q8' },
      browserName: 'chromium',
      launch: { channel: undefined },
      warmup: 1,
      iterations: 2,
      pagePath: '/bench.html',
      method: 'workerYolos',
      notes: 'Transformers.js/ORT Web module worker, WASM single-threaded (crossOriginIsolated=false), YOLOS-tiny q8, fixture phone_hand_blank.',
    },
    {
      id: 'yolos_webgpu_fp16',
      engine: 'yolos',
      options: { device: 'webgpu', dtype: 'fp16' },
      browserName: 'msedge',
      warmup: 1,
      iterations: 2,
      pagePath: '/bench.html',
      method: 'workerYolos',
      notes: 'Transformers.js/ORT Web module worker, WebGPU EP, YOLOS-tiny fp16, fixture phone_hand_blank. Edge headless reports Intel Gen-12LP adapter.',
    },
  ];
  const out = { createdAt: new Date().toISOString(), baseUrl: BASE, configs: [] };
  for (const cfg of configs) {
    console.log('Benchmarking', cfg.id, '...');
    const r = await measureConfig(cfg);
    out.configs.push(r);
    console.log(
      cfg.id,
      'error=', r.error,
      'wallSec=', Math.round(r.wallMs / 1000),
      'detectMs=', JSON.stringify(r.detectMs),
      'initMs=', r.init ? Math.round(r.init.initMs) : null,
      'heartbeatMaxGapMs=', r.heartbeat?.maxGapMs,
      'maxWSMB=', r.processMemory?.during?.maxWorkingSetMB,
      'blockedOdml=', r.telemetry.blockedOdmlAttempts,
    );
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log('WROTE', OUT);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
