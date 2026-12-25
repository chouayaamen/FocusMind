# FocusMind AI — Static Deployment Guide

| Field | Value |
| --- | --- |
| Version | 1.0.0 |
| Date | 2026-12-25 |
| Scope | Serving the production `dist/` build on a static HTTPS host (no backend required) |
| Status | No hosting target is configured (OQ-30 open); Vite preview was used for local strict-CSP validation only |

## 1. What to deploy

```bash
npm ci
npm run prepare-assets     # WASM copied + models downloaded and SHA-256 verified into public/
npm run build              # produces dist/ (HTML/JS/CSS, /workers, /wasm, /models)
```

Deploy the **contents of `dist/`** as static files. `dist/` is self-contained: no CDN, backend, environment variables, database server, or runtime external fetch is required. Do not deploy `node_modules/`, source files, `prototypes/` or local evaluation fixtures.

## 2. HTTPS / secure context

- The app uses `navigator.mediaDevices.getUserMedia`, which requires a **secure context**. Serve over **HTTPS** (a valid certificate) or use `http://localhost` / `http://127.0.0.1` for local use. Plain HTTP on a LAN/domain will disable the camera and show the secure-context error.
- Camera permission is requested only after an explicit click on “Démarrer la session”.

## 3. Required response headers (must be served on every response, including worker/WASM/model files)

These match `vite.config.ts` `STRICT_CSP` + security headers. Do **not** weaken them.

```http
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
Cross-Origin-Resource-Policy: same-origin
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
Permissions-Policy: camera=(self), microphone=(), geolocation=()
```

- `connect-src 'self'` + the app's runtime network guard block MediaPipe's vendor telemetry logger (`odml.pa.googleapis.com`) and any other external request. Do not add external CDNs/fonts/analytics.
- `'wasm-unsafe-eval'` is required for MediaPipe WASM compilation; `script-src` must not include `'unsafe-eval'` or `'unsafe-inline'` in production (inline styles are allowed for the design system; inline script isn't used).
- COOP/COEP `same-origin`/`require-corp` match the validated preview; CORP `same-origin` ensures same-origin subresources load under COEP.
- Headers must apply to `/workers/vision.worker.js`, `/wasm/mediapipe/*`, `/models/*` as well as HTML/JS/CSS.

## 4. MIME types and caching

- Serve `.wasm` as `application/wasm`, `.js`/`.mjs` as `text/javascript`, `.json` as `application/json`, `.html` as `text/html; charset=utf-8`, `.tflite`/`.task` as `application/octet-stream`.
- Cache hashed `/assets/*` aggressively; cache `/models/*`, `/wasm/mediapipe/*`, `/workers/vision.worker.js` with normal caching/ETag; serve `index.html` with no-cache or short cache so new versions load.
- `vision_wasm_internal.wasm` is ~13.15 MiB, models are ~3.58/4.39 MiB; ensure host upload/body limits and static caching allow them. Total `dist` is ~22.7 MB.

## 5. SPA routing fallback

Routes are client-side (`/session`, `/analytics`, `/history`, `/coach`, `/settings`). Configure a fallback rewrite of unknown non-file paths to `/index.html` (HTTP 200), while serving existing `/assets`, `/workers`, `/wasm`, `/models` files directly. Do not rewrite missing `/workers/*` or `/models/*` to HTML.

## 6. Example configurations (illustrative, adapt to your host)

### Nginx

```nginx
server {
  listen 443 ssl http2;
  server_name focusmind.example;
  root /var/www/focusmind/dist;
  index index.html;

  add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'" always;
  add_header Cross-Origin-Opener-Policy "same-origin" always;
  add_header Cross-Origin-Embedder-Policy "require-corp" always;
  add_header Cross-Origin-Resource-Policy "same-origin" always;
  add_header Referrer-Policy "no-referrer" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header Permissions-Policy "camera=(self), microphone=(), geolocation=()" always;

  types { application/wasm wasm; }

  location /assets/ { try_files $uri =404; }
  location /workers/ { try_files $uri =404; }
  location /wasm/ { try_files $uri =404; }
  location /models/ { try_files $uri =404; }
  location / { try_files $uri $uri/ /index.html; }
}
```

### Netlify (`_headers` + `_redirects` in the published `dist`)

```text
# _headers
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  Cross-Origin-Resource-Policy: same-origin
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Permissions-Policy: camera=(self), microphone=(), geolocation=()
# _redirects
/*  /index.html  200
```

(Ensure static files under `/workers`, `/wasm`, `/models` are served before the SPA fallback; adjust rules to exclude file paths if your host rewrites them.)

### Caddy

```caddy
focusmind.example {
  root * /var/www/focusmind/dist
  header {
    Content-Security-Policy "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'"
    Cross-Origin-Opener-Policy "same-origin"
    Cross-Origin-Embedder-Policy "require-corp"
    Cross-Origin-Resource-Policy "same-origin"
    Referrer-Policy "no-referrer"
    X-Content-Type-Options "nosniff"
    Permissions-Policy "camera=(self), microphone=(), geolocation=()"
  }
  try_files {path} /index.html
  file_server
}
```

## 7. Verification after deployment

1. Open the HTTPS URL; navigate to `/session`; start a session and confirm camera preview, local processing, and no network requests to external origins (DevTools Network).
2. Check response headers on `/`, `/workers/vision.worker.js`, a `/wasm/mediapipe/*` file and `/models/*` file: CSP/COOP/COEP/CORP must be present (especially on worker/WASM/model responses). `window.crossOriginIsolated` should be `true`.
3. Confirm `/settings` export downloads a JSON file and delete/delete-all works; reloading `/history` works (SPA fallback).
4. Confirm no 404s for `/workers/vision.worker.js`, `/wasm/mediapipe/*`, `/models/*` and correct MIME for `.wasm`.

## 8. Limits / notes

- No backend, server-side auth, cloud sync or telemetry; data is per browser origin/profile (IndexedDB). Users must export before clearing site data.
- Hosting target/offline/PWA support remains an owner decision (`OQ-30`); no service worker is included. If an offline/PWA install is desired later, cache/versioning and CSP/COEP implications must be reviewed.
- The app is a static SPA; if you add a CDN/analytics/font, you must update CSP/network guard and re-run privacy audits (`docs/qa/PRIVACY_AUDIT.md`).
- Project license (`OQ-04`) is undecided; third-party notices are in `docs/legal/THIRD_PARTY_NOTICES.md`.
