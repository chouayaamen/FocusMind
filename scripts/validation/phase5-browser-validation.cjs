'use strict';

/**
 * FocusMind AI — Phase 5 browser validation harness (real Edge/Chromium + real MediaPipe build).
 *
 * Prerequisites:
 *   python scripts/validation/make-phase5-y4m.py   (local evaluation Y4M fixtures)
 *   npm run build && npm run preview               (http://127.0.0.1:4173)
 *   Playwright available (`npm i -D playwright` or a global install via NODE_PATH)
 *
 * Usage:
 *   node scripts/validation/phase5-browser-validation.cjs
 *
 * Writes evidence JSON, screenshots and a pass/fail summary to
 * research/technical-discovery/evidence/phase5/. Exits non-zero if an assertion fails.
 */

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const BASE = process.env.FOCUSMIND_BASE_URL || 'http://127.0.0.1:4173';
const Y4M_DIR =
  process.env.FOCUSMIND_Y4M_DIR || path.join(ROOT, 'prototypes', 'phase2', '.tmp', 'phase5');
const OUT_DIR =
  process.env.FOCUSMIND_EVIDENCE_DIR ||
  path.join(ROOT, 'research', 'technical-discovery', 'evidence', 'phase5');

const FIXTURES = {
  face: { label: 'face', y4m: path.join(Y4M_DIR, 'face_open_obama.y4m') },
  phone: { label: 'phone', y4m: path.join(Y4M_DIR, 'phone_burst_hold.y4m') },
};

// UI strings emitted by the French-only interface (src/i18n/fr.ts).
const TEXT = {
  visionRunning: 'Analyse locale active',
  visionIdle: 'Analyse arrêtée',
  faceDetected: 'Détecté',
  phoneNotConfirmed: 'Aucun téléphone confirmé',
  phoneDetected: 'Téléphone détecté',
  phoneObservation: 'Téléphone détecté (observation)',
  faceAbsentConfirmed: 'Absence confirmée',
  faceAbsentEvent: 'Visage absent',
  eventEnded: 'Terminé',
  cameraInactive: 'Caméra arrêtée',
};

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

function isVendorInfoLog(entry) {
  return entry.type === 'error' && /^INFO: /.test(entry.text);
}

function unexpectedConsoleErrors(consoleErrors) {
  return consoleErrors.filter((entry) => !isVendorInfoLog(entry));
}

async function launchBrowser({ fakeVideoFile = null, autoGrant = true } = {}) {
  const args = ['--use-fake-device-for-media-stream'];
  if (autoGrant) args.push('--use-fake-ui-for-media-stream');
  if (fakeVideoFile) args.push(`--use-file-for-fake-video-capture=${fakeVideoFile}`);
  try {
    return await chromium.launch({ channel: 'msedge', headless: true, args });
  } catch {
    // Edge channel is optional; any installed Chromium works.
    return await chromium.launch({ headless: true, args });
  }
}

async function createInstrumentedPage(browser, { grantCamera = true } = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  if (grantCamera) {
    await context.grantPermissions(['camera'], { origin: BASE }).catch(() => {});
  }
  const page = await context.newPage();
  const collectors = {
    requests: [],
    externalRequests: [],
    headerReports: [],
    consoleMessages: [],
    pageErrors: [],
  };
  context.on('request', (request) => {
    const url = request.url();
    const entry = { url, resourceType: request.resourceType() };
    collectors.requests.push(entry);
    if (!(url.startsWith(BASE) || url.startsWith('data:') || url.startsWith('blob:'))) {
      collectors.externalRequests.push(entry);
    }
  });
  page.on('response', (response) => {
    const url = response.url();
    if (!/\/(workers|wasm|models)\//.test(url)) return;
    const headers = response.headers();
    collectors.headerReports.push({
      path: new URL(url).pathname,
      status: response.status(),
      csp: headers['content-security-policy'] || null,
      coop: headers['cross-origin-opener-policy'] || null,
      coep: headers['cross-origin-embedder-policy'] || null,
      contentType: headers['content-type'] || null,
    });
  });
  page.on('console', (message) => {
    collectors.consoleMessages.push({ type: message.type(), text: message.text().slice(0, 500) });
  });
  page.on('pageerror', (error) => {
    collectors.pageErrors.push(String(error.message).slice(0, 500));
  });
  // Keep a reference to the real MediaStream / constraints for end-to-end assertions.
  await page.addInitScript(() => {
    const mediaDevices = navigator.mediaDevices;
    if (mediaDevices && mediaDevices.getUserMedia) {
      const original = mediaDevices.getUserMedia.bind(mediaDevices);
      mediaDevices.getUserMedia = async (constraints) => {
        const stream = await original(constraints);
        window.__lastStream = stream;
        window.__gumCalls = (window.__gumCalls || 0) + 1;
        window.__gumConstraints = constraints;
        return stream;
      };
    }
  });
  return { context, page, collectors };
}

async function openSessionAndActivateCamera(page) {
  await page.goto(`${BASE}/session`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForSelector('[data-testid="camera-toggle"]', { timeout: 15000 });
  await page.locator('[data-testid="camera-toggle"]').click();
  await page.waitForSelector('[data-testid="camera-preview"]', { timeout: 15000 });
  await page.waitForFunction(
    () => {
      const video = document.querySelector('[data-testid="camera-preview"]');
      return Boolean(video) && video.readyState >= 2 && video.videoWidth > 0;
    },
    { timeout: 15000 },
  );
}

async function readCameraUi(page) {
  return page.evaluate(() => {
    const video = document.querySelector('[data-testid="camera-preview"]');
    return {
      cameraStatus: document.querySelector('[data-testid="camera-status"]')?.textContent || null,
      activeIndicator:
        document.querySelector('[data-testid="active-camera-indicator"]')?.textContent || null,
      gumCalls: window.__gumCalls || 0,
      constraints: window.__gumConstraints || null,
      video: video
        ? {
            width: video.videoWidth,
            height: video.videoHeight,
            readyState: video.readyState,
            paused: video.paused,
            muted: video.muted,
          }
        : null,
    };
  });
}

async function readDiagnosticSamples(page) {
  const samples = [];
  for (let index = 0; index < 9; index += 1) {
    await page.waitForTimeout(400);
    samples.push(
      await page.evaluate(() => {
        const text = (selector) => document.querySelector(selector)?.textContent || null;
        return {
          visionStatus: text('[data-testid="vision-status"]'),
          initSummary: text('[data-testid="vision-init-summary"]'),
          face: text('[data-testid="face-tile"]'),
          eyes: text('[data-testid="eyes-tile"]'),
          phone: text('[data-testid="phone-tile"]'),
          perf: text('[data-testid="performance-tile"]'),
          framesCaptured: text('[data-testid="frames-captured"]'),
          events: [...document.querySelectorAll('[data-testid="vision-events"] li')].map(
            (item) => item.textContent,
          ),
        };
      }),
    );
  }
  return samples;
}

async function stopAnalysisAndCamera(page) {
  await page.locator('[data-testid="vision-diagnostics"] button').nth(1).click();
  await page.waitForFunction(
    (idleText) =>
      document.querySelector('[data-testid="vision-status"]')?.textContent?.includes(idleText),
    TEXT.visionIdle,
    { timeout: 10000 },
  );
  const afterStopAnalysis = await page.evaluate(() => ({
    visionStatus: document.querySelector('[data-testid="vision-status"]')?.textContent || null,
    faceTilePresent: Boolean(document.querySelector('[data-testid="face-tile"]')),
    cameraStillActive: Boolean(document.querySelector('[data-testid="camera-preview"]')),
    eventsAfterStop: [...document.querySelectorAll('[data-testid="vision-events"] li')].map(
      (item) => item.textContent,
    ),
  }));

  const indicatorStop = page.locator('[data-testid="active-camera-indicator"] button');
  ensure(
    (await indicatorStop.count()) === 1,
    'global stop button should be visible while camera active',
  );
  await indicatorStop.click();
  await page.waitForFunction(
    () =>
      !document.querySelector('[data-testid="camera-preview"]') &&
      !document.querySelector('[data-testid="active-camera-indicator"]'),
    { timeout: 10000 },
  );
  const afterStopCamera = await page.evaluate(() => ({
    cameraStatus: document.querySelector('[data-testid="camera-status"]')?.textContent || null,
    videoPresent: Boolean(document.querySelector('[data-testid="camera-preview"]')),
    activeIndicator: Boolean(document.querySelector('[data-testid="active-camera-indicator"]')),
    tracks: window.__lastStream
      ? window.__lastStream.getTracks().map((track) => ({
          kind: track.kind,
          readyState: track.readyState,
        }))
      : null,
    guardBlocked: window.__focusmindNetworkGuardCount
      ? window.__focusmindNetworkGuardCount()
      : null,
  }));
  return { afterStopAnalysis, afterStopCamera };
}

async function runFixtureScenario(fixture) {
  ensure(fs.existsSync(fixture.y4m), `Missing Y4M fixture ${fixture.y4m}`);
  const browser = await launchBrowser({ fakeVideoFile: fixture.y4m });
  const { page, collectors } = await createInstrumentedPage(browser);
  try {
    await openSessionAndActivateCamera(page);

    const initial = await page.evaluate(() => ({
      isSecureContext: window.isSecureContext,
      crossOriginIsolated: window.crossOriginIsolated,
      guardInstalled: typeof window.__focusmindNetworkGuardCount === 'function',
      guardBlocked: window.__focusmindNetworkGuardCount
        ? window.__focusmindNetworkGuardCount()
        : null,
      visionStatus: document.querySelector('[data-testid="vision-status"]')?.textContent || null,
    }));
    const cameraActive = await readCameraUi(page);

    const startedAt = Date.now();
    await page.locator('[data-testid="vision-diagnostics"] button').first().click();
    await page.waitForFunction(
      (runningText) =>
        document.querySelector('[data-testid="vision-status"]')?.textContent?.includes(runningText),
      TEXT.visionRunning,
      { timeout: 30000 },
    );
    const runningAfterMs = Date.now() - startedAt;
    await page.waitForSelector('[data-testid="face-tile"]', { timeout: 15000 });

    const samples = await readDiagnosticSamples(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(100);
    await page.screenshot({
      path: path.join(OUT_DIR, `screenshot-${fixture.label}.png`),
      fullPage: true,
    });

    const { afterStopAnalysis, afterStopCamera } = await stopAnalysisAndCamera(page);
    const consoleErrors = collectors.consoleMessages.filter((entry) => entry.type === 'error');

    return {
      fixture: path.basename(fixture.y4m),
      browserVersion: browser.version(),
      baseUrl: BASE,
      initial,
      cameraActive,
      runningAfterMs,
      samples,
      afterStopAnalysis,
      afterStopCamera,
      network: {
        requestCount: collectors.requests.length,
        localPaths: [
          ...new Set(collectors.requests.map((entry) => new URL(entry.url).pathname)),
        ].sort(),
        externalRequests: collectors.externalRequests,
        headerReports: collectors.headerReports,
      },
      consoleErrors,
      unexpectedConsoleErrors: unexpectedConsoleErrors(consoleErrors),
      consoleWarnings: collectors.consoleMessages
        .filter((entry) => entry.type === 'warning')
        .slice(0, 10),
      pageErrors: collectors.pageErrors,
    };
  } finally {
    await browser.close();
  }
}

function sharedRuntimeAssertions(label, result) {
  const base = label.toLowerCase();
  return [
    {
      name: `${base}: secure local-only runtime (secure context, cross-origin isolated, guard installed)`,
      passed:
        result.initial.isSecureContext === true &&
        result.initial.crossOriginIsolated === true &&
        result.initial.guardInstalled === true,
    },
    {
      name: `${base}: one explicit getUserMedia call with video-only 640x480 ideal constraints`,
      passed:
        result.cameraActive.gumCalls === 1 &&
        result.cameraActive.constraints.audio === false &&
        result.cameraActive.constraints.video.width.ideal === 640 &&
        result.cameraActive.constraints.video.height.ideal === 480 &&
        result.cameraActive.video.width === 640 &&
        result.cameraActive.video.height === 480 &&
        result.cameraActive.video.paused === false &&
        result.cameraActive.video.muted === true,
    },
    {
      name: `${base}: worker and both models initialize and analysis reaches running state`,
      passed:
        Number.isFinite(result.runningAfterMs) &&
        result.runningAfterMs < 15000 &&
        result.samples.every((sample) =>
          (sample.visionStatus || '').includes(TEXT.visionRunning),
        ) &&
        Boolean(result.samples.at(-1)?.initSummary),
    },
    {
      name: `${base}: frames are sampled near 4 Hz (>= 8 frames in the ~3.6 s sampling window)`,
      passed: Number(result.samples.at(-1)?.framesCaptured) >= 8,
    },
    {
      name: `${base}: stopping analysis keeps the camera active and removes live tiles`,
      passed:
        (result.afterStopAnalysis.visionStatus || '').includes(TEXT.visionIdle) &&
        result.afterStopAnalysis.faceTilePresent === false &&
        result.afterStopAnalysis.cameraStillActive === true,
    },
    {
      name: `${base}: global stop releases the track and clears preview + active indicator`,
      passed:
        (result.afterStopCamera.cameraStatus || '').includes(TEXT.cameraInactive) &&
        result.afterStopCamera.videoPresent === false &&
        result.afterStopCamera.activeIndicator === false &&
        Array.isArray(result.afterStopCamera.tracks) &&
        result.afterStopCamera.tracks.length > 0 &&
        result.afterStopCamera.tracks.every((track) => track.readyState === 'ended'),
    },
    {
      name: `${base}: zero external network requests (network guard + CSP)`,
      passed: result.network.externalRequests.length === 0 && result.initial.guardBlocked === 0,
    },
    {
      name: `${base}: strict CSP + COOP/COEP headers on worker, WASM and model responses`,
      passed:
        result.network.headerReports.length >= 5 &&
        result.network.headerReports.some(
          (report) => report.path === '/workers/vision.worker.js',
        ) &&
        result.network.headerReports.some((report) => report.path.endsWith('.wasm')) &&
        result.network.headerReports.every(
          (report) =>
            report.status === 200 &&
            typeof report.csp === 'string' &&
            report.csp.includes("connect-src 'self'") &&
            report.csp.includes("script-src 'self' 'wasm-unsafe-eval'") &&
            report.coop === 'same-origin' &&
            report.coep === 'require-corp',
        ),
    },
    {
      name: `${base}: no page errors or unexpected console errors (only vendor TFLite INFO logs)`,
      passed: result.pageErrors.length === 0 && result.unexpectedConsoleErrors.length === 0,
    },
  ];
}

async function runExtraScenarios() {
  const results = {};

  // A. Explicit permission denied -> precise recoverable error, no preview, no monitoring.
  {
    const browser = await launchBrowser({ autoGrant: false });
    const { page, collectors } = await createInstrumentedPage(browser, { grantCamera: false });
    try {
      await page.goto(`${BASE}/session`, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForSelector('[data-testid="camera-toggle"]', { timeout: 15000 });
      await page.locator('[data-testid="camera-toggle"]').click();
      await page.waitForSelector('[data-testid="camera-error"]', { timeout: 15000 });
      results.permissionDenied = await page.evaluate(() => ({
        cameraStatus: document.querySelector('[data-testid="camera-status"]')?.textContent || null,
        error: document.querySelector('[data-testid="camera-error"]')?.innerText || null,
        previewPresent: Boolean(document.querySelector('[data-testid="camera-preview"]')),
        activeIndicator: Boolean(document.querySelector('[data-testid="active-camera-indicator"]')),
        startButtonDisabled: document.querySelector('[data-testid="camera-toggle"]')?.disabled,
        startButtonText:
          document.querySelector('[data-testid="camera-toggle"]')?.textContent || null,
      }));
      results.permissionDenied.pageErrors = collectors.pageErrors;
      results.permissionDenied.consoleErrors = collectors.consoleMessages.filter(
        (entry) => entry.type === 'error',
      );
    } finally {
      await browser.close();
    }
  }

  // B. Stop everything from the shell indicator while analysis is running.
  {
    const browser = await launchBrowser({ fakeVideoFile: FIXTURES.face.y4m });
    const { page, collectors } = await createInstrumentedPage(browser);
    try {
      await openSessionAndActivateCamera(page);
      await page.locator('[data-testid="vision-diagnostics"] button').first().click();
      await page.waitForFunction(
        (runningText) =>
          document
            .querySelector('[data-testid="vision-status"]')
            ?.textContent?.includes(runningText),
        TEXT.visionRunning,
        { timeout: 30000 },
      );
      await page.waitForSelector('[data-testid="face-tile"]', { timeout: 15000 });
      const before = await page.evaluate(() => ({
        visionStatus: document.querySelector('[data-testid="vision-status"]')?.textContent || null,
        framesCaptured:
          document.querySelector('[data-testid="frames-captured"]')?.textContent || null,
        activeIndicator: Boolean(document.querySelector('[data-testid="active-camera-indicator"]')),
        cameraStatus: document.querySelector('[data-testid="camera-status"]')?.textContent || null,
      }));
      await page.locator('[data-testid="active-camera-indicator"] button').click();
      await page.waitForFunction(
        (idleText) =>
          !document.querySelector('[data-testid="camera-preview"]') &&
          !document.querySelector('[data-testid="active-camera-indicator"]') &&
          document.querySelector('[data-testid="vision-status"]')?.textContent?.includes(idleText),
        TEXT.visionIdle,
        { timeout: 10000 },
      );
      const after = await page.evaluate(() => ({
        visionStatus: document.querySelector('[data-testid="vision-status"]')?.textContent || null,
        visionErrorPresent: Boolean(document.querySelector('[data-testid="vision-error"]')),
        cameraStatus: document.querySelector('[data-testid="camera-status"]')?.textContent || null,
        previewPresent: Boolean(document.querySelector('[data-testid="camera-preview"]')),
        activeIndicator: Boolean(document.querySelector('[data-testid="active-camera-indicator"]')),
        faceTilePresent: Boolean(document.querySelector('[data-testid="face-tile"]')),
        tracks: window.__lastStream
          ? window.__lastStream.getTracks().map((track) => ({
              kind: track.kind,
              readyState: track.readyState,
            }))
          : null,
        guardBlocked: window.__focusmindNetworkGuardCount
          ? window.__focusmindNetworkGuardCount()
          : null,
      }));
      await page.waitForTimeout(700);
      const later = await page.evaluate(() => ({
        visionStatus: document.querySelector('[data-testid="vision-status"]')?.textContent || null,
        activeIndicator: Boolean(document.querySelector('[data-testid="active-camera-indicator"]')),
        previewPresent: Boolean(document.querySelector('[data-testid="camera-preview"]')),
      }));
      const consoleErrors = collectors.consoleMessages.filter((entry) => entry.type === 'error');
      results.stopDuringAnalysis = {
        before,
        after,
        later,
        externalRequests: collectors.externalRequests,
        pageErrors: collectors.pageErrors,
        consoleErrors,
        unexpectedConsoleErrors: unexpectedConsoleErrors(consoleErrors),
      };
    } finally {
      await browser.close();
    }
  }

  // C. Missing local model -> explicit error, worker shutdown and camera release.
  {
    const browser = await launchBrowser({ fakeVideoFile: FIXTURES.face.y4m });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.grantPermissions(['camera'], { origin: BASE }).catch(() => {});
    await context.route('**/models/face_landmarker.task', (route) => route.abort('failed'));
    const page = await context.newPage();
    const collectors = { externalRequests: [], consoleMessages: [], pageErrors: [] };
    context.on('request', (request) => {
      const url = request.url();
      if (!(url.startsWith(BASE) || url.startsWith('data:') || url.startsWith('blob:'))) {
        collectors.externalRequests.push(url);
      }
    });
    page.on('console', (message) =>
      collectors.consoleMessages.push({ type: message.type(), text: message.text().slice(0, 500) }),
    );
    page.on('pageerror', (error) =>
      collectors.pageErrors.push(String(error.message).slice(0, 500)),
    );
    await page.addInitScript(() => {
      const mediaDevices = navigator.mediaDevices;
      const original = mediaDevices.getUserMedia.bind(mediaDevices);
      mediaDevices.getUserMedia = async (constraints) => {
        const stream = await original(constraints);
        window.__lastStream = stream;
        return stream;
      };
    });
    try {
      await openSessionAndActivateCamera(page);
      await page.locator('[data-testid="vision-diagnostics"] button').first().click();
      await page.waitForSelector('[data-testid="vision-error"]', { timeout: 30000 });
      await page.waitForFunction(
        () =>
          !document.querySelector('[data-testid="camera-preview"]') &&
          !document.querySelector('[data-testid="active-camera-indicator"]'),
        { timeout: 10000 },
      );
      const snapshot = await page.evaluate(() => ({
        visionStatus: document.querySelector('[data-testid="vision-status"]')?.textContent || null,
        error: document.querySelector('[data-testid="vision-error"]')?.innerText || null,
        cameraStatus: document.querySelector('[data-testid="camera-status"]')?.textContent || null,
        previewPresent: Boolean(document.querySelector('[data-testid="camera-preview"]')),
        activeIndicator: Boolean(document.querySelector('[data-testid="active-camera-indicator"]')),
        startAnalysisDisabled: document.querySelector('[data-testid="vision-diagnostics"] button')
          ?.disabled,
        tracks: window.__lastStream
          ? window.__lastStream.getTracks().map((track) => ({
              kind: track.kind,
              readyState: track.readyState,
            }))
          : null,
        guardBlocked: window.__focusmindNetworkGuardCount
          ? window.__focusmindNetworkGuardCount()
          : null,
      }));
      const consoleErrors = collectors.consoleMessages.filter((entry) => entry.type === 'error');
      results.modelFailure = {
        ...snapshot,
        externalRequests: collectors.externalRequests,
        pageErrors: collectors.pageErrors,
        consoleErrors,
        unexpectedConsoleErrors: unexpectedConsoleErrors(consoleErrors),
      };
    } finally {
      await browser.close();
    }
  }

  return results;
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const assertions = [];
  const add = (name, passed, detail) => assertions.push({ name, passed: Boolean(passed), detail });

  // -- Runtime fixtures: face and phone visible through a fake camera device --
  const fixtureResults = {};
  for (const fixture of [FIXTURES.face, FIXTURES.phone]) {
    process.stdout.write(`Running ${fixture.label} fixture...\n`);
    const result = await runFixtureScenario(fixture);
    fixtureResults[fixture.label] = result;
    fs.writeFileSync(
      path.join(OUT_DIR, `browser-${fixture.label}-fixture.json`),
      JSON.stringify(result, null, 2),
    );
    for (const assertion of sharedRuntimeAssertions(fixture.label, result)) {
      add(assertion.name, assertion.passed);
    }
  }

  // -- Scenario-specific assertions --
  const face = fixtureResults.face;
  add(
    'face fixture: face detected and cautious eye indicators exposed (blink average + EAR)',
    face.samples.some((sample) => (sample.face || '').includes(TEXT.faceDetected)) &&
      face.samples.some((sample) => (sample.eyes || '').includes('Clignements (moyenne lissée)')) &&
      face.samples.some((sample) => (sample.perf || '').includes('Inférence visage')),
  );
  add(
    'face fixture: no phone false positive at threshold 0.20 (Phase 2 fixture score 0.0)',
    face.samples.every((sample) => (sample.phone || '').includes(TEXT.phoneNotConfirmed)),
  );

  const phone = fixtureResults.phone;
  add(
    'phone fixture: visible phone confirmed as observation after multi-frame persistence (never "in use")',
    phone.samples.some((sample) => (sample.phone || '').includes(TEXT.phoneObservation)) &&
      phone.samples.some((sample) =>
        (sample.events || []).some((event) => event.includes(TEXT.phoneDetected)),
      ) &&
      phone.samples.every((sample) => !(sample.phone || '').includes('utilisation')) &&
      phone.samples.some((sample) =>
        (sample.phone || '').includes('n’implique pas qu’il soit utilisé'),
      ),
  );
  add(
    'phone fixture: absence of face confirmed as informational after 1.5 s and suspended face indicators',
    phone.samples.some((sample) => (sample.face || '').includes(TEXT.faceAbsentConfirmed)) &&
      phone.samples.some((sample) =>
        (sample.events || []).some((event) => event.includes(TEXT.faceAbsentEvent)),
      ) &&
      phone.samples.every(
        (sample) =>
          (sample.face || '').includes('pas comptée comme une distraction') ||
          (sample.face || '').includes('non détecté'),
      ),
  );
  add(
    'phone fixture: active events are closed as ended when analysis stops',
    phone.afterStopAnalysis.eventsAfterStop.length >= 2 &&
      phone.afterStopAnalysis.eventsAfterStop.every((event) => event.includes(TEXT.eventEnded)),
  );

  // -- Error, interruption and failure scenarios --
  process.stdout.write(
    'Running permission-denied, stop-during-analysis and model-failure scenarios...\n',
  );
  const extra = await runExtraScenarios();
  fs.writeFileSync(
    path.join(OUT_DIR, 'browser-extra-scenarios.json'),
    JSON.stringify(extra, null, 2),
  );

  add(
    'extra: denied permission shows a precise recoverable CAMERA_PERMISSION_DENIED error with no preview or monitoring indicator',
    extra.permissionDenied.error.includes('CAMERA_PERMISSION_DENIED') &&
      extra.permissionDenied.previewPresent === false &&
      extra.permissionDenied.activeIndicator === false &&
      extra.permissionDenied.startButtonDisabled === false &&
      extra.permissionDenied.pageErrors.length === 0 &&
      extra.permissionDenied.consoleErrors.length === 0,
  );
  add(
    'extra: stopping from the shell indicator while analysis runs stops worker + camera, releases the track and shows no error',
    (extra.stopDuringAnalysis.before.visionStatus || '').includes(TEXT.visionRunning) &&
      extra.stopDuringAnalysis.after.visionStatus === TEXT.visionIdle &&
      extra.stopDuringAnalysis.after.visionErrorPresent === false &&
      extra.stopDuringAnalysis.after.previewPresent === false &&
      extra.stopDuringAnalysis.after.activeIndicator === false &&
      extra.stopDuringAnalysis.after.faceTilePresent === false &&
      extra.stopDuringAnalysis.after.tracks.every((track) => track.readyState === 'ended') &&
      extra.stopDuringAnalysis.later.visionStatus === TEXT.visionIdle &&
      extra.stopDuringAnalysis.later.activeIndicator === false &&
      extra.stopDuringAnalysis.externalRequests.length === 0 &&
      extra.stopDuringAnalysis.pageErrors.length === 0 &&
      extra.stopDuringAnalysis.unexpectedConsoleErrors.length === 0,
  );
  add(
    'extra: missing local model yields explicit VISION_MODEL_LOAD_FAILED, stops camera, releases track and makes zero external requests',
    extra.modelFailure.error.includes('VISION_MODEL_LOAD_FAILED') &&
      extra.modelFailure.cameraStatus === TEXT.cameraInactive &&
      extra.modelFailure.previewPresent === false &&
      extra.modelFailure.activeIndicator === false &&
      extra.modelFailure.startAnalysisDisabled === true &&
      extra.modelFailure.tracks.every((track) => track.readyState === 'ended') &&
      extra.modelFailure.externalRequests.length === 0 &&
      extra.modelFailure.pageErrors.length === 0 &&
      extra.modelFailure.unexpectedConsoleErrors.length === 0,
  );

  const summary = {
    createdAt: new Date().toISOString(),
    baseUrl: BASE,
    browsers: {
      face: face.browserVersion,
      phone: phone.browserVersion,
    },
    passed: assertions.every((assertion) => assertion.passed),
    passedCount: assertions.filter((assertion) => assertion.passed).length,
    totalCount: assertions.length,
    assertions,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'summary.json'), JSON.stringify(summary, null, 2));

  for (const assertion of assertions) {
    console.log(`${assertion.passed ? 'PASS' : 'FAIL'}  ${assertion.name}`);
  }
  console.log(`\n${summary.passedCount}/${summary.totalCount} assertions passed.`);
  if (!summary.passed) process.exitCode = 1;
})().catch((error) => {
  console.error('PHASE 5 BROWSER VALIDATION FAILED');
  console.error(error);
  process.exit(1);
});
