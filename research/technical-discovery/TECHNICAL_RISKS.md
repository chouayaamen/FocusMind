# FocusMind AI — Technical Risks Register (Phase 1)

| Field | Value |
| --- | --- |
| Phase | 1 — Recherche technique et vérification des licences |
| Date | 2026-12-24 |
| Status | **Gate 1 input.** Risks below are identified from official documentation and Phase 0/1 analysis; none has been tested in our app yet. |
| Scoring | Likelihood / Impact: Low–Medium–High. These are engineering assessments, not measured probabilities. |
| Source/finding refs | `S-xx`, `F-xx`, `V-xx`, `H-xx` in `RESEARCH_OVERVIEW.md`; OQs in `OPEN_QUESTIONS.md` |

## 1. Risk overview (top risks first)

| ID | Risk | Category | Likelihood | Impact | Phase to validate | Related |
| --- | --- | --- | --- | --- | --- | --- |
| R-01 | **MediaPipe Face Landmarker cannot run reliably off the main thread in a Web Worker** on the target browsers (official Web docs show rAF/main-thread usage; GPU delegate may require OffscreenCanvas/WebGL2). | Performance / architecture | Medium | **High** | Phase 2 spike | H-01, NFR-02, OQ-25 |
| R-02 | **Phone detection accuracy on real webcam scenes is insufficient** (phone small/angled/occluded; COCO models are general-purpose; false positives on tablets/remotes/other objects). | Product / ML accuracy | Medium–High | **High** | Phase 2 benchmark | H-04, H-05, H-06, AC-05, OQ-20 |
| R-03 | **Eye-closure detection unreliable** with glasses, lighting, head pose, motion, partial face occlusion; blink vs sustained closure threshold unclear; blendshape/landmark signal not yet tested. | Product / ML accuracy | Medium | High | Phase 2 prototype, Phase 6 | H-02, AC-04, BR-02, OQ-21 |
| R-04 | **No browser performance/payload data yet**: model load time, WASM memory, CPU, inference latency, effective FPS on modest/office hardware are unknown; npm unpacked sizes are large. | Performance | Medium | High | Phase 2 benchmark | H-04..H-08, OQ-16, OQ-17, OQ-25 |
| R-05 | **WebGPU unavailable/inconsistent** across OS/platform (Linux/Intel Mac gaps, Firefox/Safari version constraints); WebGPU-specific code paths may break or degrade. | Compatibility | High | Medium | Phase 2/9 | F-GPU-01..05, NFR-06, OQ-17 |
| R-06 | **Accidental network leakage / remote asset defaults**: MediaPipe defaults to CDN WASM, Transformers.js defaults `allowRemoteModels=true`/browser local models off, ORT `wasmPaths` can point to CDN. Misconfiguration could make external requests (not frames, but violates local-first/offline intent). | Privacy / compliance | Medium | High | Phase 2/5/9 network audit | F-MP-03, F-TJ-03, OQ-19, OQ-27, T-PRIV-01 |
| R-07 | **Licensing breach**: Ultralytics YOLO is AGPL-3.0/Enterprise; conversion repo `Xenova/detr-resnet-50` has no declared license; transitive deps/weights must be tracked. | Legal / licensing | Medium | High | Gate 1, Phase 4, Phase 10 | F-UL-01, F-DT-01, OQ-18, OQ-04 |
| R-08 | **Transformers.js dependency uses a dev-tagged ONNX Runtime Web build** (`1.31.0-dev...` in registry metadata), increasing supply-chain/stability risk; package versions move quickly. | Supply chain / stability | Medium | Medium–High | Phase 2/4 | F-TJ-02, OQ-18 |
| R-09 | **Background-tab throttling** suspends/delays rAF, timers, workers; session timing and monitoring may misbehave or look stalled; product semantics undefined. | Runtime behavior / product | High | Medium | Phase 2, Phase 6–7 | F-CAM/AUD/Web, H-12, OQ-06, OQ-07 |
| R-10 | **Audio alerts blocked by autoplay policy** or unlocked only after user gesture; alerts may be silent unexpectedly. | UX / browser policy | Medium | Medium | Phase 2/6 | F-AUD-01, T-ALERT-03, OQ-08, OQ-23 |
| R-11 | **CSP / cross-origin isolation friction**: threaded WASM needs COOP/COEP; `ort.env.wasm.proxy` uses Blob workers (blocked under strict CSP and incompatible with WebGPU); MediaPipe/Transformers/ORT asset loading may need CSP allowances. | Security / deployment | Medium | Medium | Phase 2/3/4 | F-ORT-03..05, S-15, OQ-30 |
| R-12 | **IndexedDB durability/quota/eviction/multi-tab/migration** issues: data loss, corruption, version upgrades, quota errors; user may expect history persistence beyond browser storage behavior. | Data integrity | Medium | Medium–High | Phase 3/7/9 | F-WEB-02, T-PERSIST, OQ-11, OQ-28 |
| R-13 | **Camera permission/device errors and lifecycle edge cases**: denied, ignored prompt, absent camera, busy camera, unplugged, revoked permission, camera selection, low light. | Camera / UX reliability | High | Medium | Phase 2/5/9 | F-CAM-01..04, T-CAM, OQ-26 |
| R-14 | **Head-orientation indicator unreliable/ambiguous**: deriving pose from optional 4×4 matrices or landmarks, mirrored input conventions, face angles; risk of overstating distraction. | ML / product wording | Medium | Medium | Phase 2/6 | H-03, BR-05, OQ-09 |
| R-15 | **Test corpus gap**: no dataset/recordings; public dataset licensing and consent unclear; without a documented corpus we cannot validly measure precision/recall/F1 or false alerts. | Validation / compliance | High | High | Before Phase 2 data work | OQ-20, MS-01, AC-05 |
| R-16 | **Overstating claims** (vendor benchmarks as our results; attention/sleep/phone-use claims) violates PRD/master rules. | Product / trust | Medium | High | All phases; Phase 9 audit | Master rules 12–14, V-01..05, T-UI-06 |
| R-17 | **Scope creep** toward optional LLM/backend/auth/cloud due to coach features or convenience. | Scope / architecture / privacy | Low–Medium | High | All gates | OQ-05, OQ-24, TEC-10 |
| R-18 | **Maintainability of dual runtimes / custom glue** (MediaPipe + Transformers.js/ORT + custom YOLOS pre/post-processing) causing bundle bloat or upgrade fragility. | Architecture / maintenance | Medium | Medium | Phase 3/4/5 | H-05, H-08 |

---

## 2. Risk details and mitigations

### R-01 — MediaPipe worker compatibility (critical path)
- **Why:** NFR-02 requires heavy inference not to block the UI. Official MediaPipe Web documentation shows synchronous main-thread `detectForVideo` with `requestAnimationFrame`; Worker usage with `OffscreenCanvas`/`ImageBitmap` is not documented in the pages consulted. GPU delegate support inside a Worker may depend on browser OffscreenCanvas/WebGL2 behavior.
- **Mitigation / Phase 2 test:** Build an isolated worker spike using the pinned `@mediapipe/tasks-vision` 1.5.0 and `face_landmarker.task`; measure UI responsiveness, latency, dropped frames, worker startup/teardown and failures across the Tier-1 browser matrix. Check both CPU and GPU delegate in Worker and main-thread fallback.
- **Exit rule:** If MediaPipe cannot meet the off-main-thread requirement, **stop and escalate** with a documented decision (new/updated `OPEN_QUESTIONS.md` entry and, from Phase 3 onward, an ADR). Evaluate: (a) bounded main-thread cadence with measured responsiveness budget, (b) another permissively licensed face-landmark solution (license audit required), (c) documented product decision. Do not silently ship UI-blocking inference.

### R-02 — Phone-detection accuracy
- **Why:** Both candidates are COCO models trained for general object detection, not "student's phone on desk"; phone can be small, angled, reflective, partly hidden. False positives on tablets/remotes/mice/books are plausible and must be measured; current evidence gives only overall vendor claims (YOLOS AP 28.7; MediaPipe Pixel 6 latency, no AP in fetched card).
- **Mitigation / Phase 2 test:** Use owner-approved labeled corpus covering positives/negatives, conditions and temporal sequences; measure precision, recall, F1, per-condition breakdown, false positives; evaluate confidence threshold + multi-frame persistence (AC-05, BR-01); compare both candidates, choose based on measured results. Never present vendor AP as FocusMind accuracy.

### R-03 — Eye closure & blink distinction
- **Why:** MediaPipe offers 478 landmarks + 52 blendshapes; exact eyeBlink coefficients are available but thresholds, smoothing, calibration and glasses/lighting robustness are unknown. A single missed frame or noise must not produce alerts; normal blink must not look like prolonged closure.
- **Mitigation / Phase 2 test:** Compare blendshape-only, landmark-aperture-only and hybrid approaches across controlled clips with normal blinks, sustained closures, glasses, lighting changes, poses; measure false positive/negative behavior; temporal duration + smoothing + hysteresis; document tested thresholds as experimental configurable defaults (BR-07). No medical/drowsiness wording.

### R-04 — Performance, memory and payload unknown
- **Why:** Models + WASM runtimes are non-trivial. npm `unpackedSize` (MediaPipe 69 MB, ONNX Runtime Web 150.6 MB) is not the loaded payload, but indicates large packages; actual browser payload and memory must be measured. ViT-style YOLOS at 800×1333 config may be slow on WASM; EfficientDet-Lite0 320×320 may be smaller but GPU/WebGL2-limited.
- **Mitigation:** Measure on exact target hardware/browser (OQ-17); test uint8/q4f16 quantized weights; self-host only required WASM artifacts; set sampling/backpressure (drop stale frames); streaming/async initialization with progress; compare both candidates; produce `PERFORMANCE_REPORT.md` in Phase 2 and update Gated budgets (`OQ-16`).

### R-05 — WebGPU availability/compatibility
- **Why:** W3C status (2026-10-02) shows WebGPU not universal on Linux/older systems; MDN marks limited availability. ORT WebGPU EP requires secure context. MediaPipe Web Object Detector uses legacy TFLite/WebGL2 per docs.
- **Mitigation:** Feature-detect and default safely to WASM; test `executionProviders: ['webgpu','wasm']` fallback chain; show active backend in diagnostics; document support tiers; test WebGPU disabled/blocked and browser-specific behavior. Do not gate MVP acceptance on WebGPU.

### R-06 — Remote asset loading defaults & privacy
- **Why:** A misconfigured build could fetch MediaPipe WASM from gstatic, Transformers.js models from huggingface.co, or ORT WASM from a CDN. Even though raw frames must never be sent, these requests violate local-first/offline expectations and can leak usage metadata. Frame leakage risk must be structurally prevented (no network code path handling frames).
- **Mitigation:** Configure self-hosted paths (`FilesetResolver.forVisionTasks(localWasmDir)`, Transformers.js `env.allowRemoteModels=false`, `env.allowLocalModels=true`, `env.localModelPath`, ORT `wasmPaths` local). Add strict CSP `connect-src 'self'`; network-log automated tests (`T-PRIV-01`). Confirm no analytics/telemetry. Ensure source maps/debug logs never include frames. Add privacy audit in Phase 9 (`PRIVACY_AUDIT.md`).

### R-07 — License compliance
- **Why:** Ultralytics YOLO26/YOLO11/YOLOv8 are AGPL-3.0 or Enterprise; `Xenova/detr-resnet-50` conversion lacks license; weights vs code can differ. Distribution obligations for Apache-2.0/MIT/ISC still apply.
- **Mitigation:** Follow `LICENSE_AUDIT.md`; exclude AGPL model unless owner decision; get owner decision on project license (OQ-04); pin packages and weights; archive license texts and hashes; generate third-party notices; lockfile license scan in Phase 4/10. Seek legal advice for AGPL/copyleft questions.

### R-08 — Transformers.js dependency composition
- **Why:** Current Transformers.js 4.3.2 npm metadata depends on `onnxruntime-web@1.31.0-dev...` (dev build), whereas latest stable `onnxruntime-web` is 1.31.1. Lockfile resolution/behavior may differ from docs; updates could change API/licenses.
- **Mitigation:** In Phase 2, test pinned Transformers.js with the exact lockfile; inspect resolved dependency; consider direct ONNX Runtime Web 1.31.1 + YOLOS-tiny ONNX as fallback (more pre/post code but fewer dependencies). Record decision in ADR/audit.

### R-09 — Background tab throttling
- **Why:** Browsers can throttle timers/rAF/workers when hidden; camera may continue or stop depending on browser/OS; session duration may look wrong if based on ticks.
- **Mitigation:** Test hidden/minimized tab in Phase 2; compute elapsed time from monotonic timestamps; decide product semantics (continue/pause/auto-pause/warn) with owner (OQ-06, OQ-07); visible status when monitoring is throttled/stopped; never claim active monitoring when stream is not live.

### R-10 — Audio autoplay
- **Why:** Browsers block audio until user interaction; `play()` may reject. Sound is a configurable alert channel.
- **Mitigation:** Explicit "Enable sound" control with user gesture; unlock audio during click; handle rejected play promise; show visual-only state; test across browsers; owner defines defaults (OQ-08/OQ-23).

### R-11 — CSP/cross-origin isolation and worker constraints
- **Why:** WASM threads need `crossOriginIsolated` (COOP/COEP headers); ORT proxy worker uses Blob workers (fails under restrictive CSP; no WebGPU); MediaPipe self-hosted WASM/worker assets require correct MIME/CSP. Static hosts differ in header support.
- **Mitigation:** Prefer app-managed module Workers with self-hosted scripts; design strict CSP in Phase 3/4; test with and without COOP/COEP; verify single-thread fallback; validate on chosen static host (OQ-30). No assumption that threaded WASM is available.

### R-12 — IndexedDB durability and lifecycle
- **Why:** Quota/eviction varies by browser; user can clear site data; schema migrations risk data loss; two tabs could conflict.
- **Mitigation:** Phase 3 schema + migration design + single-writer strategy; Phase 7 tests for reload/restart, migration, quota handling; user-facing export/delete/retention (`OQ-11`, `OQ-28`); communicate local-only storage behavior honestly.

### R-13 — Camera lifecycle/error handling
- **Why:** Many error cases and browser-specific behavior; user may ignore prompt causing pending promise; device may be busy or unplugged; switching camera requires stopping tracks; low light impacts ML.
- **Mitigation:** Explicit error taxonomy and user guidance; timeouts/status indicators for pending permission; stop all tracks on pause/end/error; test matrix in Phase 5/9; low-light message as guidance only, not scoring.

### R-14 — Head-orientation accuracy and interpretation
- **Why:** Optional 4×4 transformation matrix or landmark geometry; mirrored images flip left/right blendshapes per docs; pose accuracy not verified; cannot be used as proof of distraction.
- **Mitigation:** Phase 2 prototype; label strictly as optional cautious indicator; no automatic alert/distraction classification without owner decision (OQ-09); verify coordinate/mirroring behavior; include in wording audit.

### R-15 — Test corpus availability/licensing
- **Why:** Phase 2 needs varied, labeled, legally usable data. Public datasets may have per-image licenses/terms; self-recordings need consent; test videos can contain sensitive personal data.
- **Mitigation:** Owner approval before any acquisition (OQ-20); prefer small, consented, purpose-recorded evaluation corpus stored outside app distribution; document license/consent, annotation protocol, storage and deletion; do not ship datasets in app; do not upload clips.

### R-16 — Claim and presentation discipline
- **Why:** Vendor claims (Pixel 6 latency, YOLOS AP) are not FocusMind results; product must not claim scientific attention measurement, sleep diagnosis, identity/emotion recognition, or phone "use" from visibility.
- **Mitigation:** Traceability mapping; wording audit tests (`T-UI-06`, `T-COACH-03`); reports label estimates; keep vendor claims labeled in docs; Phase 9 QA/PRIVACY audit; no fabricated benchmark/test results.

### R-17 — Scope creep (LLM/backend/auth/cloud)
- **Why:** Coach conversational features and convenience may tempt adding external LLM/backend, conflicting with initial local-first/no-backend/consent rules.
- **Mitigation:** Defer P2 external LLM; owner approval for any backend/cloud/auth change; gate checks; coach local deterministic only in MVP unless OQ-05 says otherwise; no network endpoints in initial CSP.

### R-18 — Dual-runtime/maintenance complexity
- **Why:** MediaPipe plus Transformers.js/ORT adds dependencies, bundle size, two upgrade streams; custom YOLOS pre/post code can drift.
- **Mitigation:** Phase 2 compare primary vs EfficientDet-Lite0 (single runtime) on measured criteria; choose minimal runtime set; pin versions; ADR for runtime choice; automated tests + license/dependency audit each upgrade.

---

## 3. Facts vs assumptions vs unknowns (risk view)

### Verified (from official docs; see RESEARCH_OVERVIEW §3)
- getUserMedia is secure-context + permission gated; error types documented; camera indicator exists.
- Web Workers/IndexedDB availability; autoplay requires user interaction.
- MediaPipe Face Landmarker outputs and model size/license; Object Detector Web supports EfficientDet-Lite0, not RF-DETR on Web.
- ONNX Runtime Web WASM/WebGPU/proxy-worker constraints; Transformers.js remote/local defaults.
- WebGPU shipping versions/platform gaps; Ultralytics AGPL-3.0/Enterprise licensing.

### Assumptions to validate
- The current desktop reference device is a typical modern laptop with working webcam and at least integrated GPU; exact hardware still unknown (`OQ-17`).
- "Modern desktop browser" means current Chrome/Edge/Firefox/Safari desktop versions (not mobile); support tiers need owner approval.
- Network access for initial asset load is acceptable if all resources are served from the app's own origin; full offline-after-load/PWA expectations need confirmation (`OQ-19`, `OQ-30`).

### Unknowns requiring Phase 2 or owner input
- MediaPipe Worker feasibility and performance (H-01).
- Phone detection accuracy/latency of YOLOS-tiny vs EfficientDet-Lite0 on our corpus (H-04/H-05).
- Eye-closure signal and thresholds; head-pose usability (H-02/H-03).
- Actual shipped bundle/WASM/model payload and memory usage (R-04).
- Browser/OS matrix and exact reference machine (`OQ-17`).
- Test corpus/license/consent (`OQ-20`), numeric success thresholds (`OQ-16`), alert defaults (`OQ-08`), session semantics (`OQ-06`, `OQ-07`), project license (`OQ-04`).

---

## 4. Conditions to pass Gate 1

- [x] Risks documented with mitigations and phase ownership.
- [x] No uncertain-license component recommended for integration (AGPL YOLO excluded; unlabeled DETR excluded).
- [x] Platform and asset-hosting risks tied to concrete configuration controls.
- [ ] **Owner approvals pending:** `OQ-18` (candidate/license policy), `OQ-17` (target hardware/browser matrix), `OQ-19` (local hosting/zero external request policy), `OQ-20` (test corpus policy), `OQ-04` (project license).
- [ ] Phase 2 must begin with R-01 worker spike and R-15 corpus approval; any failure there triggers **stop and report** per Master rule 16.

---

## 5. Phase 2 pre-flight checklist (proposed, not started)

1. Owner approves Gate 1 and Phase 2 scope; decisions for OQ-17/18/19/20/04 recorded in `OPEN_QUESTIONS.md`.
2. Record exact target machine(s) and browser versions before installing anything.
3. Create isolated prototypes **outside production app structure** with minimal dependencies only (approved by owner; no large downloads before license/corpus approval).
4. Execute worker/MediaPipe spike first (R-01); if blocker, stop and report.
5. Build/obtain approved test corpus, record provenance/consent; run phone and eye/face prototypes; measure metrics per §6 of `RESEARCH_OVERVIEW.md`.
6. Produce Phase 2 deliverables (`CAMERA_FEASIBILITY.md`, `COMPUTER_VISION_FEASIBILITY.md`, `OBJECT_DETECTION_BENCHMARK.md`, `PERFORMANCE_REPORT.md`) with real measured results only.
