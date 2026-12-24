// Phase 2 camera prototype automated test harness.
// Records real browser outcomes to research/technical-discovery/evidence/phase2/camera_results.json
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.env.PROTO_BASE_URL || 'http://127.0.0.1:4173';
const OUT_DIR = path.resolve(__dirname, '../../../research/technical-discovery/evidence/phase2');
const OUT = path.join(OUT_DIR, 'camera_results.json');

async function waitPhase(page, phases, timeout = 15000) {
  await page.waitForFunction(
    (want) => want.includes(window.cameraProto?.getState?.().phase),
    phases,
    { timeout },
  );
  return page.evaluate(() => window.cameraProto.getState());
}

async function testDenied() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext(); // no permission granted -> default deny in headless
  const page = await context.newPage();
  await page.goto(`${BASE}/camera.html`, { waitUntil: 'networkidle', timeout: 60000 });
  const before = await page.evaluate(() => window.cameraProto.getState());
  await page.click('#enable-btn');
  let finalState;
  try {
    finalState = await waitPhase(page, ['active', 'error', 'stopped'], 12000);
  } catch (e) {
    finalState = { ...(await page.evaluate(() => window.cameraProto.getState())), timeout: e.message };
  }
  await browser.close();
  return { scenario: 'permission_not_granted_headless', before, after: finalState };
}

async function testSimulatedError(name, message) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${BASE}/camera.html`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.evaluate(
    ({ name, message }) => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException(message, name);
      };
    },
    { name, message },
  );
  await page.click('#enable-btn');
  const after = await waitPhase(page, ['error', 'stopped'], 8000);
  await browser.close();
  return { scenario: `simulated_${name}`, after };
}

async function testFakeCameraLifecycle() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
  const context = await browser.newContext();
  await context.grantPermissions(['camera']);
  const page = await context.newPage();
  const requests = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(BASE)) requests.push(r.url());
  });
  await page.goto(`${BASE}/camera.html`, { waitUntil: 'networkidle', timeout: 60000 });
  const initial = await page.evaluate(() => window.cameraProto.getState());
  const devicesBefore = await page.evaluate(() => window.cameraProto.listDevices());
  const beforeClick = await page.evaluate(() => window.cameraProto.getState());

  await page.click('#enable-btn');
  const active = await waitPhase(page, ['active', 'error'], 15000);
  let videoInfo = null;
  if (active.phase === 'active') {
    await page.waitForFunction(() => {
      const v = document.querySelector('#preview');
      return v && v.readyState >= 2 && v.videoWidth > 0;
    }, { timeout: 8000 }).catch(() => {});
    videoInfo = await page.evaluate(() => {
      const v = document.querySelector('#preview');
      return {
        videoWidth: v.videoWidth,
        videoHeight: v.videoHeight,
        readyState: v.readyState,
        paused: v.paused,
        hasSrcObject: Boolean(v.srcObject),
      };
    });
  }

  let stopped = null;
  if (active.phase === 'active') {
    await page.click('#stop-btn');
    stopped = await waitPhase(page, ['stopped'], 8000);
  }
  const afterStop = await page.evaluate(() => {
    const v = document.querySelector('#preview');
    return {
      state: window.cameraProto.getState(),
      video: {
        hasSrcObject: Boolean(v.srcObject),
        srcObjectTracks: v.srcObject ? v.srcObject.getTracks().length : 0,
      },
    };
  });
  // Re-start to confirm repeat enable works after stop
  await page.click('#enable-btn');
  const restarted = await waitPhase(page, ['active', 'error'], 15000);
  const cleanup = await page.evaluate(() => window.cameraProto.stop());

  await browser.close();
  return {
    scenario: 'fake_camera_granted_lifecycle',
    browser: browser.version(),
    initial,
    devicesBefore: devicesBefore.devices,
    beforeClickPhase: beforeClick.phase,
    active,
    videoInfo,
    stopped,
    afterStop,
    restarted: { phase: restarted.phase, streamActive: restarted.stream?.active, error: restarted.error },
    cleanup,
    externalRequests: requests,
  };
}

async function testRealIntegratedCamera() {
  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    const context = await browser.newContext();
    await context.grantPermissions(['camera'], { origin: BASE });
    const page = await context.newPage();
    await page.goto(`${BASE}/camera.html`, { waitUntil: 'networkidle', timeout: 60000 });
    const before = await page.evaluate(() => window.cameraProto.getState());
    await page.click('#enable-btn');
    let finalState;
    try {
      finalState = await waitPhase(page, ['active', 'error'], 12000);
    } catch (e) {
      finalState = { ...(await page.evaluate(() => window.cameraProto.getState())), timeout: e.message };
    }
    let videoInfo = null;
    if (finalState.phase === 'active') {
      await page.waitForFunction(
        () => document.querySelector('#preview')?.videoWidth > 0,
        { timeout: 6000 },
      ).catch(() => {});
      videoInfo = await page.evaluate(() => {
        const v = document.querySelector('#preview');
        return { videoWidth: v.videoWidth, videoHeight: v.videoHeight, readyState: v.readyState, hasSrcObject: Boolean(v.srcObject) };
      });
      await page.click('#stop-btn');
      await waitPhase(page, ['stopped'], 8000);
      finalState = await page.evaluate(() => window.cameraProto.getState());
    }
    await browser.close();
    return { scenario: 'real_integrated_camera_edge_headless', browserVersion: browser.version(), beforePhase: before.phase, finalState, videoInfo };
  } catch (e) {
    try {
      await browser?.close();
    } catch {}
    return { scenario: 'real_integrated_camera_edge_headless', error: e.message };
  }
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const results = {
    createdAt: new Date().toISOString(),
    baseUrl: BASE,
    scenarios: [],
  };
  results.scenarios.push(await testDenied());
  results.scenarios.push(await testSimulatedError('NotFoundError', 'Requested device not found'));
  results.scenarios.push(await testSimulatedError('NotReadableError', 'Could not start video source'));
  results.scenarios.push(await testSimulatedError('NotAllowedError', 'Permission denied'));
  results.scenarios.push(await testFakeCameraLifecycle());
  results.scenarios.push(await testRealIntegratedCamera());
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  for (const s of results.scenarios) {
    console.log('SCENARIO', s.scenario, JSON.stringify(s).slice(0, 900));
  }
  console.log('WROTE', OUT);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
