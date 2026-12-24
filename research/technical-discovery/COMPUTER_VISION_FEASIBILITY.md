# FocusMind AI — Computer Vision Feasibility (Face / Eye / Temporal) — Phase 2

| Field | Value |
| --- | --- |
| Phase | 2 — Prototypes de faisabilité isolés |
| Report date | 2026-12-25 (evidence captured 2026-12-24 / 2026-12-25 UTC) |
| Status | Isolated prototype completed on the available target machine; thresholds below are **experimental prototype values only** |
| Prototype location | `prototypes/phase2/face.html`, `src/face-page.js`, `src/face-metrics.js`, `src/temporal-detector.js`, `public/workers/mediapipe-classic-worker.js` |
| Automated harness | `prototypes/phase2/scripts/run_face_tests.cjs` |
| Raw evidence | `research/technical-discovery/evidence/phase2/face_results.json` |
| Models / versions | `@mediapipe/tasks-vision` 1.5.0 · `face_landmarker.task` (3,758,596 B, SHA-256 verified against Phase 1) |
| Test browser | Playwright Chromium 147.0.7727.15 (headless) · Windows 11 · Intel Core i5-13450HX · integrated webcam not used in this harness (static fixtures only) |
| Fixture sources | Public-domain / CC0 / CC-BY images from Wikimedia Commons; manifest in `prototypes/phase2/public/fixtures/manifest.json` |

> All numbers are real measurements from this run on this machine/browser. They are not general claims about MediaPipe accuracy or performance on other hardware. Vision prototypes used static images and scripted frame sequences; **no real blink video was recorded**, and no live-camera face testing was done in this sub-prototype.

## 1. Verified platform / implementation findings

### 1.1 MediaPipe Face Landmarker outputs (observed)
`FaceLandmarker` with `outputFaceBlendshapes: true` and `outputFacialTransformationMatrixes: true` produced:
- **478 landmarks** per detected face (`landmarkCount: 478`),
- **52 blendshape categories** including `eyeBlinkLeft` and `eyeBlinkRight` (`blendshapeCount: 52`),
- transformation matrix present (`matrixPresent: true`; matrix value serialization was not completed in this prototype and head orientation is deferred to later work).

### 1.2 Critical implementation finding — Worker format
- Attempting to initialize `@mediapipe/tasks-vision` 1.5.0 inside an **ES module Web Worker** fails with **`ModuleFactory not set.`**.
- Cause (confirmed by inspecting `vision_bundle.mjs` / `vision_wasm_internal.js`): MediaPipe's WASM loader loads the Emscripten factory with `importScripts()`. In a module worker that fallback attempts dynamic `import()` of a classic factory script, whose top-level `var ModuleFactory` is module-scoped and never becomes `self.ModuleFactory`.
- **Working approach:** a **classic Web Worker** (`new Worker('/workers/mediapipe-classic-worker.js')`, no `type: 'module'`) that calls `importScripts('/wasm/mediapipe/vision_bundle.js')` and uses `self.Vision`. MediaPipe's own loader then uses `importScripts()` for `vision_wasm_internal.js`, which attaches `ModuleFactory` correctly.
- This resolves the R-01 worker-feasibility risk for MediaPipe, with a hard architectural constraint: Phase 3/4 must ship a classic worker (or equivalent non-module bundle) for MediaPipe, not Vite's default module worker.

### 1.3 Privacy finding — MediaPipe usage logging (CRITICAL)
- `@mediapipe/tasks-vision` 1.5.0 contains an unconditional usage-metrics logger that POSTs protobuf data to **`https://odml.pa.googleapis.com/v1/log`** with an embedded API key. Code inspection of `vision_bundle.mjs` shows the logger constructed on task creation and flushed on close/60 s interval.
- In our harnesses **without network blocking**, MediaPipe attempted outbound requests on every run:
  - Face tests: **5 attempted requests** (3 image runs + 2 temporal runs) to `odml.pa.googleapis.com/v1/log`.
  - EfficientDet accuracy runs: **1 attempted request per run**.
- These were blocked with Playwright `context.route('https://odml.pa.googleapis.com/**', route.abort())`; the tasks still worked normally.
- External issue tracking (accessed 2026-12-24): `google-ai-edge/mediapipe` issues **#6407** (`https://github.com/google-ai-edge/mediapipe/issues/6407`, “tasks-vision (web): allow turning off usage logging to odml.pa.googleapis.com”), **#6291** (`https://github.com/google-ai-edge/mediapipe/issues/6291`), **#6306** (`https://github.com/google-ai-edge/mediapipe/issues/6306`; a maintainer reply in the search result states blocking the host is supported and tasks continue, only aggregated usage/performance metrics are collected and no opt-out is planned). These are issue-tracker reports, not an official privacy specification; treat the privacy notice/behavior for the pinned version as needing re-verification before release.
- **CSP mitigation tested:** the production-like Vite build served with `Content-Security-Policy: … connect-src 'self' …` (plus COOP/COEP) completed face landmarker + EfficientDet prototype scenarios with **zero non-local requests observed** and no functional failure (see `csp_network_audit.json` and `PERFORMANCE_REPORT.md`). The CSP header must also apply to the worker script response; `connect-src 'self'` blocks the telemetry fetch before it leaves the browser.
- **Owner decision required (`OQ-31`)** before any product integration of MediaPipe: approve CSP/network-guard blocking + documentation disclosure, or evaluate another runtime/patched build. Not integrated into a product in Phase 2.

## 2. Fixture matrix results — Face Landmarker (worker, CPU delegate)

Run `worker_cpu_full`: 25 fixture×variant cases, init **168.9 ms**; 25/25 completed without error. Of the **22 face-image variants**, **21 detected a face**; **0 of 3 non-face negatives** produced a face.

### 2.1 Detection robustness across variants (Obama open-eye portrait, unless noted)

| Fixture / variant | Face detected | eyeBlinkAvg | EAR avg | Note |
| --- | --- | --- | --- | --- |
| `face_open_obama` baseline | 1 (478 lm) | 0.287 | 0.212 | first inference includes warm-up (99.6 ms) |
| `face_open_obama` zoom_face (scale 1.45, dy −0.08) | 1 | 0.206 | 0.247 | steady 18.8 ms |
| `face_open_obama` small_55pct (scale 0.55) | **0** | — | — | **tiny face missed** (5.2 ms) — framing/range limit |
| `face_open_obama` shift_left (scale 0.8, dx −0.18) | 1 | 0.257 | 0.224 | detected |
| `face_open_obama` shift_right (scale 0.8, dx +0.18) | 1 | 0.276 | 0.227 | detected |
| `face_open_obama` rotate −15° | 1 | 0.241 | 0.220 | detected |
| `face_open_obama` rotate +15° | 1 | 0.236 | 0.223 | detected |
| `face_open_obama` rotate +30° | 1 | 0.243 | 0.236 | detected |
| `face_open_obama` dark brightness 0.45 | 1 | 0.279 | 0.215 | detected |
| `face_open_obama` bright brightness 1.4 | 1 | 0.301 | 0.202 | detected |
| `face_open_obama` blur 2px | 1 | 0.331 | 0.189 | detected |
| `face_glasses_rbg` baseline | 1 | 0.097 | 0.332 | clear glasses portrait |
| `face_glasses_rbg` zoom_face | 1 | 0.053 | 0.347 | detected |
| `face_glasses_rbg` dark 0.5 | 1 | 0.062 | 0.342 | detected |
| `face_glasses_rbg` rotate +15° | 1 | 0.100 | 0.331 | detected |
| `face_glasses_hawking` baseline (small NASA photo) | 1 | 0.110 | 0.300 | detected |
| `face_closed_wellcome` baseline (eyes closed, clear frontal) | 1 | **0.686** | **0.045** | strong closed-eye separation |
| `face_closed_wellcome` dark 0.6 | 1 | 0.682 | 0.045 | stable |
| `face_closed_wellcome` rotate −15° | 1 | 0.686 | 0.041 | stable |
| `face_closed_caroline` baseline (closed eyes, foliage/shadows) | 1 | **0.419** | 0.129 | detected face, but **below experimental closure threshold** |
| `face_closed_caroline` zoom_face | 1 | 0.374 | 0.204 | below threshold |
| `face_closed_dsc` baseline (two people, eyes closed/kissing) | 1 | **0.453** | 0.253 | one face detected; below threshold |
| `neg_coffee`, `neg_book`, `neg_cat` | 0 | — | — | no false face detections |

### 2.2 Latency and backend comparison

| Run | Init | Steady inference (excluding first) | Notes |
| --- | --- | --- | --- |
| Worker CPU full matrix (24 steady samples) | 168.9 ms | median **16.4 ms**, mean 15.6 ms, p95 21.6 ms, max 22.9 ms | first detection 99.6 ms (warm-up) |
| Main-thread CPU subset (3 steady samples) | 168.9 ms | median 18.5 ms, mean 14.6 ms, max 19.8 ms | outputs matched worker CPU (same landmark/blendshape values) |
| Worker GPU subset (3 steady samples) | 182.7 ms | median **78.4 ms**, max 79.3 ms; first inference **1159.4 ms** | GPU delegate (WebGL2 via OffscreenCanvas) worked but was ~4–5× slower than CPU in this headless environment |
| Temporal VIDEO worker CPU (49–57 frames each) | 126–139 ms | median **14.2–14.3 ms**, mean ~15 ms, p95 18–22 ms, max ~43 ms | includes per-frame Bitmap creation outside timer; inference only |

**Backend conclusion:** CPU delegate in the classic worker is the preferred default on this environment; GPU delegate is not beneficial in these tests (likely software/Intel GPU path in headless). This must be re-tested on real headed browsers/GPU hardware in Phase 5/9.

## 3. Eye-closure / blink temporal prototype

Implementation: `src/temporal-detector.js` — hysteresis + median smoothing over 3 samples, configurable closed/open thresholds, closure duration, release duration and face-absence gap reset. **Experimental config used only for this test:** `closedThreshold: 0.55`, `openThreshold: 0.40`, `closureDurationMs: 800`, `releaseDurationMs: 150`, `maxGapMs: 300`, `smoothingWindow: 3`. These are **not product defaults** and were chosen after observing the fixture scores above.

### 3.1 Synthetic signal tests (deterministic, algorithm-level)

| Test | Input pattern | Result | Pass |
| --- | --- | --- | --- |
| `normal_blink_200ms` | open 0.25 except closed 0.70 for 200 ms | `blink_short` only; **0** prolonged events; state returns open | ✅ |
| `sustained_closure_1500ms` | open 0.25, closed 0.70 for 1500 ms, open again | exactly **1** `eyes_closed_prolonged` at observed duration ≥800 ms; state returns open | ✅ |
| `isolated_noise_spike` | one 0.72 sample among 0.25 | no events | ✅ |
| `face_absent_gap_not_closure` | face absent 400 ms then closed 500 ms (<800 ms) | no prolonged event; short closure classified `blink_short`; absence resets closure state | ✅ |

### 3.2 VIDEO-mode fixture sequences (MediaPipe `detectForVideo`, worker CPU)

| Sequence | Frames | Faces detected | Events | Notes |
| --- | --- | --- | --- | --- |
| closed 100 ms (2 frames at 50 ms) | 49 | 47 | none | no prolonged closure; one transition frame had face lost when fixture identity changed |
| closed 1300 ms | 57 | 55 | **1 `eyes_closed_prolonged`** at t=1600 ms (closed since t=800 ms, observedDuration 800 ms) | returns to open by t=2400 ms; transition frame face loss (`state suspended`) did not break detection |

**Important caveat:** because no same-subject open/closed video recording exists in the approved fixture set, these sequences alternate between two different public-domain subjects (open-eye Obama → closed-eye Wellcome) on a 512×512 synthetic canvas. Face tracking drops for one frame on identity switch. These runs validate the **pipeline/timing logic**, not real blink physiology. Real blink/closure validation requires same-subject recorded video in Phase 2 extension or Phase 5/9, with consent and approved corpus.

## 4. Accuracy/interpretation limits observed

- **Strong separation only for clear closed-eye frontal image:** open-eye portraits gave eyeBlinkAvg ≈ 0.05–0.33 vs clear closed eyes ≈ 0.68; EAR dropped from ≈ 0.19–0.35 to ≈ 0.04. However **two real closed-eye photos failed the experimental closure threshold** (Caroline 0.42 / 0.37 with foliage/shadows, DSC 0.45 with two people/kissing), even though a face was found. Thresholds cannot be declared reliable from these fixtures.
- **Small face missed:** shrinking the face to 55% in-frame produced no detection; Phase 4/5 camera framing guidance and a minimum face-size check are needed.
- **Glasses:** two sources with glasses detected in all tested variants (RBG + Hawking) with no false closure; broader glasses/reflection testing is still required.
- **Lighting/blur/rotation:** modest synthetic brightness/blur/rotation within the tested range did not break detection; severe/real lighting conditions not tested.
- **No head orientation measurement yet:** matrix presence confirmed, but matrix extraction/serialization and yaw/pitch/roll derivation were not implemented in this prototype; treat head orientation as unvalidated (per `OQ-09` cautious optional status).
- **No per-user calibration:** thresholds are global experimental constants; no calibration procedure tested.
- **No live camera/face run:** fixtures only; live captured frames may differ (motion blur, auto-exposure).
- **No production score:** no Focus Score implemented; raw signals only.

## 5. Gate 2 assessment (face/eye/temporal)

- **Worker feasibility:** ✅ resolved with classic-worker constraint; steady face inference ~16 ms median on CPU; main thread remains responsive in worker mode (heartbeat gaps ~11 ms in adjacent phone tests; face worker is structured identically).
- **Landmark extraction & multi-condition behavior:** ✅ for the tested fixture matrix (21/22 face variants detected, 0/3 false faces).
- **Prolonged-closure temporal logic:** ✅ basic deterministic behavior verified (blink vs prolonged vs noise vs absence), with real same-subject blink video still needed for calibration.
- **Production eye-closure robustness:** ⚠️ not yet established — threshold tuning/calibration required; occluded/two-person closed-eye fixtures missed at current experimental threshold.
- **Critical privacy blocker:** ❗ MediaPipe 1.5.0 usage telemetry attempts to `odml.pa.googleapis.com`; must be blocked by CSP/network guard and approved by owner (`OQ-31`) before product integration.
- **Recommendation:** proceed with MediaPipe Face Landmarker + classic worker + CPU delegate + strict CSP/network blocking, subject to owner approval; schedule real-video blink/eye closure calibration and head-orientation decision before Phase 5/6 defaults.
