# ADR-0002 — Browser baseline, secure context, WebGPU optional, CPU/WASM baseline

- **Status:** Accepted (Gate 3 owner approval, 2026-12-25)
- **Date:** 2026-12-25
- **Deciders:** Project owner, Technical lead

## Context
PRD targets modern desktop browsers and a webcam; NFR requires browser compatibility and documented fallback. Phase 1 research showed WebGPU availability varies by OS/GPU (W3C Implementation Status, Oct 2026): Chrome/Edge 113+ desktop macOS/Windows/ChromeOS, partial Linux; Firefox 141+ Windows / 145+ macOS 26+ / 147+ all macOS; Safari 26+. Phase 2 measured WebGPU available in Edge 159 headless (Intel Gen-12LP), not in default Chromium 147 headless without flags; MediaPipe CPU worker was faster than GPU delegate in the tested environment. Camera access and WebGPU require a secure context.

## Decision
- **Reference baseline (approved at Gate 2, OQ-17):** Windows 11 desktop/laptop class machine (Dell G15 5530, i5-13450HX, ~24 GB RAM, integrated webcam; Windows 11 Home 26300) with **Microsoft Edge 159 / Chromium 147** primary. Other current desktop browsers (Firefox, Safari 26+ on macOS) are Tier-2 functional best-effort until tested; mobile is out of scope for v1.
- **Secure context mandatory:** serve over HTTPS or `http://localhost`/loopback; detect insecure context and show clear error instead of attempting camera/vision.
- **Mandatory baseline is CPU/WASM** (MediaPipe WASM CPU delegate). WebGPU is **not required** for MVP and is not used by the production vision path; any future WebGPU use must be feature-detected with verified WASM/CPU fallback and measured. No YOLOS/ONNX Runtime Web bundle in production (ADR-0004).
- Serve production assets self-hosted with COOP/COEP-compatible headers optional; CSP `connect-src 'self'` mandatory (ADR-0005). Camera/audio require explicit user gestures (MediaDevices + autoplay policies).
- Browser-compat messaging and feature detection are required in Phase 4/5; test matrix expanded in Phase 9.

## Consequences
- Positive: works on current desktop browsers without WebGPU; predictable CPU path; avoids WebGPU driver/dtype instability seen in Phase 2.
- Negative: GPU acceleration not exploited initially; users with weak CPUs may see lower analysis throughput; Firefox/Safari remain unverified until Phase 5/9; no mobile support.
- Requires clear unsupported/insecure/Tier-2 messaging and telemetry-free, self-hosted assets.

## Alternatives considered
- Require WebGPU: rejected — fragmented availability and no measured benefit in Phase 2 (MediaPipe CPU faster than GPU delegate in tested environment).
- Support mobile browsers in v1: rejected — out of scope and untested camera/worker behavior.
- Support legacy browsers/IE: rejected — modern MediaPipe/WASM/IndexedDB requirements.

## References
- `RESEARCH_OVERVIEW.md` F-CAM-01/F-GPU-01..05; `PERFORMANCE_REPORT.md` §1; `OPEN_QUESTIONS.md` OQ-17/OQ-30; Owner Gate 2 approval (“i approve all”, 2026-12-25).
