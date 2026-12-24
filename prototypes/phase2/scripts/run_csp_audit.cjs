// Phase 2 CSP / local-network audit against the production-like Vite build (dist served with
// CSP connect-src 'self' + COOP/COEP headers). Writes evidence/phase2/csp_network_audit.json
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const DIST = path.resolve(__dirname, '../dist');
const OUT_DIR = path.resolve(__dirname, '../../../research/technical-discovery/evidence/phase2');
const OUT = path.join(OUT_DIR, 'csp_network_audit.json');
const PORT = 4174;
const BASE = `http://127.0.0.1:${PORT}`;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
};
const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'";

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let pathname = decodeURIComponent((req.url || '/').split('?')[0]);
      if (pathname === '/') pathname = '/index.html';
      const target = path.join(DIST, path.normalize(pathname));
      if (!target.startsWith(DIST) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/plain');
        res.end('Not found');
        return;
      }
      const data = fs.readFileSync(target);
      res.statusCode = 200;
      res.setHeader('Content-Type', MIME[path.extname(target).toLowerCase()] || 'application/octet-stream');
      res.setHeader('Content-Length', String(data.length));
      res.setHeader('Content-Security-Policy', CSP);
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      res.setHeader('Cache-Control', 'no-store');
      res.end(data);
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

async function scenario(browser, { id, pagePath, evalFn, arg }) {
  const context = await browser.newContext();
  const externalRequests = [];
  const localRequests = [];
  const consoleMessages = [];
  context.on('request', (req) => {
    const u = req.url();
    if (u.startsWith(BASE) || u.startsWith('blob:') || u.startsWith('data:')) {
      localRequests.push(u);
    } else {
      externalRequests.push({ url: u, resourceType: req.resourceType() });
    }
  });
  context.on('response', async (res) => {
    const u = res.url();
    if (!u.startsWith(BASE)) return;
    const len = Number(res.headers()['content-length'] || 0);
    const idx = localRequests.findIndex((x) => typeof x === 'string' ? x === u : false);
    // store size map separately below
  });
  const page = await context.newPage();
  const sizes = {};
  page.on('response', (res) => {
    const u = res.url();
    if (u.startsWith(BASE)) {
      const cl = Number(res.headers()['content-length'] || 0);
      sizes[new URL(u).pathname] = Math.max(sizes[new URL(u).pathname] || 0, cl);
    }
  });
  page.on('console', (msg) => {
    const t = msg.text();
    if (msg.type() === 'error' || /Content Security Policy|Refused to connect|odml|Logging failed/i.test(t)) {
      consoleMessages.push({ type: msg.type(), text: t.slice(0, 400) });
    }
  });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto(`${BASE}${pagePath}`, { waitUntil: 'networkidle', timeout: 60000 });
  let result;
  let error = null;
  try {
    result = await page.evaluate(evalFn, arg);
  } catch (e) {
    error = String(e && e.message ? e.message : e);
  }
  await page.waitForTimeout(500);
  const env = await page.evaluate(() => ({
    secureContext: globalThis.isSecureContext,
    crossOriginIsolated: globalThis.crossOriginIsolated,
    hasWebGPU: 'gpu' in navigator,
  }));
  await context.close();
  const uniqueLocal = Array.from(new Set(localRequests));
  const totalBytes = Object.values(sizes).reduce((a, b) => a + b, 0);
  return {
    id,
    pagePath,
    env,
    result,
    error,
    externalRequests,
    localRequestCount: localRequests.length,
    localPathsWithSizes: sizes,
    totalLocalResponseBytes: totalBytes,
    consoleMessages,
    pageErrors,
  };
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  try {
    const out = { createdAt: new Date().toISOString(), baseUrl: BASE, csp: CSP, scenarios: [] };
    out.scenarios.push(
      await scenario(browser, {
        id: 'csp_face_worker_cpu',
        pagePath: '/face.html',
        arg: {},
        evalFn: async () =>
          await window.faceProto.runImageMatrix({
            fixtures: [{ id: 'face_open_obama', variants: [{ name: 'baseline' }] }],
            mode: 'worker',
            delegate: 'CPU',
          }),
      }),
    );
    out.scenarios.push(
      await scenario(browser, {
        id: 'csp_efficientdet_int8_cpu',
        pagePath: '/phone.html',
        arg: {},
        evalFn: async () =>
          await window.phoneProto.runFixtures({
            engine: 'efficientdet',
            options: { delegate: 'CPU', modelPath: '/models/efficientdet_lite0_int8.tflite' },
            fixtureIds: ['phone_hand_blank'],
          }),
      }),
    );
    fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
    for (const s of out.scenarios) {
      console.log(
        s.id,
        'error=', s.error,
        'env=', JSON.stringify(s.env),
        'externalRequests=', JSON.stringify(s.externalRequests),
        'localBytes=', s.totalLocalResponseBytes,
        'console=', JSON.stringify(s.consoleMessages),
      );
      if (s.id === 'csp_face_worker_cpu') console.log('  face summary', JSON.stringify(s.result?.results?.[0]?.summary));
      if (s.id === 'csp_efficientdet_int8_cpu') console.log('  effdet detections', JSON.stringify(s.result?.results?.[0]?.detections?.slice(0, 2)));
    }
    console.log('WROTE', OUT);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
