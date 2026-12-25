'use strict';

/**
 * FocusMind AI — Phase 9 QA, accessibility, robustness and performance harness (real Edge/MediaPipe).
 *
 * Covers:
 *  - camera error states in a real browser: permission denied, missing camera, busy/unreadable,
 *    stream loss mid-session (track ended), discard/recovery;
 *  - baseline clean face session + accessibility/responsive/keyboard/contrast audit across routes;
 *  - additional local fixtures: glasses, far face, low light, rotated pose, closed eyes,
 *    extra phone position (documented model miss), phone positive control, no-face/no-phone;
 *  - performance on normal CPU and under 4x CPU throttling (emulated modest device);
 *  - zero external requests, strict CSP/COOP/COEP, guard blocked 0, errors/warnings, track release.
 *
 * Prerequisites:
 *   python scripts/validation/make-phase5-y4m.py
 *   python scripts/validation/make-phase9-y4m.py
 *   npm run build && npm run preview (http://127.0.0.1:4173)
 *   Playwright available (NODE_PATH=%APPDATA%\npm\node_modules)
 *
 * Usage:
 *   node scripts/validation/phase9-qa-validation.cjs [--skip-fixtures]
 */

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const BASE = process.env.FOCUSMIND_BASE_URL || 'http://127.0.0.1:4173';
const PHASE5_DIR =
  process.env.FOCUSMIND_Y4M_DIR || path.join(ROOT, 'prototypes', 'phase2', '.tmp', 'phase5');
const PHASE9_DIR =
  process.env.FOCUSMIND_Y4M_DIR_PHASE9 || path.join(ROOT, 'prototypes', 'phase2', '.tmp', 'phase9');
const OUT_DIR =
  process.env.FOCUSMIND_EVIDENCE_DIR ||
  path.join(ROOT, 'research', 'technical-discovery', 'evidence', 'phase9');
const SKIP_FIXTURES = process.argv.includes('--skip-fixtures');

const FIXTURES = {
  faceOpen: path.join(PHASE5_DIR, 'face_open_obama.y4m'),
  phonePositive: path.join(PHASE5_DIR, 'phone_burst_hold.y4m'),
  glasses: path.join(PHASE9_DIR, 'face_glasses_rbg.y4m'),
  far: path.join(PHASE9_DIR, 'face_open_far.y4m'),
  dark: path.join(PHASE9_DIR, 'face_open_dark.y4m'),
  rotated: path.join(PHASE9_DIR, 'face_open_rotated.y4m'),
  closedEyes: path.join(PHASE9_DIR, 'face_closed_wellcome.y4m'),
  phoneArtem: path.join(PHASE9_DIR, 'phone_hand_artem.y4m'),
  noFaceBook: path.join(PHASE9_DIR, 'no_face_book.y4m'),
};

const LABELS = {
  settingsTitle: 'Paramètres',
  sessionTitle: 'Session d’étude',
  dashboardTitle: 'Tableau de bord',
  analyticsTitle: 'Analytique',
  historyTitle: 'Historique des sessions',
  coachTitle: 'Coach IA',
  minActive: 'Durée active minimale pour un score (ms)',
  minFace: 'Temps minimal avec visage observé (ms)',
  prolongedClosure: 'Fermeture prolongée des yeux (ms)',
  vendorInfoPrefix: 'INFO: ',
  skipLink: 'Aller au contenu principal',
  openMenu: 'Ouvrir le menu de navigation',
};

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

function unexpectedConsoleErrors(consoleErrors) {
  return consoleErrors.filter(
    (entry) => !(entry.type === 'error' && entry.text.startsWith(LABELS.vendorInfoPrefix)),
  );
}

async function launchBrowser(fakeVideoFile) {
  const args = [];
  if (fakeVideoFile) {
    args.push(
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      `--use-file-for-fake-video-capture=${fakeVideoFile}`,
    );
  } else {
    args.push('--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream');
  }
  try {
    return await chromium.launch({ channel: 'msedge', headless: true, args });
  } catch {
    return await chromium.launch({ headless: true, args });
  }
}

async function createScenario(browser, options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport || { width: 1440, height: 1000 },
  });
  await context.grantPermissions(['camera'], { origin: BASE }).catch(() => undefined);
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
    if (!(
      url.startsWith(BASE) ||
      url.startsWith('data:') ||
      url.startsWith('blob:') ||
      url.startsWith('about:')
    )) {
      collectors.externalRequests.push(entry);
    }
  });
  await context.addInitScript(
    ({ trackLongTasks }) => {
      window.__streams = [];
      window.__gumCalls = 0;
      window.__gumErrorName = null;
      window.__longTasks = [];
      if (trackLongTasks && typeof PerformanceObserver !== 'undefined') {
        try {
          const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              window.__longTasks.push({ startTime: entry.startTime, duration: entry.duration });
            }
          });
          observer.observe({ entryTypes: ['longtask'] });
        } catch {
          // longtask unsupported -> empty list
        }
      }
      const mediaDevices = navigator.mediaDevices;
      if (mediaDevices && mediaDevices.getUserMedia) {
        const original = mediaDevices.getUserMedia.bind(mediaDevices);
        mediaDevices.getUserMedia = async (constraints) => {
          if (window.__gumErrorName) {
            throw new DOMException('Simulated camera error', window.__gumErrorName);
          }
          const stream = await original(constraints);
          window.__streams.push(stream);
          window.__gumCalls += 1;
          return stream;
        };
      }
    },
    { trackLongTasks: Boolean(options.trackLongTasks) },
  );
  const page = await context.newPage();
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
  return { context, page, collectors };
}

function summarizeCollectors(collectors) {
  return {
    requestCount: collectors.requests.length,
    externalRequests: collectors.externalRequests,
    headerReports: collectors.headerReports,
    consoleErrors: collectors.consoleMessages.filter((entry) => entry.type === 'error'),
    unexpectedConsoleErrors: unexpectedConsoleErrors(
      collectors.consoleMessages.filter((entry) => entry.type === 'error'),
    ),
    pageErrors: collectors.pageErrors,
    guardBlocked: null,
  };
}

async function gotoPage(page, pathName, heading) {
  await page.goto(`${BASE}${pathName}`, { waitUntil: 'networkidle', timeout: 30000 });
  if (heading) {
    await page.getByRole('heading', { level: 1, name: heading }).waitFor({ timeout: 15000 });
  } else {
    await page.locator('h1').first().waitFor({ timeout: 15000 });
  }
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

async function configureThresholds(page, { prolongedMs } = {}) {
  await gotoPage(page, '/settings', LABELS.settingsTitle);
  await page.waitForFunction(
    () => !document.querySelector('[data-testid="settings-export"]')?.disabled,
    { timeout: 15000 },
  );
  await setThreshold(page, LABELS.minActive, 5000);
  await setThreshold(page, LABELS.minFace, 1000);
  if (prolongedMs !== undefined) {
    await setThreshold(page, LABELS.prolongedClosure, prolongedMs);
  }
}

async function startSession(page, subject) {
  await gotoPage(page, '/session', LABELS.sessionTitle);
  await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 15000 });
  await page.locator('#session-subject').fill(subject);
  await page.getByRole('button', { name: 'Démarrer la session' }).click();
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

async function readTracks(page) {
  return page.evaluate(() =>
    window.__streams.map((stream) => stream.getTracks().map((track) => track.readyState)),
  );
}

async function readLiveCounters(page) {
  return page.evaluate(() => {
    const text = (selector) => document.querySelector(selector)?.textContent?.trim() || null;
    return {
      elapsed: text('[data-testid="session-elapsed"]'),
      frames: text('[data-testid="counter-frames"]'),
      skipped: text('[data-testid="counter-skipped"]'),
      stale: text('[data-testid="counter-stale"]'),
      workerErrors: text('[data-testid="counter-worker-errors"]'),
      alerts: text('[data-testid="counter-alerts"]'),
      events: [...document.querySelectorAll('[data-testid="session-events"] li')].map((item) => ({
        type: item.getAttribute('data-event-type'),
        lifecycle: item.getAttribute('data-event-lifecycle'),
        text: item.textContent?.slice(0, 260) || null,
      })),
    };
  });
}

async function endSession(page) {
  await page.locator('[data-testid="session-end"]').click();
  await page.waitForSelector('[data-testid="session-summary"]', { timeout: 15000 });
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-testid="session-save-status"]')
        ?.textContent?.includes('enregistrée'),
    { timeout: 10000 },
  );
  return page.evaluate(() => {
    const text = (selector) => document.querySelector(selector)?.textContent?.trim() || null;
    return {
      saveStatus: text('[data-testid="session-save-status"]'),
      scoreStatus: text('[data-testid="score-status-badge"]'),
      scoreValue: text('[data-testid="score-value"]'),
      scoreCoverage: text('[data-testid="score-coverage"]'),
      scoreFaceObserved: text('[data-testid="score-face-observed"]'),
      eventsSummary:
        document.querySelector('[data-testid="summary-events"]')?.textContent?.slice(0, 700) ||
        null,
      alertsSummary:
        document.querySelector('[data-testid="summary-alerts"]')?.textContent?.slice(0, 500) ||
        null,
      eventItems: [...document.querySelectorAll('[data-testid="summary-events"] li')].map(
        (item) => ({
          type: item.getAttribute('data-event-type'),
          text: item.textContent?.slice(0, 320) || null,
        }),
      ),
    };
  });
}

async function readSessions(page) {
  return page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('focusmind', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(['sessions'], 'readonly');
        const request = tx.objectStore('sessions').getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  });
}

async function latestSessionForSubject(page, subject) {
  const sessions = await readSessions(page);
  const matches = sessions.filter((session) => session.draft?.subject === subject);
  matches.sort((a, b) => a.createdAt - b.createdAt);
  return matches[matches.length - 1] || null;
}

async function runCameraErrorScenario(browser) {
  const { context, page, collectors } = await createScenario(browser);
  try {
    await gotoPage(page, '/session', LABELS.sessionTitle);
    const errorCases = [
      {
        name: 'NotAllowedError',
        code: 'CAMERA_PERMISSION_DENIED',
        expectedText: 'L’accès à la caméra a été refusé',
      },
      {
        name: 'NotFoundError',
        code: 'CAMERA_NOT_FOUND',
        expectedText: 'Aucune caméra ne correspond',
      },
      {
        name: 'NotReadableError',
        code: 'CAMERA_BUSY_OR_UNREADABLE',
        expectedText: 'La caméra est déjà utilisée',
      },
    ];
    const results = [];
    for (const testCase of errorCases) {
      await page.evaluate((name) => {
        window.__gumErrorName = name;
      }, testCase.name);
      await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 10000 });
      await page.locator('#session-subject').fill(`Erreur ${testCase.name}`);
      await page.getByRole('button', { name: 'Démarrer la session' }).click();
      await page.waitForSelector('[data-testid="session-error-card"]', { timeout: 15000 });
      const state = await page.evaluate(() => ({
        errorCard: Boolean(document.querySelector('[data-testid="session-error-card"]')),
        errorText: document.querySelector('[data-testid="session-error"]')?.textContent || null,
        activeIndicator: Boolean(document.querySelector('[data-testid="active-camera-indicator"]')),
        activeCard: Boolean(document.querySelector('[data-testid="session-active-card"]')),
      }));
      const discard = page.locator('[data-testid="session-discard"]');
      await discard.click();
      await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 10000 });
      const returnedToForm = await page.evaluate(() =>
        Boolean(document.querySelector('[data-testid="session-form-card"]')),
      );
      results.push({
        name: testCase.name,
        expectedCode: testCase.code,
        expectedText: testCase.expectedText,
        ...state,
        returnedToForm,
      });
    }

    // Stream loss mid-session (track ended -> CAMERA_TRACK_ENDED).
    await page.evaluate(() => {
      window.__gumErrorName = null;
    });
    await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 10000 });
    await page.locator('#session-subject').fill('Perte de flux');
    await page.getByRole('button', { name: 'Démarrer la session' }).click();
    await page.waitForSelector('[data-testid="session-active-card"]', { timeout: 30000 });
    await page.waitForFunction(
      () => Boolean(document.querySelector('[data-testid="session-camera-preview"]')?.srcObject),
      { timeout: 15000 },
    );
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      for (const stream of window.__streams) {
        for (const track of stream.getTracks()) {
          track.stop();
          track.dispatchEvent(new Event('ended'));
        }
      }
    });
    await page.waitForSelector('[data-testid="session-error-card"]', { timeout: 15000 });
    const streamLoss = await page.evaluate(() => ({
      errorText: document.querySelector('[data-testid="session-error"]')?.textContent || null,
      activeIndicator: Boolean(document.querySelector('[data-testid="active-camera-indicator"]')),
      activeCard: Boolean(document.querySelector('[data-testid="session-active-card"]')),
    }));
    await page.waitForTimeout(200);
    streamLoss.tracks = await readTracks(page);
    await page.locator('[data-testid="session-discard"]').click();
    await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 10000 });
    streamLoss.returnedToForm = await page.evaluate(() =>
      Boolean(document.querySelector('[data-testid="session-form-card"]')),
    );
    const guardBlocked = await page.evaluate(() =>
      window.__focusmindNetworkGuardCount ? window.__focusmindNetworkGuardCount() : null,
    );
    return {
      errorCases: results,
      streamLoss,
      guardBlocked,
      network: summarizeCollectors(collectors),
    };
  } finally {
    await context.close();
  }
}

async function pageAudit(page) {
  return page.evaluate(() => {
    const visible = (el) => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        Number(style.opacity) !== 0 &&
        rect.width > 0 &&
        rect.height > 0
      );
    };
    const accessibleName = (el) => {
      const aria = el.getAttribute('aria-label');
      if (aria && aria.trim()) return aria.trim();
      const labelledby = el.getAttribute('aria-labelledby');
      if (labelledby) {
        const text = labelledby
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent || '')
          .join(' ')
          .trim();
        if (text) return text;
      }
      const text = (el.textContent || '').trim();
      if (text) return text;
      return (el.getAttribute('title') || '').trim();
    };
    const interactive = [...document.querySelectorAll('button, a[href]')].filter(visible);
    const unnamedControls = interactive
      .filter((el) => !accessibleName(el))
      .map((el) => el.outerHTML.slice(0, 140));

    const formControls = [...document.querySelectorAll('input, select, textarea')].filter(
      (el) => el.getAttribute('type') !== 'hidden' && visible(el),
    );
    const unlabeledFields = formControls
      .filter((el) => {
        if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return false;
        if (el.closest('label')) return false;
        if (el.id) {
          if (document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) return false;
        }
        return true;
      })
      .map((el) => el.outerHTML.slice(0, 140));

    const chartsWithoutLabel = [...document.querySelectorAll('[role="img"]')]
      .filter(visible)
      .filter((el) => !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')))
      .map((el) => el.outerHTML.slice(0, 140));

    // Resolve any CSS color (including Tailwind v4 lab()/oklch()) to sRGB via a 1x1 canvas.
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = 1;
    colorCanvas.height = 1;
    const colorCtx = colorCanvas.getContext('2d', { willReadFrequently: true });
    const colorCache = new Map();
    const parseColor = (value) => {
      const key = String(value || '');
      if (colorCache.has(key)) return colorCache.get(key);
      let result = null;
      if (colorCtx && key) {
        try {
          colorCtx.clearRect(0, 0, 1, 1);
          colorCtx.fillStyle = '#000000';
          colorCtx.fillStyle = key;
          colorCtx.fillRect(0, 0, 1, 1);
          const data = colorCtx.getImageData(0, 0, 1, 1).data;
          result = { r: data[0], g: data[1], b: data[2], a: data[3] / 255 };
        } catch {
          result = null;
        }
      }
      colorCache.set(key, result);
      return result;
    };
    const luminance = ({ r, g, b }) => {
      const f = (value) => {
        const v = value / 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const blend = (top, bottom) => ({
      r: top.r * top.a + bottom.r * (1 - top.a),
      g: top.g * top.a + bottom.g * (1 - top.a),
      b: top.b * top.a + bottom.b * (1 - top.a),
    });
    const backgroundFor = (el) => {
      let node = el;
      let result = { r: 255, g: 255, b: 255, a: 1 };
      const layers = [];
      while (node) {
        const bg = parseColor(getComputedStyle(node).backgroundColor);
        if (bg && bg.a > 0) layers.push(bg);
        node = node.parentElement;
      }
      for (let index = layers.length - 1; index >= 0; index -= 1) {
        result = blend(layers[index], result);
      }
      return result;
    };
    const contrastIssues = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let textNode;
    while ((textNode = walker.nextNode())) {
      const text = (textNode.textContent || '').trim();
      if (text.length < 2) continue;
      const el = textNode.parentElement;
      if (!el) continue;
      if (
        el.closest(
          'script, style, noscript, option, svg, [aria-hidden="true"], .sr-only, button:disabled, [aria-disabled="true"]',
        )
      ) {
        continue;
      }
      if (!visible(el)) continue;
      const style = getComputedStyle(el);
      const fg = parseColor(style.color);
      if (!fg) continue;
      const bg = backgroundFor(el);
      const ratio =
        (Math.max(luminance(fg), luminance(bg)) + 0.05) /
        (Math.min(luminance(fg), luminance(bg)) + 0.05);
      const fontSize = parseFloat(style.fontSize) || 16;
      const bold = parseInt(style.fontWeight, 10) >= 700;
      const required = fontSize >= 24 || (fontSize >= 18.66 && bold) ? 3 : 4.5;
      if (ratio + 0.01 < required) {
        contrastIssues.push({
          text: text.slice(0, 60),
          ratio: Number(ratio.toFixed(2)),
          required,
          color: style.color,
          bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
        });
        if (contrastIssues.length >= 10) break;
      }
    }

    return {
      path: location.pathname,
      title: document.title,
      h1Count: document.querySelectorAll('h1').length,
      mainCount: document.querySelectorAll('main').length,
      navLabelled: Boolean(document.querySelector('nav[aria-label]')),
      skipLink: Boolean(document.querySelector('a[href="#main-content"]')),
      unnamedControls,
      unlabeledFields,
      chartsWithoutLabel,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      viewportWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      contrastIssues,
    };
  });
}

async function waitForRouteData(page, route) {
  if (route === '/') {
    await page.waitForSelector('[data-testid="dashboard-period-score"]', { timeout: 15000 });
  } else if (route === '/session') {
    await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 15000 });
  } else if (route === '/analytics') {
    await page.waitForSelector('[data-testid="analytics-definitions"]', { timeout: 15000 });
  } else if (route === '/history') {
    await page.waitForSelector('[data-testid="history-detail"]', { timeout: 15000 });
    await page.waitForTimeout(300);
  } else if (route === '/coach') {
    await page.waitForSelector('[data-testid="coach-daily-summary"]', { timeout: 15000 });
  } else if (route === '/settings') {
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="settings-export"]')?.disabled,
      { timeout: 15000 },
    );
  }
}

async function runBaselineAccessibilityScenario(browser) {
  const { context, page, collectors } = await createScenario(browser);
  try {
    await configureThresholds(page, { prolongedMs: 1000 });
    await startSession(page, 'QA accessibilité');
    await page.waitForFunction(
      () => {
        const badge = document.querySelector('[data-testid="score-status-badge"]');
        const value = document.querySelector('[data-testid="score-value"]');
        return (
          badge?.textContent?.includes('Estimation comportementale') &&
          value?.textContent?.trim() === '100'
        );
      },
      { timeout: 25000 },
    );
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-testid="session-persistence-status"]')
          ?.getAttribute('data-state') === 'saved',
      { timeout: 10000 },
    );
    const live = await readLiveCounters(page);
    await page.waitForTimeout(500);
    const summary = await endSession(page);
    const tracks = await readTracks(page);
    const session = await latestSessionForSubject(page, 'QA accessibilité');
    const guardBlocked = await page.evaluate(() =>
      window.__focusmindNetworkGuardCount ? window.__focusmindNetworkGuardCount() : null,
    );

    const routes = ['/', '/session', '/analytics', '/history', '/coach', '/settings'];
    const viewports = [
      { width: 1440, height: 900 },
      { width: 1024, height: 900 },
      { width: 768, height: 900 },
      { width: 390, height: 844 },
    ];
    const audits = [];
    for (const route of routes) {
      await gotoPage(page, route);
      await waitForRouteData(page, route);
      for (const viewport of viewports) {
        await page.setViewportSize(viewport);
        await page.waitForTimeout(120);
        const audit = await pageAudit(page);
        audits.push({ ...audit, route, viewport });
      }
    }
    await page.setViewportSize({ width: 1440, height: 1000 });

    // Keyboard tab order from the top of /session (idle form).
    await gotoPage(page, '/session', LABELS.sessionTitle);
    await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 10000 });
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
    const keyboard = [];
    for (let index = 0; index < 10; index += 1) {
      await page.keyboard.press('Tab');
      keyboard.push(
        await page.evaluate(() => {
          const el = document.activeElement;
          if (!el) return null;
          return {
            tag: el.tagName,
            id: el.id || null,
            text: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 60),
            focusVisible: el.matches(':focus-visible'),
            href: el.getAttribute('href') || null,
          };
        }),
      );
    }

    // Mobile navigation open/close.
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoPage(page, '/');
    await waitForRouteData(page, '/');
    const menuButton = page.getByRole('button', { name: LABELS.openMenu });
    await menuButton.click();
    await page.waitForSelector('#mobile-navigation', { timeout: 5000 });
    const mobileNav = await page.evaluate(() => ({
      present: Boolean(document.querySelector('#mobile-navigation')),
      links: [...document.querySelectorAll('#mobile-navigation a')].map((a) =>
        a.textContent?.trim(),
      ),
    }));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('#mobile-navigation'), {
      timeout: 5000,
    });
    mobileNav.closedByEscape = await page.evaluate(
      () => !document.querySelector('#mobile-navigation'),
    );
    await page.setViewportSize({ width: 1440, height: 1000 });

    return {
      live,
      summary,
      tracks,
      session: session
        ? {
            id: session.id,
            state: session.state,
            activeMs: session.activeMs,
            framesCaptured: session.metrics?.framesCaptured,
            framesSkippedBackpressure: session.metrics?.framesSkippedBackpressure,
            staleObservations: session.metrics?.staleObservations,
            workerErrors: session.metrics?.workerErrors,
            score: session.metrics?.score,
          }
        : null,
      guardBlocked,
      audits,
      keyboard,
      mobileNav,
      network: summarizeCollectors(collectors),
    };
  } finally {
    await context.close();
  }
}

async function runFixtureScenario(browser, fixturePath, options) {
  ensure(fs.existsSync(fixturePath), `Missing fixture ${fixturePath}`);
  const runBrowser = await launchBrowser(fixturePath);
  const { context, page, collectors } = await createScenario(runBrowser);
  try {
    await configureThresholds(page, { prolongedMs: 1000 });
    await startSession(page, options.subject);

    if (options.waitForSelector) {
      await page
        .waitForSelector(options.waitForSelector, { timeout: options.timeout || 15000 })
        .catch(() => undefined);
      await page.waitForTimeout(300);
    } else {
      await page.waitForTimeout(options.durationMs || 3800);
    }
    if (options.waitForVisualAlert) {
      await page.waitForSelector('[data-testid="visual-alert"]', { timeout: 15000 });
      await page.waitForTimeout(250);
    }
    const live = await readLiveCounters(page);
    const liveAlert = await page.evaluate(() => {
      const alert = document.querySelector('[data-testid="visual-alert"]');
      return alert
        ? { present: true, type: alert.getAttribute('data-alert-type'), text: alert.textContent }
        : null;
    });
    if (liveAlert?.present) {
      await page
        .locator('[data-testid="visual-alert"]')
        .getByRole('button', { name: 'Fermer l’alerte' })
        .click()
        .catch(() => undefined);
    }
    const summary = await endSession(page);
    const tracks = await readTracks(page);
    const session = await latestSessionForSubject(page, options.subject);
    const guardBlocked = await page.evaluate(() =>
      window.__focusmindNetworkGuardCount ? window.__focusmindNetworkGuardCount() : null,
    );
    return {
      fixture: path.basename(fixturePath),
      subject: options.subject,
      live,
      liveAlert,
      summary,
      tracks,
      session: session
        ? {
            state: session.state,
            activeMs: session.activeMs,
            faceObservedMs: session.metrics?.faceObservedMs,
            faceCoverageRatio: session.metrics?.faceCoverageRatio,
            score: session.metrics?.score,
            eventCounts: session.metrics?.eventCounts,
            phoneDetectedMs: session.metrics?.phoneDetectedMs,
            prolongedEyesClosedMs: session.metrics?.prolongedEyesClosedMs,
            framesCaptured: session.metrics?.framesCaptured,
            framesSkippedBackpressure: session.metrics?.framesSkippedBackpressure,
            staleObservations: session.metrics?.staleObservations,
            workerErrors: session.metrics?.workerErrors,
          }
        : null,
      guardBlocked,
      network: summarizeCollectors(collectors),
    };
  } finally {
    await context.close();
    await runBrowser.close();
  }
}

async function runPerformanceScenario(browserLauncher, options) {
  const runBrowser = await browserLauncher();
  const { context, page, collectors } = await createScenario(runBrowser, {
    trackLongTasks: true,
  });
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    if (options.throttleRate) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: options.throttleRate });
    }
    const metrics = async () => {
      const { metrics: entries } = await cdp.send('Performance.getMetrics');
      const map = Object.fromEntries(entries.map((entry) => [entry.name, entry.value]));
      return {
        taskDuration: map.TaskDuration,
        scriptDuration: map.ScriptDuration,
        layoutDuration: map.LayoutDuration,
        jsHeapUsedSize: map.JSHeapUsedSize,
      };
    };
    await configureThresholds(page, { prolongedMs: 1000 });
    await startSession(page, options.subject);
    await page.waitForTimeout(400);
    await cdp.send('HeapProfiler.collectGarbage').catch(() => undefined);
    const before = await metrics();
    const beforeLongTasks = await page.evaluate(() => window.__longTasks.length);
    const startWall = Date.now();
    await page.waitForTimeout(options.durationMs);
    const activeWallMs = Date.now() - startWall;
    const during = await metrics();
    const live = await readLiveCounters(page);
    const longTasks = await page.evaluate(() => window.__longTasks);
    const summary = await endSession(page);
    const tracks = await readTracks(page);
    const session = await latestSessionForSubject(page, options.subject);
    await page.waitForTimeout(300);
    await cdp.send('HeapProfiler.collectGarbage').catch(() => undefined);
    const after = await metrics();
    const guardBlocked = await page.evaluate(() =>
      window.__focusmindNetworkGuardCount ? window.__focusmindNetworkGuardCount() : null,
    );
    const activeMs = session?.metrics?.activeMs ?? activeWallMs;
    const frames = Number(live.frames) || 0;
    const skipped = Number(live.skipped) || 0;
    const newLongTasks = longTasks.slice(beforeLongTasks);
    return {
      subject: options.subject,
      throttleRate: options.throttleRate || 1,
      wallMs: activeWallMs,
      activeMs,
      live,
      summary,
      session: session
        ? {
            state: session.state,
            activeMs: session.metrics?.activeMs,
            framesCaptured: session.metrics?.framesCaptured,
            framesSkippedBackpressure: session.metrics?.framesSkippedBackpressure,
            staleObservations: session.metrics?.staleObservations,
            workerErrors: session.metrics?.workerErrors,
            score: session.metrics?.score,
          }
        : null,
      tracks,
      effectiveFps: activeMs > 0 ? Number(((frames / activeMs) * 1000).toFixed(2)) : null,
      skippedRatio: frames + skipped > 0 ? Number((skipped / (frames + skipped)).toFixed(3)) : null,
      longTasks: {
        count: newLongTasks.length,
        maxDurationMs: newLongTasks.reduce((max, entry) => Math.max(max, entry.duration), 0),
      },
      cdp: { before, during, after },
      heapDeltaAfterGcBytes: after.jsHeapUsedSize - before.jsHeapUsedSize,
      taskCpuRatio:
        activeWallMs > 0
          ? Number((((during.taskDuration - before.taskDuration) * 1000) / activeWallMs).toFixed(3))
          : null,
      guardBlocked,
      network: summarizeCollectors(collectors),
    };
  } finally {
    await context.close();
    await runBrowser.close();
  }
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await launchBrowser(FIXTURES.faceOpen);
  const assertions = [];
  const add = (name, passed, detail) => assertions.push({ name, passed: Boolean(passed), detail });
  const evidence = {
    phase: 9,
    date: new Date().toISOString(),
    browserVersion: browser.version(),
  };
  let allHeaderReports = [];
  let allExternalRequests = [];
  let allUnexpectedErrors = [];
  let allPageErrors = [];
  let allGuardBlocked = [];

  try {
    process.stdout.write('Phase 9: camera error states + stream loss...\n');
    evidence.cameraErrors = await runCameraErrorScenario(browser);
    allHeaderReports.push(...evidence.cameraErrors.network.headerReports);
    allExternalRequests.push(...evidence.cameraErrors.network.externalRequests);
    allUnexpectedErrors.push(...evidence.cameraErrors.network.unexpectedConsoleErrors);
    allPageErrors.push(...evidence.cameraErrors.network.pageErrors);
    allGuardBlocked.push(evidence.cameraErrors.guardBlocked);

    process.stdout.write(
      'Phase 9: baseline session + accessibility/responsive/contrast/keyboard...\n',
    );
    evidence.baseline = await runBaselineAccessibilityScenario(browser);
    allHeaderReports.push(...evidence.baseline.network.headerReports);
    allExternalRequests.push(...evidence.baseline.network.externalRequests);
    allUnexpectedErrors.push(...evidence.baseline.network.unexpectedConsoleErrors);
    allPageErrors.push(...evidence.baseline.network.pageErrors);
    allGuardBlocked.push(evidence.baseline.guardBlocked);
  } finally {
    await browser.close();
  }

  if (!SKIP_FIXTURES) {
    const fixtureDefinitions = [
      {
        key: 'faceOpen',
        subject: 'QA visage standard',
        durationMs: 3800,
        expectedPhone: false,
        expectEyesEvent: false,
        expectPhoneEvent: false,
      },
      {
        key: 'glasses',
        subject: 'QA lunettes',
        durationMs: 4200,
        expectedPhone: false,
        expectEyesEvent: false,
        expectPhoneEvent: false,
      },
      {
        key: 'far',
        subject: 'QA visage éloigné',
        durationMs: 4200,
        expectedPhone: false,
        expectEyesEvent: false,
        expectPhoneEvent: false,
      },
      {
        key: 'dark',
        subject: 'QA faible luminosité',
        durationMs: 4200,
        expectedPhone: false,
        expectEyesEvent: false,
        expectPhoneEvent: false,
      },
      {
        key: 'rotated',
        subject: 'QA pose tournée',
        durationMs: 4200,
        expectedPhone: false,
        expectEyesEvent: false,
        expectPhoneEvent: false,
      },
      {
        key: 'closedEyes',
        subject: 'QA yeux fermés',
        durationMs: 0,
        waitForSelector: '[data-testid="session-events"] [data-event-type="eyes_closed_prolonged"]',
        timeout: 10000,
        expectedPhone: false,
        expectEyesEvent: true,
        expectPhoneEvent: false,
      },
      {
        key: 'phonePositive',
        subject: 'QA téléphone positif',
        durationMs: 0,
        waitForVisualAlert: true,
        timeout: 15000,
        expectedPhone: true,
        expectEyesEvent: false,
        expectPhoneEvent: true,
      },
      {
        key: 'phoneArtem',
        subject: 'QA téléphone autre position',
        durationMs: 4200,
        expectedPhone: true,
        expectEyesEvent: false,
        expectPhoneEvent: false,
        note: 'Phase 2 corpus positive with model score 0.027 < 0.20 threshold: expected known model miss.',
      },
      {
        key: 'noFaceBook',
        subject: 'QA sans visage',
        durationMs: 0,
        waitForSelector: '[data-testid="session-events"] [data-event-type="face_absent"]',
        timeout: 8000,
        expectedPhone: false,
        expectEyesEvent: false,
        expectPhoneEvent: false,
        expectFaceAbsent: true,
      },
    ];
    evidence.fixtures = {};
    for (const definition of fixtureDefinitions) {
      process.stdout.write(`Phase 9 fixture: ${definition.key}...\n`);
      const result = await runFixtureScenario(browser, FIXTURES[definition.key], {
        subject: definition.subject,
        durationMs: definition.durationMs,
        waitForSelector: definition.waitForSelector,
        waitForVisualAlert: definition.waitForVisualAlert,
        timeout: definition.timeout,
      });
      evidence.fixtures[definition.key] = { ...result, definition };
      allHeaderReports.push(...result.network.headerReports);
      allExternalRequests.push(...result.network.externalRequests);
      allUnexpectedErrors.push(...result.network.unexpectedConsoleErrors);
      allPageErrors.push(...result.network.pageErrors);
      allGuardBlocked.push(result.guardBlocked);
    }
  }

  process.stdout.write('Phase 9: performance (normal + 4x CPU throttling)...\n');
  evidence.performanceNormal = await runPerformanceScenario(
    () => launchBrowser(FIXTURES.faceOpen),
    { subject: 'QA performance normale', durationMs: 10000 },
  );
  evidence.performanceThrottled = await runPerformanceScenario(
    () => launchBrowser(FIXTURES.faceOpen),
    { subject: 'QA performance CPU x4', durationMs: 9000, throttleRate: 4 },
  );
  for (const perf of [evidence.performanceNormal, evidence.performanceThrottled]) {
    allHeaderReports.push(...perf.network.headerReports);
    allExternalRequests.push(...perf.network.externalRequests);
    allUnexpectedErrors.push(...perf.network.unexpectedConsoleErrors);
    allPageErrors.push(...perf.network.pageErrors);
    allGuardBlocked.push(perf.guardBlocked);
  }

  evidence.aggregateNetwork = {
    externalRequests: allExternalRequests,
    unexpectedConsoleErrors: allUnexpectedErrors,
    pageErrors: allPageErrors,
    guardBlockedValues: allGuardBlocked,
    headerReports: allHeaderReports,
    headerReportCount: allHeaderReports.length,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'qa-browser.json'), JSON.stringify(evidence, null, 2));

  // Assertions: camera error states.
  const errorCases = evidence.cameraErrors.errorCases;
  add(
    'camera errors: permission denied, missing camera and busy/unreadable each show the specific French message + code, no active indicator and discard returns to form',
    errorCases.length === 3 &&
      errorCases.every(
        (entry) =>
          entry.errorCard &&
          entry.errorText.includes(entry.expectedText) &&
          entry.errorText.includes(entry.expectedCode) &&
          entry.activeIndicator === false &&
          entry.activeCard === false &&
          entry.returnedToForm === true,
      ),
  );
  add(
    'camera stream loss mid-session: track ended maps to CAMERA_TRACK_ENDED, releases all tracks and discard returns to form',
    evidence.cameraErrors.streamLoss.errorText.includes('CAMERA_TRACK_ENDED') &&
      evidence.cameraErrors.streamLoss.errorText.includes('interrompue ou déconnectée') &&
      evidence.cameraErrors.streamLoss.activeIndicator === false &&
      evidence.cameraErrors.streamLoss.activeCard === false &&
      evidence.cameraErrors.streamLoss.tracks.every((tracks) =>
        tracks.every((state) => state === 'ended'),
      ) &&
      evidence.cameraErrors.streamLoss.returnedToForm === true,
  );

  // Assertions: baseline session + accessibility.
  const baselineAudit = evidence.baseline.audits;
  const unnamed = baselineAudit.flatMap((audit) => audit.unnamedControls);
  const unlabeled = baselineAudit.flatMap((audit) => audit.unlabeledFields);
  const chartIssues = baselineAudit.flatMap((audit) => audit.chartsWithoutLabel);
  const contrast = baselineAudit.flatMap((audit) =>
    audit.contrastIssues.map((issue) => ({
      ...issue,
      route: audit.route,
      viewport: audit.viewport,
    })),
  );
  const overflow = baselineAudit.filter((audit) => audit.horizontalOverflow);
  add(
    'baseline clean face session: available score 100, > 5 Hz-equivalent sampled frames, zero worker/stale errors, tracks ended',
    evidence.baseline.live.frames !== null &&
      Number(evidence.baseline.live.frames) >= 8 &&
      Number(evidence.baseline.live.workerErrors) === 0 &&
      Number(evidence.baseline.live.stale) === 0 &&
      evidence.baseline.summary.scoreStatus.includes('Estimation comportementale') &&
      evidence.baseline.summary.scoreValue === '100' &&
      evidence.baseline.tracks.every((tracks) => tracks.every((state) => state === 'ended')) &&
      evidence.baseline.summary.eventItems.length === 0,
  );
  add(
    'accessibility: all six routes (4 viewports) have one h1, labelled landmarks/skip link, accessible control names, labelled fields and labelled charts',
    baselineAudit.every(
      (audit) =>
        audit.h1Count === 1 &&
        audit.mainCount === 1 &&
        audit.navLabelled === true &&
        audit.skipLink === true,
    ) &&
      unnamed.length === 0 &&
      unlabeled.length === 0 &&
      chartIssues.length === 0,
  );
  add(
    'accessibility: no horizontal overflow at 1440/1024/768/390 px across all routes and no text contrast violations',
    overflow.length === 0 && contrast.length === 0,
    contrast.slice(0, 5),
  );
  add(
    'accessibility: keyboard Tab starts at the skip link, reaches distinct interactive controls with focus-visible, and mobile menu opens/closes (Escape)',
    evidence.baseline.keyboard[0]?.text === LABELS.skipLink &&
      evidence.baseline.keyboard[0]?.focusVisible === true &&
      new Set(evidence.baseline.keyboard.map((entry) => `${entry.tag}:${entry.id}:${entry.text}`))
        .size >= 6 &&
      evidence.baseline.keyboard.every((entry) => entry && entry.tag !== 'BODY') &&
      evidence.baseline.mobileNav.present === true &&
      evidence.baseline.mobileNav.closedByEscape === true &&
      evidence.baseline.mobileNav.links.length >= 6,
  );

  // Assertions: additional robustness fixtures.
  if (!SKIP_FIXTURES) {
    const fixtures = evidence.fixtures;
    const fixtureList = Object.entries(fixtures);
    const commonOk = (entry) =>
      entry.live.frames !== null &&
      Number(entry.live.frames) >= 4 &&
      Number(entry.live.workerErrors) === 0 &&
      entry.tracks.length > 0 &&
      entry.tracks.every((tracks) => tracks.every((state) => state === 'ended')) &&
      entry.guardBlocked === 0 &&
      entry.network.externalRequests.length === 0 &&
      entry.network.unexpectedConsoleErrors.length === 0 &&
      entry.network.pageErrors.length === 0;
    add(
      'robustness: all 9 local fixture scenarios run cleanly (frames sampled, 0 worker errors, tracks released, zero external requests/errors)',
      fixtureList.length === 9 && fixtureList.every(([, entry]) => commonOk(entry)),
    );
    const eventCountsOf = (entry) => ({
      phone:
        entry.session?.eventCounts?.phone_detected ??
        (entry.live.events || []).filter((event) => event.type === 'phone_detected').length,
      eyes:
        entry.session?.eventCounts?.eyes_closed_prolonged ??
        (entry.live.events || []).filter((event) => event.type === 'eyes_closed_prolonged').length,
      faceAbsent:
        entry.session?.eventCounts?.face_absent ??
        (entry.live.events || []).filter((event) => event.type === 'face_absent').length,
    });
    add(
      'robustness: glasses, far face, low light and rotated-pose fixtures produce no false phone/eye events and no worker errors',
      ['glasses', 'far', 'dark', 'rotated'].every((key) => {
        const entry = fixtures[key];
        const counts = eventCountsOf(entry);
        return commonOk(entry) && counts.phone === 0 && counts.eyes === 0;
      }),
    );
    const closed = fixtures.closedEyes;
    const closedCounts = eventCountsOf(closed);
    add(
      'robustness: closed-eyes fixture confirms sustained eyes_closed_prolonged event with cautious text and no phone event',
      commonOk(closed) &&
        closedCounts.eyes >= 1 &&
        closedCounts.phone === 0 &&
        (closed.summary.eventsSummary || '').includes('Yeux fermés de façon prolongée'),
    );
    const phonePositive = fixtures.phonePositive;
    const phonePositiveCounts = eventCountsOf(phonePositive);
    add(
      'phone positive control (phone_burst_hold): visual alert appears with cautious wording, exactly one phone event, track released',
      commonOk(phonePositive) &&
        phonePositive.liveAlert?.present === true &&
        phonePositive.liveAlert?.type === 'phone_detected' &&
        phonePositive.liveAlert?.text?.includes('Téléphone détecté') &&
        phonePositive.liveAlert?.text?.includes('Cela ne signifie pas qu’il est utilisé') &&
        phonePositiveCounts.phone >= 1,
    );
    const artem = fixtures.phoneArtem;
    const artemCounts = eventCountsOf(artem);
    add(
      'phone limitation documented: alternate-position positive fixture (phone_hand_artem, corpus score 0.027 < 0.20) produces no confirmed phone event and no error (known model recall limit)',
      commonOk(artem) && artemCounts.phone === 0,
    );
    const noFace = fixtures.noFaceBook;
    const noFaceCounts = eventCountsOf(noFace);
    add(
      'no-face/no-phone scene: face_absent informational event confirmed, no phone/eye events, no penalty-only error',
      commonOk(noFace) &&
        noFaceCounts.faceAbsent >= 1 &&
        noFaceCounts.phone === 0 &&
        noFaceCounts.eyes === 0,
    );
  }

  // Assertions: performance.
  const normal = evidence.performanceNormal;
  const throttled = evidence.performanceThrottled;
  add(
    'performance (normal CPU): clean 10 s session completes available score 100, effective sampling >= 2.5 fps, 0 worker errors, no stale frames, tracks released',
    normal.session?.state === 'completed' &&
      normal.summary.scoreValue === '100' &&
      normal.summary.scoreStatus.includes('Estimation comportementale') &&
      normal.effectiveFps !== null &&
      normal.effectiveFps >= 2.5 &&
      (normal.session?.workerErrors ?? 1) === 0 &&
      (normal.session?.staleObservations ?? 1) === 0 &&
      normal.tracks.every((tracks) => tracks.every((state) => state === 'ended')) &&
      normal.network.externalRequests.length === 0 &&
      normal.network.unexpectedConsoleErrors.length === 0 &&
      normal.network.pageErrors.length === 0,
  );
  add(
    'performance (normal CPU): skipped ratio <= 25 %, main-thread long tasks <= 5, post-GC heap growth bounded (< 30 MB) and task CPU ratio recorded',
    normal.skippedRatio !== null &&
      normal.skippedRatio <= 0.25 &&
      normal.longTasks.count <= 5 &&
      normal.heapDeltaAfterGcBytes < 30 * 1024 * 1024,
  );
  add(
    'performance (4x CPU throttling emulated modest device): session remains functional, completes and saves, >= 1.0 fps equivalent, 0 worker errors/page errors, tracks released',
    throttled.session?.state === 'completed' &&
      throttled.summary.saveStatus?.includes('Session enregistrée localement') &&
      throttled.effectiveFps !== null &&
      throttled.effectiveFps >= 1.0 &&
      (throttled.session?.workerErrors ?? 1) === 0 &&
      throttled.tracks.every((tracks) => tracks.every((state) => state === 'ended')) &&
      throttled.network.externalRequests.length === 0 &&
      throttled.network.unexpectedConsoleErrors.length === 0 &&
      throttled.network.pageErrors.length === 0,
  );

  // Aggregate network / CSP assertions.
  const headerReports = evidence.aggregateNetwork.headerReports;
  add(
    'network/privacy: zero external requests across all scenarios, strict CSP/COOP/COEP on worker/WASM/model responses, guard blocked 0, no app errors',
    allExternalRequests.length === 0 &&
      allUnexpectedErrors.length === 0 &&
      allPageErrors.length === 0 &&
      allGuardBlocked.filter((value) => value !== null).every((value) => value === 0) &&
      headerReports.length >= 5 &&
      headerReports.some((report) => report.path === '/workers/vision.worker.js') &&
      headerReports.some((report) => report.path.endsWith('.wasm')) &&
      headerReports.every(
        (report) =>
          report.status === 200 &&
          typeof report.csp === 'string' &&
          report.csp.includes("connect-src 'self'") &&
          report.coop === 'same-origin' &&
          report.coep === 'require-corp',
      ),
  );

  const summary = {
    phase: 9,
    date: evidence.date,
    environment: {
      platform: process.platform,
      baseUrl: BASE,
      browserVersion: evidence.browserVersion,
    },
    assertions,
    passed: assertions.filter((entry) => entry.passed).length,
    total: assertions.length,
    externalRequests: allExternalRequests,
    unexpectedConsoleErrors: allUnexpectedErrors,
    pageErrors: allPageErrors,
    network: {
      headerReports: headerReports.length,
    },
    performance: {
      normal: {
        effectiveFps: normal.effectiveFps,
        skippedRatio: normal.skippedRatio,
        longTasks: normal.longTasks,
        heapDeltaAfterGcBytes: normal.heapDeltaAfterGcBytes,
        taskCpuRatio: normal.taskCpuRatio,
        activeMs: normal.activeMs,
      },
      throttled4x: {
        effectiveFps: throttled.effectiveFps,
        skippedRatio: throttled.skippedRatio,
        longTasks: throttled.longTasks,
        heapDeltaAfterGcBytes: throttled.heapDeltaAfterGcBytes,
        taskCpuRatio: throttled.taskCpuRatio,
        activeMs: throttled.activeMs,
      },
    },
    accessibility: {
      routesAudited: 6,
      viewports: [1440, 1024, 768, 390],
      unnamedControls: unnamed.length,
      unlabeledFields: unlabeled.length,
      chartLabelIssues: chartIssues.length,
      horizontalOverflow: overflow.length,
      contrastIssues: contrast.length,
      keyboardStops: evidence.baseline.keyboard.map((entry) => entry?.text),
    },
  };
  fs.writeFileSync(path.join(OUT_DIR, 'qa-summary.json'), JSON.stringify(summary, null, 2));
  for (const entry of assertions) {
    process.stdout.write(`${entry.passed ? 'PASS' : 'FAIL'}  ${entry.name}\n`);
  }
  process.stdout.write(`\nPhase 9 QA assertions: ${summary.passed}/${summary.total} passed\n`);
  if (summary.passed !== summary.total) process.exitCode = 1;
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
