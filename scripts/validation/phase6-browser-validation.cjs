'use strict';

/**
 * FocusMind AI — Phase 6 browser validation harness (real Edge/Chromium + real MediaPipe).
 *
 * Prerequisites:
 *   python scripts/validation/make-phase5-y4m.py   (local evaluation Y4M fixtures)
 *   npm run build && npm run preview               (http://127.0.0.1:4173)
 *   Playwright available (`npm i -D playwright` or a global install via NODE_PATH)
 *
 * Usage:
 *   node scripts/validation/phase6-browser-validation.cjs
 *
 * Covers:
 *  1. Face fixture: configure thresholds via Settings UI, run a session with pause/resume/end,
 *     verify an available Focus Score summary, clean camera release, zero external requests.
 *  2. Hidden-tab auto-pause: visibilitychange auto-pauses, never auto-resumes, can be ended.
 *  3. Phone fixture: explicit sound unlock, real visual+sound alert, single alert per
 *     occurrence, dismiss, partial Focus Score with face unavailable, summary events/alerts.
 *
 * Evidence JSON/screenshots are written to research/technical-discovery/evidence/phase6/.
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
  path.join(ROOT, 'research', 'technical-discovery', 'evidence', 'phase6');

const FIXTURES = {
  face: path.join(Y4M_DIR, 'face_open_obama.y4m'),
  phone: path.join(Y4M_DIR, 'phone_burst_hold.y4m'),
};

const LABELS = {
  subject: 'Matière',
  objective: 'Objectif (facultatif)',
  duration: 'Durée prévue en minutes (facultatif)',
  start: 'Démarrer la session',
  pause: 'Mettre en pause',
  end: 'Terminer la session',
  newSession: 'Nouvelle session',
  scoreAvailable: 'Estimation comportementale',
  scorePartial: 'Estimation partielle',
  scoreInsufficient: 'Données insuffisantes',
  soundUnlocked: 'Son activé sur cette page.',
  thresholdMinActive: 'Durée active minimale pour un score (ms)',
  thresholdMinFaceObserved: 'Temps minimal avec visage observé (ms)',
  tabHiddenPause: 'Onglet inactif',
  phoneAlertTitle: 'Téléphone détecté',
  alertClose: 'Fermer l’alerte',
  vendorInfoPrefix: 'INFO: ',
};

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

function unexpectedConsoleErrors(consoleErrors) {
  return consoleErrors.filter(
    (entry) => !(entry.type === 'error' && entry.text.startsWith(LABELS.vendorInfoPrefix)),
  );
}

function parseClock(text) {
  const match = /^(\d+):(\d{2})$/.exec((text || '').trim());
  if (!match) return Number.NaN;
  return Number(match[1]) * 60 + Number(match[2]);
}

function parsePercent(text) {
  const match = /([\d,]+)\s*%/.exec(text || '');
  if (!match) return Number.NaN;
  return Number(match[1].replace(',', '.'));
}

async function launchBrowser(fakeVideoFile) {
  const args = [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    `--use-file-for-fake-video-capture=${fakeVideoFile}`,
  ];
  try {
    return await chromium.launch({ channel: 'msedge', headless: true, args });
  } catch {
    return await chromium.launch({ headless: true, args });
  }
}

async function createInstrumentedPage(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.grantPermissions(['camera'], { origin: BASE }).catch(() => {});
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
    });
  });
  page.on('console', (message) => {
    collectors.consoleMessages.push({ type: message.type(), text: message.text().slice(0, 500) });
  });
  page.on('pageerror', (error) => {
    collectors.pageErrors.push(String(error.message).slice(0, 500));
  });
  await page.addInitScript(() => {
    window.__streams = [];
    window.__gumCalls = 0;
    const mediaDevices = navigator.mediaDevices;
    if (mediaDevices && mediaDevices.getUserMedia) {
      const original = mediaDevices.getUserMedia.bind(mediaDevices);
      mediaDevices.getUserMedia = async (constraints) => {
        const stream = await original(constraints);
        window.__streams.push(stream);
        window.__gumCalls += 1;
        return stream;
      };
    }
  });
  return { context, page, collectors };
}

async function readTrackStates(page) {
  return page.evaluate(() =>
    window.__streams.map((stream) => stream.getTracks().map((track) => track.readyState)),
  );
}

async function setThreshold(page, label, value) {
  const input = page.getByLabel(label);
  await input.fill(String(value));
  await input.press('Tab');
  await page.waitForFunction(
    ({ wantedLabel, wantedValue }) => {
      const labels = [...document.querySelectorAll('label')];
      const label = labels.find((entry) => entry.textContent?.trim() === wantedLabel);
      if (!label) return false;
      const input = document.getElementById(label.htmlFor);
      return input && input.value === String(wantedValue);
    },
    { wantedLabel: label, wantedValue: value },
  );
}

async function configureThresholdsAndMaybeSound(page, { enableSound }) {
  await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.getByRole('heading', { level: 1, name: 'Paramètres' }).waitFor();
  await page.waitForSelector('[data-testid="session-rules-settings"]', { timeout: 10000 });
  await setThreshold(page, LABELS.thresholdMinActive, 5000);
  await setThreshold(page, LABELS.thresholdMinFaceObserved, 1000);
  const thresholds = await page.evaluate(
    ({ activeLabel, faceLabel }) => {
      const labels = [...document.querySelectorAll('label')];
      const find = (wanted) => {
        const label = labels.find((entry) => entry.textContent?.trim() === wanted);
        return label ? document.getElementById(label.htmlFor)?.value : null;
      };
      return {
        minScorableActiveMs: find(activeLabel),
        minFaceObservedMs: find(faceLabel),
        soundState: document.querySelector('[data-testid="sound-state"]')?.textContent || null,
        toggleChecked: Boolean(
          document.querySelector('[data-testid="settings-sound-toggle"]')?.checked,
        ),
      };
    },
    { activeLabel: LABELS.thresholdMinActive, faceLabel: LABELS.thresholdMinFaceObserved },
  );
  let sound = null;
  if (enableSound) {
    await page.locator('[data-testid="settings-sound-toggle"]').click();
    await page
      .waitForFunction(
        (unlockedText) =>
          document
            .querySelector('[data-testid="sound-state"]')
            ?.textContent?.includes(unlockedText),
        LABELS.soundUnlocked,
        { timeout: 8000 },
      )
      .catch(() => undefined);
    sound = await page.evaluate(() => ({
      soundState: document.querySelector('[data-testid="sound-state"]')?.textContent || null,
      toggleChecked: Boolean(
        document.querySelector('[data-testid="settings-sound-toggle"]')?.checked,
      ),
      error: document.querySelector('[data-testid="sound-error"]')?.textContent || null,
      stateLabel:
        document.querySelector('[data-testid="sound-state"]')?.getAttribute('role') || null,
    }));
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
  await page.screenshot({
    path: path.join(
      OUT_DIR,
      enableSound ? 'screenshot-settings-sound.png' : 'screenshot-settings-rules.png',
    ),
    fullPage: true,
  });
  return { thresholds, sound };
}

async function fillAndStartSession(page, { subject, objective = '', duration = '' }) {
  if (new URL(page.url()).pathname !== '/session') {
    // Client-side navigation keeps the in-memory Phase 6 settings; a full reload would reset them.
    await page.locator('a[href="/session"]').first().click();
    await page.getByRole('heading', { level: 1, name: 'Session d’étude' }).waitFor();
  }
  await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 10000 });
  await page.getByLabel(LABELS.subject).fill(subject);
  if (objective) await page.getByLabel(LABELS.objective).fill(objective);
  if (duration !== '') await page.getByLabel(LABELS.duration).fill(duration);
  await page.getByRole('button', { name: LABELS.start }).click();
  await page.waitForSelector('[data-testid="session-active-card"]', { timeout: 30000 });
  await page.waitForFunction(
    () => {
      const video = document.querySelector('[data-testid="session-camera-preview"]');
      return (
        Boolean(video) && video.readyState >= 2 && video.videoWidth > 0 && Boolean(video.srcObject)
      );
    },
    { timeout: 15000 },
  );
}

async function readActiveState(page) {
  return page.evaluate(() => {
    const text = (selector) => document.querySelector(selector)?.textContent || null;
    const video = document.querySelector('[data-testid="session-camera-preview"]');
    return {
      activeCard: Boolean(document.querySelector('[data-testid="session-active-card"]')),
      monitoringBadge: text('[data-testid="session-monitoring-badge"]'),
      elapsed: text('[data-testid="session-elapsed"]'),
      remaining: text('[data-testid="session-remaining"]'),
      cameraBadge: text('[data-testid="session-camera-badge"]'),
      shellIndicator: Boolean(document.querySelector('[data-testid="active-camera-indicator"]')),
      scoreStatus: text('[data-testid="score-status-badge"]'),
      scoreValue: text('[data-testid="score-value"]'),
      scoreActiveTime: text('[data-testid="score-active-time"]'),
      scoreFaceObserved: text('[data-testid="score-face-observed"]'),
      scoreCoverage: text('[data-testid="score-coverage"]'),
      scorePhoneExposure: text('[data-testid="score-phone-exposure"]'),
      scoreWeights: text('[data-testid="score-weights"]'),
      events: [...document.querySelectorAll('[data-testid="session-events"] li')].map(
        (item) => item.textContent,
      ),
      frames: text('[data-testid="counter-frames"]'),
      alertsIssuedCounter: text('[data-testid="counter-alerts"]'),
      video: video
        ? {
            width: video.videoWidth,
            height: video.videoHeight,
            readyState: video.readyState,
            paused: video.paused,
            hasStream: Boolean(video.srcObject),
          }
        : null,
      streams: window.__streams.length,
      gumCalls: window.__gumCalls,
    };
  });
}

async function readPausedState(page) {
  return page.evaluate(() => {
    const text = (selector) => document.querySelector(selector)?.textContent || null;
    return {
      pausedCard: Boolean(document.querySelector('[data-testid="session-paused-card"]')),
      title: text('[data-testid="session-paused-card"] h2'),
      elapsed: text('[data-testid="session-elapsed"]'),
      cameraBadge: text('[data-testid="session-camera-badge"]'),
      cameraOverlayText:
        text('[data-testid="session-camera-card"] .absolute')?.slice(0, 200) || null,
      shellIndicator: Boolean(document.querySelector('[data-testid="active-camera-indicator"]')),
      alertHostPresent: Boolean(document.querySelector('[data-testid="alert-host"]')),
      bodyText: text('[data-testid="session-paused-card"]')?.slice(0, 500) || null,
    };
  });
}

async function readSummaryState(page) {
  return page.evaluate(() => {
    const text = (selector) => document.querySelector(selector)?.textContent || null;
    return {
      summaryPresent: Boolean(document.querySelector('[data-testid="session-summary"]')),
      summaryText: text('[data-testid="session-summary"]')?.slice(0, 1400) || null,
      scoreStatus: text('[data-testid="score-status-badge"]'),
      scoreValue: text('[data-testid="score-value"]'),
      scoreBadge: text('[data-testid="score-panel"] [data-testid="score-status-badge"]'),
      scoreActiveTime: text('[data-testid="score-active-time"]'),
      scoreFaceObserved: text('[data-testid="score-face-observed"]'),
      scoreCoverage: text('[data-testid="score-coverage"]'),
      scorePhoneExposure: text('[data-testid="score-phone-exposure"]'),
      scoreEyeExposure: text('[data-testid="score-eye-exposure"]'),
      scoreWeights: text('[data-testid="score-weights"]'),
      scoreEstimated: text('[data-testid="score-estimated-focus"]'),
      partialNote: text('[data-testid="score-partial-note"]'),
      eventsSummary: text('[data-testid="summary-events"]')?.slice(0, 800) || null,
      alertsSummary: text('[data-testid="summary-alerts"]')?.slice(0, 800) || null,
      limits: text('[data-testid="summary-limits"]')?.slice(0, 200) || null,
      summaryBlocks: [...document.querySelectorAll('[data-testid="session-summary"] dl > div')].map(
        (item) => item.textContent,
      ),
      activeCard: Boolean(document.querySelector('[data-testid="session-active-card"]')),
      livePanel: Boolean(document.querySelector('[data-testid="live-panel"]')),
      shellIndicator: Boolean(document.querySelector('[data-testid="active-camera-indicator"]')),
      guardBlocked: window.__focusmindNetworkGuardCount
        ? window.__focusmindNetworkGuardCount()
        : null,
    };
  });
}

async function screenshotTop(page, name) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT_DIR, name), fullPage: true });
}

async function runFaceSessionScenario() {
  ensure(fs.existsSync(FIXTURES.face), `Missing Y4M fixture ${FIXTURES.face}`);
  const browser = await launchBrowser(FIXTURES.face);
  const { page, collectors } = await createInstrumentedPage(browser);
  try {
    const settings = await configureThresholdsAndMaybeSound(page, { enableSound: false });

    await fillAndStartSession(page, {
      subject: 'Mathématiques',
      objective: 'Réviser le chapitre 4',
      duration: '25',
    });

    // Live Focus Score becomes available after 5 s active + sufficient face-observed time.
    await page.waitForFunction(
      (wanted) =>
        document
          .querySelector('[data-testid="score-status-badge"]')
          ?.textContent?.includes(wanted) &&
        document.querySelector('[data-testid="score-value"]')?.textContent?.trim() === '100',
      LABELS.scoreAvailable,
      { timeout: 20000 },
    );
    const liveAvailable = await readActiveState(page);
    await screenshotTop(page, 'screenshot-session-face-active.png');

    // Pause: camera released, timer frozen, indicator gone.
    await page.locator('[data-testid="session-pause"]').click();
    await page.waitForSelector('[data-testid="session-paused-card"]', { timeout: 10000 });
    await page.waitForTimeout(300);
    const pausedFirst = await readPausedState(page);
    const pausedTracksFirst = await readTrackStates(page);
    await page.waitForTimeout(1300);
    const pausedLater = await readPausedState(page);
    const pausedTracksLater = await readTrackStates(page);
    await screenshotTop(page, 'screenshot-session-face-paused.png');

    // Resume: new getUserMedia gesture, previous tracks stay ended, active time continues.
    await page.locator('[data-testid="session-resume"]').click();
    await page.waitForSelector('[data-testid="session-active-card"]', { timeout: 15000 });
    await page.waitForFunction(
      () => {
        const video = document.querySelector('[data-testid="session-camera-preview"]');
        return (
          Boolean(video) &&
          video.readyState >= 2 &&
          video.videoWidth > 0 &&
          Boolean(video.srcObject)
        );
      },
      { timeout: 15000 },
    );
    await page.waitForTimeout(1500);
    const resumed = await readActiveState(page);
    const resumedTracks = await readTrackStates(page);

    // End: final summary in memory, camera released, score finalized.
    await page.locator('[data-testid="session-end"]').click();
    await page.waitForSelector('[data-testid="session-summary"]', { timeout: 15000 });
    await page.waitForTimeout(300);
    const summary = await readSummaryState(page);
    const finalTracks = await readTrackStates(page);
    await screenshotTop(page, 'screenshot-session-face-summary.png');
    const consoleErrors = collectors.consoleMessages.filter((entry) => entry.type === 'error');

    // ---- Hidden-tab auto-pause scenario in the same page/browser ----
    await page.locator('[data-testid="session-new"]').click();
    await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 10000 });
    await fillAndStartSession(page, { subject: 'Histoire', duration: '10' });
    await page.waitForTimeout(600);
    const beforeHidden = await readActiveState(page);
    const hiddenState = await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
      return { visibility: document.visibilityState };
    });
    await page.waitForSelector('[data-testid="session-paused-card"]', { timeout: 10000 });
    await page.waitForTimeout(300);
    const pausedByHidden = await readPausedState(page);
    const hiddenTracks = await readTrackStates(page);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'visible',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(600);
    const afterVisible = await readPausedState(page);
    await page.locator('[data-testid="session-end"]').click();
    await page.waitForSelector('[data-testid="session-summary"]', { timeout: 15000 });
    await page.waitForTimeout(300);
    const hiddenSummary = await readSummaryState(page);
    const hiddenFinalTracks = await readTrackStates(page);
    const allConsoleErrors = collectors.consoleMessages.filter((entry) => entry.type === 'error');

    return {
      scenario: 'face_fixture_clean_session_pause_resume_hidden_tab',
      browserVersion: browser.version(),
      fixture: path.basename(FIXTURES.face),
      settings,
      liveAvailable,
      pausedFirst,
      pausedTracksFirst,
      pausedLater,
      pausedTracksLater,
      resumed,
      resumedTracks,
      summary,
      finalTracks,
      hiddenTab: {
        hiddenState,
        beforeHidden,
        pausedByHidden,
        hiddenTracks,
        afterVisible,
        hiddenSummary,
        hiddenFinalTracks,
      },
      network: {
        requestCount: collectors.requests.length,
        externalRequests: collectors.externalRequests,
        headerReports: collectors.headerReports,
      },
      consoleErrors: allConsoleErrors,
      unexpectedConsoleErrors: unexpectedConsoleErrors(allConsoleErrors),
      pageErrors: collectors.pageErrors,
      guardBlocked: summary.guardBlocked,
    };
  } finally {
    await browser.close();
  }
}

async function runPhoneSessionScenario() {
  ensure(fs.existsSync(FIXTURES.phone), `Missing Y4M fixture ${FIXTURES.phone}`);
  const browser = await launchBrowser(FIXTURES.phone);
  const { page, collectors } = await createInstrumentedPage(browser);
  try {
    const settings = await configureThresholdsAndMaybeSound(page, { enableSound: true });

    await fillAndStartSession(page, { subject: 'Test téléphone' });
    const alertLocator = page.locator('[data-testid="visual-alert"]');
    await alertLocator.waitFor({ state: 'visible', timeout: 15000 });
    await page.waitForTimeout(250);
    const atAlert = await page.evaluate(() => {
      const alerts = [...document.querySelectorAll('[data-testid="visual-alert"]')];
      return {
        alertCount: alerts.length,
        alerts: alerts.map((item) => ({
          type: item.getAttribute('data-alert-type'),
          role: item.getAttribute('role'),
          text: item.textContent,
        })),
        scoreStatus:
          document.querySelector('[data-testid="score-status-badge"]')?.textContent || null,
        scoreValue: document.querySelector('[data-testid="score-value"]')?.textContent || null,
        events: [...document.querySelectorAll('[data-testid="session-events"] li')].map(
          (item) => item.textContent,
        ),
        frames: document.querySelector('[data-testid="counter-frames"]')?.textContent || null,
        alertsCounter:
          document.querySelector('[data-testid="counter-alerts"]')?.textContent || null,
        bodyHasUseClaim: /en cours d[’']utilisation/i.test(document.body.innerText),
      };
    });
    await screenshotTop(page, 'screenshot-session-phone-alert.png');

    // Dismiss the visual alert via its accessible button.
    await alertLocator.getByRole('button', { name: LABELS.alertClose }).click();
    await page.waitForFunction(() => !document.querySelector('[data-testid="visual-alert"]'), {
      timeout: 5000,
    });

    // Let enough active time accrue for a partial score (min 5 s configured; no face fixture).
    await page.waitForFunction(
      (wanted) => {
        const badge = document.querySelector('[data-testid="score-status-badge"]');
        const value = document.querySelector('[data-testid="score-value"]')?.textContent?.trim();
        return badge?.textContent?.includes(wanted) && value && value !== '—';
      },
      LABELS.scorePartial,
      { timeout: 20000 },
    );
    await page.waitForTimeout(400);
    const livePartial = await readActiveState(page);
    const alertStillPresentBeforeEnd = await page.locator('[data-testid="visual-alert"]').count();

    await page.locator('[data-testid="session-end"]').click();
    await page.waitForSelector('[data-testid="session-summary"]', { timeout: 15000 });
    await page.waitForTimeout(300);
    const summary = await readSummaryState(page);
    const finalTracks = await readTrackStates(page);
    await screenshotTop(page, 'screenshot-session-phone-summary.png');
    const consoleErrors = collectors.consoleMessages.filter((entry) => entry.type === 'error');

    return {
      scenario: 'phone_fixture_alert_sound_unlock_partial_score',
      browserVersion: browser.version(),
      fixture: path.basename(FIXTURES.phone),
      settings: {
        thresholds: settings.thresholds,
        sound: settings.sound,
      },
      atAlert,
      alertStillPresentBeforeEnd,
      livePartial,
      summary,
      finalTracks,
      network: {
        requestCount: collectors.requests.length,
        externalRequests: collectors.externalRequests,
        headerReports: collectors.headerReports,
      },
      consoleErrors,
      unexpectedConsoleErrors: unexpectedConsoleErrors(consoleErrors),
      pageErrors: collectors.pageErrors,
      guardBlocked: summary.guardBlocked,
    };
  } finally {
    await browser.close();
  }
}

function sharedNetworkAssertions(label, result) {
  const base = label.toLowerCase();
  return [
    {
      name: `${base}: zero external network requests and no guard-blocked leaks`,
      passed:
        result.network.externalRequests.length === 0 &&
        result.pageErrors.length === 0 &&
        result.unexpectedConsoleErrors.length === 0 &&
        result.guardBlocked === 0,
    },
    {
      name: `${base}: strict CSP + COOP/COEP headers present on worker, WASM and model responses`,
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
            report.coop === 'same-origin' &&
            report.coep === 'require-corp',
        ),
    },
    {
      name: `${base}: every acquired camera track is released (readyState ended)`,
      passed:
        Array.isArray(result.finalTracks) &&
        result.finalTracks.length > 0 &&
        result.finalTracks.every(
          (streamTracks) =>
            Array.isArray(streamTracks) &&
            streamTracks.length > 0 &&
            streamTracks.every((state) => state === 'ended'),
        ),
    },
  ];
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const assertions = [];
  const add = (name, passed, detail) => assertions.push({ name, passed: Boolean(passed), detail });

  process.stdout.write('Running Phase 6 face session + pause/resume + hidden-tab scenario...\n');
  const face = await runFaceSessionScenario();
  fs.writeFileSync(path.join(OUT_DIR, 'browser-face-session.json'), JSON.stringify(face, null, 2));

  add(
    'face: settings thresholds configured in memory through the Settings UI (5000 ms active / 1000 ms face)',
    face.settings.thresholds.minScorableActiveMs === '5000' &&
      face.settings.thresholds.minFaceObservedMs === '1000',
  );
  add(
    'face: live session shows monitoring active, 640x480 preview, shell stop indicator and 4 Hz frames',
    face.liveAvailable.activeCard === true &&
      face.liveAvailable.monitoringBadge.includes('Surveillance active') &&
      face.liveAvailable.video.width === 640 &&
      face.liveAvailable.video.height === 480 &&
      face.liveAvailable.video.hasStream === true &&
      face.liveAvailable.shellIndicator === true &&
      face.liveAvailable.cameraBadge.includes('Surveillance active') &&
      Number(face.liveAvailable.frames) >= 8 &&
      face.liveAvailable.gumCalls === 1,
  );
  add(
    'face: live and final Focus Score available (100) with face coverage, no confirmed events and no alert on clean face fixture',
    face.liveAvailable.scoreStatus.includes(LABELS.scoreAvailable) &&
      face.liveAvailable.scoreValue === '100' &&
      face.liveAvailable.events.length === 0 &&
      Number(face.liveAvailable.alertsIssuedCounter) === 0 &&
      face.summary.scoreStatus.includes(LABELS.scoreAvailable) &&
      face.summary.scoreValue === '100' &&
      face.summary.eventsSummary.includes('Aucun événement confirmé') &&
      face.summary.alertsSummary.includes('Aucune alerte émise'),
  );
  add(
    'face: live score exposes explainable components, weights and disclaimer',
    face.liveAvailable.scoreWeights === 'Téléphone 60 % · Yeux 40 %' &&
      face.liveAvailable.scoreCoverage !== '—' &&
      face.summary.summaryText.includes('Estimation comportementale') &&
      face.summary.summaryText.includes('Ne mesure pas l’attention') &&
      face.summary.limits !== null &&
      face.summary.limits.includes('estimation comportementale') &&
      parsePercent(face.liveAvailable.scoreCoverage) >= 20,
  );
  add(
    'face: pause releases camera tracks, removes shell indicator, freezes active timer and shows paused state',
    face.pausedFirst.title === 'Session en pause' &&
      face.pausedFirst.shellIndicator === false &&
      face.pausedFirst.bodyText.includes('Vous avez mis la session en pause.') &&
      face.pausedFirst.cameraBadge === 'Session en pause' &&
      face.pausedTracksFirst.every((tracks) => tracks.every((state) => state === 'ended')) &&
      face.pausedLater.elapsed === face.pausedFirst.elapsed &&
      face.pausedTracksLater.every((tracks) => tracks.every((state) => state === 'ended')),
  );
  add(
    'face: resume acquires a second explicit camera stream, previous tracks stay ended, worker is reused and timer continues',
    face.resumed.activeCard === true &&
      face.resumed.shellIndicator === true &&
      face.resumed.gumCalls === 2 &&
      face.resumed.streams === 2 &&
      face.resumed.video.hasStream === true &&
      face.resumedTracks.length === 2 &&
      face.resumedTracks[0].every((state) => state === 'ended') &&
      face.resumedTracks[1].every((state) => state === 'live') &&
      parseClock(face.resumed.elapsed) > parseClock(face.pausedFirst.elapsed),
  );
  add(
    'face: ending finalizes the in-memory summary with active/paused times, score and memory-only notes; all tracks released',
    face.summary.summaryPresent === true &&
      face.summary.activeCard === false &&
      face.summary.livePanel === false &&
      face.summary.shellIndicator === false &&
      face.summary.summaryText.includes('Mathématiques') &&
      face.summary.summaryText.includes('Résumé conservé en mémoire') &&
      face.summary.scoreStatus.includes(LABELS.scoreAvailable) &&
      face.summary.scoreValue === '100' &&
      face.summary.summaryBlocks.some((block) => block.includes('Temps actif')) &&
      face.summary.summaryBlocks.some((block) => block.includes('Temps en pause')) &&
      face.summary.summaryBlocks.some((block) => block.includes('25 min')),
  );
  add(
    'face: hidden-tab visibilitychange auto-pauses (tab_hidden reason), releases camera and never auto-resumes on visible',
    face.hiddenTab.hiddenState.visibility === 'hidden' &&
      face.hiddenTab.beforeHidden.activeCard === true &&
      face.hiddenTab.pausedByHidden.pausedCard === true &&
      face.hiddenTab.pausedByHidden.bodyText.includes(LABELS.tabHiddenPause) &&
      face.hiddenTab.pausedByHidden.shellIndicator === false &&
      face.hiddenTab.hiddenTracks.length === 3 &&
      face.hiddenTab.hiddenTracks[2].every((state) => state === 'ended') &&
      face.hiddenTab.afterVisible.pausedCard === true &&
      face.hiddenTab.afterVisible.shellIndicator === false &&
      face.hiddenTab.hiddenSummary.summaryPresent === true &&
      face.hiddenTab.hiddenFinalTracks.length === 3 &&
      face.hiddenTab.hiddenFinalTracks.every((tracks) =>
        tracks.every((state) => state === 'ended'),
      ),
  );
  for (const assertion of sharedNetworkAssertions('face', face)) {
    add(assertion.name, assertion.passed);
  }

  process.stdout.write(
    'Running Phase 6 phone session + sound unlock + alert + partial score scenario...\n',
  );
  const phone = await runPhoneSessionScenario();
  fs.writeFileSync(
    path.join(OUT_DIR, 'browser-phone-session.json'),
    JSON.stringify(phone, null, 2),
  );

  add(
    'phone: explicit click unlocks audio (preference ON, unlocked state shown) before any session',
    phone.settings.sound !== null &&
      phone.settings.sound.soundState === LABELS.soundUnlocked &&
      phone.settings.sound.toggleChecked === true &&
      phone.settings.sound.error === null &&
      phone.settings.thresholds.minScorableActiveMs === '5000',
  );
  add(
    'phone: confirmed visible-phone event raises exactly one accessible visual alert with cautious wording and played sound',
    phone.atAlert.alertCount === 1 &&
      phone.atAlert.alerts[0].type === 'phone_detected' &&
      phone.atAlert.alerts[0].role === 'alert' &&
      phone.atAlert.alerts[0].text.includes(LABELS.phoneAlertTitle) &&
      phone.atAlert.alerts[0].text.includes('Cela ne signifie pas qu’il est utilisé') &&
      phone.atAlert.alerts[0].text.includes('Son joué.') &&
      phone.atAlert.bodyHasUseClaim === false &&
      phone.atAlert.events.some((event) => event.includes('Téléphone détecté')) &&
      phone.atAlert.events.some((event) => event.includes('En cours')) &&
      phone.atAlert.alertsCounter === '1',
  );
  add(
    'phone: visual alert is dismissible and stays dismissed for the same event occurrence (no repeat alert)',
    phone.alertStillPresentBeforeEnd === 0 &&
      phone.summary.alertsSummary.includes(LABELS.phoneAlertTitle),
  );
  add(
    'phone: live and final score are partial (face unavailable), phone exposure > 50 % and weights renormalized to phone 100',
    phone.livePartial.scoreStatus.includes(LABELS.scorePartial) &&
      phone.livePartial.scoreValue !== '—' &&
      phone.livePartial.scoreWeights === 'Téléphone 100 % · Yeux 0 %' &&
      parsePercent(phone.livePartial.scorePhoneExposure) > 50 &&
      phone.summary.scoreStatus.includes(LABELS.scorePartial) &&
      phone.summary.scoreValue !== '—' &&
      /^\d+$/.test(phone.summary.scoreValue || '') &&
      Number(phone.summary.scoreValue) <= 40 &&
      phone.summary.scoreWeights === 'Téléphone 100 % · Yeux 0 %' &&
      phone.summary.scoreEyeExposure === '—' &&
      phone.summary.partialNote.includes('Composante visage indisponible') &&
      phone.summary.partialNote.includes('couverture d’observation du visage insuffisante'),
  );
  add(
    'phone: summary lists ended phone and face-absent events and the alert delivery channels (visual shown + sound played)',
    phone.summary.summaryText.includes('Aucun événement confirmé') === false &&
      phone.summary.eventsSummary.includes('Téléphone détecté') &&
      phone.summary.eventsSummary.includes('Visage non détecté') &&
      phone.summary.eventsSummary.includes('Terminé') &&
      phone.summary.alertsSummary.includes(`${'Affichée'} · Son : ${'Joué'}`) &&
      phone.summary.alertsSummary.includes(LABELS.phoneAlertTitle) &&
      phone.summary.summaryText.includes('Test téléphone') &&
      phone.summary.summaryText.includes('Résumé conservé en mémoire') &&
      phone.summary.summaryText.includes('Ne mesure pas l’attention'),
  );
  add(
    'phone: ending releases all camera tracks and removes live monitoring UI',
    phone.summary.activeCard === false &&
      phone.summary.livePanel === false &&
      phone.summary.shellIndicator === false &&
      phone.finalTracks.length === 1 &&
      phone.finalTracks[0].every((state) => state === 'ended'),
  );
  for (const assertion of sharedNetworkAssertions('phone', phone)) {
    add(assertion.name, assertion.passed);
  }

  const summary = {
    createdAt: new Date().toISOString(),
    baseUrl: BASE,
    browsers: { face: face.browserVersion, phone: phone.browserVersion },
    passed: assertions.every((assertion) => assertion.passed),
    passedCount: assertions.filter((assertion) => assertion.passed).length,
    totalCount: assertions.length,
    assertions,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'browser-summary.json'), JSON.stringify(summary, null, 2));

  for (const assertion of assertions) {
    console.log(`${assertion.passed ? 'PASS' : 'FAIL'}  ${assertion.name}`);
  }
  console.log(`\n${summary.passedCount}/${summary.totalCount} assertions passed.`);
  if (!summary.passed) process.exitCode = 1;
})().catch((error) => {
  console.error('PHASE 6 BROWSER VALIDATION FAILED');
  console.error(error);
  process.exit(1);
});
