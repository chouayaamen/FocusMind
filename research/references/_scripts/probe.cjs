const { chromium } = require('playwright');
const sites = [
  ['opal', 'https://opalapp.com/'],
  ['freedom', 'https://freedom.to/'],
  ['centered', 'https://www.centered.app/'],
  ['linear', 'https://linear.app/'],
];
(async () => {
  const browser = await chromium.launch({ headless: true });
  for (const [name, url] of sites) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36' });
    const page = await context.newPage();
    try {
      const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForTimeout(4000);
      const info = await page.evaluate(() => ({
        url: location.href, title: document.title,
        h1: [...document.querySelectorAll('h1')].map(e => (e.innerText || '').trim().slice(0, 200)),
        h1count: document.querySelectorAll('h1').length,
        bodyHeight: document.body.scrollHeight,
        textLen: (document.body.innerText || '').length,
        textSnippet: (document.body.innerText || '').trim().slice(0, 400).replace(/\n+/g, ' | '),
        cookiesText: /cookie|consent|accepter|accept all/i.test(document.body.innerText || '') ? 'mentions-cookie/consent' : 'no-cookie-word',
        dialogs: document.querySelectorAll('[role=dialog], dialog, [class*=cookie i], [id*=cookie i], [class*=consent i]').length,
      }));
      console.log('\n=== ' + name + ' status=' + (resp && resp.status()) + ' final=' + page.url());
      console.log(JSON.stringify(info, null, 1));
      await page.screenshot({ path: `research/references/${name}/screenshots/probe-1440x900.png`, fullPage: false });
    } catch (e) {
      console.log('\n=== ' + name + ' ERROR ' + e.message.split('\n')[0]);
    }
    await context.close();
  }
  await browser.close();
})();
