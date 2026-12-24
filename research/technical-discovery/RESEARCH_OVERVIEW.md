# FocusMind AI — Phase 1 Research Overview

| Field | Value |
| --- | --- |
| Phase | 1 — Recherche technique et vérification des licences |
| Research date / access date | 2026-12-24 (all web sources accessed this day unless stated otherwise) |
| Status | **Deliverables prepared — Gate 1 approval pending owner decisions.** No package installed, no model/weight/dataset downloaded, no application/prototype code written, no benchmarks run. |
| Companion deliverables | `TECHNOLOGY_EVALUATION.md`, `LICENSE_AUDIT.md`, `TECHNICAL_RISKS.md` |
| Inputs | PRD §§8, 13, 15; Roadmap Phase 1 & Gate 1; `OPEN_QUESTIONS.md`; `research/technical-discovery/PHASE1_RESEARCH_PLAN.md` |

> **Evidence discipline.** This document distinguishes **verified facts** (directly supported by a cited source or local observation), **official/vendor claims** (capability/accuracy/latency claims made by a project owner and not reproduced by us), **hypotheses** (to be tested in Phase 2), and **unknowns**. No benchmark result has been produced in Phase 1, and no version/license is assumed beyond what is recorded here for 2026-12-24.

---

## 1. Executive summary

1. **Platform feasibility is confirmed at documentation level.** A local-only browser app using `getUserMedia`, Web Workers, IndexedDB and WASM/WebGPU is consistent with current official documentation. Camera access and WebGPU require a **secure context** (HTTPS or localhost). Autoplay policies mean alert sounds require an explicit user action to unlock audio.
2. **Face Landmarker is a strong fit for the face/eye layer.** `@mediapipe/tasks-vision` (observed npm version **1.5.0**, Apache-2.0) provides the Face Landmarker task with **478 3D landmarks**, optional **52 blendshape scores** (documentation explicitly names `eyeBlinkRight` among examples) and optional **4×4 facial transformation matrices**. The official model bundle `face_landmarker.task` is **3.76 MB FP16** and its model card declares **Apache-2.0**. Deriving eye-closure and head-orientation indicators from these outputs remains a **Phase 2 hypothesis**, not a validated capability.
3. **Three phone-detection paths were evaluated.**
   - **Primary candidate:** **YOLOS-tiny ONNX** (`Xenova/yolos-tiny`, Apache-2.0, 6.49M-parameter base model, ONNX weights 7.0–26.2 MB observed) run through **Transformers.js** (Apache-2.0, backed by ONNX Runtime Web) or directly with ONNX Runtime Web. The model's `id2label` includes **`cell phone`** (id 77). This path keeps ONNX Runtime Web in the stack and has clear code + weight licenses. Runtime/accuracy on phone scenes is unproven and must be benchmarked in Phase 2.
   - **Second candidate / lower-dependency fallback:** **MediaPipe Object Detector with EfficientDet-Lite0** (Apache-2.0, 320×320 input, model files 4.6/7.25/13.84 MB, COCO label map includes `cell phone`). Official docs recommend EfficientDet-Lite0 for Web; RF-DETR Nano is explicitly **not yet supported on Web**. Using it would reuse the same `@mediapipe/tasks-vision` runtime as the face task and avoid an additional inference runtime, but Web Object Detector currently runs on legacy TFLite/WebGL2 per official docs, and browser/worker performance is unknown.
   - **Not recommended without owner decision:** **Ultralytics YOLO26 / YOLO11 / YOLOv8** (`AGPL-3.0` or Enterprise License per Ultralytics official documentation; license file is AGPL-3.0). Integration into a non-AGPL product would require open-sourcing the whole project under AGPL-3.0 or obtaining an Enterprise license.
4. **WebGPU must be treated as progressive enhancement.** W3C GPU for the Web implementation status (updated 2026-10-02) shows WebGPU shipping in Chrome/Edge 113+ on desktop Windows/macOS/ChromeOS, Firefox 141+ on Windows with macOS coverage only on recent versions, and Safari 26+; Linux/Intel Mac/Android coverage is still incomplete or behind flags. **WASM/CPU fallback is mandatory.**
5. **Privacy-critical defaults must be overridden for local-only operation.** Official docs confirm:
   - MediaPipe tasks **load WASM from MediaPipe's CDN by default** unless a local `WasmFileset` is supplied (`FilesetResolver.forVisionTasks("/wasm")`).
   - Transformers.js defaults to **`allowRemoteModels = true`** and in browsers **`allowLocalModels = false`**; self-hosting requires explicit configuration (`allowRemoteModels = false`, `allowLocalModels = true`, `localModelPath`).
   - ONNX Runtime Web defaults to loading WASM next to its bundle and allows overriding `ort.env.wasm.wasmPaths`, including CDN URLs. Self-hosted paths must be configured.
6. **Licensing:** All target frontend/UI/chart libraries and the recommended MediaPipe/ONNX/YOLOS paths use permissive licenses (MIT, ISC, Apache-2.0). The only identified license blockers are Ultralytics YOLO weights/code (AGPL-3.0) and an unlabeled license on the `Xenova/detr-resnet-50` conversion repo. See `LICENSE_AUDIT.md`.
7. **Gate 1 status:** Research deliverables are complete, but Gate 1 requires owner approval of the recommended stack and the open licensing/privacy/baseline decisions (`OQ-17`, `OQ-18`, `OQ-19`, `OQ-20`, plus project license `OQ-04`). No uncertain-license component has been integrated.

---

## 2. Source register (all URLs accessed 2026-12-24)

| ID | Source / title | Publisher | URL | Notable version/date on page |
| --- | --- | --- | --- | --- |
| S-01 | `MediaDevices: getUserMedia()` method | MDN (Mozilla) | https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia | Page last modified 2025-11-30 |
| S-02 | Secure contexts | MDN (Mozilla) | https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts | Page last modified 2026-09-14 |
| S-03 | Using Web Workers | MDN (Mozilla) | https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers | Page last modified 2026-08-27 |
| S-04 | IndexedDB API | MDN (Mozilla) | https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API | Page last modified 2025-04-03 |
| S-05 | Autoplay guide for media and Web Audio APIs | MDN (Mozilla) | https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay | Page last modified 2026-09-10 |
| S-06 | WebGPU API | MDN (Mozilla) | https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API | Marked "Limited availability" |
| S-07 | WebGPU Implementation Status | W3C GPU for the Web Working Group wiki | https://github.com/gpuweb/gpuweb/wiki/Implementation-Status | Wiki edited 2026-10-02 |
| S-08 | WebKit Features in Safari 26.0 | WebKit / Apple | https://webkit.org/blog/17333/webkit-features-in-safari-26-0/ | Published 2025-09-15 |
| S-09 | WebGPU is now supported in major browsers | web.dev (Google) | https://web.dev/blog/webgpu-supported-major-browsers | Published 2025-11-25 |
| S-10 | Face Landmarker — Web task guide | Google AI Edge / MediaPipe | https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker/web_js | Accessed 2026-12-24 |
| S-11 | MediaPipe Face Landmarker model card | LiteRT Community on Hugging Face | https://huggingface.co/litert-community/MediaPipe-FaceLandmarker | Model provenance pinned to GCS generation of 2023-05-03; declares Apache-2.0 |
| S-12 | Object Detector — Web task guide | Google AI Edge / MediaPipe | https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector/web_js | Accessed 2026-12-24 |
| S-13 | MediaPipe EfficientDet-Lite0 (Object Detector) model card | LiteRT Community on Hugging Face | https://huggingface.co/litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0 | Declares Apache-2.0; sizes and SHA-256 listed |
| S-14 | EfficientDet-Lite0 `labelmap.txt` | LiteRT Community on Hugging Face | https://huggingface.co/litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0/resolve/main/labelmap.txt | 90-line COCO labelmap; contains `cell phone` |
| S-15 | Setup Web (MediaPipe Tasks) | Google AI Edge / MediaPipe | https://developers.google.com/edge/mediapipe/solutions/setup_web.md.txt | Accessed 2026-12-24 |
| S-16 | MediaPipe repository LICENSE | google-ai-edge / MediaPipe | https://raw.githubusercontent.com/google-ai-edge/mediapipe/master/LICENSE | Apache License 2.0 |
| S-17 | ONNX Runtime repository LICENSE | Microsoft / ONNX Runtime | https://raw.githubusercontent.com/microsoft/onnxruntime/main/LICENSE | MIT License |
| S-18 | Using the WebGPU Execution Provider (ONNX Runtime Web) | ONNX Runtime | https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html | Accessed 2026-12-24 |
| S-19 | Deploying ONNX Runtime Web | ONNX Runtime | https://onnxruntime.ai/docs/tutorials/web/deploy.html | Accessed 2026-12-24 |
| S-20 | The `env` Flags and Session Options | ONNX Runtime | https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html | Accessed 2026-12-24 |
| S-21 | Performance Diagnosis (ONNX Runtime Web) | ONNX Runtime | https://onnxruntime.ai/docs/tutorials/web/performance-diagnosis.html | Accessed 2026-12-24 |
| S-22 | Transformers.js documentation (index) | Hugging Face | https://huggingface.co/docs/transformers.js/index | Accessed 2026-12-24 |
| S-23 | Transformers.js `env` API documentation | Hugging Face | https://huggingface.co/docs/transformers.js/api/env | Accessed 2026-12-24 |
| S-24 | Transformers.js repository LICENSE | Hugging Face | https://raw.githubusercontent.com/huggingface/transformers.js/main/LICENSE | Apache License 2.0 |
| S-25 | Transformers.js `pipelines` API (ObjectDetectionPipeline) | Hugging Face | https://huggingface.co/docs/transformers.js/api/pipelines | Accessed 2026-12-24 |
| S-26 | YOLOS-tiny model card (`hustvl/yolos-tiny`) | HUST Vision Lab on Hugging Face | https://huggingface.co/hustvl/yolos-tiny | Declares Apache-2.0; 6.49M params; AP 28.7 claim |
| S-27 | `Xenova/yolos-tiny` model card and Hugging Face API metadata | Xenova on Hugging Face | https://huggingface.co/Xenova/yolos-tiny · https://huggingface.co/api/models/Xenova/yolos-tiny?blobs=true | Declares Apache-2.0; last modified 2026-11-23; ONNX file sizes/hashes |
| S-28 | Ultralytics repository LICENSE | Ultralytics | https://raw.githubusercontent.com/ultralytics/ultralytics/main/LICENSE | GNU AGPL v3.0 |
| S-29 | Models Supported by Ultralytics (includes license FAQ) | Ultralytics | https://docs.ultralytics.com/models/ | YOLO26 release Jan 2026 per page; license FAQ for YOLO26/YOLO11/YOLOv8/YOLOv5u |
| S-30 | `Xenova/detr-resnet-50` model card and API metadata | Xenova on Hugging Face | https://huggingface.co/Xenova/detr-resnet-50 · https://huggingface.co/api/models/Xenova/detr-resnet-50?blobs=true | No license field observed; ONNX files 42.7–166.8 MB |
| S-31 | `facebook/detr-resnet-50` API metadata | Facebook on Hugging Face | https://huggingface.co/api/models/facebook/detr-resnet-50 | Base model declares Apache-2.0 |
| S-32 | npm registry package metadata (`/<pkg>/latest`) | npm registry | https://registry.npmjs.org/ (per-package endpoints) | Versions/licenses listed in `LICENSE_AUDIT.md`; observed 2026-12-24 |
| S-33 | React LICENSE | Meta | https://raw.githubusercontent.com/facebook/react/main/LICENSE | MIT |
| S-34 | TypeScript LICENSE | Microsoft | https://raw.githubusercontent.com/microsoft/TypeScript/main/LICENSE.txt | Apache-2.0 |
| S-35 | Vite LICENSE | Vite contributors / VoidZero | https://raw.githubusercontent.com/vitejs/vite/main/LICENSE | MIT |
| S-36 | Tailwind CSS LICENSE | Tailwind Labs | https://raw.githubusercontent.com/tailwindlabs/tailwindcss/main/LICENSE | MIT |
| S-37 | shadcn/ui LICENSE | shadcn | https://raw.githubusercontent.com/shadcn-ui/ui/main/LICENSE.md | MIT |
| S-38 | Lucide LICENSE | Lucide contributors | https://raw.githubusercontent.com/lucide-icons/lucide/main/LICENSE | ISC + MIT for icons derived from Feather |
| S-39 | Recharts LICENSE | Recharts | https://raw.githubusercontent.com/recharts/recharts/master/LICENSE | MIT |
| S-40 | COCO dataset — Terms of Use | COCO Consortium | https://cocodataset.org/#termsofuse | Page text is dynamic and was not fully retrievable in text extraction; review required before using dataset images |

No local package registry, lockfile or installation output exists yet; npm metadata was read over HTTPS without installing packages.

---

## 3. Verified facts (with sources)

### 3.1 Camera, secure context, permissions, autoplay

| ID | Verified fact | Source |
| --- | --- | --- |
| F-CAM-01 | `getUserMedia()` is available only in secure contexts; in an insecure context `navigator.mediaDevices` is `undefined` and access throws/fails. HTTPS and `http://localhost` / loopback are secure contexts. | S-01, S-02 |
| F-CAM-02 | `getUserMedia()` always requires user permission; the browser can reject with named errors including `NotAllowedError`, `NotFoundError`, `NotReadableError`, `OverconstrainedError`, `SecurityError`, `AbortError`, `InvalidStateError` and `TypeError`; a user may also ignore the prompt so the promise may never settle. | S-01 |
| F-CAM-03 | Browsers display their own camera-in-use and permission indicators in addition to any app UI. | S-01 |
| F-CAM-04 | `MediaStreamTrack.stop()` can release media resources when switching cameras; applications must handle denied/unavailable streams. | S-01 |
| F-AUD-01 | Audio playback (HTML media elements and Web Audio API) is generally blocked unless the user has interacted with the site or autoplay is otherwise permitted; `play()` returns a promise that can reject with `NotAllowedError`, and the guide recommends offering an explicit user control. | S-05 |
| F-WEB-01 | Web Workers run scripts on a separate thread without blocking the UI, cannot directly access the DOM, communicate by `postMessage` with structured cloning, can transfer objects (e.g., `ArrayBuffer`) and `terminate()` kills a worker immediately. Workers can use IndexedDB. | S-03, S-04 |
| F-WEB-02 | IndexedDB is an asynchronous, transactional, same-origin client-side object database usable in windows and workers; stored data uses structured clone; storage quota/eviction behavior is browser-dependent. | S-04 |

### 3.2 MediaPipe Tasks Vision (face + object detection)

| ID | Verified fact | Source |
| --- | --- | --- |
| F-MP-01 | The Web package is `@mediapipe/tasks-vision`; npm registry metadata observed version **1.5.0**, license **Apache-2.0**, `unpackedSize` 69,106,155 bytes (npm package metadata, not necessarily what a browser loads). | S-15, S-32 |
| F-MP-02 | MediaPipe Tasks Web supports modern browsers with WebAssembly (Chrome, Edge, Safari, Firefox; docs recommend a WebGPU-enabled browser for large models). | S-15 |
| F-MP-03 | By default, MediaPipe task factory methods **automatically load the version-matched WASM runtime from MediaPipe's CDN (`https://www.gstatic.com/mediapipe/`)**. Self-hosting requires copying the package's `wasm` directory, resolving it with `FilesetResolver.forVisionTasks(basePath)` and passing the resulting `WasmFileset` to task creation. | S-15 |
| F-MP-04 | `BaseOptions` supports `modelAssetPath`, `modelAssetBuffer`, `delegate: "CPU" | "GPU"` (GPU = WebGL/WebGPU per setup docs) and an experimental Cross-Origin Storage option requiring `modelAssetSha256`; the docs explain how to opt out of Cross-Origin Storage on the default CDN and how to self-host models. | S-15 |
| F-MP-05 | Face Landmarker takes still images or video frames and returns **478 3D facial landmarks** (normalized coordinates), optional **52 blendshape scores** (incl. `eyeBlinkRight` as named in docs) and optional **4×4 facial transformation matrices** when enabled. Face detection/presence/tracking confidence defaults are 0.5; `numFaces` default 1 applies temporal smoothing when set to 1. | S-10 |
| F-MP-06 | The Web Face Landmarker examples use synchronous `detectForVideo(video, timestamp)` with a `requestAnimationFrame` loop; Web options are `runningMode: "IMAGE" | "VIDEO"`. | S-10 |
| F-MP-07 | The Face Landmarker bundle (`face_landmarker.task`) is documented as **3.76 MB FP16** (SHA-256 `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`), combining BlazeFace short-range face detection, FaceMesh V2 landmarks (including 10 iris landmarks) and a 52-coefficient blendshape model. | S-11 |
| F-MP-08 | The Face Landmarker model card declares **Apache-2.0** and states that identity recognition/surveillance is explicitly out of scope and that landmarks/blendshapes do not provide facial recognition or store a unique face representation. It lists faces rotated >80° or <50% visible as outside intended use. | S-11 |
| F-MP-09 | MediaPipe Object Detector Web accepts still images/video/live camera frames and outputs bounding boxes, category labels and scores; configuration includes `runningMode`, `scoreThreshold`, `maxResults`, and category allow/denylists. | S-12 |
| F-MP-10 | Official Object Detector docs state **RF-DETR Nano is not yet supported on Web** because Web Object Detector currently runs on **legacy TFLite / WebGL2**, not LiteRT WebGPU. They recommend **EfficientDet-Lite0** as the lightweight default that also runs on Web. | S-12 |
| F-MP-11 | EfficientDet-Lite0 is trained on COCO (80 active classes) with 320×320 input. Model files: `int8` 4.60 MB, `float16` 7.25 MB, `float32` 13.84 MB. The official label map includes **`cell phone`**. | S-12, S-13, S-14 |
| F-MP-12 | EfficientDet-Lite0 model card declares **Apache-2.0** and states binaries are byte-identical to Google's `storage.googleapis.com/mediapipe-models` artifacts (GCS generation 2023-04-27). | S-13 |
| F-MP-13 | The MediaPipe repository license is **Apache License 2.0**. | S-16 |

### 3.3 ONNX Runtime Web and Transformers.js

| ID | Verified fact | Source |
| --- | --- | --- |
| F-ORT-01 | ONNX Runtime and ONNX Runtime Web are **MIT** licensed. Observed npm `onnxruntime-web` version **1.31.1** (license MIT; npm `unpackedSize` ≈150.6 MB across the package, not a runtime payload measurement). | S-17, S-32 |
| F-ORT-02 | ONNX Runtime Web supports WASM (default CPU EP), WebGPU, WebGL and WebNN execution providers; WebGPU is only accessible in secure contexts. | S-18, S-19, S-20 |
| F-ORT-03 | WASM multi-threading is enabled by default only when browser WASM threading is supported and `crossOriginIsolated` is true; `ort.env.wasm.numThreads` can cap/disable threads. | S-20, S-21 |
| F-ORT-04 | `ort.env.wasm.proxy = true` offloads heavy computation to a separate Web Worker, but per official docs the proxy worker **cannot work with the WebGPU EP** and **cannot work in a CSP-restricted environment** because it creates a worker via `Blob`. For WebGPU in a Web Worker, the docs say to import the library in the worker via `importScripts()`. | S-20 |
| F-ORT-05 | Deployment requires serving the correct version-matched WASM binaries; `ort.env.wasm.wasmPaths` can point to self-hosted files or a CDN; using mismatched JS/WASM builds fails. Since ONNX Runtime Web v1.19, WASM binaries and workers can be loaded in CSP-restricted environments if artifacts are served. | S-19 |
| F-ORT-06 | ONNX Runtime Web downloads models via app code; official docs list self-hosted models / optional IndexedDB caching, but do not describe automatic remote model download. Model and WASM files can be self-hosted. | S-19 |
| F-TJ-01 | Transformers.js uses ONNX Runtime to run models in the browser (WASM by default; WebGPU via `device: 'webgpu'`). It supports `object-detection` pipeline and documents `Xenova/detr-resnet-50` as an example (among others). | S-22, S-25 |
| F-TJ-02 | Transformers.js npm package observed version **4.3.2**, license **Apache-2.0**; its registry metadata lists `onnxruntime-web` dependency `1.31.0-dev.20260914-8d85527a0` (a dev-tagged build). | S-32 |
| F-TJ-03 | Transformers.js `env` defaults observed in docs: `allowRemoteModels = true`; in browsers `allowLocalModels = false`; `localModelPath` defaults to `/models/` URL path in browsers. Disabling remote downloads and using self-hosted files requires `env.allowRemoteModels = false`, `env.allowLocalModels = true`, `env.localModelPath = '/…'`. | S-23 |
| F-TJ-04 | The Transformers.js repository license is Apache License 2.0. | S-24 |

### 3.4 Object-detection candidate facts (YOLOS-tiny, YOLO, DETR)

| ID | Verified fact | Source |
| --- | --- | --- |
| F-YL-01 | `Xenova/yolos-tiny` (ONNX conversion of `hustvl/yolos-tiny`) is tagged `transformers.js`, `onnx`, `yolos`, `object-detection`, declares **Apache-2.0**, last modified 2026-11-23. | S-27 |
| F-YL-02 | Base model `hustvl/yolos-tiny` is **Apache-2.0**, has **6.49M parameters**, and its official model card states it was fine-tuned on COCO 2017 object detection. | S-26 |
| F-YL-03 | `Xenova/yolos-tiny` `config.json` `id2label` includes `"77": "cell phone"` and 100 detection queries (`num_detection_tokens: 100`); ONNX weight files observed: `model_q4f16.onnx` 7.03 MB, `model_q4.onnx` 7.81 MB, `model_uint8.onnx` 9.51 MB, `model_quantized.onnx` 9.66 MB, `model_fp16.onnx` 13.34 MB, `model.onnx` 26.23 MB (Hugging Face LFS metadata, including SHA-256). | S-27 |
| F-UL-01 | Ultralytics repository is licensed **GNU AGPL v3.0**. Its official models documentation FAQ states that **YOLOv5u, YOLOv8, YOLO11 and YOLO26** are available under **AGPL-3.0**, and that closed-source use requires an **Ultralytics Enterprise License** or open-sourcing the entire project under AGPL-3.0. | S-28, S-29 |
| F-UL-02 | Ultralytics docs list YOLO26 as released January 2026; models can be exported to ONNX etc., but that does not alter the license finding above. | S-29 |
| F-DT-01 | `Xenova/detr-resnet-50` model/API metadata shows **no license field**; base `facebook/detr-resnet-50` metadata declares Apache-2.0. Conversion ONNX weights are large (observed 42.68 MB `uint8` up to 166.79 MB `model.onnx`). | S-30, S-31 |

### 3.5 WebGPU and browser support facts

| ID | Verified fact | Source |
| --- | --- | --- |
| F-GPU-01 | WebGPU is available only in secure contexts; MDN labels it "Limited availability" (not Baseline). | S-06 |
| F-GPU-02 | W3C Implementation Status (edited 2026-10-02): Chromium supports WebGPU from Chrome/Edge 113 on Mac/Windows (x86/x64)/ChromeOS; Linux support from 144 only on Intel Gen12+ and NVIDIA/Wayland 147+; Windows ARM64 remains behind a flag. | S-07 |
| F-GPU-03 | Same W3C status: Firefox supports WebGPU on Windows from 141, on macOS 26+ Apple Silicon from 145 and all macOS versions from 147; Linux is Nightly-only and Android is behind a flag. | S-07 |
| F-GPU-04 | Same W3C status: Safari supports WebGPU from Safari 26 (macOS Tahoe 26+, iOS/iPadOS 26, visionOS 26). WebKit's release notes confirm Safari 26.0 ships WebGPU. | S-07, S-08 |
| F-GPU-05 | Web.dev (2025-11-25) reports Chrome, Edge, Firefox and Safari all support WebGPU, while listing the OS limitations above. | S-09 |

### 3.6 Frontend/UI/chart library facts

All observed package versions/licenses are recorded in `LICENSE_AUDIT.md` (sources S-32–S-39). Verified licenses: React MIT, TypeScript Apache-2.0, Vite MIT, Tailwind CSS MIT, shadcn/ui MIT, Lucide ISC (with Feather-derived icons under MIT), Recharts MIT.

---

## 4. Official / vendor claims (not our measurements)

| ID | Claim | Source | How to treat it |
| --- | --- | --- | --- |
| V-01 | MediaPipe docs report EfficientDet-Lite0 Pixel 6 end-to-end latency: float32 61.30 ms CPU / 27.83 ms GPU; float16 53.97 ms CPU / 27.97 ms GPU; int8 29.31 ms CPU; Lite2 and SSD MobileNetV2 values also listed. | S-12 | Official device-side claim on Pixel 6; **not** browser/WASM/desktop measurements and not phone-specific. Must be re-measured on target hardware in Phase 2. |
| V-02 | Face Landmarker model card says bundled model cards report BlazeFace retriever, FaceMesh V2, Blendshape V2 evaluations; model bundle pre-built. | S-11 | Vendor claims; we did not open the bundled PDF model cards in Phase 1. Not app-level accuracy. |
| V-03 | YOLOS-tiny base model card states AP (average precision) 28.7 on COCO 2017 validation. | S-26 | Vendor claim; not phone-specific, not browser latency, not independent validation. Phase 2 must measure phone detection on our own approved corpus. |
| V-04 | MediaPipe docs state Web Object Detector currently runs on legacy TFLite/WebGL2 and RF-DETR Nano is not yet supported on Web. | S-12 | Current platform constraint to re-check in Phase 2 with pinned version. |
| V-05 | ONNX Runtime docs say `env.wasm.proxy` offloads heavy computation to a Worker and improves UI responsiveness. | S-20, S-21 | Official behavior description; actual performance to be measured. |

---

## 5. Hypotheses to test in Phase 2 (not validated yet)

| ID | Hypothesis | Phase 2 test / deliverable |
| --- | --- | --- |
| H-01 | MediaPipe Face Landmarker (v1.5.0) can run reliably inside a Web Worker (or worker-compatible off-main-thread architecture) in our target browser matrix without blocking the UI. Official docs do not document a Worker pattern for it; community mentions `OffscreenCanvas`/ImageBitmap requirements. | Isolated prototype: create task in Worker with OffscreenCanvas/frames; measure UI responsiveness, failures per browser, cleanup. This is a **critical Gate 2 risk** (`R-01`). |
| H-02 | Eye-closure can be derived reliably enough from MediaPipe outputs (e.g., `eyeBlinkLeft`/`eyeBlinkRight` blendshapes and/or landmark aperture) to distinguish short blink from sustained closure using duration + temporal smoothing. | Phase 2 eye-closure prototype across positions, lighting, glasses, motion; document error modes; no thresholds fixed here. |
| H-03 | Head orientation can be derived from optional 4×4 facial transformation matrices enough for a cautious indicator; it will not be treated as distraction and may remain optional. | Phase 2 pose prototype + owner decision `OQ-09`. |
| H-04 | YOLOS-tiny via Transformers.js/ORT Web can detect a visible phone with useful recall/precision on a realistic desk/webcam corpus within acceptable latency on target hardware. | Phone benchmark prototype; measure precision/recall/F1/false positives/latency; compare with EfficientDet-Lite0. |
| H-05 | EfficientDet-Lite0 through MediaPipe ObjectDetector can detect a visible phone with useful accuracy and lower integration complexity than a second runtime. | Same benchmark corpus; compare accuracy, latency, memory, worker/GPU behavior, bundle payload. |
| H-06 | Quantized ONNX weights (`q8`/`q4`/`q4f16`) preserve acceptable phone detection accuracy on target hardware and are faster/smaller than FP32. | Phase 2 dtype/EP matrix; measure both accuracy and speed. |
| H-07 | WebGPU acceleration works usefully on Tier-1 browsers and WASM/CPU fallback remains acceptable where WebGPU is unavailable without breaking functionality. | Feature-detect WebGPU; run identical fixture through webgpu and wasm EPs; document performance delta. |
| H-08 | A single controlled worker design can run face and phone inference without blocking UI or starving the camera pipeline, with frame dropping/backpressure rather than queue growth. | Worker prototype with timestamps, frame dropping, memory/FPS measurement; later formalized in Phase 3 ADR. |
| H-09 | IndexedDB can persist sessions/events reliably across reload/browser restart for single-user data, including schema versioning and deletion. | Small persistence prototype or Phase 3 spike; no production code in Phase 1. |
| H-10 | Self-hosting MediaPipe WASM + models, ORT WASM + YOLOS weights, with remote loading disabled, produces zero third-party runtime requests and works offline after assets are served locally. | Network log audit in Phase 2 prototype; verify no CDN, no HF Hub calls, no uploads. |
| H-11 | Alert sounds can be reliably unlocked via explicit user click and played later from a worker/main-thread pipeline; if not, visual-only state is shown. | Prototype sound unlock across target browsers; audio blocked fallback. |
| H-12 | Hidden/background tabs throttle `rAF`/timers/workers; timestamps-based session accounting behaves predictably under documented semantics. | Background-tab test in Phase 2, feeding owner decision `OQ-06`. |

---

## 6. Phase 2 measurement protocol draft (plan only — no results yet)

### 6.1 Metrics

| Metric | Definition / instrumentation | Applies to |
| --- | --- | --- |
| Phone detection precision, recall, F1 | Per-frame (or per-sampled-window) metrics against ground-truth labels on an owner-approved corpus; report threshold, confidence setting, persistence rule, sample counts, per-condition breakdown, and false positives on negative scenes. | H-04, H-05, H-06 |
| Confirmed-event false positives per hour | After temporal persistence/cooldown logic; count confirmed phone/eye-closure alerts on scripted negative/positive sessions; report numerator/denominator. | H-02, H-04, H-05, MS-02 |
| Inference latency | Wall-clock time per inference/run (preprocess + execute + postprocess where measurable); report mean, median, p95 and max; include warm-up policy. | H-01, H-04, H-05, H-07 |
| Effective analysis frequency | Actual completed inferences per second/minute and dropped/skipped frame count under a defined scenario and sampling rule. | H-01, H-08 |
| Main-thread responsiveness | Long tasks / rAF cadence / input latency while monitoring is active; define pass/fail budget with owner. | H-01, H-07, H-08 |
| CPU & memory | Browser process CPU and memory for browser/worker under scripted scenario on the agreed reference machine; collect method must be documented. | H-04, H-05, H-07, H-08 |
| Asset payload | Actual bytes transferred/loaded for each model/WASM/JS asset from a clean cache (not npm unpackedSize). | H-10 |
| Persistence/restore | Save fixture data, reload/restart, verify exact equality of records; test migration and deletion. | H-09 |
| Camera recovery | Scripted denied/busy/unplugged/revoked/low-light cases; record recovery steps and time/outcome. | Phase 5 camera prototype |

### 6.2 Required test conditions (for camera/vision prototypes)

- Lighting: bright/even, dim, backlit, mixed.
- Position/distance: centered, off-center, near/far within typical laptop webcam framing; face partially out of frame.
- Appearance/occlusion: clear lenses, eyeglasses, hands/objects occluding face or eyes, movement.
- Phone conditions: visible in several orientations (screen on/off, portrait/landscape), near/far, held/resting on desk, partial occlusion, out of frame/hidden (expected not detected).
- Negative objects: tablet, notebook, calculator, mouse, TV, remote, glasses, book (to measure false positives).
- Browser/EP matrix: Tier-1 browser(s) with WebGPU and with WebGPU disabled; WASM single-thread and cross-origin-isolated multi-thread.
- Tab state: active tab and background/hidden tab.
- Corpus governance: dataset/recording license, consent, annotation protocol and storage location must be approved before any data is downloaded or recorded (`OQ-20`).

This protocol will populate `COMPUTER_VISION_FEASIBILITY.md`, `OBJECT_DETECTION_BENCHMARK.md`, `CAMERA_FEASIBILITY.md`, and `PERFORMANCE_REPORT.md` in Phase 2.

---

## 7. Question reconciliation and Gate 1 decisions requested

### 7.1 Questions informed (not decided) by Phase 1

| OQ | Phase 1 finding |
| --- | --- |
| `OQ-17` Target hardware/browser matrix | **Proposal:** mandatory WASM/CPU path; WebGPU progressive enhancement; propose Tier-1 = current desktop Chrome/Edge 113+ on Windows/macOS/ChromeOS, Tier-2 = Firefox 141+ (Windows) / 147+ (macOS), Safari 26+ on macOS 26. Owner must confirm exact reference machine (OS, CPU, RAM, GPU) and minimum browser versions before Phase 2 benchmarks. No browser versions are installed or tested yet. |
| `OQ-18` Object detection & license policy | YOLOS-tiny ONNX + Transformers.js/ORT Web (Apache-2.0 code and weights) is primary candidate; MediaPipe EfficientDet-Lite0 (Apache-2.0) is second candidate/fallback; Ultralytics YOLO is AGPL-3.0/Enterprise and excluded unless owner chooses AGPL-3.0 or Enterprise license. DETR-ResNet-50 conversion repo lacks a declared license and is not approved. |
| `OQ-19` Asset hosting/offline | Self-hosting is documented and feasible for MediaPipe (local `FilesetResolver.forVisionTasks(basePath)`) and ORT (`ort.env.wasm.wasmPaths`), and Transformers.js supports `allowRemoteModels=false`/`allowLocalModels=true`. Default CDN/HF remote behaviors must be disabled. Owner should approve "no third-party runtime requests" and a payload budget. |
| `OQ-20` Test corpus/data policy | Still open; COCO terms page text could not be fully retrieved via extraction; treat dataset images as requiring license/terms review. Prefer owner-approved licensed public corpus and/or consented recordings. No download/recording has occurred. |
| `OQ-21` Eye closure | MediaPipe offers both landmarks and 52 blendshapes; eyeBlink categories documented. Comparison/calibration stays Phase 2. No threshold chosen. |
| `OQ-22` Focus Score | Still open for Phase 3; no formula invented. |
| `OQ-25` Sampling/backpressure | Hypothesis H-08; depends on Phase 2 worker/performance results. |
| `OQ-26` Camera errors | Error type taxonomy identified from getUserMedia docs; product handling still needs Phase 5 decisions. |
| `OQ-27` Raw-frame/telemetry policy | Still open; official docs confirm MediaPipe/Transformers/ORT can be configured for local assets, but defaults can reach CDNs/HF Hub if not overridden. Recommend explicit zero-external-request policy and no telemetry. |
| `OQ-30` Hosting/offline | HTTPS/localhost secure context confirmed. COOP/COEP (`crossOriginIsolated`) is needed only for ORT WASM multi-threading; single-thread WASM is fallback. COOP/COEP header implications for static hosting remain a Phase 2/3 check. |

### 7.2 Gate 1 checklist status

| Gate 1 item | Status |
| --- | --- |
| Four deliverables (`RESEARCH_OVERVIEW.md`, `TECHNOLOGY_EVALUATION.md`, `LICENSE_AUDIT.md`, `TECHNICAL_RISKS.md`) | ✅ Written 2026-12-24 |
| Official sources cited with URLs and access dates | ✅ §2 |
| Facts / vendor claims / hypotheses / unknowns separated | ✅ §§3–5 |
| Recommended stack justified per PRD §8 layer | ✅ `TECHNOLOGY_EVALUATION.md` |
| Separate code/package/weights/assets/dataset license review | ✅ `LICENSE_AUDIT.md` |
| No uncertain-license component recommended for integration | ✅ AGPL YOLO and unlabeled DETR conversion excluded; candidates require owner approval/pinning |
| No package installed, no model/weight downloaded, no app code | ✅ |
| Owner approvals recorded | ⏳ **Pending:** `OQ-18` license/model selection, `OQ-17` target machine/browser matrix, `OQ-19` local-hosting/network policy, `OQ-20` test corpus policy, `OQ-04` project license; plus product questions needed before Phase 4+. |

---

## 8. What was not done (Phase 1 boundaries respected)

- No `npm install`, no package manager invocation to modify the project, no lockfile created.
- No model weights, WASM bundles, datasets or test videos downloaded.
- No application code, prototype, HTML page, script or configuration added.
- No performance, accuracy or user-test measurements performed; all numbers quoted are official/vendor claims and labeled as such.
- No Phase 2 work started; waiting for Gate 1 approval.
