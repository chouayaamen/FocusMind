// Phase 2 object detection accuracy harness (small approved CC0/PD smoke corpus).
// Writes research/technical-discovery/evidence/phase2/phone_accuracy_results.json
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.env.PROTO_BASE_URL || 'http://127.0.0.1:4173';
const OUT_DIR = path.resolve(__dirname, '../../../research/technical-discovery/evidence/phase2');
const OUT = path.join(OUT_DIR, 'phone_accuracy_results.json');
const MANIFEST = path.resolve(__dirname, '../public/fixtures/manifest.json');
const ODML_GLOB = 'https://odml.pa.googleapis.com/**';

function scoreThresholds(results) {
  const thresholds = [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
  const perFixture = results.map((r) => {
    const labels = r.detections || [];
    const phone = labels.filter((d) => /phone/i.test(d.label || ''));
    const best = phone.length ? Math.max(...phone.map((d) => d.score)) : 0;
    return {
      fixtureId: r.fixtureId,
      expectedPhone: r.expectedPhone,
      phoneMaxScore: best,
      topLabels: labels.slice(0, 5).map((d) => ({ label: d.label, score: d.score })),
      detectMs: r.detectMs != null ? Math.round(r.detectMs * 100) / 100 : null,
      ok: r.ok,
      error: r.error || null,
    };
  });
  const metrics = thresholds.map((t) => {
    let tp = 0, fp = 0, tn = 0, fn = 0;
    for (const p of perFixture) {
      const pred = p.phoneMaxScore >= t;
      if (p.expectedPhone && pred) tp++;
      else if (p.expectedPhone && !pred) fn++;
      else if (!p.expectedPhone && pred) fp++;
      else tn++;
    }
    const precision = tp + fp > 0 ? tp / (tp + fp) : null;
    const recall = tp + fn > 0 ? tp / (tp + fn) : null;
    const f1 = precision != null && recall != null && precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    return { threshold: t, tp, fp, tn, fn, precision, recall, f1: Number(f1.toFixed(4)) };
  });
  return { perFixture, metrics };
}

async function runConfig({ id, engine, options, browserName = 'chromium', launch = {}, notes = '' }) {
  const browser = await chromium.launch({ headless: true, args: ['--enable-precise-memory-info'], ...launch });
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
  await page.goto(`${BASE}/phone.html`, { waitUntil: 'networkidle', timeout: 60000 });
  const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf-8'));
  const fixtureIds = manifest.fixtures.map((f) => f.id);
  const expectedById = new Map(manifest.fixtures.map((f) => [f.id, f.expectedPhone]));
  const started = Date.now();
  let out;
  try {
    out = await page.evaluate(
      async ({ engine, options, fixtureIds }) => {
        return await window.phoneProto.runFixtures({ engine, options, fixtureIds });
      },
      { engine, options, fixtureIds },
    );
  } catch (e) {
    out = { run: {}, results: [], error: String(e && e.message ? e.message : e) };
  }
  const wallMs = Date.now() - started;
  const results = (out.results || []).map((r) => ({
    ...r,
    expectedPhone: expectedById.get(r.fixtureId) === true,
  }));
  const summary = scoreThresholds(results);
  const info = await browser.version();
  await browser.close();
  return {
    id,
    engine,
    options,
    browserName,
    browserVersion: info,
    notes,
    wallMs,
    init: out.run?.init || null,
    error: out.error || null,
    telemetry: { blockedOdmlAttempts: blockedOdml.length, externalAttemptedUnique: Array.from(new Set(externalAttempted)) },
    pageErrors,
    ...summary,
  };
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const configs = [
    {
      id: 'efficientdet_fp16_CPU',
      engine: 'efficientdet',
      options: { delegate: 'CPU', modelPath: '/models/efficientdet_lite0_float16.tflite' },
      notes: 'MediaPipe ObjectDetector classic worker, CPU delegate, float16 model.',
    },
    {
      id: 'efficientdet_int8_CPU',
      engine: 'efficientdet',
      options: { delegate: 'CPU', modelPath: '/models/efficientdet_lite0_int8.tflite' },
      notes: 'MediaPipe ObjectDetector classic worker, CPU delegate, int8 model.',
    },
    {
      id: 'efficientdet_fp16_GPU',
      engine: 'efficientdet',
      options: { delegate: 'GPU', modelPath: '/models/efficientdet_lite0_float16.tflite' },
      notes: 'MediaPipe ObjectDetector classic worker, GPU delegate (WebGL2 path), float16 model.',
    },
    {
      id: 'yolos_webgpu_fp16',
      engine: 'yolos',
      options: { device: 'webgpu', dtype: 'fp16' },
      browserName: 'msedge',
      launch: { channel: 'msedge' },
      notes: 'YOLOS-tiny via Transformers.js/ORT Web in module worker, WebGPU EP, fp16 weights. Edge 159 was used because bundled Chromium headless required extra WebGPU flags.',
    },
  ];
  const out = { createdAt: new Date().toISOString(), baseUrl: BASE, fixtureCount: 17, positiveCount: 6, negativeCount: 11, configs: [] };
  for (const cfg of configs) {
    console.log('Running accuracy', cfg.id, '...');
    const res = await runConfig(cfg);
    out.configs.push(res);
    console.log(
      cfg.id,
      'error=', res.error,
      'results=', res.perFixture.length,
      'bestF1=', Math.max(...res.metrics.map((m) => m.f1)),
      'blockedOdml=', res.telemetry.blockedOdmlAttempts,
      'external=', res.telemetry.externalAttemptedUnique,
      'wallSec=', Math.round(res.wallMs / 1000),
    );
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log('WROTE', OUT);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
