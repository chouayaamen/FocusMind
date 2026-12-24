# FocusMind AI — Technology Evaluation & Recommended Stack

| Field | Value |
| --- | --- |
| Phase | 1 — Recherche technique et vérification des licences |
| Date | 2026-12-24 |
| Status | **Recommendation for Gate 1 owner approval.** Not an implementation contract; contracts are fixed in Phase 3 (`ADR/`, `ARCHITECTURE.md`). No package installed, no model downloaded, no code written. |
| Evidence | Source IDs `S-xx` and findings `F-xx` / `V-xx` / `H-xx` are defined in `RESEARCH_OVERVIEW.md` |

> All versions below are the latest versions observed in official registry/docs metadata on 2026-12-24. They are **not installed** and must be pinned in Phase 4 after re-checking licenses/versions. All cited latency/accuracy figures are **official/vendor claims**, not our benchmarks.

---

## 1. Recommendation at a glance

| PRD §8 layer | Recommended choice | Evidence / status | Open decision |
| --- | --- | --- | --- |
| Frontend | **React + TypeScript + Vite** (observed latest: React 19.3.1, TypeScript 7.1.2, Vite 8.4.6; MIT / Apache-2.0 / MIT) | Matches PRD target; permissive licenses; mainstream ecosystem | Pin exact versions + lockfile in Phase 4 |
| UI | **Tailwind CSS + shadcn/ui + Lucide** (Tailwind 4.3.5 MIT; shadcn/ui MIT; Lucide 1.96.0 ISC + MIT for Feather-derived icons) | Matches PRD target; permissive licenses with attribution obligations | Design direction / language (`OQ-03`, `OQ-29`) |
| Charts | **Recharts** (3.11.3 MIT) | Matches PRD target; permissive | — |
| Camera | **MediaDevices `getUserMedia` / `enumerateDevices` / `MediaStreamTrack.stop()`** | Secure-context + explicit permission required; documented error taxonomy; browser camera indicator exists | Error/recovery UX (`OQ-26`) |
| Face analysis | **`@mediapipe/tasks-vision` Face Landmarker** (package 1.5.0 Apache-2.0; `face_landmarker.task` 3.76 MB FP16 Apache-2.0 declared) | Delivers 478 landmarks, 52 blendshapes (incl. eyeBlink categories), optional 4×4 transformation matrices | **Critical:** Worker/off-main-thread feasibility must be proven in Phase 2 (`H-01`); eye/head indicators are Phase 2 hypotheses (`H-02`, `H-03`) |
| Object detection (phone) | **Primary candidate for Phase 2:** `Xenova/yolos-tiny` ONNX (Apache-2.0 base + conversion; 6.49M params; 7.0–26.2 MB weights) via **Transformers.js** (`@huggingface/transformers` 4.3.2 Apache-2.0) which runs on **ONNX Runtime Web**.<br>**Second candidate / fallback:** MediaPipe Object Detector + `efficientdet_lite0` (Apache-2.0; 4.6/7.25/13.84 MB; includes `cell phone` class). | Both candidates permissively licensed; both include COCO `cell phone`; neither has been benchmarked for phone detection on our corpus yet. YOLOS keeps ONNX Runtime Web in stack; EfficientDet reuses MediaPipe runtime. | Owner must approve license path and candidate(s) in `OQ-18`; Phase 2 benchmark decides final model |
| Inference | **ONNX Runtime Web** (`onnxruntime-web` 1.31.1 MIT) for primary candidate; WebGPU where available, **WASM CPU mandatory fallback** | Official docs confirm WASM default, WebGPU EP, proxy worker, cross-origin isolation for threads, self-hosted wasmPaths | Payload budget and local-hosting policy (`OQ-19`); no CDN at runtime |
| Isolation | **Web Workers**: dedicated inference worker(s) separate from UI/main thread; camera capture + UI on main thread; transferable frames / OffscreenCanvas-compatible design | Web Workers API documented; ONNX Runtime proxy worker documented; MediaPipe worker pattern **unverified** (`R-01`) | Worker split and backpressure contract in Phase 3; prove MediaPipe worker feasibility in Phase 2 |
| Persistence | **IndexedDB** via direct API or optional tiny wrapper (`idb` 8.0.4 ISC candidate — not required) | Same-origin, asynchronous, transactional; usable in workers; quota/eviction browser-dependent | Schema, migrations, retention/export (`OQ-11`, `OQ-28`) |
| AI Coach (later) | **Local deterministic rule engine** based on stored events/statistics; no external LLM in MVP | Matches PRD/Master rules; no network AI calls | Scope of conversational UI (`OQ-05`); external LLM deferred (`OQ-24`) |

**Bottom line for Gate 1:** The stack is fundamentally viable and permissively licensed except Ultralytics YOLO (AGPL-3.0/Enterprise), which is **excluded from integration** unless the owner explicitly chooses an AGPL-3.0 project or an Enterprise license. The main **unknowns are performance/worker feasibility and phone-detection accuracy**, which Gate 1 acknowledges as unproven and assigns to Phase 2 prototypes.

---

## 2. Object-detection candidate comparison

### 2.1 Comparison matrix

| Criterion | A. YOLOS-tiny ONNX via Transformers.js / ORT Web | B. MediaPipe ObjectDetector + EfficientDet-Lite0 | C. Ultralytics YOLO26 / YOLO11 / YOLOv8 exported to ONNX | D. DETR-ResNet-50 (Xenova ONNX) |
| --- | --- | --- | --- | --- |
| Runtime | ONNX Runtime Web (WASM or WebGPU EP) via Transformers.js object-detection pipeline, or direct ORT with custom pre/post-processing | Same `@mediapipe/tasks-vision` runtime as Face Landmarker; Web backend currently legacy TFLite/WebGL2 | ONNX Runtime Web or other runtime | Transformers.js / ORT Web |
| Code license | Transformers.js Apache-2.0; ORT MIT | MediaPipe Apache-2.0 (package metadata + repo LICENSE) | Ultralytics repo AGPL-3.0 (or Enterprise) | Transformers.js Apache-2.0; ORT MIT |
| Model/weights license | `Xenova/yolos-tiny` declares Apache-2.0; base `hustvl/yolos-tiny` declares Apache-2.0 | EfficientDet-Lite0 model card declares Apache-2.0; byte-identical to Google GCS artifacts | Ultralytics FAQ states YOLOv5u/YOLOv8/YOLO11/YOLO26 under AGPL-3.0 or Enterprise | `Xenova/detr-resnet-50` has **no license declared**; base `facebook/detr-resnet-50` declares Apache-2.0 |
| Phone class present? | Yes: config `id2label["77"] = "cell phone"` | Yes: `labelmap.txt` contains `cell phone` | Presumably COCO `cell phone` for COCO-pretrained checkpoints (not verified per checkpoint in Phase 1) | Likely COCO (not verified in Phase 1) |
| Model size (observed) | ONNX weights: q4f16 7.03 MB, q4 7.81 MB, uint8 9.51 MB, quantized 9.66 MB, fp16 13.34 MB, fp32 26.23 MB (HF LFS metadata) | int8 4.60 MB, float16 7.25 MB, float32 13.84 MB | Not measured; depends on checkpoint/export/quantization | 42.68 MB (uint8) up to 166.79 MB (fp32) |
| Input / architecture facts | 6.49M-param base model (ViT-style YOLOS fine-tuned on COCO 2017); 100 detection queries; preprocessing image size per config (800×1333) | 320×320 input; EfficientDet-Lite0 (EfficientNet-Lite0 + BiFPN) | CNN YOLO family; export/quantization options documented | DETR ResNet-50, larger; conversion license unclear |
| Official accuracy claim | Base model card states **AP 28.7** on COCO 2017 val (vendor claim; not phone-specific) | No AP figure on the fetched EfficientDet-Lite0 model card; COCO training stated | Ultralytics publishes benchmarks for YOLO models, but not evaluated here | Not evaluated here |
| Official performance claim | None for browser; must measure in Phase 2 | Pixel 6 end-to-end latency claims: float32 61.30 ms CPU / 27.83 ms GPU; float16 53.97 ms CPU / 27.97 ms GPU; int8 29.31 ms CPU (vendor claim, not browser, not phone-specific) | Not measured | Not measured |
| Browser/Worker support | Transformers.js docs state object-detection pipeline runs in browser via ONNX Runtime (WASM default, WebGPU optional); proxy worker supported for WASM (not WebGPU); WebGPU in worker requires importing library in worker. Phase 2 must verify with pinned version. | Web task docs provide rAF-video pattern; worker execution requires OffscreenCanvas/ImageBitmap handling; not explicitly documented by MediaPipe — **must prove in Phase 2** | ORT Web same runtime if exported to ONNX; export not yet performed | Same as A; model larger |
| Integration effort | Medium: pipeline handles image preprocessing/postprocessing; adds Transformers.js dependency; remote model loading must be disabled | Low–medium: same `tasks-vision` dependency as face; API similar; model file is a single `.tflite`; `scoreThreshold`, `maxResults`, category allowlist available | Medium–high: export ONNX outside app, pre/post-processing code, plus license blocker | Medium–high + large weights + license gap |
| License status | **Approved candidate (permissive); final pin/license-text archival pending** | **Approved candidate (permissive); final pin/hash pending** | **Excluded from integration unless owner decides AGPL-3.0 or Enterprise** | **Not approved** until conversion license clarified |
| Main risk | Unproven phone accuracy/latency; larger JS dependency surface (Transformers.js depends on dev-tagged ORT build) | Unproven phone accuracy/latency; Web backend uses legacy TFLite/WebGL2; Worker support unproven | Copyleft/network obligations or license cost | Size + license uncertainty |

### 2.2 Recommendation rationale

1. **Primary: YOLOS-tiny via Transformers.js + ONNX Runtime Web.** It keeps the PRD target `ONNX Runtime Web` in the stack, is clearly Apache-2.0 for both converted weights and original weights, includes the `cell phone` class, has several quantized ONNX variants, and Transformers.js provides a documented object-detection pipeline that handles tokenizer/image-processor and model-specific post-processing (reducing custom pre/post-processing risk). It uses ONNX Runtime Web underneath (official docs).
2. **Second candidate: MediaPipe EfficientDet-Lite0.** It is the lowest-runtime-count alternative because MediaPipe is already required for face landmarks. Its code and weights are Apache-2.0, its single-file model is 4.6–13.8 MB, and it includes `cell phone`. It must be benchmarked as a comparator because official docs show Web Object Detector currently runs on legacy TFLite/WebGL2 (not WebGPU/LiteRT) and worker compatibility is undocumented.
3. **Both candidates must be evaluated on the phone corpus in Phase 2** before final selection. Gate 1 approves a **shortlist + primary**, not a proven winner. If only one prototype is permitted in Phase 2, start with the primary and keep EfficientDet-Lite0 as the pre-approved fallback; benchmarking both is recommended because the cost of switching runtimes later is higher than testing both early.
4. **Do not integrate Ultralytics YOLO** under the current assumption of a proprietary/closed app. If the owner chooses AGPL-3.0 for FocusMind AI or holds an Enterprise license, YOLO26/YOLO11/YOLOv8 models could be reconsidered; this requires an explicit documented owner decision (`OQ-18`, `OQ-04`).

### 2.3 Important caveats and unknowns

- Neither model is trained specifically for "phone visible on a student's desk from a webcam"; COCO is general object detection. Performance on small, angled, partially visible, reflective or low-light phones is unknown and must be measured (R-03).
- The YOLOS-tiny vendor AP claim (28.7) is an overall COCO AP, not phone-class AP or recall. It must not be presented as expected phone accuracy.
- Transformers.js `4.3.2` npm metadata lists a dev-tagged `onnxruntime-web` dependency (`1.31.0-dev.20260914-8d85527a0`). This is a supply-chain/maintenance concern; Phase 2 must test the exact pinned release and inspect installed dependency versions and licenses. If Transformers.js proves problematic, direct `onnxruntime-web` (1.31.1) + YOLOS-tiny ONNX with in-house preprocessing/post-processing is the fallback (still Apache-2.0 weights + MIT runtime).
- YOLOS ONNX `config.json` shows `image_size: [800, 1333]`; browser-side resizing/preprocessing cost and inference time for this ViT are **unknown** and must be benchmarked. Effective analysis frequency (not raw ONNX latency) is what matters.
- MediaPipe ObjectDetector docs' Pixel 6 numbers are not browser benchmarks. EfficientDet-Lite0 320×320 is likely small/fast, but this is a hypothesis (H-05), not a measurement.

---

## 3. Face / eye / head-orientation evaluation

### 3.1 Verified Face Landmarker capabilities

- **Package:** `@mediapipe/tasks-vision` 1.5.0 (Apache-2.0), official `FaceLandmarker` task API.
- **Outputs:** 478 normalized 3D landmarks, optional 52 blendshape scores (including `eyeBlinkRight`; official docs mention eye clues), optional 4×4 facial transformation matrices. `numFaces: 1` applies temporal smoothing per docs.
- **Model bundle:** `face_landmarker.task`, 3.76 MB FP16, containing BlazeFace short-range detector + FaceMesh V2 + Blendshape MLP. Model card declares Apache-2.0.
- **Web modes:** `IMAGE` and `VIDEO` (synchronous `detect`/`detectForVideo`); official sample uses `requestAnimationFrame` and `video.currentTime` gating.
- **Limitations stated by model card:** identity recognition/surveillance out of scope; does not store a unique face representation; faces rotated >80° or <50% visible are outside intended use. This aligns with the product's no-identity/no-diagnosis rules.

### 3.2 How this maps to FocusMind indicators (hypotheses only)

| PRD indicator | Candidate signal (Phase 2 to test) | Cautions |
| --- | --- | --- |
| Face presence / absence | Detection result count / face presence confidence; absence detection from no result | Verify stability at frame edges and brief dropouts; absence must suspend face indicators, not count as distraction (`BR-04`) |
| Prolonged eye closure | (a) `eyeBlinkLeft` / `eyeBlinkRight` blendshape scores with calibrated thresholds; (b) landmark-based eye aperture ratio; (c) hybrid; combine with duration + temporal smoothing | Blink vs sustained closure requires duration logic (`BR-02`); glasses/lighting/pose false positives; no drowsiness diagnosis |
| Head orientation | Derive yaw/pitch/roll from optional 4×4 facial transformation matrix, or from landmark geometry | Optional/cautious indicator only (`BR-05`); default not an alert or distraction; owner decision `OQ-09`; coordinate conventions/mirrored input must be verified |
| Normal blink | Short closure below duration threshold should not trigger event | Thresholds experimental, configurable (`BR-07`); no defaults chosen in Phase 1 |

### 3.3 Worker feasibility (highest-priority technical risk)

- Official Web Face Landmarker examples run synchronously on the page with `HTMLVideoElement` and `requestAnimationFrame`; the docs do **not** explicitly document a Web Worker integration.
- MediaPipe's `BaseOptions` and task initialization support GPU/CPU delegates; whether GPU delegate works inside a Worker (WebGL2/OffscreenCanvas) across target browsers is a **Phase 2 spike** (H-01, R-01).
- Mandatory direction for Phase 2: prove a worker-compatible architecture that keeps heavy inference off the main thread (NFR-02). If MediaPipe cannot run reliably in a Worker on the target matrix, the team must stop and evaluate alternatives (e.g., main-thread MediaPipe at bounded cadence with measured responsiveness, or another permissively licensed face-landmark runtime) with owner approval — not silently accept UI blocking.

---

## 4. ONNX Runtime Web evaluation

- **License:** MIT (repository and npm package).
- **Execution providers:** WASM is the default CPU EP; WebGPU is available via `onnxruntime-web/webgpu` and `executionProviders: ['webgpu']`; WebGL/WebNN also exist. WebGPU requires a secure context.
- **Threading:** WASM multi-threading works only in `crossOriginIsolated` contexts (`COOP`/`COEP` headers) and supported browsers; `ort.env.wasm.numThreads` controls thread count. If headers cannot be set, WASM runs single-threaded.
- **Off-main-thread options:**
  - `ort.env.wasm.proxy = true` offloads WASM inference to a Worker — official docs say it improves UI responsiveness, but it **cannot be used with WebGPU EP** and **cannot work in CSP-restricted environments** because it creates a Worker via `Blob`.
  - For WebGPU in a Worker, docs say to load the library inside the Worker via `importScripts()`. Alternatively, put the entire inference pipeline in an app-managed dedicated Worker module.
- **Deployment:** must self-host version-matched WASM binaries; `ort.env.wasm.wasmPaths` can point to local URLs; mismatched JS/WASM builds fail. Since v1.19 artifacts/workers can load under CSP if served.
- **CSP/security direction:** Plan a strict CSP (self-only script/worker/WASM/model sources; `connect-src 'self'`), self-hosted assets, no CDN. If Transformers.js is used, verify its worker/WASM loading behavior under the chosen CSP in Phase 2. Note that `wasm.proxy` Blob-worker limitation may conflict with a strict CSP; app-managed Worker files avoid that issue and are preferred.
- **Performance:** WASM is preferred for tiny models; WebGPU for decent GPUs. Prefer uint8 quantized models on CPU per official performance guidance; float16 on CPU may be slow. No measurements on our hardware yet.

---

## 5. Browser and platform support proposal (owner approval: `OQ-17`)

### 5.1 Verified WebGPU availability (2026-12-24)

| Browser | Desktop platform support per W3C Implementation Status / WebKit release notes |
| --- | --- |
| Chrome / Edge | 113+ on macOS, Windows (x86/x64), ChromeOS; 144+ on Linux only Intel Gen12+; NVIDIA/Wayland 147+; Windows ARM64 behind flag |
| Firefox | 141+ Windows; 145+ macOS 26+ Apple Silicon; 147+ all macOS versions; Linux Nightly only; Android behind flag |
| Safari | 26+ on macOS Tahoe 26+, iOS/iPadOS 26, visionOS 26 |

MDN still marks WebGPU "Limited availability". Therefore:
- **Do not require WebGPU for MVP acceptance.**
- **WASM/CPU is the mandatory baseline** for every supported browser.
- **WebGPU is a progressive enhancement** selected by feature detection (`navigator.gpu` + successful adapter/device request) with explicit fallback and user-visible status if degraded.

### 5.2 Proposed support tiers (to be approved)

| Tier | Proposed scope | Expectation |
| --- | --- | --- |
| Tier 1 — fully supported & performance-tested | Current desktop Chrome and Edge on Windows 11 x64 on the owner-approved reference laptop/desktop; macOS Chrome/Edge if owner has such hardware | Full functional + performance acceptance; WebGPU and WASM tested |
| Tier 2 — functional support, best-effort performance | Current desktop Firefox (Windows/macOS), Safari 26+ on macOS 26 | Functional verification on reference/target hardware; WASM tested; WebGPU used if available; not performance-guaranteed until tested |
| Out of scope for initial version | Mobile browsers, legacy browsers, insecure HTTP origins, ARM64/Linux GPU quirks | Show clear unsupported/insecure-context message; no fake success |

**Owner must supply:** exact reference hardware (OS version, CPU, RAM, integrated/discrete GPU), browser versions to test, and whether macOS/Firefox/Safari are required for Gate 2 and Gate 9. No such baseline exists in the PRD yet.

### 5.3 Platform constraints and required handling

| Constraint | Verified fact | Product/architecture consequence |
| --- | --- | --- |
| Secure context | `getUserMedia` unavailable on insecure origins; WebGPU also secure-context only | Serve via HTTPS or `http://localhost`; detect `window.isSecureContext`; show clear message on HTTP. Do not rely on `file://` for production. |
| Camera permission | Explicit user permission always required; denial/absence/busy/insecure errors have named types; user may ignore dialog; browser has its own camera indicator | Design permission education + explicit "Enable camera" action; map `NotAllowedError`, `NotFoundError`, `NotReadableError`, `OverconstrainedError`, `SecurityError`, `AbortError` to clear states; timeout/indeterminate handling for ignored prompt; always show app's own monitoring-active state (`T-CAM-01..09`). |
| Camera enumeration/selection | Device enumeration exists; labels may be unavailable before permission; `MediaStreamTrack.stop()` frees device for switching | Request permission first or handle label-less devices; provide selector when multiple cameras; stop old tracks before switching; one active camera only. |
| Audio alerts | Autoplay generally requires prior user interaction; `play()` may reject `NotAllowedError` | Provide explicit "Enable sound" user gesture, unlock audio context/media element during click, persist preference, show visual-only status if playback blocked; test in target browsers. |
| Background tabs | Browser may throttle timers/workers/rAF in background; exact behavior varies | Phase 2 test; product must decide pause/continue behavior (`OQ-06`); compute session accounting from timestamps, not tick counts. |
| IndexedDB | Async, same-origin, usable in workers; quota/eviction browser-dependent | Handle open/transaction/quota errors, versioned migrations, export/delete, persistence durability expectations documented; single-writer/multi-tab strategy (`OQ-28`). |
| WebGPU fragmentation | Support varies by OS/GPU; Linux/Intel Mac gaps | Feature-detect; never block core monitoring on WebGPU; fallback WASM; allow user to see active backend (dev/settings). |
| CSP & workers | Web Workers are separate contexts; CSP headers should cover worker responses; `ort.env.wasm.proxy` uses Blob workers and fails under restrictive CSP | Prefer module workers served from same origin; define CSP in Phase 3/4; test WASM loading inline/worker under CSP; avoid eval/unsafe-inline; self-host all assets. |

---

## 6. Local-only packaging and privacy controls (per `OQ-19`)

### 6.1 Mandatory configuration changes from defaults

| Component | Default behavior (verified) | Required local-only configuration |
| --- | --- | --- |
| MediaPipe Tasks Vision | Auto-loads version-matched WASM from `https://www.gstatic.com/mediapipe/` when no `WasmFileset` is passed | Ship `@mediapipe/tasks-vision/wasm` files with the app; call `FilesetResolver.forVisionTasks('/assets/mediapipe/wasm')` and pass the returned `WasmFileset` to each task. Keep WASM version matched to JS package version. |
| MediaPipe models | Downloaded from `modelAssetPath` URL/buffer | Bundle `face_landmarker.task` and (if chosen) `efficientdet_lite0_*.tflite` locally under app origin; record SHA-256 from model cards and verify at build/packaging time (`modelAssetSha256` is only required for experimental Cross-Origin Storage; local hosting avoids that). |
| Transformers.js | `allowRemoteModels = true`, browser `allowLocalModels = false`, default `localModelPath = '/models/'` URL | Set `env.allowRemoteModels = false`, `env.allowLocalModels = true`, `env.localModelPath = '/assets/models/'` (path chosen in Phase 4) **before** creating pipeline; bundle the YOLOS-tiny model files and config/preprocessor/quantize files locally; verify no request to huggingface.co. |
| ONNX Runtime Web | Loads WASM from location relative to JS bundle unless `wasmPaths` overridden; docs show CDN examples | Bundle matching `ort-wasm-simd*.wasm`/`.mjs` files for the chosen imports (WASM and/or JSEP/WebGPU); serve from same origin; do not set CDN URL. If using Transformers.js, verify its WASM caching/loading stays self-origin. |
| Fonts/icons/sounds | Not yet selected | Use system fonts or audit an OFL font; Lucide icons bundled locally; alert sound either synthesized via Web Audio API (no asset license) or owner-approved asset with license record. |
| Network | No backend required | Enforce `connect-src 'self'` (plus any explicitly approved endpoints — none initially), no analytics/telemetry/CDN calls; test with network log/offline (T-PRIV-01). Optional external LLM path remains off and unimplemented. |

### 6.2 Deployment implications

- Static HTTPS hosting or localhost dev server; no backend runtime required.
- **COOP/COEP** headers (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp` typically) are required for `crossOriginIsolated` → WASM multi-threading. They can break cross-origin resources; since we self-host everything, this is compatible in principle, but must be validated with the chosen static host (Phase 2/3, `OQ-30`). If headers are unavailable, WASM runs single-threaded via documented `numThreads` behavior.
- Strict CSP with WASM may require `'wasm-unsafe-eval'` in `script-src` depending on browser; this must be tested in Phase 2/3. (No CSP header is configured in Phase 1; no code written.)
- MediaPipe package `unpackedSize` ≈69 MB and ONNX Runtime Web package `unpackedSize` ≈150.6 MB are **npm package totals**, not delivered payload. The actual browser payload (only required WASM variants + selected model files + JS) must be measured in Phase 2; an owner-approved payload budget is requested (`OQ-19`).

---

## 7. Proposed architecture (pre-Phase 3 working hypothesis, not final contracts)

```text
Main thread (UI)
  ├─ CameraService: getUserMedia/enumerateDevices, preview, active indicator, stop/release tracks, error states
  ├─ SessionManager: state machine idle→starting→active⇄paused→stopping→completed/error; timestamps; timer
  ├─ FocusEngine: consumes structured observations/events → temporal rules → confirmed/uncertain events + Focus Score inputs
  ├─ AlertManager: visual + sound, preferences, cooldown, repetition prevention, audio unlock
  ├─ PersistenceRepository: IndexedDB (sessions, events, metrics, settings), migrations, export/delete
  ├─ AnalyticsService/Charts: aggregates, timeline, trends
  ├─ StudyCoachService: deterministic local recommendations/reports
  └─ UI pages: Dashboard, Study Session, Analytics, Session History, AI Coach, Settings
           │ postMessage (structured observations only; no raw frames persisted)
           ▼
Dedicated Web Worker(s) — VisionWorker
  ├─ FaceAnalyzer: MediaPipe Face Landmarker (worker feasibility to be proven in Phase 2, H-01), landmark/blendshape/pose extraction
  ├─ ObjectDetector: YOLOS-tiny via Transformers.js/ORT Web (primary) or MediaPipe ObjectDetector (comparison)
  ├─ Frame pipeline: sample → transfer/OffscreenCanvas → infer → drop stale frames → post observations
  └─ Model lifecycle: load once, warm up, dispose/terminate cleanly
```

- **Frames never enter persistence, network, logs, coach, or reports.** Only derived observations (e.g., face present, eye-closure candidate, phone box/score, head pose indicator) and confirmed events are persisted. No raw video recording by default.
- Exact worker topology (one worker for both models vs separate workers), frame formats, sampling rates, backpressure, and error contracts are **Phase 3 decisions** after Phase 2 measurements.
- If MediaPipe Face Landmarker cannot run in a Worker reliably (H-01), stop and escalate (`R-01`) rather than silently violating NFR-02.

---

## 8. Rejected or deferred options

| Option | Decision | Reason |
| --- | --- | --- |
| Ultralytics YOLO26/YOLO11/YOLOv8 as default detector | **Excluded from integration** unless owner chooses AGPL-3.0 project or Enterprise License | AGPL-3.0/Enterprise license requirement per official Ultralytics FAQ/LICENSE |
| `Xenova/detr-resnet-50` | **Not approved** | Conversion repo lacks a license field; weights much larger than YOLOS-tiny/EfficientDet-Lite0 |
| MediaPipe RF-DETR Nano on Web | Not available on Web per official docs | Web Object Detector currently legacy TFLite/WebGL2; not supported yet |
| External LLM / cloud API | Deferred (P2), requires separate owner approval | Not needed for MVP; architecture/privacy/consent concerns (`OQ-24`) |
| Backend for inference or persistence | Not in initial version | PRD/Master: no mandatory backend, local-first |
| Loading models/WASM from CDNs | Rejected for production/privacy | Local-only requirement; breaks offline/zero-external-request goals; defaults must be overridden |
| Requiring WebGPU | Rejected | Platform coverage incomplete (Linux/Intel Mac/older browsers); WASM fallback mandatory |

---

## 9. Gate 1 decisions requested from the owner

1. **`OQ-18` Object detector & license policy:** Approve YOLOS-tiny ONNX (Apache-2.0) via Transformers.js/ORT Web as primary Phase 2 candidate and MediaPipe EfficientDet-Lite0 (Apache-2.0) as second candidate/fallback. Confirm that AGPL-3.0 YOLO models are excluded for the current project licensing plan (or state that the project will be AGPL-3.0 / has an Enterprise license). Confirm approval to archive license texts/model hashes before bundling.
2. **`OQ-17` Reference baseline:** Provide the target machine(s) and minimum browser versions; approve or amend the proposed Tier 1/Tier 2 matrix. Confirm WebGPU is progressive enhancement and WASM CPU is acceptable baseline.
3. **`OQ-19` Local hosting/network policy & payload budget:** Approve self-hosting all WASM/model assets, zero third-party runtime requests, disabling remote downloads, and a payload budget (or defer budget to Phase 2 measurements).
4. **`OQ-20` Test corpus policy:** Approve sourcing licensed public data and/or consented self-recorded clips for Phase 2 phone/eye/face tests; specify data location/deletion rules and labeling protocol. No dataset will be downloaded before this decision.
5. **`OQ-04` Project license:** Needed before distribution and to confirm the permissive-only policy; not blocking Phase 2 prototypes but blocking final packaging.
6. **Phase 2 approval:** Only after Gate 1 acceptance should Phase 2 prototypes begin (camera, MediaPipe worker spike, eye temporal prototype, phone benchmark for candidates, ORT WASM/WebGPU comparison).
