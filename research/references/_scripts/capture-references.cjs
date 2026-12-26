/* Phase 1 reference research harness (Playwright only — read-only public pages).
 * Captures screenshots at five required viewports + DOM/design/accessibility observations.
 * Output: research/references/<site>/observations-<viewport>.json, screenshots/*.png
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SITES = [
  { name: 'opal', url: 'https://opalapp.com/' },
  { name: 'freedom', url: 'https://freedom.to/' },
  { name: 'centered', url: 'https://www.centered.app/' },
  { name: 'linear', url: 'https://linear.app/' },
];
const VIEWPORTS = [
  { w: 1440, h: 900 },
  { w: 1280, h: 800 },
  { w: 1024, h: 768 },
  { w: 768, h: 1024 },
  { w: 390, h: 844 },
];
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function dismissCookies(page, actions) {
  const patterns = [/^accept all$/i, /^accept$/i, /^i agree$/i, /^agree$/i, /^allow all$/i, /^got it$/i, /^ok$/i, /^close$/i, /^accept all cookies$/i, /^allow essential and optional cookies$/i];
  const buttons = page.locator('button, [role="button"]');
  const count = Math.min(await buttons.count(), 60);
  for (let i = 0; i < count; i++) {
    const btn = buttons.nth(i);
    let txt = '';
    try {
      txt = ((await btn.innerText({ timeout: 300 })) || '').trim();
    } catch {
      continue;
    }
    if (!patterns.some((p) => p.test(txt))) continue;
    try {
      const visible = await btn.isVisible();
      if (!visible) continue;
      const inBanner = await btn.evaluate((el) => !!el.closest('[class*="cookie" i], [id*="cookie" i], [class*="consent" i], [id*="consent" i], [role="dialog"], dialog, [aria-label*="cookie" i], [aria-label*="consent" i], [class*="banner" i]'));
      if (!inBanner) continue;
      await btn.click({ timeout: 1500 });
      actions.push(`dismissed cookie/consent button "${txt.slice(0, 40)}"`);
      await page.waitForTimeout(600);
      return true;
    } catch {
      // ignore
    }
  }
  return false;
}

async function autoScroll(page) {
  await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const max = Math.min(document.documentElement.scrollHeight, 40000);
    for (let y = 0; y <= max; y += Math.max(400, Math.floor(window.innerHeight * 0.8))) {
      window.scrollTo(0, y);
      await sleep(140);
    }
    window.scrollTo(0, 0);
    await sleep(300);
  });
}

async function extractPageData(page) {
  return page.evaluate(() => {
    const out = {};
    const txt = (el) => (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    const clip = (s, n) => (s || '').slice(0, n);
    const isVisible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0;
    };
    out.url = location.href;
    out.title = document.title;
    out.lang = document.documentElement.lang || null;
    out.meta = {
      description: document.querySelector('meta[name="description"]')?.getAttribute('content') || null,
      themeColor: document.querySelector('meta[name="theme-color"]')?.getAttribute('content') || null,
      ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute('content') || null,
      ogDescription: document.querySelector('meta[property="og:description"]')?.getAttribute('content') || null,
      colorScheme: document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') || null,
    };
    out.document = {
      scrollHeight: document.documentElement.scrollHeight,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      bodyColor: getComputedStyle(document.body).color,
      bodyFont: getComputedStyle(document.body).fontFamily,
    };
    out.headings = [...document.querySelectorAll('h1,h2,h3,h4')]
      .filter(isVisible)
      .slice(0, 80)
      .map((h) => {
        const cs = getComputedStyle(h);
        return { tag: h.tagName, text: clip(txt(h), 180), fontSize: cs.fontSize, fontWeight: cs.fontWeight, color: cs.color, fontFamily: cs.fontFamily.split(',')[0] };
      });
    out.landmarks = [...document.querySelectorAll('header,nav,main,footer,aside,section')].filter(isVisible).length;
    out.landmarkBreakdown = ['header', 'nav', 'main', 'footer', 'aside', 'section', 'article', 'form'].map((t) => ({ tag: t, count: [...document.querySelectorAll(t)].filter(isVisible).length }));
    // Header / nav
    const header = document.querySelector('header');
    out.header = null;
    if (header) {
      const cs = getComputedStyle(header);
      out.header = {
        tag: 'header', height: Math.round(header.getBoundingClientRect().height), position: cs.position, top: cs.top, background: cs.backgroundColor,
        backdropFilter: cs.backdropFilter, borderBottom: cs.borderBottom, padding: cs.padding, text: clip(txt(header), 300),
      };
    }
    out.headerCandidates = [...document.querySelectorAll('header, [role="banner"], [class*="header" i], [class*="navbar" i], nav')]
      .filter(isVisible)
      .slice(0, 6)
      .map((el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return { tag: el.tagName, cls: clip(el.className?.toString?.() || '', 80), top: Math.round(r.top), height: Math.round(r.height), position: cs.position, bg: cs.backgroundColor, text: clip(txt(el), 140) };
      });
    // Navigation links & all links
    const linkEls = [...document.querySelectorAll('a[href]')];
    const seen = new Set();
    out.links = [];
    for (const a of linkEls) {
      if (!isVisible(a)) continue;
      const href = a.href;
      if (href.startsWith('javascript:')) continue;
      const key = href + '|' + txt(a).slice(0, 60);
      if (seen.has(key)) continue;
      seen.add(key);
      const r = a.getBoundingClientRect();
      const cs = getComputedStyle(a);
      out.links.push({
        text: clip(txt(a), 90), ariaLabel: a.getAttribute('aria-label') || null, href, rect: { x: Math.round(r.x), y: Math.round(r.y + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) },
        color: cs.color, bg: cs.backgroundColor, fontSize: cs.fontSize, fontWeight: cs.fontWeight, radius: cs.borderRadius, textDecoration: cs.textDecorationLine, target: a.getAttribute('target') || null,
      });
    }
    out.links = out.links.slice(0, 220);
    out.linkCount = linkEls.length;
    out.buttons = [...document.querySelectorAll('button, [role="button"], input[type="submit"], input[type="button"]')]
      .filter(isVisible)
      .slice(0, 60)
      .map((b) => {
        const cs = getComputedStyle(b);
        const r = b.getBoundingClientRect();
        return { text: clip(txt(b) || b.getAttribute('aria-label') || b.value || '', 90), ariaLabel: b.getAttribute('aria-label') || null, ariaExpanded: b.getAttribute('aria-expanded'), type: b.getAttribute('type') || null, w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor, color: cs.color, radius: cs.borderRadius, padding: cs.padding, fontSize: cs.fontSize, fontWeight: cs.fontWeight, border: cs.border };
      });
    const forms = [...document.querySelectorAll('form')];
    out.forms = forms.slice(0, 12).map((f) => {
      const r = f.getBoundingClientRect();
      return {
        action: f.getAttribute('action'), method: f.getAttribute('method'), visible: isVisible(f), w: Math.round(r.width), h: Math.round(r.height),
        fields: [...f.querySelectorAll('input, select, textarea')].slice(0, 15).map((i) => ({ tag: i.tagName, type: i.getAttribute('type'), name: i.getAttribute('name'), placeholder: i.getAttribute('placeholder'), autocomplete: i.getAttribute('autocomplete'), ariaLabel: i.getAttribute('aria-label'), label: !!i.labels?.length })),
        buttons: [...f.querySelectorAll('button, input[type="submit"]')].slice(0, 6).map((b) => clip(txt(b) || b.value || '', 60)),
      };
    });
    out.inputCount = document.querySelectorAll('input, select, textarea').length;
    // Style sampling
    const all = [...document.querySelectorAll('body *')].filter(isVisible).slice(0, 3500);
    const count = (arr, keyFn, limit = 18) => {
      const m = new Map();
      for (const el of arr) {
        const k = keyFn(el);
        if (!k) continue;
        m.set(k, (m.get(k) || 0) + 1);
      }
      return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([k, n]) => ({ value: k, count: n }));
    };
    const csList = all.map((el) => ({ el, cs: getComputedStyle(el), r: el.getBoundingClientRect() }));
    out.palette = {
      textColors: count(csList, (x) => x.cs.color),
      backgrounds: count(csList, (x) => (x.cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && x.cs.backgroundColor !== 'transparent' ? x.cs.backgroundColor : null)),
      backgroundImages: count(csList, (x) => (x.cs.backgroundImage && x.cs.backgroundImage !== 'none' ? clip(x.cs.backgroundImage, 120) : null), 8),
      borderColors: count(csList, (x) => (parseFloat(x.cs.borderTopWidth) > 0 && x.cs.borderTopStyle !== 'none' ? x.cs.borderTopColor : null), 10),
    };
    out.typography = {
      families: count(csList, (x) => x.cs.fontFamily.split(',')[0].replace(/["']/g, '')),
      sizes: count(csList, (x) => x.cs.fontSize, 14),
      weights: count(csList, (x) => x.cs.fontWeight, 8),
      h1: (() => { const h = document.querySelector('h1'); if (!h) return null; const c = getComputedStyle(h); return { fontFamily: c.fontFamily, fontSize: c.fontSize, fontWeight: c.fontWeight, lineHeight: c.lineHeight, letterSpacing: c.letterSpacing, color: c.color }; })(),
      body: (() => { const c = getComputedStyle(document.body); return { fontFamily: c.fontFamily, fontSize: c.fontSize, lineHeight: c.lineHeight, color: c.color, backgroundColor: c.backgroundColor }; })(),
    };
    out.shape = {
      radii: count(csList, (x) => (x.cs.borderRadius !== '0px' ? x.cs.borderRadius : null), 14),
      shadows: count(csList, (x) => (x.cs.boxShadow !== 'none' ? clip(x.cs.boxShadow, 90) : null), 10),
      maxWidths: count(csList, (x) => (x.cs.maxWidth !== 'none' && x.r.width > 300 ? x.cs.maxWidth : null), 12),
      gaps: count(csList, (x) => (x.cs.gap && x.cs.gap !== 'normal' ? x.cs.gap : null), 12),
    };
    const rootStyles = getComputedStyle(document.documentElement);
    out.cssVariables = { root: {}, body: {} };
    // Heuristic: read custom properties declared via stylesheets' :root/:host rules.
    const varNames = new Set();
    try {
      for (const sheet of document.styleSheets) {
        let rules;
        try { rules = sheet.cssRules; } catch { continue; }
        for (const rule of rules) {
          if (rule.style) {
            for (let i = 0; i < rule.style.length; i++) {
              const prop = rule.style[i];
              if (prop.startsWith('--')) varNames.add(prop);
            }
          }
        }
      }
    } catch {}
    for (const n of [...varNames].slice(0, 120)) {
      const v = rootStyles.getPropertyValue(n).trim();
      if (v) out.cssVariables.root[n] = v;
    }
    out.cssVariableCount = varNames.size;
    // Sections (top-level narrative blocks)
    out.sections = [...document.querySelectorAll('main section, main > div > section, section')]
      .filter(isVisible)
      .slice(0, 40)
      .map((s) => {
        const r = s.getBoundingClientRect();
        const c = getComputedStyle(s);
        const head = s.querySelector('h1,h2,h3');
        return { top: Math.round(r.top + window.scrollY), height: Math.round(r.height), heading: head ? clip(txt(head), 110) : null, text: clip(txt(s), 160), bg: c.backgroundColor, bgImage: c.backgroundImage !== 'none', bgVideo: !!s.querySelector('video'), id: s.id || null, cls: clip(String(s.className || ''), 70) };
      });
    out.videos = [...document.querySelectorAll('video')].filter(isVisible).map((v) => ({ src: clip(v.currentSrc || v.src || '', 160), autoplay: v.autoplay, loop: v.loop, muted: v.muted, poster: !!v.poster }));
    out.images = { total: document.images.length, missingAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).length, emptyAlt: [...document.images].filter((i) => i.getAttribute('alt') === '').length, decorativeSvg: document.querySelectorAll('svg').length };
    // Accessibility heuristics
    const nameOf = (el) => (el.getAttribute('aria-label') || el.getAttribute('title') || txt(el) || (el.querySelector('img')?.alt || '')).trim();
    out.a11y = {
      skipLink: [...document.querySelectorAll('a')].some((a) => /skip to/i.test(txt(a))),
      htmlLang: document.documentElement.lang || null,
      h1Count: document.querySelectorAll('h1').length,
      headingsOrder: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(isVisible).slice(0, 40).map((h) => h.tagName),
      unnamedLinks: linkEls.filter((a) => isVisible(a) && !nameOf(a)).length,
      unnamedButtons: [...document.querySelectorAll('button,[role="button"]')].filter((b) => isVisible(b) && !nameOf(b)).length,
      inputsWithoutLabel: [...document.querySelectorAll('input:not([type="hidden"]),select,textarea')].filter((i) => isVisible(i) && !(i.labels && i.labels.length) && !i.getAttribute('aria-label') && !i.getAttribute('aria-labelledby') && !i.getAttribute('placeholder')).length,
      ariaHiddenFocusable: [...document.querySelectorAll('[aria-hidden="true"]')].filter((el) => el.matches('a,button,input,select,textarea,[tabindex]')).length,
      focusableCount: [...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(isVisible).length,
    };
    // Visible text outline (first N chars per top-level section, for content inventory)
    out.contentOutline = [...document.querySelectorAll('h1,h2,h3')].filter(isVisible).slice(0, 45).map((h) => ({ tag: h.tagName, text: clip(txt(h), 140) }));
    return out;
  });
}

function readInteraction(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const cs = getComputedStyle(el);
    return { tag: el.tagName, text: (el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 80), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, outlineOffset: cs.outlineOffset, boxShadow: cs.boxShadow.slice(0, 120), borderColor: cs.borderColor, backgroundColor: cs.backgroundColor, color: cs.color };
  });
}

async function testInteractions(browser, site, viewport) {
  const result = { viewport, actions: [], hover: {}, focus: {}, mobileMenu: null };
  const context = await browser.newContext({ viewport, userAgent: UA });
  const page = await context.newPage();
  try {
    await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(2500);
    await dismissCookies(page, result.actions);

    // Hover: first visible primary CTA-like link/button in the upper half of first viewport, and first nav link.
    const pick = await page.evaluate(() => {
      const vis = (el) => { const r = el.getBoundingClientRect(); const c = getComputedStyle(el); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && r.top < window.innerHeight && r.left >= 0 && r.right <= window.innerWidth; };
      const cands = [...document.querySelectorAll('a[href], button')].filter(vis).filter((el) => (el.innerText || '').trim().length > 1);
      const cta = cands.find((el) => /start|try|free|get started|sign up|signup|download|login|log in|get it/i.test(el.innerText || '')) || cands[0];
      const nav = cands.find((el) => el !== cta && /features|pricing|product|use cases|download/i.test(el.innerText || '')) || cands[1] || cands[0];
      return { ctaText: cta ? cta.innerText.replace(/\s+/g, ' ').trim().slice(0, 60) : null, navText: nav ? nav.innerText.replace(/\s+/g, ' ').trim().slice(0, 60) : null };
    });
    result.hover.targets = pick;
    for (const [kind, text] of Object.entries({ cta: pick.ctaText, nav: pick.navText })) {
      if (!text) continue;
      try {
        const loc = page.locator('a[href], button').filter({ hasText: text }).first();
        const before = await loc.evaluate((el) => { const c = getComputedStyle(el); return { color: c.color, background: c.backgroundColor, borderColor: c.borderColor, boxShadow: c.boxShadow, transform: c.transform, textDecoration: c.textDecorationLine, opacity: c.opacity }; });
        await loc.hover({ timeout: 2000 });
        await page.waitForTimeout(450);
        const after = await loc.evaluate((el) => { const c = getComputedStyle(el); return { color: c.color, background: c.backgroundColor, borderColor: c.borderColor, boxShadow: c.boxShadow, transform: c.transform, textDecoration: c.textDecorationLine, opacity: c.opacity }; });
        result.hover[kind] = { text, before, after, changed: JSON.stringify(before) !== JSON.stringify(after) };
      } catch (e) {
        result.hover[kind] = { text, error: e.message.split('\n')[0].slice(0, 120) };
      }
    }
    await page.mouse.move(2, 2);
    await page.waitForTimeout(200);

    // Focus: keyboard-tab a few times and record the focused element style.
    result.focus.steps = [];
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(150);
      const f = await readInteraction(page);
      result.focus.steps.push(f);
    }

    // Mobile menu probe (only 390).
    if (viewport.width === 390) {
      const menuBtn = await page.evaluate(() => {
        const btns = [...document.querySelectorAll('button, [role="button"]')];
        const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < window.innerHeight; };
        const idx = btns.findIndex((b) => vis(b) && (b.getAttribute('aria-expanded') !== null || b.getAttribute('aria-controls') || /menu|navigation|hamburger|ouvrir|open/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('class') || ''))));
        if (idx < 0) return null;
        const b = btns[idx];
        b.setAttribute('data-fm-menu-probe', '1');
        return { label: b.getAttribute('aria-label') || b.innerText.trim().slice(0, 40), ariaExpanded: b.getAttribute('aria-expanded') };
      });
      result.mobileMenu = { button: menuBtn, opened: false };
      if (menuBtn) {
        try {
          const linksBefore = await page.locator('a[href]').filter({ visible: true }).count();
          await page.locator('[data-fm-menu-probe="1"]').click({ timeout: 2000 });
          await page.waitForTimeout(700);
          const linksAfter = await page.locator('a[href]').filter({ visible: true }).count();
          const ariaExpandedAfter = await page.locator('[data-fm-menu-probe="1"]').getAttribute('aria-expanded').catch(() => null);
          await page.screenshot({ path: path.join(ROOT, site.name, 'screenshots', 'mobile-menu-390x844.png') });
          result.mobileMenu = { button: menuBtn, opened: true, visibleLinksBefore: linksBefore, visibleLinksAfter: linksAfter, ariaExpandedAfter };
          await page.keyboard.press('Escape').catch(() => {});
          result.mobileMenu.escapeWorked = (await page.locator('a[href]').filter({ visible: true }).count()) <= linksBefore;
        } catch (e) {
          result.mobileMenu.error = e.message.split('\n')[0].slice(0, 140);
        }
      }
    }
    await page.screenshot({ path: path.join(ROOT, site.name, 'screenshots', `interaction-${viewport.width}x${viewport.height}.png`) }).catch(() => {});
  } catch (e) {
    result.error = e.message.split('\n')[0];
  }
  await context.close();
  return result;
}

function pickInternalPages(site, links, origin) {
  const priority = ['pricing', 'features', 'download', 'how-it-works', 'how', 'use-cases', 'use-cases', 'product', 'about', 'story', 'schools', 'support', 'help', 'blog', 'integrations', 'security', 'privacy', 'terms', 'customers', 'compare', 'login', 'sign-in', 'signin', 'signup', 'sign-up'];
  const byPath = new Map();
  let host = '';
  try { host = new URL(origin).host; } catch {}
  for (const l of links) {
    let u;
    try { u = new URL(l.href); } catch { continue; }
    if (!/^https?:$/.test(u.protocol)) continue;
    if (u.host !== host) continue;
    const p = u.pathname.replace(/\/+$/, '') || '/';
    if (p === '/') continue;
    if (/\.(pdf|png|jpg|jpeg|webp|svg|zip|dmg|exe|mp4|mp3|ico)$/i.test(p)) continue;
    if (/\/(logout|signout|delete|account|dashboard|app|settings)/i.test(p)) continue;
    if (!byPath.has(p)) byPath.set(p, { path: p, text: l.text || '' });
  }
  const all = [...byPath.values()];
  const scored = all.map((p) => {
    const idx = priority.findIndex((k) => p.path.toLowerCase().includes(k));
    return { ...p, score: idx < 0 ? 999 : idx };
  }).sort((a, b) => a.score - b.score || a.path.length - b.path.length);
  return scored.slice(0, 5);
}

async function captureSite(browser, site) {
  const siteDir = path.join(ROOT, site.name);
  fs.mkdirSync(path.join(siteDir, 'screenshots'), { recursive: true });
  const summary = { name: site.name, url: site.url, capturedAt: new Date().toISOString(), viewports: {}, pages: [], interactions: {}, redirectChain: null };
  let internalPages = [];
  let origin = site.url;
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, userAgent: UA });
    const page = await context.newPage();
    const rec = { viewport: `${vp.w}x${vp.h}`, actions: [], consoleErrors: [], failedRequests: [] };
    page.on('console', (m) => { if (m.type() === 'error') rec.consoleErrors.push(m.text().slice(0, 160)); });
    page.on('requestfailed', (r) => { if (rec.failedRequests.length < 8) rec.failedRequests.push(`${r.method()} ${r.url().slice(0, 140)} :: ${(r.failure()?.errorText || '').slice(0, 60)}`); });
    try {
      const t0 = Date.now();
      const resp = await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      rec.status = resp ? resp.status() : null;
      rec.loadMsDomContentLoaded = Date.now() - t0;
      if (vp.w === 1440) {
        rec.redirectChain = [];
        let req = resp ? resp.request() : null;
        while (req) {
          rec.redirectChain.push(req.url());
          req = req.redirectedFrom();
        }
        rec.redirectChain.reverse();
      }
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(2800);
      await dismissCookies(page, rec.actions);
      await autoScroll(page);
      await page.waitForTimeout(600);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(400);
      const vpShot = path.join(siteDir, 'screenshots', `home-${vp.w}x${vp.h}.png`);
      await page.screenshot({ path: vpShot });
      rec.screenshot = path.relative(ROOT, vpShot).replace(/\\/g, '/');
      try {
        const full = path.join(siteDir, 'screenshots', `home-${vp.w}x${vp.h}-full.png`);
        await page.screenshot({ path: full, fullPage: true, timeout: 30000 });
        rec.fullScreenshot = path.relative(ROOT, full).replace(/\\/g, '/');
      } catch (e) {
        rec.fullScreenshotError = e.message.split('\n')[0];
      }
      rec.data = await extractPageData(page);
      if (vp.w === 1440) {
        try {
          const aria = await page.locator('body').ariaSnapshot({ timeout: 5000 });
          fs.writeFileSync(path.join(siteDir, 'aria-1440x900.txt'), aria);
          rec.ariaSnapshotFile = path.relative(ROOT, path.join(siteDir, 'aria-1440x900.txt')).replace(/\\/g, '/');
        } catch (e) {
          rec.ariaSnapshotError = e.message.split('\n')[0];
        }
        origin = rec.data.url;
        internalPages = pickInternalPages(site, rec.data.links, origin);
        summary.origin = origin;
        summary.internalPages = internalPages;
      }
    } catch (e) {
      rec.error = e.message.split('\n')[0];
    }
    summary.viewports[`${vp.w}x${vp.h}`] = rec;
    fs.writeFileSync(path.join(siteDir, `observations-${vp.w}x${vp.h}.json`), JSON.stringify({ site: site.name, sourceUrl: site.url, viewport: `${vp.w}x${vp.h}`, ...rec }, null, 2));
    console.log(`[${site.name}] ${vp.w}x${vp.h} status=${rec.status || 'ERR'} h=${rec.data?.document?.scrollHeight || '?'} links=${rec.data?.linkCount ?? '?'} ${rec.error || ''}`);
    await context.close();
  }
  // Interaction probes
  for (const vp of [VIEWPORTS[0], VIEWPORTS[4]]) {
    const r = await testInteractions(browser, site, { width: vp.w, height: vp.h });
    summary.interactions[`${vp.w}x${vp.h}`] = r;
    console.log(`[${site.name}] interactions ${vp.w}x${vp.h} actions=${r.actions.length} ctaChanged=${r.hover?.cta?.changed} menu=${r.mobileMenu?.opened ?? 'n/a'}`);
  }
  // Secondary public pages (desktop 1440 only)
  for (const p of internalPages) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA });
    const page = await context.newPage();
    const slug = (p.path.replace(/\//g, '_').replace(/^_+/, '') || 'page').slice(0, 50);
    const prec = { path: p.path, linkText: p.text, actions: [] };
    try {
      const resp = await page.goto(new URL(p.path, origin).href, { waitUntil: 'domcontentloaded', timeout: 45000 });
      prec.status = resp ? resp.status() : null;
      await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(2200);
      await dismissCookies(page, prec.actions);
      await autoScroll(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(400);
      const shot = path.join(siteDir, 'screenshots', `page-${slug}-1440x900.png`);
      await page.screenshot({ path: shot });
      prec.screenshot = path.relative(ROOT, shot).replace(/\\/g, '/');
      try {
        const full = path.join(siteDir, 'screenshots', `page-${slug}-1440x900-full.png`);
        await page.screenshot({ path: full, fullPage: true, timeout: 20000 });
        prec.fullScreenshot = path.relative(ROOT, full).replace(/\\/g, '/');
      } catch {}
      const d = await extractPageData(page);
      prec.url = d.url; prec.title = d.title; prec.headings = d.headings.slice(0, 20); prec.contentOutline = d.contentOutline; prec.forms = d.forms; prec.buttons = d.buttons.slice(0, 15); prec.document = d.document; prec.a11y = d.a11y;
    } catch (e) {
      prec.error = e.message.split('\n')[0];
    }
    summary.pages.push(prec);
    console.log(`[${site.name}] page ${p.path} status=${prec.status || 'ERR'} title=${(prec.title || '').slice(0, 60)} ${prec.error || ''}`);
    await context.close();
  }
  fs.writeFileSync(path.join(siteDir, 'observations-summary.json'), JSON.stringify(summary, null, 2));
  return summary;
}

(async () => {
  const only = process.argv.slice(2);
  const browser = await chromium.launch({ headless: true });
  for (const site of SITES) {
    if (only.length && !only.includes(site.name)) continue;
    console.log(`\n######## ${site.name} ${site.url}`);
    try {
      await captureSite(browser, site);
    } catch (e) {
      console.log(`SITE FAILED ${site.name}: ${e.message}`);
    }
  }
  await browser.close();
  console.log('\nDONE');
})();
