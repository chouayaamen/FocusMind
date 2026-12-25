'use strict';

/**
 * FocusMind AI — Phase 8 browser validation harness (real Edge/Chromium + real MediaPipe).
 *
 * Gate 8 checks:
 *  - the Coach page is real (no demo data/banner) and shows an explicit local-only/empty state;
 *  - recommendations are generated deterministically from real persisted sessions and cite the
 *    actual session IDs/dates/subjects that justify them;
 *  - daily summary and weekly trend are computed from the real local sessions;
 *  - the local assistant answers from local data only, cites local sources, refuses unknown
 *    questions and invents no data when unavailable;
 *  - zero external network requests/CSP leaks occur during coach use (no external LLM).
 *
 * Prerequisites:
 *   python scripts/validation/make-phase5-y4m.py
 *   npm run build && npm run preview (http://127.0.0.1:4173)
 *   Playwright available (NODE_PATH=%APPDATA%\npm\node_modules)
 *
 * Usage:
 *   node scripts/validation/phase8-browser-validation.cjs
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
  path.join(ROOT, 'research', 'technical-discovery', 'evidence', 'phase8');
const FIXTURE = path.join(Y4M_DIR, 'face_open_obama.y4m');

const LABELS = {
  settingsTitle: 'Paramètres',
  sessionTitle: 'Session d’étude',
  coachTitle: 'Coach IA',
  minActiveLabel: 'Durée active minimale pour un score (ms)',
  minFaceLabel: 'Temps minimal avec visage observé (ms)',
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

async function launchBrowser() {
  const args = [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    `--use-file-for-fake-video-capture=${FIXTURE}`,
  ];
  try {
    return await chromium.launch({ channel: 'msedge', headless: true, args });
  } catch {
    return await chromium.launch({ headless: true, args });
  }
}

async function createInstrumentedPage(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.grantPermissions(['camera'], { origin: BASE }).catch(() => undefined);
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
    if (!(
      url.startsWith(BASE) ||
      url.startsWith('data:') ||
      url.startsWith('blob:') ||
      url.startsWith('about:')
    )) {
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

async function gotoPage(page, pathName, heading) {
  await page.goto(`${BASE}${pathName}`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.getByRole('heading', { level: 1, name: heading }).waitFor({ timeout: 15000 });
}

async function screenshot(page, name) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT_DIR, name), fullPage: true });
}

async function checkEmptyCoach(page) {
  await gotoPage(page, '/coach', LABELS.coachTitle);
  await page.waitForSelector('[data-testid="coach-empty"]', { timeout: 15000 });
  const state = await page.evaluate(() => ({
    emptyPresent: Boolean(document.querySelector('[data-testid="coach-empty"]')),
    emptyText: document.querySelector('[data-testid="coach-empty"]')?.textContent || null,
    localOnlyText: document.querySelector('[data-testid="coach-local-only"]')?.textContent || null,
    demoBanner: Boolean(document.querySelector('[data-testid="demo-banner"]')),
    demoBadgeCount: document.querySelectorAll('[data-demo="true"]').length,
    assistantPresent: Boolean(document.querySelector('[data-testid="coach-assistant"]')),
    recommendationsPresent: Boolean(
      document.querySelector('[data-testid^="coach-recommendation-"]'),
    ),
    bodyHasDemonstration: /démonstration/i.test(document.body.innerText),
  }));
  await screenshot(page, 'screenshot-coach-empty.png');
  return state;
}

async function runCleanSession(page, { subject, objective, duration }) {
  await gotoPage(page, '/session', LABELS.sessionTitle);
  await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 15000 });
  await page.locator('#session-subject').fill(subject);
  await page.locator('#session-objective').fill(objective);
  await page.locator('#session-duration').fill(duration);
  await page.getByRole('button', { name: 'Démarrer la session' }).click();
  await page.waitForSelector('[data-testid="session-active-card"]', { timeout: 30000 });
  await page.waitForFunction(
    (wanted) => {
      const badge = document.querySelector('[data-testid="score-status-badge"]');
      const value = document.querySelector('[data-testid="score-value"]');
      return badge?.textContent?.includes(wanted) && value?.textContent?.trim() === '100';
    },
    'Estimation comportementale',
    { timeout: 25000 },
  );
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-testid="session-persistence-status"]')
        ?.getAttribute('data-state') === 'saved',
    { timeout: 10000 },
  );
  const live = await page.evaluate(() => ({
    scoreStatus: document.querySelector('[data-testid="score-status-badge"]')?.textContent || null,
    scoreValue: document.querySelector('[data-testid="score-value"]')?.textContent || null,
    persistenceState:
      document
        .querySelector('[data-testid="session-persistence-status"]')
        ?.getAttribute('data-state') || null,
    events: [...document.querySelectorAll('[data-testid="session-events"] li')].length,
  }));
  await page.locator('[data-testid="session-end"]').click();
  await page.waitForSelector('[data-testid="session-summary"]', { timeout: 15000 });
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-testid="session-save-status"]')
        ?.textContent?.includes('enregistrée'),
    { timeout: 10000 },
  );
  const summary = await page.evaluate(() => ({
    saveStatus: document.querySelector('[data-testid="session-save-status"]')?.textContent || null,
    historyHref:
      document.querySelector('[data-testid="session-open-history"]')?.getAttribute('href') || null,
    scoreStatus: document.querySelector('[data-testid="score-status-badge"]')?.textContent || null,
    scoreValue: document.querySelector('[data-testid="score-value"]')?.textContent || null,
    summaryText:
      document.querySelector('[data-testid="session-summary"]')?.textContent?.slice(0, 600) || null,
  }));
  const trackStates = await page.evaluate(() =>
    window.__streams.map((stream) => stream.getTracks().map((track) => track.readyState)),
  );
  return { live, summary, trackStates };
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

async function readCoachOverview(page) {
  return page.evaluate(() => {
    const text = (selector) => document.querySelector(selector)?.textContent || null;
    const recommendation = document.querySelector(
      '[data-testid="coach-recommendation-positive_routine"]',
    );
    return {
      daily: {
        sessions: text('[data-testid="coach-daily-sessions"]'),
        active: text('[data-testid="coach-daily-active"]'),
        score: text('[data-testid="coach-daily-score"]'),
        estimatedFocus: text('[data-testid="coach-daily-estimated-focus"]'),
        phoneEvents: text('[data-testid="coach-daily-phone-events"]'),
        eyeEvents: text('[data-testid="coach-daily-eye-events"]'),
      },
      weeklyText: text('[data-testid="coach-weekly-trend"]'),
      weeklyComparisonText: text('[data-testid="coach-weekly-comparison"]')?.slice(0, 900) || null,
      fourWeekRows: document.querySelectorAll('[data-testid="coach-four-week-table"] tbody tr')
        .length,
      ruleIds: [
        ...document.querySelectorAll('[data-testid^="coach-recommendation-"][data-rule-id]'),
      ].map((node) => node.getAttribute('data-rule-id')),
      recommendation: recommendation
        ? {
            title:
              recommendation.querySelector('h3, h2')?.textContent || recommendation.textContent,
            text: recommendation.textContent || null,
            observation:
              recommendation.querySelector('[data-testid="coach-observation"]')?.textContent ||
              null,
            suggestion:
              recommendation.querySelector('[data-testid="coach-suggestion"]')?.textContent || null,
            sourceLinks: [
              ...recommendation.querySelectorAll('[data-testid^="coach-sources-"] a'),
            ].map((link) => ({ text: link.textContent, href: link.getAttribute('href') })),
            sourcesText:
              recommendation.querySelector('[data-testid="coach-recommendation-sources"]')
                ?.textContent || null,
          }
        : null,
      localOnlyText: text('[data-testid="coach-local-only"]'),
      disclaimerText: text('[data-testid="coach-disclaimer"]'),
      demoBanner: Boolean(document.querySelector('[data-testid="demo-banner"]')),
      demoBadgeCount: document.querySelectorAll('[data-demo="true"]').length,
      assistantDescription:
        document.querySelector('[data-testid="coach-assistant"] p')?.textContent || null,
      assistantText: text('[data-testid="coach-assistant"]')?.slice(0, 800) || null,
    };
  });
}

async function readLastExchange(page) {
  return page.evaluate(() => {
    const exchanges = [...document.querySelectorAll('[data-testid="coach-exchange"]')];
    const exchange = exchanges[exchanges.length - 1];
    if (!exchange) return null;
    return {
      exchangeCount: exchanges.length,
      questionText: exchange.textContent?.slice(0, 300) || null,
      answer: exchange.querySelector('[data-testid="coach-answer"]')?.textContent || null,
      sourceLinks: [...exchange.querySelectorAll('[data-testid="coach-answer-sources"] a')].map(
        (link) => ({ text: link.textContent, href: link.getAttribute('href') }),
      ),
      sourcesText:
        exchange.querySelector('[data-testid="coach-answer-sources"]')?.textContent || null,
      subjectsText:
        exchange.querySelector('[data-testid="coach-answer-subjects"]')?.textContent || null,
      recommendationsText:
        exchange.querySelector('[data-testid="coach-answer-recommendations"]')?.textContent || null,
      noExternalText:
        exchange.textContent?.includes('aucune donnée n’a quitté ce navigateur') || false,
    };
  });
}

async function askTyped(page, question) {
  const before = await page.locator('[data-testid="coach-exchange"]').count();
  await page.locator('#coach-question').fill(question);
  await page.locator('[data-testid="coach-question-submit"]').click();
  await page.waitForFunction(
    (expected) => document.querySelectorAll('[data-testid="coach-exchange"]').length === expected,
    before + 1,
    { timeout: 10000 },
  );
  return readLastExchange(page);
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  ensure(fs.existsSync(FIXTURE), `Missing Y4M fixture ${FIXTURE}`);
  const browser = await launchBrowser();
  const { page, collectors } = await createInstrumentedPage(browser);
  const assertions = [];
  const add = (name, passed, detail) => assertions.push({ name, passed: Boolean(passed), detail });
  const evidence = {
    scenario: 'phase8_local_coach_real_sessions_and_assistant',
    browserVersion: browser.version(),
    fixture: path.basename(FIXTURE),
  };
  try {
    // 0. Empty coach page (no closed sessions yet).
    evidence.emptyCoach = await checkEmptyCoach(page);

    // 1. Configure short thresholds through the persisted Settings UI (defaults unchanged).
    await gotoPage(page, '/settings', LABELS.settingsTitle);
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="settings-export"]')?.disabled,
      { timeout: 15000 },
    );
    await setThreshold(page, LABELS.minActiveLabel, 5000);
    await setThreshold(page, LABELS.minFaceLabel, 1000);
    evidence.thresholds = await page.evaluate(() => ({
      minActive: document.getElementById('settings-min-scorable')?.value,
      minFace: document.getElementById('settings-min-face-observed')?.value,
    }));

    // 2. Two real clean face-fixture sessions (persisted, available score 100).
    evidence.sessionOne = await runCleanSession(page, {
      subject: 'Mathématiques',
      objective: 'Réviser le chapitre 4',
      duration: '10',
    });
    await page.locator('[data-testid="session-new"]').click();
    await page.waitForSelector('[data-testid="session-form-card"]', { timeout: 10000 });
    evidence.sessionTwo = await runCleanSession(page, {
      subject: 'Physique',
      objective: 'Fiches de révision',
      duration: '10',
    });
    const storedSessions = await readSessions(page);
    evidence.storedSessions = storedSessions.map((session) => ({
      id: session.id,
      state: session.state,
      subject: session.draft?.subject,
      activeMs: session.activeMs,
      score: session.metrics?.score?.score,
      scoreStatus: session.metrics?.score?.status,
      createdAt: session.createdAt,
    }));

    // 3. Coach page after real data: summaries + traceable recommendation.
    await gotoPage(page, '/coach', LABELS.coachTitle);
    await page.waitForSelector('[data-testid="coach-daily-summary"]', { timeout: 15000 });
    await page.waitForSelector('[data-testid="coach-recommendation-positive_routine"]', {
      timeout: 15000,
    });
    evidence.overview = await readCoachOverview(page);
    await screenshot(page, 'screenshot-coach-overview.png');

    // 4. Local assistant: weekly answer, phone question, recommendations, unknown question.
    const countBefore = await page.locator('[data-testid="coach-exchange"]').count();
    await page.locator('[data-testid="coach-example-0"]').click();
    await page.waitForFunction(
      (expected) => document.querySelectorAll('[data-testid="coach-exchange"]').length === expected,
      countBefore + 1,
      { timeout: 10000 },
    );
    evidence.assistantWeekly = await readLastExchange(page);
    await screenshot(page, 'screenshot-coach-assistant-weekly.png');

    evidence.assistantPhone = await askTyped(page, "Combien d'événements téléphone ?");
    evidence.assistantRecommendations = await askTyped(page, 'Quelles recommandations ?');
    evidence.assistantUnknown = await askTyped(page, 'Raconte-moi une blague');
    evidence.assistantScore = await askTyped(page, 'Quel est mon score ?');
    evidence.assistantSubjects = await askTyped(page, 'Quelles matières ai-je travaillées ?');
    await screenshot(page, 'screenshot-coach-assistant-final.png');

    evidence.guardBlocked = await page.evaluate(() =>
      window.__focusmindNetworkGuardCount ? window.__focusmindNetworkGuardCount() : null,
    );
    evidence.trackStates = [...evidence.sessionOne.trackStates, ...evidence.sessionTwo.trackStates];
    evidence.finalScroll = await page.evaluate(() => window.scrollY);
  } finally {
    evidence.consoleErrors = collectors.consoleMessages.filter((entry) => entry.type === 'error');
    evidence.unexpectedConsoleErrors = unexpectedConsoleErrors(evidence.consoleErrors);
    evidence.pageErrors = collectors.pageErrors;
    evidence.network = {
      requestCount: collectors.requests.length,
      externalRequests: collectors.externalRequests,
      headerReports: collectors.headerReports,
    };
    await browser.close();
  }

  fs.writeFileSync(path.join(OUT_DIR, 'browser-coach.json'), JSON.stringify(evidence, null, 2));

  const empty = evidence.emptyCoach;
  const idsBySubject = Object.fromEntries(
    evidence.storedSessions.map((session) => [session.subject, session.id]),
  );
  const mathsId = idsBySubject['Mathématiques'];
  const physiqueId = idsBySubject['Physique'];
  const recommendation = evidence.overview.recommendation;
  const sourceHrefs = (recommendation?.sourceLinks || []).map((link) => link.href).sort();
  const weeklySourceHrefs = (evidence.assistantWeekly?.sourceLinks || [])
    .map((link) => link.href)
    .sort();
  const expectedSourceHrefs = [
    `/history?session=${encodeURIComponent(mathsId)}`,
    `/history?session=${encodeURIComponent(physiqueId)}`,
  ].sort();

  add(
    'coach empty state before data: local-only disclosure, no demo banner/badge, no invented recommendation or assistant',
    empty.emptyPresent === true &&
      empty.emptyText.includes('Pas encore assez de données pour le coach') &&
      empty.localOnlyText.includes('aucun LLM externe connecté') &&
      empty.localOnlyText.includes('Aucune donnée n’est envoyée') &&
      empty.demoBanner === false &&
      empty.demoBadgeCount === 0 &&
      empty.assistantPresent === false &&
      empty.recommendationsPresent === false &&
      empty.bodyHasDemonstration === false,
  );
  add(
    'real sessions: two clean face-fixture sessions are persisted as completed with an available score 100',
    evidence.thresholds.minActive === '5000' &&
      evidence.thresholds.minFace === '1000' &&
      evidence.storedSessions.length === 2 &&
      evidence.storedSessions.every(
        (session) =>
          session.state === 'completed' &&
          session.score === 100 &&
          session.scoreStatus === 'available' &&
          session.activeMs >= 1000,
      ) &&
      evidence.sessionOne.summary.saveStatus.includes('Session enregistrée localement') &&
      evidence.sessionTwo.summary.saveStatus.includes('Session enregistrée localement') &&
      evidence.sessionOne.live.events === 0 &&
      evidence.sessionTwo.live.events === 0,
  );
  add(
    'coach daily summary: 2 real sessions today, score 100, estimated focus present, 0 phone/eye events',
    evidence.overview.daily.sessions === '2' &&
      evidence.overview.daily.score === '100 / 100' &&
      /^\d{2}:\d{2}$/.test(evidence.overview.daily.active || '') &&
      evidence.overview.daily.active !== '00:00' &&
      evidence.overview.daily.estimatedFocus !== '—' &&
      evidence.overview.daily.phoneEvents === '0' &&
      evidence.overview.daily.eyeEvents === '0',
  );
  add(
    'coach weekly trend: current week (2 sessions, score 100) vs previous week (0 / insufficient), 4-week table rendered',
    evidence.overview.weeklyComparisonText !== null &&
      evidence.overview.weeklyText !== null &&
      evidence.overview.weeklyText.includes('Cette semaine') &&
      evidence.overview.weeklyText.includes('Semaine précédente') &&
      evidence.overview.weeklyText.includes('100 / 100') &&
      evidence.overview.weeklyText.includes('Quatre dernières semaines') &&
      evidence.overview.fourWeekRows === 4,
  );
  add(
    'recommendation: positive_routine is triggered only by the real data and cites both actual session IDs/dates/subjects with separated observation and method suggestion',
    recommendation !== null &&
      evidence.overview.ruleIds.length === 1 &&
      evidence.overview.ruleIds[0] === 'positive_routine' &&
      recommendation.observation.includes('2 session(s) notée(s)') &&
      recommendation.observation.includes('100 / 100') &&
      recommendation.suggestion.includes('estimation comportementale') &&
      recommendation.suggestion.includes('pas une mesure de l’attention') &&
      JSON.stringify(sourceHrefs) === JSON.stringify(expectedSourceHrefs) &&
      recommendation.sourceLinks.some((link) => link.text.includes('Mathématiques')) &&
      recommendation.sourceLinks.some((link) => link.text.includes('Physique')),
  );
  add(
    'coach page has no demo data/banner and explicitly states local deterministic/no external LLM operation',
    evidence.overview.demoBanner === false &&
      evidence.overview.demoBadgeCount === 0 &&
      evidence.overview.localOnlyText.includes(
        'Coach local déterministe — aucun LLM externe connecté',
      ) &&
      evidence.overview.localOnlyText.includes('Aucune donnée n’est envoyée') &&
      evidence.overview.disclaimerText.includes('ne prétend pas connaître votre état mental') &&
      evidence.overview.disclaimerText.includes('pas un diagnostic'),
  );
  add(
    'assistant weekly answer uses real local data and cites both actual session links',
    evidence.assistantWeekly.answer.includes('Cette semaine : 2 session(s) terminée(s)') &&
      evidence.assistantWeekly.answer.includes('100 / 100') &&
      evidence.assistantWeekly.answer.includes('La semaine précédente : 0 session(s)') &&
      evidence.assistantWeekly.noExternalText === true &&
      JSON.stringify(weeklySourceHrefs) === JSON.stringify(expectedSourceHrefs),
  );
  add(
    'assistant phone answer reports 0 confirmed phone events with cautious non-use wording',
    evidence.assistantPhone.answer.includes('0 événement(s) « téléphone détecté » confirmé(s)') &&
      evidence.assistantPhone.answer.includes('Cela ne signifie pas qu’il est utilisé') &&
      evidence.assistantPhone.answer.includes('hors champ, il n’est pas détecté') &&
      evidence.assistantPhone.noExternalText === true,
  );
  add(
    'assistant recommendations answer lists the local rule recommendation and score/subject answers use local values',
    evidence.assistantRecommendations.answer.includes('1 recommandation(s) sont déclenchées') &&
      (evidence.assistantRecommendations.recommendationsText || '').includes(
        'Aucun événement pénalisant observé',
      ) &&
      evidence.assistantScore.answer.includes('100 / 100') &&
      evidence.assistantScore.answer.includes('ne mesure pas l’attention') &&
      (evidence.assistantSubjects.subjectsText || '').includes('Mathématiques : 1 session(s)') &&
      (evidence.assistantSubjects.subjectsText || '').includes('Physique : 1 session(s)'),
  );
  add(
    'assistant refuses an unknown question without inventing facts or recommendations and without sources',
    evidence.assistantUnknown.answer.includes('Je ne peux pas répondre de façon fiable') &&
      evidence.assistantUnknown.answer.includes('règles locales du coach') &&
      evidence.assistantUnknown.sourceLinks.length === 0 &&
      evidence.assistantUnknown.sourcesText === null &&
      evidence.assistantUnknown.recommendationsText === null &&
      evidence.assistantUnknown.subjectsText === null,
  );
  add(
    'privacy/network: zero external requests during coach/assistant usage, strict CSP/COOP/COEP headers, guard blocked 0, no app errors, tracks released',
    evidence.network.externalRequests.length === 0 &&
      evidence.unexpectedConsoleErrors.length === 0 &&
      evidence.pageErrors.length === 0 &&
      evidence.guardBlocked === 0 &&
      evidence.network.headerReports.length >= 5 &&
      evidence.network.headerReports.some(
        (report) => report.path === '/workers/vision.worker.js',
      ) &&
      evidence.network.headerReports.some((report) => report.path.endsWith('.wasm')) &&
      evidence.network.headerReports.every(
        (report) =>
          report.status === 200 &&
          typeof report.csp === 'string' &&
          report.csp.includes("connect-src 'self'") &&
          report.coop === 'same-origin' &&
          report.coep === 'require-corp',
      ) &&
      evidence.trackStates.length >= 2 &&
      evidence.trackStates.every((tracks) => tracks.every((state) => state === 'ended')),
  );

  const summary = {
    phase: 8,
    date: new Date().toISOString(),
    environment: {
      platform: process.platform,
      baseUrl: BASE,
      fixture: path.basename(FIXTURE),
      browserVersion: evidence.browserVersion,
    },
    assertions,
    passed: assertions.filter((entry) => entry.passed).length,
    total: assertions.length,
    externalRequests: evidence.network.externalRequests,
    unexpectedConsoleErrors: evidence.unexpectedConsoleErrors,
    pageErrors: evidence.pageErrors,
    network: {
      requestCount: evidence.network.requestCount,
      headerReports: evidence.network.headerReports.length,
    },
  };
  fs.writeFileSync(path.join(OUT_DIR, 'browser-summary.json'), JSON.stringify(summary, null, 2));
  for (const entry of assertions) {
    process.stdout.write(`${entry.passed ? 'PASS' : 'FAIL'}  ${entry.name}\n`);
  }
  process.stdout.write(`\nPhase 8 browser assertions: ${summary.passed}/${summary.total} passed\n`);
  if (summary.passed !== summary.total) process.exitCode = 1;
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
