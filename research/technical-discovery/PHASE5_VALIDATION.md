# FocusMind AI — Phase 5 Validation Report: Webcam and Computer Vision Engine

| Field | Value |
| --- | --- |
| Phase | 5 — Webcam et moteur Computer Vision |
| Date | 2026-12-25 |
| Status | **Gate 5 approved by owner (“approved go”, 2026-12-25).** Phase 5 implementation/evidence below is the historical Phase 5 record; Phase 6 was implemented and verified separately (see `PHASE6_VALIDATION.md`). |
| Environment | Windows 11, Node 24.18.0, npm 12.2.3, Microsoft Edge 159.0.4402.78 (Playwright headless `msedge`), Vite 8.4.6 preview with strict CSP, `@mediapipe/tasks-vision@1.5.0` |
| Sources | Roadmap Phase 5; PRD FR-03/FR-04/FR-05/FR-11/SEC-01..04/NFR-01..03; `docs/architecture/ARCHITECTURE.md`; ADR-0002..0007, ADR-0011; `docs/architecture/EVENT_TAXONOMY.md` |
| Evidence | `research/technical-discovery/evidence/phase5/` (`summary.json`, `browser-face-fixture.json`, `browser-phone-fixture.json`, `browser-extra-scenarios.json`, screenshots) |
| Scope rule | No session lifecycle/persistence (Phase 7), no Focus Score or alerts (Phase 6), no coach (Phase 8) was implemented. |

---

## 1. Delivered scope

- **`CameraService`** (`BrowserCameraService`): explicit user-gesture `getUserMedia` (`video`-only, 640×480 ideal, optional `deviceId: { exact }`), one active stream at a time, device enumeration, preview attachment (muted, inline, best-effort play), immediate `stop()` releasing every track, cleanup on track `ended`/`mute`, precise French error states, safe-context check. App-level provider keeps one service for the shell and pages.
- **Visible camera lifecycle UI**: "Session d’étude" page camera card (preview, status badge, device selector when idle, enable/stop button, framing guidance, privacy points, error alert) and a persistent shell indicator with an immediate **Arrêter la caméra** button while the camera is active or being authorized.
- **Classic `VisionWorker`** (`public/workers/vision.worker.js`): self-hosted MediaPipe bundle (`/wasm/mediapipe/vision_bundle.js`) loaded via `importScripts` (no module worker, no gstatic/CDN), self-hosted WASM (`FilesetResolver.forVisionTasks('/wasm/mediapipe')`), self-hosted models (`/models/face_landmarker.task`, `/models/efficientdet_lite0_int8.tflite`), CPU delegate. Hosts a **`FaceAnalyzer`** (`FaceLandmarker`, `VIDEO` mode, `numFaces: 1`, blendshapes + pose matrix) and an **`ObjectDetector`** (`ObjectDetector`, `IMAGE` mode, score threshold 0.01, max 20 results, only the COCO `cell phone` class retained). Frames are closed in `finally`; only compact numeric/boolean observations leave the worker.
- **`FrameSampler`**: 4 Hz default (`analysisIntervalMs` 250 ms, clamped 100–2000 ms), drift-corrected timers, downscale to max 640 px via 2D canvas + `createImageBitmap`, **at most one in-flight frame and no queue** (busy ticks skipped and counted), cancellation closes late bitmaps.
- **`VisionWorkerClient`**: typed `fm-vision-v1` protocol, classic `new Worker('/workers/vision.worker.js')`, 15 s startup timeout, 2 s shutdown timeout, generation/session token filtering, stale results discarded when `now − capturedAt > 1000 ms`, pause/resume with new generation, worker crash/protocol errors, counters (`framesCaptured`, `framesSkippedBackpressure`, `staleObservations`, `workerErrors`, inference/round-trip times). Server-style tests cover init timeout, init failure, crash, stale generation, stale age and shutdown.
- **`VisionStabilizer`** (Phase 5 temporal layer; Phase 6 will build the persisted `FocusEngine`/`AlertManager` on these contracts): median smoothing (3 samples), hysteresis for eye closure, prolonged closure ≥ 1.5 s, face absence ≥ 1.5 s informational with suspended face indicators, phone multi-frame persistence (≥ 3 positive samples in a 5-sample window at threshold 0.20, cleared after 3 negative samples), 60 s per-type cooldown flag, gap reset (> 1000 ms closes active events at the last accepted observation and clears windows). Emits only memory-only structured events (`face_absent`, `eyes_closed_prolonged`, `phone_detected`); **no alerts, no scoring, no persistence**.
- **Head orientation**: MediaPipe pose-matrix angles (yaw/pitch/roll + heuristic reliability flag) are exposed only when the user enables the opt-in diagnostic checkbox; **disabled by default**, never interpreted as distraction, never persisted, no event generated, and not included in score/alerts. Wording and limits are displayed beside the values.
- **Local-only protection (ADR-0005)**: strict CSP + COOP/COEP/CORP/nosniff/Referrer/Permissions-Policy headers configured on Vite preview (and a development CSP relaxed only for Vite HMR inline preamble/WebSocket); production static hosts must serve the same headers. Runtime network guard installed on the main thread before React renders (wraps `fetch`, XHR, WebSocket, EventSource, Worker, `sendBeacon`) and inside the worker before the MediaPipe bundle loads (wraps `fetch`, XHR, `importScripts`, WebSocket), blocking any different-origin request and counting blocked attempts.
- **Study Session page diagnostic**: "Diagnostic de vision locale (Phase 5)" card shows live face/eye/phone/head indicators, inference timings and queue counters, and transient structured events with cautious French wording ("Téléphone détecté (observation)", never "in use"; "Yeux fermés de façon prolongée"; absence not counted as distraction). Demo banner is scoped: disabled session form and stats are demo previews (Phases 6–7), camera/diagnostic are real and local.
- **Assets**: `scripts/prepare-assets.mjs` (`npm run prepare-assets`) copies the pinned MediaPipe bundle/WASM from `node_modules` and downloads the two Apache-2.0 models with SHA-256 verification; large binaries are git-ignored, provenance/hashes are recorded in `public/models/manifest.json`.

### Explicitly not in Phase 5

- Session creation/start/pause/resume/end state machine, timer, checkpoints, IndexedDB persistence, real dashboard/analytics/history data (Phases 6–7).
- Visual/sound alerts, Focus Score computation, alert cooldown enforcement (Phase 6).
- Study Coach logic, export/delete, retention (Phases 7–8).

## 2. Architecture mapping

| Planned module | Implementation | Notes |
| --- | --- | --- |
| `CameraService` | `src/domain/camera.ts`, `src/adapters/camera-service.ts` | Contract in `ARCHITECTURE.md` §4.1; `stop()` invalidates pending requests; map errors via `src/domain/errors.ts`. |
| `FrameSampler` | `src/adapters/frame-sampler.ts` | Contract §4.2 / ADR-0006; timer wrappers avoid unbound `window.setTimeout` "Illegal invocation" in Chromium. |
| `VisionWorkerClient` | `src/adapters/vision-worker-client.ts` | Contract §4.2; classic worker constructor; `fm-vision-v1` messages; single in-flight promise released only when the worker observation/issue for that frame returns or pause/stop invalidates it. |
| `VisionWorker` | `public/workers/vision.worker.js` | Classic worker due to MediaPipe 1.5.0 `importScripts` requirement; loads only local bundle/WASM/models; validates config paths. |
| `FaceAnalyzer` | `createFaceAnalyzer()` inside worker + mirror helpers in `src/domain/face-metrics.ts` | Returns compact `FaceObservation`; EAR from canonical eye contour landmarks; `eyeBlinkLeft/Right` and average; cautious pose angles from the 4×4 row-major facial transformation matrix. |
| `ObjectDetector` | `createObjectDetector()` inside worker + mirror helpers in `src/domain/phone-metrics.ts` | Retains only `cell phone`; returns max confidence score and optional normalized box; observation threshold 0.20 (Phase 2 smoke evidence). |
| Temporal stabilization | `src/domain/vision-stabilizer.ts` | Gate 3 experimental thresholds (`DEFAULT_STABILIZER_CONFIG`); deterministic, timestamp-driven, no timers/DOM. |
| Network boundary | `src/lib/network-guard.ts`, worker guard, `vite.config.ts` headers, `src/main.tsx` | Main guard installed before render; worker guard installed before `importScripts('/wasm/mediapipe/vision_bundle.js')`. |
| Camera shell/page wiring | `src/app/providers/CameraProvider.tsx`, `camera-context.ts`, `src/app/layout/AppShell.tsx`, `src/components/session/LiveVisionSection.tsx`, `VisionDiagnosticsCard.tsx`, `src/pages/StudySessionPage.tsx` | Camera status shared app-wide; leaving the page or unmounting stops the worker and camera. |

No new ADR was required; all behavior follows accepted ADR-0002..0007 and ADR-0011. New `AppErrorCode` entries cover worker states/protocol/timeout errors (`src/domain/errors.ts`).

## 3. Automated tests

Run on 2026-12-25 (`npm run test`, Vitest 5.1.2 + jsdom 31.3.0, 10 files, **106 tests passed, 0 failed**):

| Test file | Tests | Focus / requirements trace |
| --- | --- | --- |
| `src/adapters/camera-service.test.ts` | 19 | Explicit start constraints, status transitions, device selection, error mapping (NotAllowed, NotFound, NotReadable, Overconstrained, NotSupported, Security, Abort, InvalidState, unknown), insecure context, stop/idempotence, pending-request cancellation, track ended/mute, no-video-track stream, device listing, preview attach (`T-CAM-01`–`08`). |
| `src/adapters/frame-sampler.test.ts` | 7 | Downscale math, 4 Hz cadence, single in-flight/no queue, throttling no-burst, stop closes late bitmap, failure counters (`T-PERF-01` queue aspect, ADR-0006). |
| `src/adapters/vision-worker-client.test.ts` | 16 | Classic worker URL (no module option), init info, timeout, init issue/network-blocked/error event, not-ready/invalid state, frame transfer + single in-flight release, stale age, pause/resume generation filtering, session mismatch, partial issues → `workerErrors`, runtime crash, protocol error, clean shutdown + timeout, init cancellation (`T-FACE-05`, `T-MODEL-01`, `T-PERF-01`). |
| `src/domain/face-metrics.test.ts` | 8 | EAR open/closed/degenerate landmarks, blendshape map, pose identity/real Phase 2 matrix/reliability/malformed matrices (`T-FACE-01`, `T-FACE-04`). |
| `src/domain/phone-metrics.test.ts` | 5 | Class filtering, threshold, highest-score selection, normalized box clamping, invalid scores (`T-PHONE-01`, `T-PHONE-02`). |
| `src/domain/vision-stabilizer.test.ts` | 14 | Normal blink, prolonged closure confirmation/release, intermittent closure, blink-only candidate, isolated phone frame ignored, below-threshold scores, 3/5 persistence + clear, 60 s cooldown flag, face absence/suspension/return, gap reset, duplicate timestamps, missing analyzer skip, head pose off/on, explicit boundary close (`T-EYE-01`–`04`, `T-PHONE-02`, `T-FACE-02`, `T-FACE-06`, `T-FE-05` partial). |
| `src/lib/network-guard.test.ts` | 15 | URL allow-list (same-origin, data/blob, same host/port dev WS vs external), guarded fetch, patched fetch/XHR/WebSocket/EventSource/Worker/sendBeacon with counters and idempotent install (`T-PRIV-01` unit layer, ADR-0005). |
| `src/pages/StudySessionPage.test.tsx` | 8 | Camera activate/stop via card and global indicator, denied-permission error + retry, device list/selection, unsupported insecure context, full diagnostic start → observations/events/phone confirmation/head toggle → stop, partial-issue display, fatal error auto-stop, unmount cleanup (`T-CAM-01/04/05/07/09`, `T-UI-05`, `T-PRIV-04` client layer). |
| `src/app/App.test.tsx` | 11 | Phase 4 routing/titles/navigation/a11y/demo-label tests updated for scoped Session demo banner (`T-UI-01/02/05`). |
| `src/components/ErrorBoundary.test.tsx` | 3 | Unchanged Phase 4 error boundary coverage. |

Other quality gates (all passed on 2026-12-25 after the last changes): `npm run typecheck`, `npm run lint` (0 errors/warnings), `npm run format:check`, `npm run test` (106/106), `npm run build` (Vite 8.4.6; main JS chunk 334.94 kB / 107.69 kB gzip; `StudySessionPage` chunk 46.04 kB / 12.19 kB gzip; chart chunk unchanged ~430 kB), `npm run prepare-assets` re-run verified identical SHA-256 hashes for both models (`downloadedNow=false`).

## 4. Real-browser validation (production build, strict CSP)

Harness: `scripts/validation/phase5-browser-validation.cjs` against `npm run preview` (`http://127.0.0.1:4173`, strict CSP/COOP/COEP headers). Fake camera device fed by Y4M files generated from Phase 2 evaluation fixtures (`python scripts/validation/make-phase5-y4m.py`; files under git-ignored `prototypes/phase2/.tmp/phase5/`). Browser: Microsoft Edge **159.0.4402.78** via Playwright, headless.

**Result: 26/26 assertions passed.** Raw evidence: `research/technical-discovery/evidence/phase5/summary.json` plus the three scenario JSON files and `screenshot-face.png` / `screenshot-phone.png`.

### 4.1 Face fixture — `face_open_obama.y4m` (public-domain portrait; phone score 0.0 in Phase 2)

- Secure context `true`, `crossOriginIsolated` `true`, network guard installed, guard blocked count 0; page initially has no stream and vision status "Analyse arrêtée".
- Explicit click on "Activer la caméra": exactly one `getUserMedia` call with `{ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 } } }`; video ready 640×480, playing, muted; camera badge "Caméra active — traitement local uniquement"; shell indicator present with immediate stop control.
- Click on "Démarrer l’analyse locale": worker + both models initialized on CPU (`Initialisation : 762 ms (visage 523 ms, téléphone 239 ms) — worker classique`); analysis reached running state in **821 ms**.
- Over the ~3.6 s sampling window: **16 frames captured**, 0 skipped, 0 stale, 0 worker errors; last reported inference times face **30 ms**, phone **67 ms**, round-trip **97 ms** (single run, headless Edge on the target machine; not a benchmark).
- Face **Détecté**; smoothed blink **0.231**, smoothed EAR **0.309**; no closure event. Phone window max score **0.059** (< 0.20 threshold): "Aucun téléphone confirmé" — **no phone false positive** and no phone event.
- "Arrêter l’analyse": status returns to "Analyse arrêtée", live tiles removed, camera preview remains active (analysis and camera stops are independent).
- Shell "Arrêter la caméra" while analysis already stopped: track `readyState: "ended"`, preview removed, indicator removed, status "Caméra arrêtée".

### 4.2 Phone fixture — `phone_burst_hold.y4m` (CC0/PD phone positive; 0.7695 in Phase 2, 0.801 after Y4M crop/pad)

- Same secure/local runtime and camera lifecycle results as above; init `794 ms` (face 561 ms, phone 233 ms); running after **856 ms**; **16 frames**, 0 skipped/stale/errors; last reported face **9 ms**, phone **63 ms**, round-trip **72 ms**.
- Phone window max score **0.801**; the first sampled UI state (3 frames captured) already shows the confirmed event `Téléphone détecté — En cours — Score max 0,801 · 3/5 échantillons positifs`, i.e. persistence required 3 positive samples in the 5-sample window. The UI uses **"Téléphone détecté (observation)"** and states that a visible phone does not imply use; the phrase "en cours d’utilisation" is absent.
- No face is present in this fixture: after 1.5 s the informational event **"Visage absent (indicateurs faciaux en pause)"** appears, the face tile shows "Absence confirmée : indicateurs faciaux suspendus", the eye tile shows suspended indicators with "—" values, and the UI says absence is not counted as a distraction. Phone detection continues during face absence (per approved default OQ-10).
- On "Arrêter l’analyse", both active events are closed at the boundary and displayed as **Terminé** with observed durations (~4.2 s in this run); tiles disappear. Shell stop then releases the video track (`ended`) and clears preview/indicator.

### 4.3 Error, interruption and failure scenarios (`browser-extra-scenarios.json`)

| Scenario | Result |
| --- | --- |
| Camera permission denied (headless browser without granted permission) | Explicit recoverable alert "La caméra n’a pas pu être activée" with `CAMERA_PERMISSION_DENIED`; no preview, no shell indicator, start button re-enabled for retry; no console/page errors. |
| Stop everything from the shell indicator **while analysis is running** | Camera track `ended`, preview removed, indicator removed, analysis status "Analyse arrêtée" without any error alert, live tile removed, camera status "Caméra arrêtée"; after 700 ms still stopped; zero external requests; only vendor TFLite INFO logs. |
| Local model unavailable (Playwright aborts `/models/face_landmarker.task`) | Explicit error `VISION_MODEL_LOAD_FAILED` ("Le chargement des modèles locaux a échoué") with hint; camera stopped, track `ended`, preview/indicator removed, start-analysis disabled until camera reactivated; zero external requests; no console errors. |

### 4.4 Network and CSP audit

- **Zero external requests** in all browser scenarios (face, phone, permission denied, stop-during-analysis, model failure). Local responses only: `/session`, app JS/CSS chunks, `/workers/vision.worker.js`, `/wasm/mediapipe/vision_bundle.js`, `/wasm/mediapipe/vision_wasm_internal.js`, `/wasm/mediapipe/vision_wasm_internal.wasm`, `/models/face_landmarker.task`, `/models/efficientdet_lite0_int8.tflite`.
- Main-thread network guard exposed `blocked` count 0 (MediaPipe's internal telemetry calls are rejected inside the worker guard before reaching the network; no outbound request was ever observed at the browser/Playwright layer).
- Every inspected response for worker, WASM and model assets returned HTTP 200 with:
  `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'`, plus `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`.
- Only console `error` lines were MediaPipe/TFLite's own INFO messages (`INFO: Created TensorFlow Lite XNNPACK delegate for CPU.`, emitted through Emscripten's error channel); no page errors or application console errors. A data-URI favicon avoids the previous `/favicon.ico` 404.
- Development server check (`npm run dev`, dev CSP relaxed for Vite HMR inline preamble/WebSocket): `/session` loads with zero console errors.

## 5. Gate 5 assessment

| Gate 5 expectation | Evidence | Status |
| --- | --- | --- |
| Local-only video flow | Browser audit: zero external requests; worker + WASM + models served same-origin; CSP/COOP/COEP on all worker/WASM/model responses; runtime guard counters; no MediaRecorder/IndexedDB/storage calls in Phase 5 code | Verified in this environment |
| Camera tested | Fake-device camera end-to-end in Edge; explicit permission start, preview, 640×480, active indicator, stop and restart, device selection/error mapping in unit/UI tests; permission-denied browser test; no-video-track, pending cancellation, track loss, insecure context unit tests | Verified; native physical webcam flow was verified in Phase 2 and is not re-run by this harness |
| Detection tested | Real MediaPipe worker in browser: face detected on portrait fixture; phone confirmed on phone fixture at score 0.801 with 3/5 persistence; no phone false positive on face fixture (0.059); face absence confirmed and face indicators suspended; head orientation toggle defaults off and only exposes cautious angles when opt-in | Verified on two fixtures; broader robustness/corpus remains for later phases |
| Cleanly stoppable | Stop analysis, global stop while analysis running, analysis error auto-stop, leaving page (unit/UI), model-load failure; tracks observed `ended`; worker terminated; no error surfaced on normal stop | Verified |
| Tests, lint, typecheck, build | 106 unit/integration tests, ESLint 0 problems, TypeScript clean, Prettier check, Vite production build, 26/26 browser assertions | Passed |
| No video/images persisted or transmitted | No storage API usage in camera/vision/diagnostic modules; frames exist only as transferred `ImageBitmap`s closed in the worker; UI holds only numeric/boolean observations; no external requests | Verified (re-audit Phase 9) |

## 6. Known gaps, limits and residual risks

- **Fixture-based browser validation:** Phase 5 browser runs use a fake camera device with two locally generated Y4M images from Phase 2's evaluation-only corpus, not a physical webcam or real user video. Phase 2 separately verified an integrated webcam in Edge headless (640×480, preview readyState 4, stop/release/restart). Native OS permission revocation mid-session and physical camera unplug were not automated; the equivalent `ended`/`mute` paths are covered by unit tests.
- **Recognition limits remain:** phone detection only works when the phone is visible in the camera field of view; a small phone, hidden phone or phone outside the frame is not detected. Glasses/occlusions/low light affect face and eye signals; clear closed-eye portraits in Phase 2 scored ~0.69 blink / ~0.045 EAR while occluded or two-person closed eyes scored below the 0.55 closure threshold. **No real blink/prolonged-closure video calibration has been performed yet**; defaults (0.55 / 0.12 closure, 0.35 / 0.20 release, 1.5 s duration, 1.5 s absence, 3/5 phone persistence, threshold 0.20) remain experimental and configurable in code for later phases.
- **Head orientation** is an optional experimental indicator, off by default, not validated against varied real head poses/roll conventions; it is never a distraction verdict, event, score input or alert. Phase 6 must decide any further role (OQ-09 remains open).
- **Small-run measurements:** latency figures (e.g. face 9–30 ms, phone 63–67 ms, round-trip 72–97 ms, init 0.76–0.79 s, 16 frames in ~3.6 s) are single headless Edge runs for gate validation, not a benchmark; CPU/memory profiling, long sessions and low-end hardware are Phase 9 work. The phone fixture's Y4M pad/resize changed its EfficientDet int8 score from 0.7695 (Phase 2) to 0.801, illustrating sensitivity to framing/scale.
- **Window semantics:** analysis only runs after an explicit second click; there is no session state machine yet, so no hidden-tab auto-pause, pause/resume UI or checkpoints (Phases 6–7, ADR-0010). The diagnostic keeps sampling at 4 Hz while the tab is visible; background timer throttling simply reduces samples.
- **Persistence/alerts/score:** structured events are memory-only, no alerts fire and no Focus Score exists yet; Phase 6 must build `FocusEngine`/`AlertManager` without treating isolated detections as alerts and preserving the cautious wording.
- **Assets/deployment:** WASM/models are git-ignored binaries; a clean clone must run `npm run prepare-assets` (network access to Hugging Face at setup time only, SHA-256 checked) before build/dev. Worker bundle and asset URLs are root-relative (`/workers/...`, `/wasm/...`, `/models/...`), so hosting under a sub-path requires configuration before Phase 10. Static hosts must reproduce the strict CSP/COOP/COEP headers; offline packaging/service-worker is deferred (OQ-30). Vendor license/NOTICE archival and third-party notices file remain before distribution.
- **Browser matrix:** validated on Edge 159 (Chromium engine) only; Firefox/Safari and GPU delegates remain Tier-2/out of MVP (ADR-0003/0004).
- **Open questions unchanged/updated:** OQ-09 (head-orientation scope beyond opt-in indicator) still open for Phase 6; OQ-20 larger phone corpus pending; OQ-21 calibration pending; OQ-27 no raw-frame capture implemented, owner policy confirmation remains for Phase 9; OQ-31 mitigation verified at this phase and must be re-audited each MediaPipe upgrade and in Phase 9; OQ-04 project license still undecided.

## 7. Reproduction

```powershell
# 1. Local assets (setup only; downloads two Apache-2.0 models into git-ignored public/models)
npm run prepare-assets

# 2. Static checks and tests
npm run typecheck
npm run lint
npm run format:check
npm run test
npm run build

# 3. Browser validation (requires Phase 2 local fixtures + Pillow + Playwright available)
python scripts/validation/make-phase5-y4m.py
npm run preview    # terminal A, http://127.0.0.1:4173
# terminal B (global Playwright example):
$env:NODE_PATH = "$env:APPDATA\npm\node_modules"
node scripts/validation/phase5-browser-validation.cjs
```

The validation harness fails with a non-zero exit code if any assertion fails and rewrites `research/technical-discovery/evidence/phase5/`.

## 8. Files created / modified in Phase 5

- **Config & assets:** `package.json` (v0.5.0, `@mediapipe/tasks-vision@1.5.0`, `prepare-assets`), `package-lock.json`, `index.html` (meta, data-URI favicon), `vite.config.ts` (strict CSP + isolation headers for preview, dev-relaxed CSP for HMR), `.gitignore`, `scripts/prepare-assets.mjs`, `public/models/manifest.json` (tracked; binaries ignored), `public/workers/vision.worker.js`.
- **Domain/adapters/lib:** `src/domain/{errors,camera,face-metrics,phone-metrics,vision,vision-stabilizer}.ts`, `src/adapters/{camera-service,frame-sampler,vision-worker-client}.ts`, `src/lib/{network-guard,format}.ts`.
- **App/UI:** `src/main.tsx` (network guard install), `src/App.tsx` (CameraProvider), `src/app/providers/{CameraProvider.tsx,camera-context.ts}`, `src/app/layout/AppShell.tsx` (shell active indicator), `src/components/session/{LiveVisionSection,VisionDiagnosticsCard}.tsx`, `src/pages/StudySessionPage.tsx`, `src/pages/SettingsPage.tsx` (privacy point reference), `src/components/DemoBanner.tsx` (scoped message), `src/i18n/{fr.ts,errors.ts}`.
- **Tests:** `src/adapters/{camera-service,frame-sampler,vision-worker-client}.test.ts`, `src/domain/{face-metrics,phone-metrics,vision-stabilizer}.test.ts`, `src/lib/network-guard.test.ts`, `src/pages/StudySessionPage.test.tsx`, `src/app/App.test.tsx`; helpers `src/test/{fake-media,fake-worker,vision-fixtures}.ts`, `src/test/test-utils.tsx`, `src/test/setup.ts`.
- **Validation & evidence:** `scripts/validation/{make-phase5-y4m.py,phase5-browser-validation.cjs}`, `research/technical-discovery/evidence/phase5/*`, this report.
- **Documentation:** `research/technical-discovery/LICENSE_AUDIT.md` (Phase 5 section), `REQUIREMENTS_TRACEABILITY.md` (Phase 4 approval, Phase 5 status/evidence), `OPEN_QUESTIONS.md` (Gate 4 approval + Phase 5 status), `docs/README.md`.

No files under `prototypes/phase2/` were modified for Phase 5; they remain isolated evaluation prototypes.
