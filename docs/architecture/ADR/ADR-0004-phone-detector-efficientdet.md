# ADR-0004 — Phone detector: MediaPipe EfficientDet-Lite0 int8 CPU; YOLOS/Transformers.js rejected

- **Status:** Accepted (Gate 3 owner approval, 2026-12-25)
- **Date:** 2026-12-25
- **Deciders:** Project owner, Technical lead

## Context
PRD FR-05/AC-05 require detection of a visible phone with confidence threshold and multi-frame persistence; PRD §8 allowed YOLO or a validated alternative and listed ONNX Runtime Web. Phase 1 shortlisted YOLOS-tiny ONNX via Transformers.js/ORT Web (Apache-2.0) as primary and MediaPipe ObjectDetector + EfficientDet-Lite0 (Apache-2.0) as fallback. Phase 2 benchmarked both on the target machine with a 17-image CC0/PD smoke corpus:
- **YOLOS-tiny (Transformers.js/ORT Web):** accuracy 4/6 positives, 0/11 FP, F1 0.80 at thresholds 0.05–0.60 (WebGPU fp16); **latency ≈7,935 ms/frame on WebGPU** (Edge 159, Intel Gen-12LP) and **≈19,747 ms/frame on single-thread WASM** (Chromium 147); WebGPU benchmark showed **~10.2 GB peak working set**. Rejected for near-real-time monitoring.
- **EfficientDet-Lite0 (MediaPipe ObjectDetector):** int8 CPU in classic worker **median 49.5 ms/frame** (mean 50.7, max 61.6, n=15), fp16 CPU ~69.8 ms median, GPU delegate ~97.6 ms median; accuracy on smoke corpus 3/6 positives, 0 FP at threshold ≥0.10 (F1 0.667); model 4.6 MB; shares MediaPipe runtime with Face Landmarker. Smoke-corpus recall is low; misses include small/far/occluded/low-contrast phones; false-positive rate on realistic scenes unproven.
- MediaPipe 1.5.0 introduces usage telemetry (`odml.pa.googleapis.com`) needing CSP/network blocking (ADR-0005).
- MediaPipe requires classic worker (ADR-0003).

## Decision
- **Select MediaPipe ObjectDetector + `efficientdet_lite0_int8.tflite` (Apache-2.0) running in the classic `VisionWorker` with CPU delegate** as the MVP phone detector. `ObjectDetector` runs in `IMAGE` mode (`scoreThreshold: 0.01`, `maxResults: 20` internally for benchmarking/diagnostics); worker returns only the maximum `cell phone` category score + optional normalized box, filtering out all other classes.
- **Exclude YOLOS-tiny / Transformers.js / ONNX Runtime Web from the production MVP bundle.** Keep Phase 2 prototype/evidence for reference only; do not ship ORT WASM or Transformers.js chunks. Reconsidering YOLOS or any ONNX model requires a new ADR + benchmark showing acceptable latency/memory.
- Detection threshold and temporal persistence are owned by `FocusEngine` (ADR-0007): `phoneScoreThreshold` default **0.20** experimental, requires **3 positive samples within last 5 valid observations** to confirm, and **3 consecutive non-positive samples** to clear. Isolated detections never alert.
- Wording is strictly “Téléphone détecté” / “Phone detected” (visible object), never phone “use”; camera field-of-view limits are documented and surfaced in UI/help.
- Validation obligations before product acceptance: larger scenario-matched corpus (OQ-20), multi-frame persistence evaluation, false-positive measurement per hour (MS-02), calibration of score threshold/quantization on target hardware; Phase 6/9 tests. Defaults are experimental.

## Consequences
- Positive: Only one ML runtime (MediaPipe) and one WASM payload (13.15 MiB shared with face) plus 4.6 MB int8 model; ~20 inferences/s theoretical budget headroom at 4 Hz; off-main-thread; Apache-2.0 code+weights; self-hosted.
- Negative/risks: Uses legacy TFLite/WebGL2 path in MediaPipe Web; MediaPipe telemetry must be blocked; 50% smoke recall is insufficient evidence of product accuracy; relies on CSP/network guard; GPU delegate not beneficial in Phase 2; no WebGPU acceleration in MVP path.
- Requires owner-approved telemetry mitigation (ADR-0005) and corpus expansion before accuracy claims; no thresholds hardcoded in UI.

## Alternatives considered
- YOLOS-tiny + Transformers.js/ORT Web: rejected on measured latency/memory despite better smoke recall and no telemetry; accuracy on tiny corpus is not enough to offset usability failure.
- Ultralytics YOLO (YOLO26/11/8): rejected on license (AGPL-3.0/Enterprise) unless project adopts AGPL-3.0/Enterprise (owner did not choose this).
- DETR-ResNet-50 ONNX: conversion license undeclared, larger weights, not approved.
- MediaPipe RF-DETR Nano: not supported on Web per official docs.

## References
- `OBJECT_DETECTION_BENCHMARK.md`; `PERFORMANCE_REPORT.md` §4; `LICENSE_AUDIT.md` §3.2–3.4; `OPEN_QUESTIONS.md` OQ-18/OQ-20; Phase 2 evidence `phone_accuracy_results.json`, `phone_benchmark_results.json`; PRD FR-05/AC-05/MS-01/MS-02.
