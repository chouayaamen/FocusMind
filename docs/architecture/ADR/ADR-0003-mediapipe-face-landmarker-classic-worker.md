# ADR-0003 — MediaPipe Face Landmarker in a classic Web Worker with CPU delegate and self-hosted assets

- **Status:** Accepted (Gate 3 owner approval, 2026-12-25)
- **Date:** 2026-12-25
- **Deciders:** Project owner, Technical lead

## Context
PRD §8 targets MediaPipe Tasks Vision / Face Landmarker for face landmarks, eye indicators and head orientation; NFR requires heavy inference off the main thread; privacy requires local-only browser processing. Phase 2 tested `@mediapipe/tasks-vision` 1.5.0 + `face_landmarker.task` (Apache-2.0, 3.76 MB FP16, SHA-256 verified). Key findings:
- Face Landmarker in an **ES-module worker failed** with `ModuleFactory not set.` because its WASM loader depends on `importScripts` attaching `ModuleFactory` globally; a **classic worker** worked.
- CPU delegate in the classic worker gave steady inference median ~16 ms (p95 ~22 ms) and 21/22 face variants detected; GPU delegate (WebGL2/OffscreenCanvas) was slower (~78 ms steady) in the tested headless environment.
- MediaPipe defaults load WASM from gstatic CDN; self-hosting requires local `FilesetResolver.forVisionTasks(localPath)`.
- MediaPipe 1.5.0 attempts usage telemetry to `odml.pa.googleapis.com` unless blocked (handled by ADR-0005).

## Decision
- Use **MediaPipe Face Landmarker** inside the **classic `VisionWorker`** (`new Worker('/workers/vision.worker.js')`, no module type), loading the self-hosted classic bundle (`/wasm/mediapipe/vision_bundle.js`) via `importScripts`, then local WASM (`vision_wasm_internal.js/.wasm`) and local model (`/models/face_landmarker.task`). Pin `@mediapipe/tasks-vision@1.5.0` and verify model/WASM hashes in build/monitoring.
- Configure `runningMode: 'VIDEO'`, `numFaces: 1`, `outputFaceBlendshapes: true`, `outputFacialTransformationMatrixes: true` (matrix presence as permitted; head-orientation feature disabled by default).
- Default **delegate: CPU**; no main-thread inference fallback. Do not enable GPU delegate in MVP; re-evaluate only with headed target-browser measurements and ADR update.
- Extract eye metrics in worker (`eyeBlinkLeft/Right`, `eyeBlinkAvg`, landmark EAR) and return only compact observations; do not persist landmarks/blendshapes/raw matrices; no identity/emotion outputs.
- Worker lifecycle/error handling and cleanup per `ARCHITECTURE.md` §5.2; init timeout 15 s; late in-flight results ignored after pause/stop via generation tokens.

## Consequences
- Positive: near-real-time face landmarks (~16 ms steady), compatible with 4 Hz sampling; no CDN; privacy guarded via self-hosting + CSP.
- Negative/constraints: classic worker build artifact required (Vite dev custom handling needed; production worker cannot be an ES module); MediaPipe version upgrades may break loader/CSP/telemetry assumptions and need revalidation; telemetry must remain blocked.
- Phase 2 limitations remain: occluded/two-person closed-eye photos scored below experimental closure threshold; real same-subject blink video calibration still needed before Phase 5/6 defaults; small-face misses require framing guidance.

## Alternatives considered
- MediaPipe in ES-module worker: rejected — fails with `ModuleFactory not set.` in version 1.5.0.
- Main-thread MediaPipe: rejected — violates off-main-thread responsiveness requirement.
- GPU delegate default: rejected — slower in Phase 2 tests and browser-dependent; can be re-evaluated later.
- Alternative face model runtime: deferred — not needed unless MediaPipe constraints become blocking; would require license/perf audit and new ADR.

## References
- `COMPUTER_VISION_FEASIBILITY.md` §1–§5; `LICENSE_AUDIT.md` §3.1; `TECHNOLOGY_EVALUATION.md` §3; PRD FR-04/AC-03/AC-04; Phase 2 evidence `face_results.json`.
