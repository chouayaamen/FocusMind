# Phase 2 — Isolated Feasibility Prototypes (`prototypes/phase2`)

> **Not the FocusMind AI production application.** This folder contains isolated browser
> prototypes used to test feasibility and collect the Phase 2 measurements documented in
> `research/technical-discovery/`. No production app shell, design system, persistence layer
> or product feature lives here. Production implementation is gated by Gate 2 approval and
> starts in Phase 4.

## What is here

| Path | Purpose |
| --- | --- |
| `index.html` | Prototype hub linking the pages below |
| `camera.html`, `src/camera-service.js`, `src/camera-page.js` | Explicit permission, preview, device list/selection, stop/release tracks, error mapping |
| `face.html`, `src/face-page.js`, `src/face-metrics.js`, `src/temporal-detector.js` | MediaPipe Face Landmarker on fixtures (worker/main, CPU/GPU), eye-metric extraction, experimental temporal closure detector |
| `phone.html`, `src/phone-page.js`, `src/phone-worker.js` | YOLOS-tiny via Transformers.js/ORT Web (module worker) and fixture runner/benchmark API |
| `public/workers/mediapipe-classic-worker.js` | Classic worker path for MediaPipe Face Landmarker & EfficientDet ObjectDetector (required: MediaPipe 1.5.0 fails in ES-module workers) |
| `bench.html`, `src/bench-page.js` | Worker vs main-thread heartbeat benchmark + WebGPU adapter probe |
| `scripts/prepare_assets.py` | Copies MediaPipe/Transformers WASM locally and downloads pinned models into `public/models` / `public/wasm` with hash verification |
| `scripts/fetch_fixtures.py` | Downloads the small license-documented fixture set to `public/fixtures/images` and writes `public/fixtures/manifest.json` |
| `scripts/run_camera_tests.cjs` | Camera lifecycle harness → `evidence/phase2/camera_results.json` |
| `scripts/run_face_tests.cjs` | Face/eye/temporal harness → `evidence/phase2/face_results.json` |
| `scripts/run_phone_accuracy.cjs` | Phone detection accuracy harness → `evidence/phase2/phone_accuracy_results.json` |
| `scripts/run_phone_benchmarks.cjs` | Phone latency/heartbeat/memory benchmark harness → `evidence/phase2/phone_benchmark_results.json` |
| `scripts/run_csp_audit.cjs` | Serves built `dist/` with strict CSP + COOP/COEP and audits requests → `evidence/phase2/csp_network_audit.json` |
| `scripts/summarize_*.py` | Read-only helpers to print summaries of evidence JSON |

## Reproduce

```powershell
cd prototypes/phase2
npm install --no-audit --no-fund
python scripts/prepare_assets.py
python scripts/fetch_fixtures.py
npm run dev   # serves http://127.0.0.1:4173
# In separate shells with Playwright available:
$env:NODE_PATH = "$env:APPDATA\npm\node_modules"
node scripts/run_camera_tests.cjs
node scripts/run_face_tests.cjs
node scripts/run_phone_accuracy.cjs
node scripts/run_phone_benchmarks.cjs
npm run build
node scripts/run_csp_audit.cjs
```

- Playwright is expected from the global npm root (the repo did not install Playwright into
  this prototype; `NODE_PATH` resolves it). Browser binaries available: Playwright Chromium 147
  and installed Microsoft Edge 159.
- `public/models`, `public/wasm`, `public/fixtures/images`, `node_modules`, `dist`, `.tmp` are
  git-ignored; model and fixture hashes/provenance are recorded in tracked manifests
  (`public/models/manifest.json`, `public/fixtures/manifest.json`).
- `public/models/manifest.json` records the downloaded artifact hashes and source URLs.

## Known prototype-only caveats

1. **MediaPipe telemetry is emitted by `@mediapipe/tasks-vision` 1.5.0** to
   `https://odml.pa.googleapis.com/v1/log` unless blocked. Harnesses intercept and abort it;
   `run_csp_audit.cjs` serves the built app under `connect-src 'self'` and observes no external
   requests. This is a Phase 2 finding requiring an owner decision (`OQ-31`), not a solved
   product configuration.
2. **MediaPipe needs a classic Worker** (see `public/workers/mediapipe-classic-worker.js`).
   ES-module worker import fails with `ModuleFactory not set.`.
3. **Fixture corpus is a smoke corpus only** (17 images: 6 phone positives / 11 negatives,
   CC0/PDM/PD/CC-BY; documented in `public/fixtures/manifest.json`). It is not sufficient for
   production accuracy claims (OQ-20).
4. **Temporal thresholds are experimental** (`src/temporal-detector.js`); no real blink video
   was used. VIDEO tests alternate between two public-domain subjects and are labeled as
   scripted fixture sequences.
5. **Vite dev workaround:** middleware in `vite.config.js` returns 404 for missing model assets
   (instead of index.html) and serves `/wasm/*` `.mjs` factories raw (Vite rejects public JS
   imports requested by ONNX Runtime). Production static hosting must provide equivalent
   behavior under strict CSP.
6. `npm install` reported two install scripts blocked by npm's allowScripts policy
   (`onnxruntime-node@1.30.0` postinstall, `protobufjs@7.6.6` postinstall). The browser
   prototypes function without them; native Node ONNX runtime binding is not used here.
   This must be reviewed before any production dependency adoption.
