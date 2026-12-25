'use strict';

/**
 * FocusMind AI — Phase 7 browser validation harness (real Edge/Chromium + real MediaPipe).
 *
 * Gate 7 checks:
 *  - a completed session is visible after a full browser restart (persistent profile);
 *  - settings (thresholds + retention) persist across reload/restart;
 *  - an interrupted non-terminal session is recovered from its last checkpoint without extrapolation;
 *  - a second tab cannot start a session while another tab owns the active-session lock;
 *  - JSON export downloads a complete v1 bundle with no media fields;
 *  - single-session cascade deletion and delete-all persist after reload;
 *  - startup retention pruning removes old closed sessions;
 *  - IndexedDB schema contains only structured stores (no media/blob stores);
 *  - strictly local: zero external requests, strict CSP/COOP/COEP, guard blocked 0.
 *
 * Prerequisites:
 *   python scripts/validation/make-phase5-y4m.py   (local evaluation Y4M fixtures)
 *   npm run build && npm run preview               (http://127.0.0.1:4173)
 *   Playwright available (`NODE_PATH=%APPDATA%\npm\node_modules`)
 *
 * Usage:
 *   node scripts/validation/phase7-browser-validation.cjs
 *
 * Evidence JSON/screenshots are written to research/technical-discovery/evidence/phase7/.
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const BASE = process.env.FOCUSMIND_BASE_URL || 'http://127.0.0.1:4173';
const Y4M_DIR =
  process.env.FOCUSMIND_Y4M_DIR || path.join(ROOT, 'prototypes', 'phase2', '.tmp', 'phase5');
const OUT_DIR =
  process.env.FOCUSMIND_EVIDENCE_DIR ||
  path.join(ROOT, 'research', 'technical-discovery', 'evidence', 'phase7');

const FIXTURES = {
  face: path.join(Y4M_DIR, 'face_open_obama.y4m'),
};

const LABELS = {
  settingsTitle: 'Paramètres',
  sessionTitle: 'Session d’étude',
  dashboardTitle: 'Tableau de bord',
  historyTitle: 'Historique des sessions',
  analyticsTitle: 'Analytique',
  exportLabel: 'Exporter mes données locales (JSON)',
  deleteAllLabel: 'Supprimer toutes mes données locales',
  retentionLabel: 'Durée de conservation',
  thresholdMinActive: 'Durée active minimale pour un score (ms)',
  thresholdMinFaceObserved: 'Temps minimal avec visage observé (ms)',
  rulesPersistenceNote:
    'Les règles et seuils sont enregistrés localement dans ce navigateur et appliqués aux nouvelles sessions.',
  grantedText: 'Élément déclencheur',
  sessionSavedTitle: 'Session enregistrée localement',
  sessionScopeTitle: 'Périmètre de cette page (Phase 7)',
  recoveredNoticeTitle: 'Sessions récupérées',
  recoveredStatus: 'Interrompue — récupérée',
  recoveredNote: 'sans extrapoler',
  scoreAvailable: 'Estimation comportementale',
  exportSuccessTitle: 'Export créé',
  deleteAllSuccess: 'Toutes les données locales ont été supprimées.',
  deleteAllConfirmTitle: 'Supprimer toutes les données locales ?',
  emptyHistoryTitle: 'Aucune session enregistrée',
  lockErrorMessage:
    'Une session est déjà active dans un autre onglet. Terminez-la avant d’en démarrer une nouvelle ici.',
  vendorInfoPrefix: 'INFO: ',
};

const FORBIDDEN_MEDIA_KEYS = new Set(
  [
    'image',
    'frame',
    'video',
    'audio',
    'blob',
    'blobData',
    'landmarks',
    'embedding',
    'blendshapes',
  ].map((key) => key.toLowerCase()),
);

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

function findForbiddenKeys(value, found = [], pathPrefix = '') {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => findForbiddenKeys(entry, found, `${pathPrefix}[${index}]`));
  } else if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      const current = pathPrefix ? `${pathPrefix}.${key}` : key;
      if (FORBIDDEN_MEDIA_KEYS.has(key.toLowerCase())) found.push(current);
      findForbiddenKeys(entry, found, current);
    }
  }
  return found;
}

function unexpectedConsoleErrors(consoleErrors) {
  return consoleErrors.filter(
    (entry) => !(entry.type === 'error' && entry.text.startsWith(LABELS.vendorInfoPrefix)),
  );
}

async function launchPersistent(userDataDir) {
  const args = [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    `--use-file-for-fake-video-capture=${FIXTURES.face}`,
  ];
  let context;
  try {
    context = await chromium.launchPersistentContext(userDataDir, {
      channel: 'msedge',
      headless: true,
      viewport: { width: 1440, height: 1000 },
      args,
    });
  } catch {
    context = await chromium.launchPersistentContext(userDataDir, {
      headless: true,
      viewport: { width: 1440, height: 1000 },
      args,
    });
  }
  await context.addInitScript(() => {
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
  const attachPage = (page) => {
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
      collectors.consoleMessages.push({
        type: message.type(),
        text: message.text().slice(0, 500),
      });
    });
    page.on('pageerror', (error) => {
      collectors.pageErrors.push(String(error.message).slice(0, 500));
    });
  };
  context.on('page', attachPage);
  const page = context.pages()[0] || (await context.newPage());
  attachPage(page);
  await context.grantPermissions(['camera'], { origin: BASE }).catch(() => undefined);
  const browserVersion = context.browser() ? context.browser().version() : null;
  return { context, page, collectors, browserVersion };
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

async function readSettingsForm(page) {
  return page.evaluate(() => {
    const labels = [...document.querySelectorAll('label')];
    const valueOf = (wanted) => {
      const label = labels.find((entry) => entry.textContent?.trim() === wanted);
      return label ? (document.getElementById(label.htmlFor)?.value ?? null) : null;
    };
    return {
      minScorableActiveMs: valueOf('Durée active minimale pour un score (ms)'),
      minFaceObservedMs: valueOf('Temps minimal avec visage observé (ms)'),
      retention: document.getElementById('settings-retention')?.value ?? null,
      exportEnabled: !document.querySelector('[data-testid="settings-export"]')?.disabled,
      deleteAllEnabled: !document.querySelector('[data-testid="settings-delete-all"]')?.disabled,
      rulesPersistenceNote:
        document.querySelector('[data-testid="settings-persistence-note"]')?.textContent ?? null,
    };
  });
}

async function fillAndStartSession(page, { subject, objective = '', duration = '' }) {
  await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 15000 });
  await page.locator('#session-subject').fill(subject);
  if (objective) await page.locator('#session-objective').fill(objective);
  if (duration !== '') await page.locator('#session-duration').fill(duration);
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

async function readActiveState(page) {
  return page.evaluate(() => {
    const text = (selector) => document.querySelector(selector)?.textContent || null;
    return {
      activeCard: Boolean(document.querySelector('[data-testid="session-active-card"]')),
      elapsed: text('[data-testid="session-elapsed"]'),
      persistenceStatus: text('[data-testid="session-persistence-status"]'),
      persistenceState:
        document
          .querySelector('[data-testid="session-persistence-status"]')
          ?.getAttribute('data-state') || null,
      scoreStatus: text('[data-testid="score-status-badge"]'),
      scoreValue: text('[data-testid="score-value"]'),
      scopeNoteTitle: text('[data-testid="session-scope-note"]'),
      streams: window.__streams.length,
      gumCalls: window.__gumCalls,
    };
  });
}

async function readSummaryState(page) {
  return page.evaluate(() => {
    const text = (selector) => document.querySelector(selector)?.textContent || null;
    const historyLink = document.querySelector('[data-testid="session-open-history"]');
    return {
      summaryPresent: Boolean(document.querySelector('[data-testid="session-summary"]')),
      saveStatusTestId: Boolean(document.querySelector('[data-testid="session-save-status"]')),
      saveStatus: text('[data-testid="session-save-status"]'),
      summaryText: text('[data-testid="session-summary"]')?.slice(0, 1200) || null,
      scoreStatus: text('[data-testid="score-status-badge"]'),
      scoreValue: text('[data-testid="score-value"]'),
      eventsSummary: text('[data-testid="summary-events"]')?.slice(0, 500) || null,
      alertsSummary: text('[data-testid="summary-alerts"]')?.slice(0, 500) || null,
      historyHref: historyLink?.getAttribute('href') || null,
      livePanel: Boolean(document.querySelector('[data-testid="live-panel"]')),
      activeCard: Boolean(document.querySelector('[data-testid="session-active-card"]')),
      streams: window.__streams.length,
    };
  });
}

async function readTrackStates(page) {
  return page.evaluate(() =>
    window.__streams.map((stream) => stream.getTracks().map((track) => track.readyState)),
  );
}

async function readIdb(page) {
  const raw = await page.evaluate(async () => {
    const open = () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('focusmind', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const db = await open();
    const readStore = (name) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction([name], 'readonly');
        const request = tx.objectStore(name).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const stores = Array.from(db.objectStoreNames).sort();
    const result = { stores, sessions: [], events: [], alerts: [], settings: [], meta: [] };
    for (const name of ['sessions', 'events', 'alerts', 'settings', 'meta']) {
      if (stores.includes(name)) result[name] = await readStore(name);
    }
    db.close();
    return result;
  });
  const forbidden = findForbiddenKeys({
    sessions: raw.sessions,
    events: raw.events,
    alerts: raw.alerts,
    settings: raw.settings,
    meta: raw.meta,
  });
  return { ...raw, forbiddenKeys: forbidden };
}

async function seedOldSession(page) {
  return page.evaluate(async () => {
    const open = () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('focusmind', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const db = await open();
    try {
      const records = await new Promise((resolve, reject) => {
        const tx = db.transaction(['sessions'], 'readonly');
        const request = tx.objectStore('sessions').getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const base = records.find((record) => record.state === 'completed') || records[0];
      if (!base) throw new Error('No completed session to clone for retention fixture');
      const now = Date.now();
      const day = 86_400_000;
      const old = {
        ...base,
        id: 'old-retention-session',
        subjectKey: 'ancienne session',
        draft: {
          subject: 'Ancienne session',
          objective: 'Fixture retention',
          plannedDurationMin: null,
        },
        createdAt: now - 10 * day,
        updatedAt: now - 8 * day,
        startedAt: now - 10 * day,
        endedAt: now - 8 * day,
        lastCheckpointAt: now - 8 * day,
        recoveredAt: null,
        endReason: 'user',
        error: null,
      };
      await new Promise((resolve, reject) => {
        const tx = db.transaction(['sessions'], 'readwrite');
        tx.objectStore('sessions').put(old);
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      return { id: old.id, endedAt: old.endedAt };
    } finally {
      db.close();
    }
  });
}

async function gotoPage(page, pathName) {
  await page.goto(`${BASE}${pathName}`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.getByRole('heading', { level: 1 }).first().waitFor({ timeout: 15000 });
}

async function screenshot(page, name) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT_DIR, name), fullPage: true });
}

async function firstLaunch(userDataDir) {
  const { context, page, collectors, browserVersion } = await launchPersistent(userDataDir);
  ensure(fs.existsSync(FIXTURES.face), `Missing Y4M fixture ${FIXTURES.face}`);
  const result = {
    browserVersion,
    settingsConfigured: null,
    settingsAfterReload: null,
    sessionOne: null,
    idbAfterSessionOne: null,
    lockAttempt: null,
    sessionTwoBeforeReload: null,
    reloadIdb: null,
    recoveredNotice: null,
    tracks: null,
    collectors: null,
  };
  try {
    // 1. Configure persisted thresholds + retention through the real Settings UI.
    await gotoPage(page, '/settings');
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="settings-export"]')?.disabled,
      { timeout: 15000 },
    );
    await setThreshold(page, LABELS.thresholdMinActive, 5000);
    await setThreshold(page, LABELS.thresholdMinFaceObserved, 1000);
    await page.getByLabel(LABELS.retentionLabel).selectOption('7');
    await page.waitForTimeout(250);
    result.settingsConfigured = await readSettingsForm(page);
    await screenshot(page, 'screenshot-settings-persisted.png');

    // 2. Full reload: settings must persist in IndexedDB (Phase 7, no in-memory settings).
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="settings-export"]')?.disabled,
      { timeout: 15000 },
    );
    result.settingsAfterReload = await readSettingsForm(page);
    ensure(
      result.settingsAfterReload.minScorableActiveMs === '5000' &&
        result.settingsAfterReload.minFaceObservedMs === '1000' &&
        result.settingsAfterReload.retention === '7',
      'Settings did not persist after reload',
    );

    // 3. Completed face-fixture session.
    await gotoPage(page, '/session');
    await page.waitForSelector('[data-testid="session-scope-note"]', { timeout: 10000 });
    await fillAndStartSession(page, {
      subject: 'Mathématiques',
      objective: 'Réviser le chapitre 4',
      duration: '25',
    });
    await page.waitForFunction(
      (wanted) => {
        const badge = document.querySelector('[data-testid="score-status-badge"]');
        const value = document.querySelector('[data-testid="score-value"]');
        return badge?.textContent?.includes(wanted) && value?.textContent?.trim() === '100';
      },
      LABELS.scoreAvailable,
      { timeout: 25000 },
    );
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-testid="session-persistence-status"]')
          ?.getAttribute('data-state') === 'saved',
      { timeout: 10000 },
    );
    const liveState = await readActiveState(page);
    await screenshot(page, 'screenshot-session-active-persisted.png');

    await page.locator('[data-testid="session-pause"]').click();
    await page.waitForSelector('[data-testid="session-paused-card"]', { timeout: 10000 });
    await page.waitForTimeout(300);
    const pausedTracks = await readTrackStates(page);
    await page.locator('[data-testid="session-resume"]').click();
    await page.waitForSelector('[data-testid="session-active-card"]', { timeout: 15000 });
    await page.waitForTimeout(1400);
    await page.locator('[data-testid="session-end"]').click();
    await page.waitForSelector('[data-testid="session-summary"]', { timeout: 15000 });
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-testid="session-save-status"]')
          ?.textContent?.includes('enregistrée'),
      { timeout: 10000 },
    );
    const summaryState = await readSummaryState(page);
    const trackStatesAfterSummary = await readTrackStates(page);
    await screenshot(page, 'screenshot-session-summary-saved.png');
    const idbAfterOne = await readIdb(page);
    const completedRecord = idbAfterOne.sessions.find((session) => session.state === 'completed');
    const sessionOneId = new URL(summaryState.historyHref || '', BASE).searchParams.get('session');
    result.sessionOne = {
      liveState,
      pausedTracks,
      summaryState,
      trackStatesAfterSummary,
      sessionOneId,
      completedRecord: completedRecord
        ? {
            id: completedRecord.id,
            state: completedRecord.state,
            endReason: completedRecord.endReason,
            activeMs: completedRecord.activeMs,
            pausedMs: completedRecord.pausedMs,
            createdAt: completedRecord.createdAt,
            appVersion: completedRecord.appVersion,
            score: completedRecord.metrics?.score,
          }
        : null,
    };
    result.idbAfterSessionOne = {
      stores: idbAfterOne.stores,
      forbiddenKeys: idbAfterOne.forbiddenKeys,
      sessionCount: idbAfterOne.sessions.length,
      eventCount: idbAfterOne.events.length,
      alertCount: idbAfterOne.alerts.length,
    };

    // 4. Second session + cross-tab lock attempt + abrupt reload/crash recovery.
    await page.locator('[data-testid="session-new"]').click();
    await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 10000 });
    await fillAndStartSession(page, { subject: 'Physique', objective: '', duration: '10' });
    const sessionTwoStartedAt = Date.now();
    const page2 = await context.newPage();
    await page2.goto(`${BASE}/session`, { waitUntil: 'networkidle', timeout: 30000 });
    await page2.getByRole('heading', { level: 1, name: LABELS.sessionTitle }).waitFor({
      timeout: 15000,
    });
    await page2.waitForSelector('[data-testid="session-form-card"]', { timeout: 15000 });
    await page2.locator('#session-subject').fill('Anglais');
    await page2.getByRole('button', { name: 'Démarrer la session' }).click();
    await page2.waitForSelector('[data-testid="session-form-error"]', { timeout: 10000 });
    const lockAttempt = await page2.evaluate(() => ({
      errorText: document.querySelector('[data-testid="session-form-error"]')?.textContent || null,
      activeCard: Boolean(document.querySelector('[data-testid="session-active-card"]')),
      gumCalls: window.__gumCalls,
      selectedSessionError:
        document.querySelector('[data-testid="session-form-error"]')?.textContent || null,
    }));
    await screenshot(page2, 'screenshot-second-tab-locked.png');
    await page2.close();
    result.lockAttempt = lockAttempt;

    // Bring the session tab back to the front, resume if the second tab hidden-paused it, then
    // let at least one 5 s checkpoint write before the simulated crash/reload.
    await page.bringToFront();
    await page.waitForTimeout(400);
    if (await page.locator('[data-testid="session-paused-card"]').count()) {
      await page.locator('[data-testid="session-resume"]').click();
      await page.waitForSelector('[data-testid="session-active-card"]', { timeout: 15000 });
    }
    const remainingWait = Math.max(0, 7200 - (Date.now() - sessionTwoStartedAt));
    await page.waitForTimeout(remainingWait);
    result.sessionTwoBeforeReload = await readActiveState(page);

    // Simulate an abrupt reload: do NOT end the session; the non-terminal record must be recovered.
    await page.reload({ waitUntil: 'networkidle', timeout: 30000 });
    await page.getByRole('heading', { level: 1, name: LABELS.sessionTitle }).waitFor({
      timeout: 15000,
    });
    await page.locator('a[href="/"]').first().click();
    await page.getByRole('heading', { level: 1, name: LABELS.dashboardTitle }).waitFor({
      timeout: 15000,
    });
    await page.waitForSelector('[data-testid="recovered-sessions-notice"]', { timeout: 15000 });
    result.recoveredNotice = await page.evaluate(() => ({
      present: Boolean(document.querySelector('[data-testid="recovered-sessions-notice"]')),
      text:
        document.querySelector('[data-testid="recovered-sessions-notice"]')?.textContent || null,
    }));
    await page.waitForSelector('[data-testid="dashboard-period-score"]', { timeout: 15000 });
    await screenshot(page, 'screenshot-dashboard-recovered.png');
    const idbAfterReload = await readIdb(page);
    const recovered = idbAfterReload.sessions.find(
      (session) => session.endReason === 'interrupted' && session.draft?.subject === 'Physique',
    );
    result.reloadIdb = {
      sessionCount: idbAfterReload.sessions.length,
      nonTerminal: idbAfterReload.sessions.filter((session) =>
        ['starting', 'active', 'paused', 'stopping'].includes(session.state),
      ).length,
      recovered: recovered
        ? {
            id: recovered.id,
            state: recovered.state,
            endReason: recovered.endReason,
            recoveredAt: recovered.recoveredAt,
            endedAt: recovered.endedAt,
            lastCheckpointAt: recovered.lastCheckpointAt,
            activeMs: recovered.activeMs,
            pausedMs: recovered.pausedMs,
            computedAt: recovered.metrics?.computedAt,
            score: recovered.metrics?.score,
          }
        : null,
    };
    result.tracks = trackStatesAfterSummary;
    result.collectors = {
      requestCount: collectors.requests.length,
      externalRequests: collectors.externalRequests,
      headerReports: collectors.headerReports,
      consoleErrors: collectors.consoleMessages.filter((entry) => entry.type === 'error'),
      unexpectedConsoleErrors: unexpectedConsoleErrors(
        collectors.consoleMessages.filter((entry) => entry.type === 'error'),
      ),
      pageErrors: collectors.pageErrors,
    };
    return result;
  } finally {
    await context.close();
  }
}

async function secondLaunch(userDataDir) {
  const { context, page, collectors } = await launchPersistent(userDataDir);
  const result = {
    settingsAfterRestart: null,
    historyInitial: null,
    reportRecovered: null,
    idbAfterRestart: null,
    retentionSeededId: null,
    retentionCheck: null,
    exportSummary: null,
    singleDelete: null,
    deleteAll: null,
    collectors: null,
  };
  try {
    // 1. Persisted settings survive a full browser restart.
    await gotoPage(page, '/settings');
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="settings-export"]')?.disabled,
      { timeout: 15000 },
    );
    result.settingsAfterRestart = await readSettingsForm(page);

    // 2. Completed + recovered sessions visible after restart; IDB contains structured data only.
    const idbAfterRestart = await readIdb(page);
    result.idbAfterRestart = {
      stores: idbAfterRestart.stores,
      forbiddenKeys: idbAfterRestart.forbiddenKeys,
      sessions: idbAfterRestart.sessions.map((session) => ({
        id: session.id,
        state: session.state,
        endReason: session.endReason,
        recoveredAt: session.recoveredAt,
        subject: session.draft?.subject,
        activeMs: session.activeMs,
        score: session.metrics?.score?.score,
      })),
    };
    await gotoPage(page, '/history');
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid^="session-row-"]').length >= 2,
      { timeout: 15000 },
    );
    const listRows = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid^="session-row-"]')].map((row) => ({
        testId: row.getAttribute('data-testid'),
        text: row.textContent,
      })),
    );
    result.historyInitial = { rows: listRows };
    await screenshot(page, 'screenshot-history-after-restart.png');

    // Select the recovered session row and verify the recovered report note.
    const recoveredRow = listRows.find((row) => row.text.includes(LABELS.recoveredStatus));
    ensure(recoveredRow, 'Recovered session row not found after restart');
    await page
      .locator(`[data-testid="${recoveredRow.testId}"]`)
      .getByRole('button', { name: 'Voir le rapport' })
      .click();
    await page.waitForSelector('[data-testid="report-recovered-note"]', { timeout: 15000 });
    result.reportRecovered = await page.evaluate(() => ({
      recoveredNote:
        document.querySelector('[data-testid="report-recovered-note"]')?.textContent || null,
      scoreNote:
        document.querySelector('[data-testid="score-panel"]')?.textContent?.slice(0, 500) || null,
      detailText:
        document.querySelector('[data-testid="history-detail"]')?.textContent?.slice(0, 800) ||
        null,
    }));
    await screenshot(page, 'screenshot-history-recovered-report.png');

    // 3. Startup retention pruning: seed an old completed fixture, reload, verify pruned.
    const seeded = await seedOldSession(page);
    result.retentionSeededId = seeded.id;
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('heading', { level: 1, name: LABELS.historyTitle }).waitFor({
      timeout: 15000,
    });
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid^="session-row-"]').length >= 2,
      { timeout: 15000 },
    );
    await page.waitForTimeout(300);
    const afterPrune = await readIdb(page);
    const historyTextAfterPrune = await page.evaluate(() => document.body.innerText);
    result.retentionCheck = {
      oldStillInIdb: afterPrune.sessions.some((session) => session.id === seeded.id),
      oldVisibleInHistory: historyTextAfterPrune.includes('Ancienne session'),
      remainingSessions: afterPrune.sessions.map((session) => session.id),
    };

    // 4. Export JSON download from the Settings data card.
    await gotoPage(page, '/settings');
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="settings-export"]')?.disabled,
      { timeout: 15000 },
    );
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      page.locator('[data-testid="settings-export"]').click(),
    ]);
    const suggestedFilename = download.suggestedFilename();
    const downloadPath = await download.path();
    ensure(downloadPath, 'Export download path unavailable');
    const exportText = fs.readFileSync(downloadPath, 'utf8');
    fs.writeFileSync(path.join(OUT_DIR, 'browser-export.json'), exportText);
    const exportBundle = JSON.parse(exportText);
    await page.waitForSelector('[data-testid="settings-export-success"]', { timeout: 10000 });
    const exportSuccessText = await page
      .locator('[data-testid="settings-export-success"]')
      .textContent();
    await screenshot(page, 'screenshot-settings-export-success.png');
    result.exportSummary = {
      suggestedFilename,
      successText: exportSuccessText,
      exportFormat: exportBundle.exportFormat,
      exportVersion: exportBundle.exportVersion,
      appVersion: exportBundle.appVersion,
      dbSchemaVersion: exportBundle.dbSchemaVersion,
      sessionIds: (exportBundle.sessions || []).map((session) => session.id),
      sessionCount: (exportBundle.sessions || []).length,
      nestedEvents: (exportBundle.sessions || []).map((session) => (session.events || []).length),
      nestedAlerts: (exportBundle.sessions || []).map((session) => (session.alerts || []).length),
      settingsMinActive: exportBundle.settings?.focusScore?.minScorableActiveMs,
      settingsRetention: exportBundle.settings?.privacy?.retentionDays,
      forbiddenKeys: findForbiddenKeys(exportBundle),
      hasImportKey: 'import' in exportBundle,
    };

    // 5. Single-session cascade deletion with confirmation, verified after reload.
    await gotoPage(page, '/history');
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid^="session-row-"]').length === 2,
      { timeout: 15000 },
    );
    const mathsRow = page.locator('[data-testid^="session-row-"]', { hasText: 'Mathématiques' });
    await mathsRow.getByRole('button', { name: 'Voir le rapport' }).click();
    await page.waitForSelector('[data-testid="history-delete"]', { timeout: 10000 });
    await page.locator('[data-testid="history-delete"]').click();
    await page.waitForSelector('[data-testid="history-delete-confirm"]', { timeout: 10000 });
    const deleteConfirmText = await page
      .locator('[data-testid="history-delete-confirm"]')
      .textContent();
    await page.locator('[data-testid="history-delete-confirm-action"]').click();
    await page.waitForSelector('[data-testid="history-announcement"]', { timeout: 10000 });
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid^="session-row-"]').length === 1,
      { timeout: 15000 },
    );
    const announcement = await page.locator('[data-testid="history-announcement"]').textContent();
    const idbAfterSingleDelete = await readIdb(page);
    const deletedId = result.sessionOne?.sessionOneId || 'unknown';
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('heading', { level: 1, name: LABELS.historyTitle }).waitFor({
      timeout: 15000,
    });
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid^="session-row-"]').length === 1,
      { timeout: 15000 },
    );
    const rowsAfterReload = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid^="session-row-"]')].map((row) => row.textContent),
    );
    const settingsAfterSingleDelete = await readIdb(page);
    result.singleDelete = {
      deleteConfirmText,
      announcement,
      deletedId,
      remainingSessionIds: idbAfterSingleDelete.sessions.map((session) => session.id),
      deletedEventsRemaining: idbAfterSingleDelete.events.filter(
        (event) => event.sessionId === deletedId,
      ).length,
      deletedAlertsRemaining: idbAfterSingleDelete.alerts.filter(
        (alert) => alert.sessionId === deletedId,
      ).length,
      rowsAfterReload,
      retentionAfterDelete:
        settingsAfterSingleDelete.settings?.[0]?.settings?.privacy?.retentionDays,
      minActiveAfterDelete:
        settingsAfterSingleDelete.settings?.[0]?.settings?.focusScore?.minScorableActiveMs,
    };
    await screenshot(page, 'screenshot-history-after-delete.png');

    // 6. Delete-all with confirmation, defaults restored and verified after reload.
    await gotoPage(page, '/settings');
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="settings-export"]')?.disabled,
      { timeout: 15000 },
    );
    await page.locator('[data-testid="settings-delete-all"]').click();
    await page.waitForSelector('[data-testid="settings-delete-all-confirm"]', { timeout: 10000 });
    const deleteAllConfirmText = await page
      .locator('[data-testid="settings-delete-all-confirm"]')
      .textContent();
    await page.locator('[data-testid="settings-delete-all-confirm-action"]').click();
    await page.waitForSelector('[data-testid="settings-delete-all-success"]', { timeout: 15000 });
    const deleteAllSuccessText = await page
      .locator('[data-testid="settings-delete-all-success"]')
      .textContent();
    const idbAfterDeleteAll = await readIdb(page);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="settings-export"]')?.disabled,
      { timeout: 15000 },
    );
    const settingsAfterDeleteAll = await readSettingsForm(page);
    const idbAfterDeleteAllReload = await readIdb(page);
    await gotoPage(page, '/history');
    await page.getByText(LABELS.emptyHistoryTitle).waitFor({ timeout: 15000 });
    const historyEmptyText = await page.evaluate(() => document.body.innerText);
    await screenshot(page, 'screenshot-settings-after-delete-all.png');
    result.deleteAll = {
      deleteAllConfirmText,
      deleteAllSuccessText,
      sessionsAfterDelete: idbAfterDeleteAll.sessions.length,
      eventsAfterDelete: idbAfterDeleteAll.events.length,
      alertsAfterDelete: idbAfterDeleteAll.alerts.length,
      settingsAfterDelete: idbAfterDeleteAll.settings?.[0]?.settings?.privacy?.retentionDays,
      settingsAfterReload: settingsAfterDeleteAll,
      sessionsAfterReload: idbAfterDeleteAllReload.sessions.length,
      eventsAfterReload: idbAfterDeleteAllReload.events.length,
      alertsAfterReload: idbAfterDeleteAllReload.alerts.length,
      historyShowsEmptyState: historyEmptyText.includes(LABELS.emptyHistoryTitle),
    };

    result.collectors = {
      requestCount: collectors.requests.length,
      externalRequests: collectors.externalRequests,
      headerReports: collectors.headerReports,
      consoleErrors: collectors.consoleMessages.filter((entry) => entry.type === 'error'),
      unexpectedConsoleErrors: unexpectedConsoleErrors(
        collectors.consoleMessages.filter((entry) => entry.type === 'error'),
      ),
      pageErrors: collectors.pageErrors,
    };
    return result;
  } finally {
    await context.close();
  }
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'focusmind-phase7-'));
  const assertions = [];
  const add = (name, passed, detail) => assertions.push({ name, passed: Boolean(passed), detail });
  let first;
  let second;
  try {
    process.stdout.write(
      'Phase 7 launch 1: persisted settings, completed session, lock, reload recovery...\n',
    );
    first = await firstLaunch(userDataDir);
    fs.writeFileSync(path.join(OUT_DIR, 'browser-launch1.json'), JSON.stringify(first, null, 2));
    process.stdout.write(
      'Phase 7 launch 2 (browser restart): history, retention, export, delete...\n',
    );
    second = await secondLaunch(userDataDir);
    fs.writeFileSync(path.join(OUT_DIR, 'browser-launch2.json'), JSON.stringify(second, null, 2));
  } finally {
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // Temp profile cleanup is best effort on Windows.
    }
  }

  const s1 = first.sessionOne;
  const recovered = first.reloadIdb?.recovered;
  const idb1 = first.idbAfterSessionOne;

  add(
    'settings: thresholds + retention configured in the real Settings UI and persisted across a full reload',
    first.settingsConfigured.minScorableActiveMs === '5000' &&
      first.settingsConfigured.minFaceObservedMs === '1000' &&
      first.settingsConfigured.retention === '7' &&
      first.settingsAfterReload.minScorableActiveMs === '5000' &&
      first.settingsAfterReload.minFaceObservedMs === '1000' &&
      first.settingsAfterReload.retention === '7' &&
      first.settingsConfigured.rulesPersistenceNote.includes('enregistrés localement'),
  );
  add(
    'session: active UI exposes Phase 7 scope note, saved checkpoint status and live available score',
    s1.liveState.activeCard === true &&
      s1.liveState.scopeNoteTitle.includes(LABELS.sessionScopeTitle) &&
      s1.liveState.persistenceState === 'saved' &&
      s1.liveState.persistenceStatus.includes('dernier point de contrôle') &&
      s1.liveState.scoreStatus.includes(LABELS.scoreAvailable) &&
      s1.liveState.scoreValue === '100',
  );
  add(
    'session: completed summary is marked saved locally, score 100 available, camera tracks released',
    s1.summaryState.summaryPresent === true &&
      s1.summaryState.saveStatusTestId === true &&
      s1.summaryState.saveStatus.includes(LABELS.sessionSavedTitle) &&
      s1.summaryState.scoreStatus.includes(LABELS.scoreAvailable) &&
      s1.summaryState.scoreValue === '100' &&
      s1.summaryState.eventsSummary.includes('Aucun événement confirmé') &&
      s1.summaryState.alertsSummary.includes('Aucune alerte émise') &&
      s1.summaryState.historyHref.startsWith('/history?session=') &&
      s1.completedRecord?.state === 'completed' &&
      s1.completedRecord?.endReason === 'user' &&
      s1.completedRecord?.appVersion === '0.7.0' &&
      s1.completedRecord?.score?.status === 'available' &&
      s1.pausedTracks.every((tracks) => tracks.every((state) => state === 'ended')) &&
      s1.trackStatesAfterSummary.every((tracks) => tracks.every((state) => state === 'ended')),
  );
  add(
    'indexeddb: only structured stores exist (no blobs/files) and no forbidden media keys are persisted',
    idb1.stores.join(',') === 'alerts,events,meta,sessions,settings' &&
      idb1.forbiddenKeys.length === 0 &&
      idb1.sessionCount === 1 &&
      idb1.eventCount === 0 &&
      idb1.alertCount === 0,
  );
  add(
    'lock: a second tab cannot start a session while another tab owns the cross-tab lock (real Web Locks), shows the French error and never opens the camera',
    first.lockAttempt.errorText.includes(LABELS.lockErrorMessage) &&
      first.lockAttempt.activeCard === false &&
      first.lockAttempt.gumCalls === 0,
  );
  add(
    'recovery: abrupt reload finalizes the active session as completed/interrupted from the last checkpoint (activeMs > 0, no extrapolation)',
    first.recoveredNotice.present === true &&
      first.recoveredNotice.text.includes(LABELS.recoveredNoticeTitle) &&
      first.reloadIdb.nonTerminal === 0 &&
      recovered &&
      recovered.state === 'completed' &&
      recovered.endReason === 'interrupted' &&
      recovered.recoveredAt > recovered.endedAt &&
      recovered.endedAt === recovered.lastCheckpointAt &&
      recovered.activeMs >= 1000 &&
      recovered.activeMs < 20000 &&
      recovered.computedAt === recovered.endedAt,
  );
  add(
    'restart: settings + completed and recovered sessions remain available after a full browser restart',
    second.settingsAfterRestart.minScorableActiveMs === '5000' &&
      second.settingsAfterRestart.minFaceObservedMs === '1000' &&
      second.settingsAfterRestart.retention === '7' &&
      second.idbAfterRestart.forbiddenKeys.length === 0 &&
      second.idbAfterRestart.stores.join(',') === 'alerts,events,meta,sessions,settings' &&
      second.historyInitial.rows.length === 2 &&
      second.historyInitial.rows.some((row) => row.text.includes('Mathématiques')) &&
      second.historyInitial.rows.some(
        (row) => row.text.includes(LABELS.recoveredStatus) && row.text.includes('Physique'),
      ) &&
      second.reportRecovered.recoveredNote.includes(LABELS.recoveredNote) &&
      second.reportRecovered.scoreNote.includes('Session interrompue récupérée'),
  );
  add(
    'retention: old closed session is pruned on startup when retentionDays=7 and never appears in history',
    second.retentionCheck.oldStillInIdb === false &&
      second.retentionCheck.oldVisibleInHistory === false &&
      second.retentionCheck.remainingSessions.length === 2,
  );
  add(
    'export: JSON download has the local filename, ExportBundleV1 structure, sessions/settings, no media keys and no import',
    /^focusmind-export-\d{8}-\d{6}\.json$/.test(second.exportSummary.suggestedFilename) &&
      second.exportSummary.successText.includes(LABELS.exportSuccessTitle) &&
      second.exportSummary.exportFormat === 'focusmind-export' &&
      second.exportSummary.exportVersion === 1 &&
      second.exportSummary.appVersion === '0.7.0' &&
      second.exportSummary.dbSchemaVersion === 1 &&
      second.exportSummary.sessionCount === 2 &&
      second.exportSummary.nestedEvents.length === 2 &&
      second.exportSummary.nestedAlerts.length === 2 &&
      second.exportSummary.settingsMinActive === 5000 &&
      second.exportSummary.settingsRetention === 7 &&
      second.exportSummary.forbiddenKeys.length === 0 &&
      second.exportSummary.hasImportKey === false,
  );
  add(
    'delete: single-session deletion requires confirmation, cascades session/events/alerts, keeps settings and persists after reload',
    second.singleDelete.deleteConfirmText.includes('Supprimer cette session ?') &&
      second.singleDelete.deleteConfirmText.includes('irréversible') &&
      second.singleDelete.announcement.includes('Session supprimée') &&
      second.singleDelete.remainingSessionIds.length === 1 &&
      second.singleDelete.deletedEventsRemaining === 0 &&
      second.singleDelete.deletedAlertsRemaining === 0 &&
      second.singleDelete.rowsAfterReload.length === 1 &&
      !second.singleDelete.rowsAfterReload[0].includes('Mathématiques') &&
      second.singleDelete.retentionAfterDelete === 7 &&
      second.singleDelete.minActiveAfterDelete === 5000,
  );
  add(
    'delete-all: requires confirmation, clears sessions/events/alerts, restores default settings and persists after reload',
    second.deleteAll.deleteAllConfirmText.includes(LABELS.deleteAllConfirmTitle) &&
      second.deleteAll.deleteAllConfirmText.includes('irréversible') &&
      second.deleteAll.deleteAllSuccessText.includes(LABELS.deleteAllSuccess) &&
      second.deleteAll.sessionsAfterDelete === 0 &&
      second.deleteAll.eventsAfterDelete === 0 &&
      second.deleteAll.alertsAfterDelete === 0 &&
      second.deleteAll.settingsAfterDelete === null &&
      second.deleteAll.settingsAfterReload.minScorableActiveMs === '30000' &&
      second.deleteAll.settingsAfterReload.minFaceObservedMs === '10000' &&
      second.deleteAll.settingsAfterReload.retention === 'keep' &&
      second.deleteAll.sessionsAfterReload === 0 &&
      second.deleteAll.eventsAfterReload === 0 &&
      second.deleteAll.alertsAfterReload === 0 &&
      second.deleteAll.historyShowsEmptyState === true,
  );

  const allCollectors = [first.collectors, second.collectors];
  const externalRequests = allCollectors.flatMap((collector) => collector.externalRequests);
  const unexpectedErrors = allCollectors.flatMap((collector) => collector.unexpectedConsoleErrors);
  const pageErrors = allCollectors.flatMap((collector) => collector.pageErrors);
  const headerReports = allCollectors.flatMap((collector) => collector.headerReports);
  add(
    'privacy/network: zero external requests, strict CSP/COOP/COEP on worker/WASM/model responses, no guard leaks, no app errors',
    externalRequests.length === 0 &&
      unexpectedErrors.length === 0 &&
      pageErrors.length === 0 &&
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
    phase: 7,
    date: new Date().toISOString(),
    environment: {
      platform: process.platform,
      baseUrl: BASE,
      fixture: path.basename(FIXTURES.face),
      browserVersion: first.browserVersion,
    },
    assertions,
    passed: assertions.filter((entry) => entry.passed).length,
    total: assertions.length,
    externalRequests,
    unexpectedConsoleErrors: unexpectedErrors,
    pageErrors,
    network: {
      launch1Requests: first.collectors.requestCount,
      launch2Requests: second.collectors.requestCount,
      headerReports: headerReports.length,
    },
  };
  fs.writeFileSync(path.join(OUT_DIR, 'browser-summary.json'), JSON.stringify(summary, null, 2));
  for (const entry of assertions) {
    process.stdout.write(`${entry.passed ? 'PASS' : 'FAIL'}  ${entry.name}\n`);
  }
  process.stdout.write(`\nPhase 7 browser assertions: ${summary.passed}/${summary.total} passed\n`);
  if (summary.passed !== summary.total) {
    process.exitCode = 1;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
