# FocusMind AI — Object Detection Benchmark (Phase 2)

| Field | Value |
| --- | --- |
| Phase | 2 — Prototypes de faisabilité isolés |
| Report date | 2026-12-25 (evidence captured 2026-12-24 / 2026-12-25 UTC) |
| Status | Small smoke-corpus feasibility benchmark completed. **Not a production accuracy validation.** |
| Prototype location | `prototypes/phase2/phone.html`, `src/phone-page.js`, `src/phone-worker.js`, `public/workers/mediapipe-classic-worker.js` |
| Harnesses | `scripts/run_phone_accuracy.cjs`, `scripts/run_phone_benchmarks.cjs` |
| Raw evidence | `evidence/phase2/phone_accuracy_results.json`, `evidence/phase2/phone_benchmark_results.json`, `evidence/phase2/csp_network_audit.json` |
| Machine | Dell G15 5530 · Intel Core i5-13450HX (10C/16T) · ~24 GB RAM · Windows 11 Home 26300 · RTX 3050 Laptop + Intel UHD Graphics |
| Browsers | Microsoft Edge 159.0.4402.78 (headless) · Playwright Chromium 147.0.7727.15 (headless) |

> **Read this first.** The approved fixture set contains only **6 phone-positive** and **11 non-phone** images (17 total) sourced from CC0 / Public Domain Mark / Public Domain / CC-BY works. It is a smoke corpus for prototype wiring and early signal, **not** a representative benchmark of students' desks, webcam optics, occlusion, motion, or lighting. Precision/recall/F1 below must not be used as product accuracy claims or as final thresholds.

## 1. Candidates tested

| Candidate | Runtime path | Weights / model | License status |
| --- | --- | --- | --- |
| **A. EfficientDet-Lite0** | MediaPipe `ObjectDetector` inside classic Web Worker; CPU & GPU (WebGL2) delegates | `efficientdet_lite0_int8.tflite` (4,602,795 B) and `efficientdet_lite0_float16.tflite` (7,254,339 B); SHA-256 verified | Apache-2.0 (code + model card) |
| **B. YOLOS-tiny** | Transformers.js `object-detection` pipeline → ONNX Runtime Web inside ES-module Worker; WASM q8 & WebGPU fp16 | `Xenova/yolos-tiny` ONNX weights; fp16 13,341,636 B; q8/quantized 9,661,148 B | Apache-2.0 (code + base/ONNX weights) |

Model preprocessing/serving configuration:
- All models, WASM and fixtures were served from `127.0.0.1` only. Transformers.js was configured with `allowRemoteModels=false`, `allowLocalModels=true`, `localModelPath=/models/`, and `wasmPaths=/wasm/transformers/`. MediaPipe WASM was self-hosted under `/wasm/mediapipe/`.
- MediaPipe tasks attempted requests to `https://odml.pa.googleapis.com/v1/log` in unguarded runs (see §5). Test harnesses blocked them with Playwright `context.route(..., route.abort())`; the CSP audit build had no CSP interception route and observed zero non-local requests (see `PERFORMANCE_REPORT.md`).
- Detection was run with a very low display threshold (`threshold: 0.01` for Transformers.js; `scoreThreshold: 0.01`, `maxResults: 20` for MediaPipe) so that per-image maximum `cell phone` scores could be swept across thresholds offline.

## 2. Fixture corpus (smoke corpus)

Manifest: `prototypes/phase2/public/fixtures/manifest.json` (tracked). Images are downloaded locally under `public/fixtures/images/` (git-ignored). All images were visually inspected after download.

| Role | Count | Items (source/license) |
| --- | --- | --- |
| Phone positive (`expectedPhone: true`) | 6 | hand holding phone w/ lens (Flickr/Openverse CC0, Artem Beliaikin); woman holding phone at laptop (Flickr PDM, publicitypod); woman in purple shirt holding phone (Flickr PDM, publicitypod); hand holding blank-screen phone (Flickr CC0, personalgraphic.official); phone on wall abacus shelf near laptop (Flickr CC0, D Coetzee); hand holding phone outdoors (Openverse CC0, Burst) |
| Non-phone negatives | 11 | 6 face portraits (Obama PD, RBG PD, Hawking PD, Wellcome closed eyes CC BY 4.0, Caroline CC0, DSC CC BY 2.0) + coffee cup CC BY-SA 4.0 + open book CC BY 4.0 + paper calculator CC BY 2.0 + cat CC BY 4.0 + sleeping puppy PDM |

Data-quality notes:
- One Openverse “smartphone 354” result was visibly a sleeping puppy; it was reclassified as a negative.
- Positive labels are based on query relevance + visual inspection (binary “phone visible somewhere”); no bounding-box annotations were made. Some positives are far from a desk-webcam scenario (outdoor close-up, stock-photo blank screen). No phone-visible-in-mirror or phone-in-hand-under-desk negatives were included.
- **Approval / expansion still required:** owner approved the Phase 1 policy recommendation at Gate 1; this smoke corpus is insufficient for Gate 2/product accuracy. A larger, scenario-matched, license-approved corpus is still needed (`OQ-20`).

## 3. Accuracy results on the smoke corpus (6 positives / 11 negatives)

### 3.1 EfficientDet-Lite0

All three EfficientDet configurations ran on all 17 fixtures without error. `phoneMax` below is the highest `cell phone` score (0 if none returned).

| Fixture | Expected phone | int8 CPU score | fp16 CPU score | fp16 GPU score |
| --- | --- | --- | --- | --- |
| phone_hand_artem | ✅ | 0.027 | **0.540** | **0.529** |
| phone_burst_hold | ✅ | **0.770** | **0.598** | **0.643** |
| phone_laptop_woman | ✅ | **0.230** | **0.256** | **0.213** |
| phone_purple_shirt | ✅ | 0.000 | 0.000 | 0.000 |
| phone_hand_blank | ✅ | **0.547** | 0.083 | 0.074 |
| phone_desk_sodahall (small phone, far) | ✅ | 0.000 | 0.000 | 0.000 |
| highest negative score (Hawking portrait; others ≤0.066) | ❌ | 0.000 | 0.128 | 0.121 |

Threshold sweep (aggregate over 17 images):

| Model variant | Threshold @ best F1 | TP | FP | FN | TN | Precision | Recall | F1 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| EfficientDet-Lite0 int8 CPU | 0.10–0.20 | 3 | 0 | 3 | 11 | 1.00 | 0.50 | 0.667 |
| EfficientDet-Lite0 int8 CPU | 0.50 | 2 | 0 | 4 | 11 | 1.00 | 0.333 | 0.500 |
| EfficientDet-Lite0 fp16 CPU | 0.20 (0.10 gives 1 FP: Hawking 0.128) | 3 | 0 | 3 | 11 | 1.00 | 0.50 | 0.667 |
| EfficientDet-Lite0 fp16 GPU | 0.20 (0.10 gives 1 FP: Hawking 0.121) | 3 | 0 | 3 | 11 | 1.00 | 0.50 | 0.667 |

Observations:
- **Recall is low (3/6 = 50%)** on this smoke set. Misses: `phone_purple_shirt` (laptop dominates), `phone_desk_sodahall` (very small phone at distance), plus depending on dtype `phone_hand_artem` (int8 misses; fp16 finds) or `phone_hand_blank` (fp16 misses; int8 finds).
- **No false positives** on the 11 negatives at threshold ≥0.10–0.20; the only low-threshold false positive was `person` portrait Hawking at ~0.12 (fp16 variants only).
- Quantization changes behavior per image; int8 and fp16 are not interchangeable without validation.

### 3.2 YOLOS-tiny via Transformers.js / ONNX Runtime Web (WebGPU, fp16)

Accuracy was run on all 17 fixtures with Edge 159 headless + WebGPU fp16 because WASM q8 latency made full-set evaluation impractical (≈20 s/image; see §4). Init 856 ms; 17-fixture wall time **77.7 s** (~4.6 s/image average).

| Fixture | Expected phone | `phoneMax` (fp16 WebGPU) | Other top labels |
| --- | --- | --- | --- |
| phone_hand_artem | ✅ | 0.000 | person 0.989, remote 0.517 |
| phone_burst_hold | ✅ | **0.9999** | person, person |
| phone_laptop_woman | ✅ | **0.623** | person, laptop |
| phone_purple_shirt | ✅ | 0.000 | person, laptop, bottle |
| phone_hand_blank | ✅ | **0.959** | person |
| phone_desk_sodahall | ✅ | **0.862** | laptop, keyboard |
| any of the 11 negatives | ❌ | **0.000** (none returned a phone label) | various |

Threshold sweep: for thresholds **0.05–0.60**, YOLOS gave **TP 4, FP 0, FN 2, TN 11 → Precision 1.00, Recall 0.667, F1 0.80**.

Observations:
- On this tiny corpus YOLOS detected 4/6 positives (including the far/small desk phone and the blank-screen phone that EfficientDet missed), and missed the outdoor lens-attachment close-up and the purple-shirt small phone.
- No false positives at reported thresholds on this smoke set; this does not establish low false-positive behavior on realistic desk scenes.
- WASM q8 accuracy was not separately evaluated on the full set; latency behavior differs substantially from WebGPU and is reported below.

## 4. Latency / performance (confirmed by real measurements)

Full details and memory/heartbeat samples: `PERFORMANCE_REPORT.md` and `phone_benchmark_results.json`. Summary (same 1024×1024 fixture `phone_hand_blank`, warm-up excluded):

| Configuration | Browser | Init | Per-inference detectMs (steady) | Main-thread heartbeat max gap | Process working-set peak |
| --- | --- | --- | --- | --- | --- |
| MediaPipe EfficientDet-Lite0 **int8, CPU** | Edge 159 headless | 158.5 ms | **median 49.5 ms**; mean 50.7; min 46.6; max 61.6 (n=15) | 11.3 ms (0 gaps >50 ms) | 625.8 MB (baseline 432.4 MB) |
| MediaPipe EfficientDet-Lite0 **fp16, CPU** | Edge 159 headless | 177.1 ms | **median 69.8 ms**; mean 71.8; min 64.8; max 87.6 (n=15) | 11.4 ms | 664.6 MB (baseline 436.6 MB) |
| MediaPipe EfficientDet-Lite0 **fp16, GPU** | Edge 159 headless | 186.1 ms | **median 97.6 ms**; mean 94.7; min 79.7; max 112.1 (n=10) | 14.1 ms | 883.6 MB (baseline 434.6 MB) |
| YOLOS-tiny **WASM q8** (single-thread, `crossOriginIsolated=false`) | Chromium 147 headless | 714.5 ms | **mean 19,747 ms**; samples 19,122 / 20,373 ms (n=2) | 19.6 ms | 1,637.5 MB (baseline 219.5 MB) |
| YOLOS-tiny **WebGPU fp16** | Edge 159 headless (WebGPU adapter: Intel Gen-12LP) | 2,074.7 ms (accuracy run: 856 ms) | **mean 7,935 ms**; samples 7,896 / 7,973 ms (n=2) | 42.2 ms | **10,193.2 MB** observed (baseline 452.2 MB; private peak 9,977.5 MB) |

Notes:
- Process memory is measured externally at 500 ms cadence by summing working set/private bytes of browser processes spawned by our test (baseline existing browser processes excluded). Working set double-counts shared pages across processes; treat as an order-of-magnitude/relative indicator, not precise RSS. JS heap reported by `performance.memory` remains small (≈1.7–10.6 MB used), confirming memory lives outside JS heap (WASM/GPU/workers).
- YOLOS WASM ran single-threaded (`threads: 1`) because `crossOriginIsolated` was false in dev server; multi-threaded WASM was not tested. Even the faster WebGPU EP (~7.9 s/frame) is far too slow for live/concurrent phone monitoring.
- Worker heartbeat stayed responsive (max gap ≤42 ms across all worker runs), so main-thread responsiveness is not the bottleneck; raw model/preprocessing execution time is.

## 5. Privacy / network observations during benchmark

- **MediaPipe / EfficientDet:** every unguarded accuracy run attempted a POST to `https://odml.pa.googleapis.com/v1/log` (blocked by test route interception; console errors not shown because logger handles failure). Face tests recorded 5 attempts across 3+2 runs. This is usage logging from `@mediapipe/tasks-vision` 1.5.0, not image upload; no input image data was observed being sent in our logs. See `COMPUTER_VISION_FEASIBILITY.md` §1.3 and `OQ-31`.
- **YOLOS / Transformers.js:** all model/WASM requests stayed local; **zero external requests** observed in accuracy/benchmark runs with remote model loading disabled. (Local-only configuration must be retained: defaults are remote-enabled.)
- **CSP audit (production-like build, `connect-src 'self'`, COOP/COEP):** both MediaPipe Face and EfficientDet int8 scenarios completed successfully with **zero non-local requests** observed and `crossOriginIsolated=true`; see `evidence/phase2/csp_network_audit.json` and `PERFORMANCE_REPORT.md`.

## 6. Interpretation and recommendation

1. **YOLOS-tiny via Transformers.js/ONNX Runtime Web is rejected as the primary phone detector for this MVP target.** Despite slightly better recall on the smoke corpus (4/6 vs 3/6) and clean privacy, measured latency was **≈7.9 s/frame on WebGPU** and **≈19.7 s/frame on single-thread WASM** on the target machine, with a **~10.2 GB peak working-set observation** in the WebGPU benchmark. It cannot drive timely phone alerts on this environment. Possible future optimization (custom lightweight export/direct ORT, lower-resolution variant, different model) is research, not Phase 2 success.
2. **Recommended revised primary for Phase 3 (subject to owner approval, `OQ-18` revised): MediaPipe ObjectDetector + EfficientDet-Lite0 int8 on CPU delegate inside a classic Web Worker.** It is fast enough for multi-Hz sampling (median ~50 ms/frame on this machine), runs off the main thread, reuses the MediaPipe runtime already required for Face Landmarker, and is Apache-2.0. GPU delegate and fp16 variants were slower on this environment and had slightly different per-image behavior; keep CPU int8 as prototype default candidate.
3. **Phone-detection accuracy is promising but NOT validated.** 3/6 recall on a tiny, non-representative smoke corpus with misses on small/far/occluded/low-contrast phones is a serious limitation. Before any product threshold or claim:
   - acquire a larger, scenario-matched, license/consent-approved corpus (OQ-20) including negatives (tablets, remotes, calculators, phones-out-of-frame, mirrors) and varied webcam realism;
   - evaluate temporal accumulation (multi-frame persistence) which can recover weak per-frame scores while suppressing isolated false positives (BR-01);
   - avoid claiming “phone use”; UI wording stays “téléphone détecté”;
   - calibrate per-dtype behavior and settings; no thresholds from this report should be treated as product defaults.
4. **MediaPipe telemetry blocker:** any MediaPipe-based product path (face + EfficientDet) requires an owner-approved, enforced network block (CSP `connect-src 'self'` + network guard, ideally verified with automated network tests) before Phase 5. This is **critical** for the local-first product promise (`OQ-31`).
5. **Gate 2 status (object detection):** execution/worker/CPU-fallback feasibility for one candidate (EfficientDet-Lite0 int8 CPU) is demonstrated; latency is measured and documented. **Accuracy feasibility is only preliminary**; recommendation changed from Phase 1 and requires explicit owner approval. Do not treat Gate 2 as fully passed for production until revised candidate + telemetry handling + corpus expansion are approved.
