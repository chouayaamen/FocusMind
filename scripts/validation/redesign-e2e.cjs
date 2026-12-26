/* FocusMind AI — redesign end-to-end browser validation (local demo auth mode).
 * Runs against the strict-CSP production preview (`npm run preview`, http://127.0.0.1:4173).
 * Usage: NODE_PATH=%APPDATA%\npm\node_modules node scripts/validation/redesign-e2e.cjs
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.FM_BASE_URL || 'http://127.0.0.1:4173';
const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'docs', 'qa', 'evidence', 'redesign');
fs.mkdirSync(OUT, { recursive: true });

const results = [];
function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(BASE);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Preview server not reachable at ${BASE}`);
}

async function shot(page, name, fullPage = false) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage });
  return path.relative(ROOT, file).replace(/\\/g, '/');
}

async function noOverflow(page) {
  return page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
    ok: document.documentElement.scrollWidth <= window.innerWidth + 1,
  }));
}

async function h1Count(page) {
  return page.locator('h1').count();
}

(async () => {
  await waitForServer();
  const browser = await chromium.launch({ headless: true });
  const externalRequests = [];
  const consoleErrors = [];
  const pageErrors = [];

  const newContext = async (viewport, colorScheme = 'light') => {
    const context = await browser.newContext({ viewport, colorScheme });
    context.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith(BASE) && !url.startsWith('data:') && !url.startsWith('blob:'))
        externalRequests.push(url);
    });
    return context;
  };
  const newPage = async (context) => {
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 200));
    });
    page.on('pageerror', (err) => pageErrors.push(String(err.message).slice(0, 200)));
    return page;
  };

  // ---------- Public pages: responsive + headings + themes ----------
  const viewports = [
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
    { width: 1024, height: 768 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ];
  const publicRoutes = ['/', '/features', '/how-it-works', '/privacy'];

  const publicCtx = await newContext({ width: 1440, height: 900 }, 'light');
  const publicPage = await newPage(publicCtx);
  for (const route of publicRoutes) {
    await publicPage.goto(`${BASE}${route}`, { waitUntil: 'networkidle' });
    await publicPage.waitForSelector('h1');
    const h = await h1Count(publicPage);
    check(`public ${route} has one h1`, h === 1, `h1=${h}`);
    if (route === '/') {
      await shot(publicPage, '01-landing-light-1440.png', true);
      const featured = await publicPage.getByRole('heading', { level: 1 }).innerText();
      check(
        'landing h1 copy',
        /Understand your focus/i.test(featured),
        featured.replace(/\n/g, ' '),
      );
      check(
        'landing starts at public page (not dashboard)',
        (await publicPage.getByRole('heading', { name: 'Dashboard' }).count()) === 0,
      );
    }
  }
  // Dark landing screenshot
  const darkPublicCtx = await newContext({ width: 1440, height: 900 }, 'dark');
  const darkPublicPage = await newPage(darkPublicCtx);
  await darkPublicPage.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await darkPublicPage.waitForSelector('h1');
  const themeAttr = await darkPublicPage.evaluate(() =>
    document.documentElement.getAttribute('data-theme'),
  );
  check(
    'system dark preference resolves to dark theme',
    themeAttr === 'dark',
    `data-theme=${themeAttr}`,
  );
  await shot(darkPublicPage, '01-landing-dark-1440.png', true);

  // Responsive sweep on landing, features, privacy
  for (const viewport of viewports) {
    const ctx = await newContext(viewport, 'light');
    const page = await newPage(ctx);
    for (const route of ['/', '/features', '/privacy']) {
      await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' });
      await page.waitForSelector('h1');
      const o = await noOverflow(page);
      check(
        `no horizontal overflow ${route} @${viewport.width}`,
        o.ok,
        `scrollWidth=${o.sw} innerWidth=${o.iw}`,
      );
    }
    if (viewport.width === 390) {
      await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
      await shot(page, '09-mobile-landing-390.png', true);
      await page.getByRole('button', { name: 'Open menu' }).click();
      check(
        'public mobile menu opens with links',
        (await page.getByRole('link', { name: 'Features' }).count()) >= 1,
      );
      await page.keyboard.press('Escape');
      check(
        'public mobile menu closes with Escape',
        (await page.locator('#public-mobile-menu').count()) === 0,
      );
    }
    await ctx.close();
  }

  // CSP header check
  const res = await fetch(BASE);
  const csp = res.headers.get('content-security-policy') || '';
  check(
    'strict CSP present',
    csp.includes("default-src 'self'") && csp.includes("worker-src 'self'"),
    csp.slice(0, 160),
  );
  check(
    'connect-src remains self-only without Supabase env',
    csp.includes("connect-src 'self'"),
    '',
  );

  // ---------- Auth: sign-up validation + happy path (local demo) ----------
  const authCtx = await newContext({ width: 1440, height: 900 }, 'light');
  const authPage = await newPage(authCtx);
  await authPage.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  await authPage.waitForSelector('h1');
  check(
    'protected route redirects to sign-in',
    authPage.url().includes('/auth/sign-in'),
    authPage.url(),
  );

  await authPage.goto(`${BASE}/auth/sign-up`, { waitUntil: 'networkidle' });
  await authPage.waitForSelector('h1');
  await shot(authPage, '02-signup-light-1440.png');
  await authPage.getByRole('button', { name: 'Create account' }).click();
  check(
    'sign-up shows validation errors',
    (await authPage.getByText('Full name is required.').count()) === 1,
  );
  await authPage.getByLabel(/Full name/i).fill('Alex Morgan');
  await authPage.getByLabel(/Email/i).fill('alex@example.com');
  await authPage.getByLabel(/^Password/i).fill('password123');
  await authPage.getByLabel(/Confirm password/i).fill('password123');
  await authPage.getByRole('checkbox').check();
  await authPage.getByRole('button', { name: 'Create account' }).click();
  await authPage.waitForURL('**/onboarding', { timeout: 10000 });
  check('sign-up navigates to onboarding', authPage.url().endsWith('/onboarding'));

  // ---------- Onboarding (limited mode path) ----------
  await authPage.waitForSelector('h1');
  await shot(authPage, '03-onboarding-step1-1440.png', true);
  await authPage.getByRole('button', { name: /Get started/i }).click();
  await shot(authPage, '03-onboarding-preferences-1440.png', true);
  await authPage.getByRole('button', { name: /^Continue$/i }).click();
  await shot(authPage, '03-onboarding-camera-explanation-1440.png', true);
  await authPage.getByRole('button', { name: /^Continue$/i }).click();
  await shot(authPage, '03-onboarding-camera-permission-1440.png', true);
  await authPage.getByRole('button', { name: /Continue without camera/i }).click();
  check(
    'limited mode advances to alerts step',
    (await authPage.getByRole('heading', { name: 'Choose how you want to be nudged' }).count()) ===
      1,
  );
  await authPage.getByRole('button', { name: /^Continue$/i }).click();
  check(
    'onboarding completion shows summary',
    (await authPage.getByText(/Limited mode — manual timer only/i).count()) === 1,
  );
  await shot(authPage, '03-onboarding-completion-1440.png', true);
  await authPage.getByRole('button', { name: /Go to dashboard/i }).click();
  await authPage.waitForURL('**/dashboard', { timeout: 10000 });
  await authPage.waitForSelector('h1');
  await authPage.getByRole('heading', { level: 1, name: 'Dashboard' }).waitFor({ timeout: 10000 });
  check(
    'dashboard reachable after onboarding',
    (await authPage.locator('h1').innerText()).trim() === 'Dashboard',
  );
  await authPage.waitForTimeout(500);
  await shot(authPage, '04-dashboard-light-1440.png', true);

  // Profile: pseudo + profile photo (local per account)
  await authPage.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
  await authPage.waitForSelector('h1');
  await authPage.getByLabel('Pseudo').fill('focusalex');
  const avatarPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );
  await authPage.locator('#settings-avatar-input').setInputFiles({
    name: 'avatar.png',
    mimeType: 'image/png',
    buffer: avatarPng,
  });
  await authPage.locator('#account img[alt$="profile picture"]').waitFor({ timeout: 10000 });
  check('profile photo uploaded and previewed', true);
  await authPage.getByRole('button', { name: 'Save profile' }).click();
  await authPage.getByText('@focusalex').first().waitFor({ timeout: 10000 });
  check(
    'pseudo displayed next to profile',
    (await authPage
      .getByRole('button', { name: 'Account menu' })
      .getByText('focusalex')
      .count()) === 1,
  );
  check(
    'avatar image shown in account menu',
    (await authPage
      .getByRole('button', { name: 'Account menu' })
      .getByRole('img', { name: /focusalex's profile picture/i })
      .count()) === 1,
  );
  await shot(authPage, '08-settings-profile-1440.png', true);
  await authPage.reload({ waitUntil: 'networkidle' });
  await authPage.waitForSelector('h1');
  check(
    'pseudo and profile photo persist across reload',
    (await authPage.getByText('@focusalex').count()) >= 1 &&
      (await authPage.locator('#account img[alt*="focusalex"]').count()) === 1,
  );

  // Theme switch + persistence
  await authPage.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
  await authPage.waitForSelector('h1');
  await authPage.getByRole('radio', { name: /Dark/ }).click();
  check(
    'dark theme applied from settings',
    (await authPage.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark',
  );
  await authPage.reload({ waitUntil: 'networkidle' });
  await authPage.waitForSelector('h1');
  check(
    'dark theme persists across reload',
    (await authPage.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark',
  );
  await shot(authPage, '08-settings-dark-1440.png', true);

  // Walk app routes in dark & check overflow at 1440
  for (const [route, label] of [
    ['/dashboard', 'Dashboard'],
    ['/focus', 'Study session'],
    ['/analytics', 'Analytics'],
    ['/coach', 'AI Coach'],
    ['/settings', 'Settings'],
  ]) {
    await authPage.goto(`${BASE}${route}`, { waitUntil: 'networkidle' });
    await authPage.waitForSelector('h1');
    check(`route ${route} renders`, (await authPage.locator('h1').count()) === 1);
    const o = await noOverflow(authPage);
    check(`no overflow ${route} @1440 dark`, o.ok, `${o.sw}/${o.iw}`);
    if (route === '/dashboard') await shot(authPage, '04-dashboard-dark-1440.png', true);
    if (route === '/focus') await shot(authPage, '05-focus-dark-1440.png', true);
    if (route === '/analytics') await shot(authPage, '06-analytics-dark-1440.png', true);
    if (route === '/coach') await shot(authPage, '07-coach-dark-1440.png', true);
    if (route === '/settings') void label;
  }

  // History tab within analytics
  await authPage.goto(`${BASE}/analytics`, { waitUntil: 'networkidle' });
  await authPage.getByRole('tab', { name: 'Session history' }).click();
  await authPage.waitForTimeout(400);
  check(
    'analytics hosts session history view',
    (await authPage.getByRole('heading', { level: 1 }).count()) === 1,
    authPage.url(),
  );
  await authPage.goto(`${BASE}/history`, { waitUntil: 'networkidle' });
  await authPage.waitForTimeout(400);
  check(
    'legacy /history redirects into analytics history view',
    authPage.url().includes('/analytics?view=history'),
    authPage.url(),
  );

  // Light dashboard screenshot
  await authPage.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
  await authPage.getByRole('radio', { name: /Light/ }).click();
  await authPage.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  await authPage.waitForSelector('h1');
  await authPage.waitForTimeout(400);
  await shot(authPage, '04-dashboard-light-1440.png', true);
  await authPage.goto(`${BASE}/analytics`, { waitUntil: 'networkidle' });
  await authPage.waitForTimeout(400);
  await shot(authPage, '06-analytics-light-1440.png', true);
  await authPage.goto(`${BASE}/coach`, { waitUntil: 'networkidle' });
  await authPage.waitForTimeout(400);
  await shot(authPage, '07-coach-light-1440.png', true);

  // App nav: dashboard link from sidebar
  await authPage.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  await authPage.getByRole('link', { name: 'Analytics' }).first().click();
  await authPage.waitForURL('**/analytics', { timeout: 10000 });
  check('sidebar navigation to analytics works', authPage.url().endsWith('/analytics'));

  // Mobile app shell + overflow (same authenticated browser context)
  await authPage.setViewportSize({ width: 390, height: 844 });
  await authPage.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  await authPage.waitForSelector('h1');
  await authPage.waitForTimeout(500);
  const mo = await noOverflow(authPage);
  check('mobile dashboard no horizontal overflow', mo.ok, `${mo.sw}/${mo.iw}`);
  await authPage.getByRole('button', { name: /Open navigation menu/i }).click();
  check('mobile app drawer opens', (await authPage.locator('#mobile-navigation').count()) === 1);
  await authPage.keyboard.press('Escape');
  check(
    'mobile app drawer closes with Escape',
    (await authPage.locator('#mobile-navigation').count()) === 0,
  );
  await shot(authPage, '09-mobile-dashboard-390.png', true);
  await authPage.goto(`${BASE}/focus`, { waitUntil: 'networkidle' });
  await authPage.waitForSelector('h1');
  const mfo = await noOverflow(authPage);
  check('mobile focus no horizontal overflow', mfo.ok, `${mfo.sw}/${mfo.iw}`);
  await shot(authPage, '09-mobile-focus-390.png', true);
  await authPage.setViewportSize({ width: 1440, height: 900 });

  // Sign out teardown via account menu on desktop
  await authPage.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  await authPage.getByRole('button', { name: 'Account menu' }).click();
  await authPage.getByRole('menuitem', { name: 'Sign out' }).click();
  await authPage.waitForURL('**/auth/sign-in', { timeout: 10000 });
  check('sign out redirects to sign-in', authPage.url().includes('/auth/sign-in'));
  await authPage.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  await authPage.waitForSelector('h1');
  check(
    'protected route blocked after sign-out',
    authPage.url().includes('/auth/sign-in'),
    authPage.url(),
  );

  // Landing page after sign-out still accessible
  await authPage.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await authPage.waitForSelector('h1');
  check(
    'public landing accessible after sign-out',
    (await authPage.getByRole('heading', { level: 1 }).count()) === 1,
  );

  // ---------- Network / console hygiene ----------
  check(
    'no external network requests',
    externalRequests.length === 0,
    JSON.stringify(externalRequests.slice(0, 5)),
  );
  const realConsoleErrors = consoleErrors.filter(
    (msg) => !/Download the React DevTools|favicon/i.test(msg),
  );
  check(
    'no console errors',
    realConsoleErrors.length === 0,
    JSON.stringify(realConsoleErrors.slice(0, 5)),
  );
  check('no uncaught page errors', pageErrors.length === 0, JSON.stringify(pageErrors.slice(0, 5)));

  await authCtx.close();
  await publicCtx.close();
  await darkPublicCtx.close();
  await browser.close();

  const failed = results.filter((r) => !r.ok);
  fs.writeFileSync(
    path.join(OUT, 'redesign-e2e-results.json'),
    JSON.stringify(
      {
        base: BASE,
        when: new Date().toISOString(),
        total: results.length,
        failed: failed.length,
        results,
        externalRequests,
        consoleErrors: realConsoleErrors,
        pageErrors,
      },
      null,
      2,
    ),
  );
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length > 0) {
    console.log('FAILED:', failed.map((f) => f.name).join(' | '));
    process.exit(1);
  }
})().catch((err) => {
  console.error('E2E script crashed:', err);
  process.exit(1);
});
