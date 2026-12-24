# FocusMind AI — Performance Report (Phase 2)

| Field | Value |
| --- | --- |
| Phase | 2 — Prototypes de faisabilité isolés |
| Report date | 2026-12-25 (evidence captured 2026-12-24 / 2026-12-25 UTC) |
| Status | Real measurements on the available test machine with isolated prototypes; not production app benchmarks |
| Raw evidence | `research/technical-discovery/evidence/phase2/{phone_benchmark_results,phone_accuracy_results,face_results,camera_results,csp_network_audit}.json` |
| Prototype root | `prototypes/phase2/` (Vite 8.4.6, isolated from production app; `dist/` built locally but git-ignored) |

> All timings below are actual measurements on this machine in headless browsers and static/scripted inputs. Headless browsers, hybrid GPU selection (Intel UHD vs RTX 3050), small fixture corpus and external process-memory sampling mean these numbers must be re-measured in Phase 5/9 on the agreed target browser/hardware matrix. No benchmark or test results in this report are invented or extrapolated beyond what is labeled as a derived estimate.

## 1. Test environment

| Component | Value |
| --- | --- |
| Machine | Dell G15 5530 |
| CPU | 13th Gen Intel Core i5-13450HX — 10 cores / 16 logical processors |
| RAM | 25,439,191,040 bytes (~24 GB) |
| GPUs | NVIDIA GeForce RTX 3050 6 GB Laptop GPU + Intel UHD Graphics (headless WebGPU adapter reported `intel` / `gen-12lp`; RTX was not selected in these runs) |
| OS | Windows 11 Home Single Language, build 26300 |
| Camera | Integrated Webcam (`0bda:5522`) |
| Browser A | Microsoft Edge **159.0.4402.78** (Playwright `channel: 'msedge'`, headless) |
| Browser B | Playwright Chromium **147.0.7727.15** (headless; Playwright used `chrome-headless-shell` for some runs) |
| Firefox / Safari | Not installed/available on this machine; **not tested** |
| Working dir | Repository root `C:\Users\choua\OneDrive\Desktop\Projects\FocusMind`, prototypes under `prototypes/phase2` |

Key browser capability observations:
- Secure context (`http://127.0.0.1`): true in all runs.
- `crossOriginIsolated`: **false** in Vite dev runs (no COOP/COEP headers) → ONNX Runtime WASM ran single-threaded (`threads: 1`). In the CSP audit static server with COOP/COEP headers, `crossOriginIsolated` was **true** and both MediaPipe scenarios functioned.
- WebGPU (`navigator.gpu` + adapter): **unavailable (adapter null)** in Playwright Chromium 147 default headless; **available** in Edge 159 headless (Intel Gen-12LP adapter) and in Chromium 147 when launched with `--enable-unsafe-webgpu --enable-features=Vulkan --use-angle=d3d11` (also Intel Gen-12LP). Chromium-with-flags WebGPU YOLOS run failed with an ORT error (`9950248`), so WebGPU YOLOS measurements use Edge 159.
- Headless GPU results (MediaPipe `delegate: "GPU"` via WebGL2/OffscreenCanvas) were **slower** than CPU for both Face Landmarker and EfficientDet on this machine/browser.

## 2. Prototype architecture facts that affect performance / delivery

1. **MediaPipe requires a classic Web Worker** in this prototype/library version. `@mediapipe/tasks-vision` 1.5.0 fails in an ES-module Worker with `ModuleFactory not set.` A classic Worker (`importScripts('/wasm/mediapipe/vision_bundle.js')`, then MediaPipe loads `vision_wasm_internal.js/wasm`) worked. Production Phase 3/4 must produce a classic worker artifact or equivalent; Vite's default module worker is not compatible as configured here.
2. **YOLOS/Transformers.js works in an ES-module Worker** and is self-hosted (local model + local ORT WASM). No external requests observed in YOLOS accuracy/benchmark runs.
3. **Local-only configuration was required to avoid default CDNs/Hub**: MediaPipe defaults to `gstatic.com` WASM; Transformers.js defaults `allowRemoteModels=true` and ORT wasm to jsDelivr. Our prototypes overrode all of these. The Vite dev server was also patched to return 404 (not index.html) for missing assets and to serve local `.mjs` WASM factories directly (Vite refuses public-dir JS imports otherwise — a real integration gotcha for Phase 4/5).
4. **CSP/network guard tested successfully on built prototype:** a static server for `dist/` with `Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'` plus COOP/COEP served the built app; Face Landmarker worker and EfficientDet int8 worker both succeeded with **zero non-local requests observed** (`csp_network_audit.json`). This matters because MediaPipe 1.5.0 otherwise attempts usage logs to `odml.pa.googleapis.com` (see §5).

## 3. Measured face/eye latency (MediaPipe Face Landmarker)

All values are inference time measured inside the worker/page around `detect()` / `detectForVideo()`; model init excluded; first call includes warm-up.

| Mode / run | Init | Steady inference | First call | Sample count |
| --- | --- | --- | --- | --- |
| Worker, CPU, still-image matrix (22 face + 3 negative variants) | 168.9 ms | median **16.4 ms**, mean 15.6 ms, p95 **21.6 ms**, max 22.9 ms (excluding first) | 99.6 ms | 24 steady |
| Main thread, CPU, 4-image subset | 168.9 ms | median 18.5 ms, mean 14.6 ms, max 19.8 ms | 98.1 ms | 3 steady |
| Worker, GPU (WebGL2/OffscreenCanvas), 4-image subset | 182.7 ms | median **78.4 ms**, max 79.3 ms | 1159.4 ms | 3 steady |
| Worker, CPU, VIDEO temporal 49-frame run (short closure) | 126.0 ms | median **14.3 ms**, mean 15.3 ms, p95 22.4 ms, max 43.3 ms | — | 49 frames |
| Worker, CPU, VIDEO temporal 57-frame run (sustained closure) | 138.5 ms | median **14.2 ms**, mean 15.1 ms, p95 18.3 ms, max 42.3 ms | — | 57 frames |

- Outputs from main-thread CPU and worker CPU matched on the subset (same landmark/eye metrics), confirming worker serialization did not alter results.
- Detection quality summary: 21/22 face variants detected; 0/3 false face detections on negatives; only the artificial `small_55pct` (face small in frame) was missed. See `COMPUTER_VISION_FEASIBILITY.md` for per-variant eye scores and limitations.

## 4. Measured phone-detection latency, responsiveness and memory

All benchmarks used fixture `phone_hand_blank` (1024×1024 JPEG) in the worker, with warm-up excluded from detect timing. Main-thread heartbeat = 10 ms `setInterval` gap while inference ran in the worker. Process memory was sampled externally every 500 ms from Node by summing `WorkingSet64` / `PrivateMemorySize64` of Chrome/Edge processes not present before launch (baseline-subtracted; working set double-counts shared pages and is indicative only). JS heap is `performance.memory` from the page.

| Config (browser) | Init | detectMs (n) | Heartbeat max gap | Process working set: baseline → peak → after | Private: baseline → peak → after | JS heap before → after init → after |
| --- | --- | --- | --- | --- | --- | --- |
| EfficientDet-Lite0 int8, CPU (Edge 159) | 158.5 ms | median **49.5 ms**, mean 50.7, min 46.6, max 61.6 (15) | **11.3 ms**, 0 gaps >50 ms | 432.4 → **625.8** → 503.5 MB | 218.4 → 385.3 → 274.3 MB | 1.68 → 1.69 → 2.02 MB |
| EfficientDet-Lite0 fp16, CPU (Edge 159) | 177.1 ms | median **69.8 ms**, mean 71.8, min 64.8, max 87.6 (15) | **11.4 ms**, 0 gaps >50 ms | 436.6 → **664.6** → 498.4 MB | 220.0 → 417.3 → 266.1 MB | 1.68 → 1.69 → 1.79 MB |
| EfficientDet-Lite0 fp16, GPU (Edge 159) | 186.1 ms | median **97.6 ms**, mean 94.7, min 79.7, max 112.1 (10) | **14.1 ms**, 0 gaps >50 ms | 434.6 → **883.6** → 882.4 MB | 221.0 → 642.0 → 639.3 MB | 1.68 → 1.69 → 1.76 MB |
| YOLOS-tiny q8, WASM single-thread (Chromium 147) | 714.5 ms | mean **19,747 ms**, samples 19,121.8 / 20,373.0 (2) | 19.6 ms, 0 gaps >50 ms | 219.5 → **1,637.5** → 250.4 MB | 98.1 → 1,522.8 → 117.9 MB | 10.6 → 10.6 → 10.6 MB (page) |
| YOLOS-tiny fp16, WebGPU (Edge 159, Intel Gen-12LP) | 2,074.7 ms (accuracy run: 856.1 ms) | mean **7,935 ms**, samples 7,896.1 / 7,973.4 (2) | 42.2 ms, 0 gaps >50 ms | 452.2 → **10,193.2** → 689.4 MB | 236.9 → 9,977.5 → 443.3 MB | 7.54 → 7.55 → 7.81 MB |

Interpretation:
- **MediaPipe EfficientDet-Lite0 int8 on CPU is the only tested configuration with near-interactive phone-detection latency** (≈20 inferences/s at median 49.5 ms in isolation on this machine). fp16 CPU is ~40% slower median; GPU delegate is slower still and retains higher process memory after the run.
- **YOLOS-tiny via Transformers.js/ONNX Runtime Web is not viable for near-real-time monitoring here:** ≈8 s/frame on WebGPU and ≈19.7 s/frame on single-thread WASM. The WebGPU run also produced an extreme working-set peak (~10.2 GB; ~10.0 GB private). Even allowing sampling uncertainty, this is far beyond acceptable for an alerting product. If YOLOS is ever revisited, a much lighter export/preprocessing path must be demonstrated first.
- **Worker offload keeps the main thread responsive:** heartbeat gaps stayed near the 10 ms timer period (max 11–42 ms; zero gaps >50 ms) even during 8–20 s inference calls, confirming inference is off the main thread.
- **Combined theoretical throughput:** summing measured medians for one serialized worker (face ~16 ms + EfficientDet int8 ~50 ms ≈ 66 ms per processed frame) suggests a theoretical upper bound near ~15 processed frames/s if both models ran sequentially on one worker and all overhead were zero. This is a **derived estimate**, not an end-to-end measurement; real capture, bitmap transfer, preprocessing, two-worker parallelism, GC and thermal behavior need measurement in Phase 5. It comfortably supports a 2–5 analyses/s prototype policy if needed, subject to Phase 5 validation.
- **No sustained/thermal test performed:** benchmarks lasted seconds (not 30+ minutes); memory/service stability over a full study session remains to be validated.

## 5. Privacy/network audit results

| Observation | Result | Evidence |
| --- | --- | --- |
| MediaPipe tasks-vision 1.5.0 outbound usage log | **Attempts POST to `https://odml.pa.googleapis.com/v1/log`** on task runs/close (face harness: 5 attempts across 5 runs; EfficientDet accuracy: 1 attempt per run). Blocked via Playwright route abort. No image payload was observed being sent; this is a library usage/performance logger. | face_results.json, phone_accuracy_results.json; library bundle inspection; MediaPipe GitHub issues #6407/#6291/#6306 |
| YOLOS via Transformers.js (local models/WASM configured) | **Zero external requests** observed; all asset requests local. | phone_accuracy_results.json, phone_benchmark_results.json |
| Production-like build + strict CSP (`connect-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'`, COOP/COEP) | Face worker CPU and EfficientDet int8 CPU both completed successfully; `crossOriginIsolated: true`; **zero non-local requests observed**. Confirms CSP/network guard is a workable mitigation, to be enforced and retested in Phase 4/5/9. | csp_network_audit.json |
| Camera fake-device lifecycle | Zero external requests. | camera_results.json |

**Required product control:** enforce self-hosted assets + strict CSP/network guard in production and add an automated network-audit test in Phase 4/5/9 before any MediaPipe task runs. Owner approval required (`OQ-31`). Under no circumstances should telemetry blocking rely solely on a test harness route interception.

## 6. Payload from production-like build (CSP audit)

Served `prototypes/phase2/dist` from clean cache; response `Content-Length` sums per scenario (includes HTML/JS/CSS prototype page + WASM + model + fixture image; dev-only Vite client excluded):

| Scenario | Total local response bytes | Largest assets observed |
| --- | --- | --- |
| Face worker CPU (one fixture) | **18,470,472 B ≈ 17.6 MiB** | MediaPipe `vision_wasm_internal.wasm` 13.15 MiB; `face_landmarker.task` 3.58 MiB; `vision_wasm_internal.js` 0.33 MiB; `vision_bundle.js` 0.16 MiB; built `face-*.js` 0.17 MiB; fixture 0.20 MiB |
| EfficientDet int8 CPU (one fixture) | **18,986,272 B ≈ 18.1 MiB** | `vision_wasm_internal.wasm` 13.15 MiB; `efficientdet_lite0_int8.tflite` 4.39 MiB (decimal 4.60 MB); `vision_wasm_internal.js` 0.33 MiB; `vision_bundle.js` 0.16 MiB |

- The Vite build also emitted a **26.86 MB** `ort-wasm-simd-threaded.asyncify.wasm` (gzip 6.76 MB) and a 547 KB `phone-worker` chunk because the prototype included the YOLOS/Transformers.js page. Those are **not loaded in the MediaPipe-only scenarios**; a production bundle using only MediaPipe should not ship them. Exact production payload budget (OQ-19) still needs owner approval; MediaPipe Face + EfficientDet path payload measured ~17–18 MiB including fixture, dominated by MediaPipe WASM (~13.15 MiB) and one selected model (3.6–4.4 MiB).

## 7. Limitations of this performance report

- Headless browsers and automated captures; no headed browser, Firefox, Safari, or real GPU/RTX selection verified.
- Single machine (Dell G15 5530, Windows 11); no mobile, low-end laptop, or multi-browser matrix; no thermal throttling or long-session stability run.
- YOLOS WebGPU samples n=2 after 1 warm-up; MediaPipe measurements n=10–15; small sample sizes. Process memory sampled externally at 500 ms (and itself adds small PowerShell overhead); shared pages may be double-counted. Treat memory values as relative indicators.
- Fixtures are static still images up to 1024×1024; no live video pipeline measurement (frame capture, bitmap transfer, backpressure, actual alerting delays) — Phase 5/6 scope.
- No IndexedDB persistence benchmark, no audio unlock/playback, no multi-tab test in Phase 2.

## 8. Gate 2 performance conclusions

- Face Landmarker on CPU in a classic worker meets near-real-time feasibility (median ~16 ms) with modest init (~0.17 s).
- EfficientDet-Lite0 int8 CPU (~50 ms median) is the only viable near-real-time phone candidate tested; YOLOS/tjs fails latency and memory feasibility on this environment.
- Main-thread responsiveness is preserved by worker offload.
- Mitigations for WebGPU unavailability/unpredictability and MediaPipe telemetry are clear (WASM/CPU baseline, classic worker, strict CSP/self-hosting), but **owner approval of the telemetry block (`OQ-31`), revised detector choice (`OQ-18`), payload budget (`OQ-19`) and expanded corpus (`OQ-20`) is required before Phase 3/product integration**.
