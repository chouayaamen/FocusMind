# ADR-0006 — 4 Hz frame sampling, single in-flight batch, no queue, stale frame drop

- **Status:** Accepted (Gate 3 owner approval, 2026-12-25)
- **Date:** 2026-12-25
- **Deciders:** Project owner, Technical lead

## Context
PRD NFR-02 requires heavy inference not to block the UI; Roadmap Phase 3 requires defining frame sampling frequency, backpressure and stale-frame handling. Phase 2 measured on the target machine: Face Landmarker CPU worker median ~16.4 ms (p95 ~21.6 ms); EfficientDet-Lite0 int8 CPU worker median ~49.5 ms (max ~61.6 ms); together ≈66 ms per sampled frame if sequential in one classic worker (headroom at 4 Hz = 250 ms interval). Worker offload kept main-thread heartbeat gaps ≤~14 ms (phone tests) / OS timer responsiveness intact. Camera preview runs at 30 fps; analyzing every frame is unnecessary and would overload CPU/memory. Browsers throttle timers when tabs are hidden; our session policy auto-pauses on hidden tab (ADR-0010).

## Decision
- **Sampling rate:** default `analysisIntervalMs = 250 ms` (4 Hz), configurable within 100–2000 ms; apply settings next session (snapshot). Schedule sampling with drift-corrected timers on main thread; do not use requestAnimationFrame for every frame.
- **Frame capture path:** main thread `FrameSampler` draws the current `<video>` preview into a same-origin offscreen canvas downscaled to max dimension 640 px, calls `createImageBitmap`, transfers it to the classic `VisionWorker`. No canvas/blob storage; bitmap closed in worker after analysis.
- **Backpressure:** **at most one in-flight frame** (`maxInFlightFrames=1`), **zero queue** (`maxQueuedFrames=0`). If a sampling tick occurs while a batch is in flight, skip it and increment `framesSkippedBackpressure`; the next sample uses the latest camera state.
- **Stale/obsolete frames:** each frame carries `sessionId`, `generation`, `frameId`, `capturedAt`. Results from obsolete generation/session are ignored. Accept observation only if `now - capturedAt <= staleObservationThresholdMs` (default 1000 ms); otherwise discard and increment `staleObservations`. Late result cannot mutate temporal state or emit events/alerts.
- **Gap handling:** if accepted observations are separated by > `observationGapResetMs` (default 1000 ms), FocusEngine closes active events at the last accepted observation time, resets temporal windows, and resumes fresh; no retroactive unobserved time. On pause/stop, generation increments and sampler stops; in-flight late result ignored.
- **Worker execution:** single classic worker (default) runs FaceAnalyzer then ObjectDetector sequentially per frame; splitting into two workers is a future option if measured end-to-end throughput requires it (same protocol). Worker does not maintain its own frame queue.
- **Instrumentation:** main/worker maintain counters (`framesCaptured`, `framesSkippedBackpressure`, `staleObservations`, `workerErrors`, `lastRoundTripMs`, inference times); counters summarized into session metrics/QA reports (not raw frame logs).

## Consequences
- Positive: bounded CPU/memory, near-latest state, no long backlog of stale frames, responsive UI, simple deterministic contract, works with one worker and one MediaPipe WASM instance.
- Negative/limitations: rapid events shorter than sampling interval (<250 ms) may be missed (e.g., very brief blinks—desired for avoiding noise; very brief phone flashes not detected—acceptable as product estimate); at most ~4 samples/s limits detection precision/time resolution; heavy end-to-end load may drop frames (observable via counters/coverage).
- Not using `MediaStreamTrackProcessor`/worker video processing initially (browser support/complexity); capture remains main-thread lightweight canvas draw at 4 Hz.

## Alternatives considered
- Analyze every 30 fps frame with rAF: rejected — unnecessary CPU/thermal load, risk of queue backlog; Phase 2 face+phone inference ~66 ms/frame cannot keep up with 30 fps.
- Queue frames when busy: rejected — grows memory and delays alerts on stale imagery.
- Two parallel workers face+phone: deferred — doubles MediaPipe WASM runtime memory/init; not needed for 4 Hz target; contract/protocol supports future split.
- `MediaStreamTrackProcessor` in worker: deferred — compatibility risk; adds complexity for modest capture savings.

## References
- `ARCHITECTURE.md` §3/§4; `COMPUTER_VISION_FEASIBILITY.md` §2.2; `PERFORMANCE_REPORT.md` §3–§4; PRD NFR-02/NFR-06; Roadmap Phase 3 & Phase 5.
