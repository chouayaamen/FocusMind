const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const root = process.cwd();
const html = 'file:///' + path.join(root, 'docs/redesign/wireframes/index.html').replace(/\\/g, '/');
const outDir = path.join(root, 'docs/redesign/wireframes/screenshots');
fs.mkdirSync(outDir, { recursive: true });
const jobs = [
  { id: 'landing', theme: 'dark', name: '01-landing-dark-1440.png' },
  { id: 'landing', theme: 'light', name: '01-landing-light-1440.png' },
  { id: 'signup', theme: 'light', name: '02-signup-light-1440.png' },
  { id: 'onboarding', theme: 'dark', name: '03-onboarding-dark-1440.png' },
  { id: 'onboarding', theme: 'light', name: '03-onboarding-light-1440.png' },
  { id: 'dashboard', theme: 'light', name: '04-dashboard-light-1440.png' },
  { id: 'dashboard', theme: 'dark', name: '04-dashboard-dark-1440.png' },
  { id: 'focus', theme: 'dark', name: '05-focus-dark-1440.png' },
  { id: 'analytics', theme: 'light', name: '06-analytics-light-1440.png' },
  { id: 'coach', theme: 'light', name: '07-coach-light-1440.png' },
  { id: 'settings', theme: 'dark', name: '08-settings-dark-1440.png' },
  { id: 'settings', theme: 'light', name: '08-settings-light-1440.png' },
];
(async () => {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  for (const job of jobs) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(job.name + ': ' + e.message));
    await page.goto(`${html}?only=${job.id}&theme=${job.theme}&shot=1`, { waitUntil: 'load' });
    await page.waitForTimeout(300);
    const el = page.locator(`#${job.id}`);
    await el.screenshot({ path: path.join(outDir, job.name) });
    const box = await el.boundingBox();
    console.log(job.name, Math.round(box.width) + 'x' + Math.round(box.height));
    await ctx.close();
  }
  // Mobile previews
  for (const job of [
    { id: 'landing', theme: 'dark', name: 'm1-landing-dark-390.png' },
    { id: 'dashboard', theme: 'light', name: 'm2-dashboard-light-390.png' },
    { id: 'focus', theme: 'dark', name: 'm3-focus-dark-390.png' },
    { id: 'signup', theme: 'light', name: 'm4-signup-light-390.png' },
  ]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(job.name + ': ' + e.message));
    await page.goto(`${html}?only=${job.id}&theme=${job.theme}&shot=1`, { waitUntil: 'load' });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    await page.locator(`#${job.id}`).screenshot({ path: path.join(outDir, job.name) });
    console.log(job.name, 'overflow:', overflow.sw > overflow.iw ? `YES ${overflow.sw}>${overflow.iw}` : 'none');
    await ctx.close();
  }
  await browser.close();
  console.log('errors:', errors.length ? errors : 'none');
})();

