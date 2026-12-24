// Phase 2 face / eye / temporal prototype harness.
// Writes research/technical-discovery/evidence/phase2/face_results.json
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const BASE = process.env.PROTO_BASE_URL || 'http://127.0.0.1:4173';
const OUT_DIR = path.resolve(__dirname, '../../../research/technical-discovery/evidence/phase2');
const OUT = path.join(OUT_DIR, 'face_results.json');

const ODML_GLOB = 'https://odml.pa.googleapis.com/**';

function compactTimeline(frames) {
  return frames.map((f) => ({
    timestampMs: f.timestampMs,
    frameType: f.frameType,
    ok: f.ok,
    faceCount: f.summary?.faceCount ?? null,
    eyeBlinkLeft: f.summary?.eyeBlinkLeft ?? null,
    eyeBlinkRight: f.summary?.eyeBlinkRight ?? null,
    eyeBlinkAvg: f.summary?.eyeBlinkAvg ?? null,
    earAvg: f.summary?.earAvg ?? null,
    inferenceMs: f.inferenceMs != null ? Math.round(f.inferenceMs * 100) / 100 : null,
    error: f.error || null,
  }));
}

function runDetectorOnFrames(detector, frames) {
  const out = [];
  for (const f of frames) {
    const s = f.summary || {};
    const res = detector.update({
      timestampMs: f.timestampMs,
      facePresent: !!f.ok && (s.faceCount ?? 0) > 0,
      eyeBlinkAvg: s.eyeBlinkAvg ?? null,
    });
    out.push({ timestampMs: f.timestampMs, state: res.state, smoothedScore: res.smoothedScore });
  }
  return out;
}

function syntheticTests(TemporalEyeClosureDetector) {
  const cfg = {
    closedThreshold: 0.55,
    openThreshold: 0.4,
    closureDurationMs: 800,
    releaseDurationMs: 150,
    maxGapMs: 300,
    smoothingWindow: 3,
  };
  const make = () => new TemporalEyeClosureDetector(cfg);
  const feed = (det, seq) => {
    const states = [];
    for (const x of seq) {
      const r = det.update(x);
      states.push({ t: x.timestampMs, state: r.state, events: r.events.map((e) => e.type) });
    }
    return states;
  };
  const tests = [];

  // 1. Normal short blink (~200 ms) -> no prolonged event
  {
    const det = make();
    const seq = [];
    for (let t = 0; t <= 1200; t += 50) {
      const closed = t >= 500 && t < 700;
      seq.push({ timestampMs: t, facePresent: true, eyeBlinkAvg: closed ? 0.7 : 0.25 });
    }
    const states = feed(det, seq);
    tests.push({
      name: 'normal_blink_200ms',
      config: cfg,
      events: det.events.map((e) => e.type),
      prolongedEvents: det.events.filter((e) => e.type === 'eyes_closed_prolonged').length,
      finalState: states[states.length - 1].state,
      pass: det.events.filter((e) => e.type === 'eyes_closed_prolonged').length === 0,
    });
  }

  // 2. Sustained closure 1500 ms -> exactly one prolonged event around 800 ms after onset
  {
    const det = make();
    const seq = [];
    for (let t = 0; t <= 3200; t += 50) {
      const closed = t >= 500 && t < 2000;
      seq.push({ timestampMs: t, facePresent: true, eyeBlinkAvg: closed ? 0.7 : 0.25 });
    }
    const states = feed(det, seq);
    const prolonged = det.events.filter((e) => e.type === 'eyes_closed_prolonged');
    tests.push({
      name: 'sustained_closure_1500ms',
      config: cfg,
      events: det.events.map((e) => e.type),
      prolongedEvents: prolonged.length,
      prolongedEvent: prolonged[0] || null,
      finalState: states[states.length - 1].state,
      pass: prolonged.length === 1 && prolonged[0].observedDurationMs >= cfg.closureDurationMs && states[states.length - 1].state === 'open',
    });
  }

  // 3. Isolated noisy high sample -> no prolonged event
  {
    const det = make();
    const seq = [];
    for (let t = 0; t <= 1600; t += 50) {
      seq.push({ timestampMs: t, facePresent: true, eyeBlinkAvg: t === 600 ? 0.72 : 0.25 });
    }
    feed(det, seq);
    tests.push({
      name: 'isolated_noise_spike',
      config: cfg,
      events: det.events.map((e) => e.type),
      prolongedEvents: det.events.filter((e) => e.type === 'eyes_closed_prolonged').length,
      pass: det.events.filter((e) => e.type === 'eyes_closed_prolonged').length === 0,
    });
  }

  // 4. Face absent gap: absence suspends signal and is not counted as closure
  {
    const det = make();
    const seq = [];
    for (let t = 0; t <= 1800; t += 50) {
      const absent = t >= 500 && t < 900;
      const closed = t >= 900 && t < 1400;
      seq.push({
        timestampMs: t,
        facePresent: !absent,
        eyeBlinkAvg: absent ? null : closed ? 0.7 : 0.25,
      });
    }
    feed(det, seq);
    tests.push({
      name: 'face_absent_gap_not_closure',
      config: cfg,
      events: det.events.map((e) => e.type),
      prolongedEvents: det.events.filter((e) => e.type === 'eyes_closed_prolonged').length,
      pass: det.events.filter((e) => e.type === 'eyes_closed_prolonged').length === 0,
    });
  }

  return tests;
}

async function main() {
  const { TemporalEyeClosureDetector } = await import(
    pathToFileURL(path.resolve(__dirname, '../src/temporal-detector.js')).href
  );
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true, args: ['--enable-precise-memory-info'] });
  const context = await browser.newContext();
  const blockedOdml = [];
  const attemptedExternal = [];
  await context.route(ODML_GLOB, async (route) => {
    blockedOdml.push({ at: new Date().toISOString(), url: route.request().url() });
    await route.abort();
  });
  context.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith(BASE) && !u.startsWith('blob:') && !u.startsWith('data:')) {
      attemptedExternal.push(u);
    }
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await page.goto(`${BASE}/face.html`, { waitUntil: 'networkidle', timeout: 60000 });
  const environment = await page.evaluate(() => window.faceProto.environment());

  const imageFixtures = [
    {
      id: 'face_open_obama',
      variants: [
        { name: 'baseline' },
        { name: 'zoom_face', scale: 1.45, dy: -0.08 },
        { name: 'small_55pct', scale: 0.55 },
        { name: 'shift_left', scale: 0.8, dx: -0.18 },
        { name: 'shift_right', scale: 0.8, dx: 0.18 },
        { name: 'rotate_-15', rotateDeg: -15 },
        { name: 'rotate_+15', rotateDeg: 15 },
        { name: 'rotate_+30', rotateDeg: 30 },
        { name: 'dark_brightness_0.45', brightness: 0.45 },
        { name: 'bright_brightness_1.4', brightness: 1.4 },
        { name: 'blur_2px', blurPx: 2 },
      ],
    },
    {
      id: 'face_glasses_rbg',
      variants: [
        { name: 'baseline' },
        { name: 'zoom_face', scale: 1.4, dy: -0.08 },
        { name: 'dark_brightness_0.5', brightness: 0.5 },
        { name: 'rotate_+15', rotateDeg: 15 },
      ],
    },
    { id: 'face_glasses_hawking', variants: [{ name: 'baseline' }] },
    {
      id: 'face_closed_wellcome',
      variants: [
        { name: 'baseline' },
        { name: 'dark_brightness_0.6', brightness: 0.6 },
        { name: 'rotate_-15', rotateDeg: -15 },
      ],
    },
    { id: 'face_closed_caroline', variants: [{ name: 'baseline' }, { name: 'zoom_face', scale: 1.4, dy: -0.1 }] },
    { id: 'face_closed_dsc', variants: [{ name: 'baseline' }] },
    { id: 'neg_coffee', variants: [{ name: 'baseline' }] },
    { id: 'neg_book', variants: [{ name: 'baseline' }] },
    { id: 'neg_cat', variants: [{ name: 'baseline' }] },
  ];

  const subset = [
    { id: 'face_open_obama', variants: [{ name: 'baseline' }] },
    { id: 'face_glasses_rbg', variants: [{ name: 'baseline' }] },
    { id: 'face_closed_wellcome', variants: [{ name: 'baseline' }] },
    { id: 'neg_coffee', variants: [{ name: 'baseline' }] },
  ];

  const runs = {};
  for (const job of [
    { key: 'worker_cpu_full', mode: 'worker', delegate: 'CPU', fixtures: imageFixtures },
    { key: 'worker_gpu_subset', mode: 'worker', delegate: 'GPU', fixtures: subset },
    { key: 'main_cpu_subset', mode: 'main', delegate: 'CPU', fixtures: subset },
  ]) {
    console.log('Running', job.key, '...');
    try {
      const res = await page.evaluate(
        async ({ fixtures, mode, delegate }) =>
          await window.faceProto.runImageMatrix({ fixtures, mode, delegate, runningMode: 'IMAGE' }),
        job,
      );
      runs[job.key] = res;
    } catch (e) {
      runs[job.key] = { error: String(e && e.message ? e.message : e) };
    }
  }

  // Temporal VIDEO-mode run with fixture images (open ≠ closed fixture identities; see report caveat).
  const temporalCfg = {
    closedThreshold: 0.55,
    openThreshold: 0.4,
    closureDurationMs: 800,
    releaseDurationMs: 150,
    maxGapMs: 300,
    smoothingWindow: 3,
  };
  const videoRuns = {};
  for (const spec of [
    { name: 'short_closed_100ms', closedStartMs: 700, closedEndMs: 800, durationMs: 2400, intervalMs: 50 },
    { name: 'sustained_closed_1300ms', closedStartMs: 700, closedEndMs: 2000, durationMs: 2800, intervalMs: 50 },
  ]) {
    console.log('Running temporal', spec.name, '...');
    try {
      const res = await page.evaluate(
        async (spec) =>
          await window.faceProto.runVideoSequence({
            openFixture: 'face_open_obama',
            closedFixture: 'face_closed_wellcome',
            mode: 'worker',
            delegate: 'CPU',
            ...spec,
          }),
        spec,
      );
      const det = new TemporalEyeClosureDetector(temporalCfg);
      const states = runDetectorOnFrames(det, res.frames);
      videoRuns[spec.name] = {
        run: res.run,
        timeline: compactTimeline(res.frames),
        detectorStates: states,
        events: det.events,
        prolongedEventCount: det.events.filter((e) => e.type === 'eyes_closed_prolonged').length,
      };
    } catch (e) {
      videoRuns[spec.name] = { error: String(e && e.message ? e.message : e) };
    }
  }

  const out = {
    createdAt: new Date().toISOString(),
    environment,
    browserVersion: browser.version(),
    telemetryGuard: {
      note: 'All requests to https://odml.pa.googleapis.com/** were blocked in this harness (route.abort); blockedOdmlAttempts counts attempted usage-log posts by MediaPipe tasks-vision 1.5.0.',
      blockedOdmlAttempts: blockedOdml.length,
      attemptedExternalNonLocalUrls: Array.from(new Set(attemptedExternal)),
    },
    pageErrors,
    imageRuns: runs,
    temporal: {
      config: temporalCfg,
      configNote: 'Experimental prototype thresholds only; not product defaults or scientific claims.',
      videoModeFixtureSequences: videoRuns,
      syntheticDetectorTests: syntheticTests(TemporalEyeClosureDetector),
    },
  };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log('WROTE', OUT);
  console.log('blockedOdmlAttempts', blockedOdml.length, 'unique external attempted', Array.from(new Set(attemptedExternal)));
  for (const [k, v] of Object.entries(runs)) {
    if (v.error) {
      console.log(k, 'ERROR', v.error);
      continue;
    }
    const ok = v.results.filter((r) => r.ok).length;
    const faces = v.results.filter((r) => r.ok && r.summary.faceCount > 0).length;
    console.log(k, `initMs=${Math.round(v.run.initMs)} results=${v.results.length} ok=${ok} faces=${faces}`);
  }
  for (const [k, v] of Object.entries(videoRuns)) {
    console.log('temporal', k, v.error ? `ERROR ${v.error}` : `frames=${v.timeline.length} prolonged=${v.prolongedEventCount} events=${JSON.stringify(v.events.map((e) => e.type))}`);
  }
  for (const t of out.temporal.syntheticDetectorTests) {
    console.log('synthetic', t.name, 'pass=', t.pass, 'events=', JSON.stringify(t.events));
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
