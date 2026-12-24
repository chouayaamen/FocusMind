# ADR-0005 — Zero external requests: strict CSP/network guard and MediaPipe telemetry block

- **Status:** Accepted (Gate 3 owner approval, 2026-12-25)
- **Date:** 2026-12-25
- **Deciders:** Project owner, Technical lead

## Context
PRD §10 / Master rules require local-only processing, no raw image upload, and user transparency. Phase 2 discovered that `@mediapipe/tasks-vision` 1.5.0 (used for both Face Landmarker and EfficientDet) constructs an unconditional usage-metrics logger that POSTs protobuf telemetry to `https://odml.pa.googleapis.com/v1/log` with an embedded API key (observed attempts in face and object-detection harnesses; confirmed in bundle code; tracked externally in MediaPipe issues #6407/#6291/#6306). No opt-out option was found; maintainers reportedly accept host blocking. Telemetry is aggregated performance/usage metrics, not input imagery according to maintainer comment, but it still contradicts a strict local-only/zero-external-request product promise. Phase 2 also confirmed default library behaviors can reach CDNs (MediaPipe WASM gstatic; Transformers.js remote models; ORT wasmPaths CDN) unless overridden.

Phase 2 tested a production-like Vite build served with strict CSP (`default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; …`) plus COOP/COEP. Face Landmarker and EfficientDet int8 scenarios both worked with **zero non-local requests observed** and `crossOriginIsolated=true`.

## Decision
- **Mandatory zero-external-request posture for the app runtime:**
  - All WASM, model files, JS, CSS, icons, fonts (system stack or self-hosted licensed) and fixtures/demo assets are served from the app's own origin.
  - Enforce strict CSP response headers on **every** response including classic worker scripts: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'`. No third-party origins allowed; no inline scripts/eval (WASM needs `'wasm-unsafe-eval'` only).
  - Add an **app-level runtime network guard** (defence in depth) initialized before MediaPipe/task load on main thread and inside worker: wraps `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon` (and worker `fetch`) to reject any request whose URL origin differs from `location.origin`; increments a diagnostic counter and never sends user data. Same-origin static asset loads must continue to work. (If a blocker arises, fix the guard, not remove it.)
  - Self-host MediaPipe WASM via explicit `FilesetResolver.forVisionTasks(localPath)` and local model paths; **do not** use Cross-Origin Storage `'*'` or default CDN loading. Remote-capable libraries (Transformers.js/ORT) are excluded from the production bundle (ADR-0004).
  - No analytics, telemetry, crash reporting, external fonts/CDNs, remote logging, or external LLM calls in initial version. No user consent flow for telemetry exists because nothing is sent; MediaPipe's attempted request is blocked before leaving the browser.
- **Disclosure:** document in third-party notices/privacy documentation that MediaPipe 1.5.0 contains a usage logger which FocusMind blocks via CSP/network guard; all processing and data remain local. Re-verify behavior whenever MediaPipe version is updated.
- **Verification required in Phase 4/5/9:** automated network audit tests (`T-PRIV-01`) with Playwright request interception + CSP header audit on built app for all critical journeys; fail gate if any non-local request escapes. CSP/guard configuration part of release checklist.

## Consequences
- Positive: preserves local-only/data-minimization promise even with a vendor library containing telemetry; blocks accidental future network leakage; self-hosted payload predictable (~13.15 MiB WASM + models).
- Negative/constraints: CSP must be configured correctly on static host (including workers and WASM MIME types); if headers cannot be set, deployment is unacceptable for MediaPipe path; network guard adds small bootstrap code and must be tested not to break same-origin asset fetching; library upgrades can reintroduce telemetry/worker changes and need re-audit.
- MediaPipe tasks may observe a failed telemetry fetch; Phase 2 showed tasks function normally with blocked requests; no user-facing error required, but errors must not expose telemetry URLs in user UI.

## Alternatives considered
- Allow MediaPipe telemetry + disclose: rejected — unnecessary external request and data flow; violates zero-external-request preference.
- Pin older MediaPipe version without telemetry: not verified available/safe; would still require audit; not chosen.
- Patch/vendor MediaPipe bundle to remove logger: maintenance/update risk; keep as fallback if CSP/guard proves insufficient (requires new ADR + license modification notice).
- Replace MediaPipe runtime: larger rework; not needed now.

## References
- `COMPUTER_VISION_FEASIBILITY.md` §1.3; `PERFORMANCE_REPORT.md` §5; `csp_network_audit.json`; Phase 1 §3 (MediaPipe defaults); MediaPipe issues #6407/#6291/#6306; `OPEN_QUESTIONS.md` OQ-27/OQ-31; PRD §10/AC-11.
