# FocusMind AI — Performance Report (v1.0.0)

| Field | Value |
| --- | --- |
| Phase | 9 — Assurance qualité, sécurité et performance |
| Version | 1.0.0 |
| Date | 2026-12-25 |
| Environment | Windows 11, Node 24.18.0, npm 12.2.3; Microsoft Edge 159.0.4402.78 headless (Playwright `msedge`); Vite 8.4.6 strict-CSP preview; `@mediapipe/tasks-vision@1.5.0` self-hosted WASM/models; reference machine class per Phase 2 (Dell G15 5530, i5-13450HX, ~24 GB RAM, Windows 11) |
| Evidence | `research/technical-discovery/evidence/phase9/qa-browser.json` (`performanceNormal`, `performanceThrottled`), `qa-summary.json`; historical Phase 2 `PERFORMANCE_REPORT.md` / Phase 5 evidence |
| Status | Measured on short synthetic headless sessions; limits documented in §6 |

## 1. Method

- Phase 9 harness (`scripts/validation/phase9-qa-validation.cjs`) runs real production-preview sessions in headless Edge with the face Y4M fixture through the real camera/vision worker/WASM/model pipeline.
- Session thresholds temporarily set via Settings UI to 5 000 ms minimum active / 1 000 ms face observed (code defaults remain 30 000 / 10 000 ms / 20 % coverage) solely to obtain an available score within the short measurement session.
- Metrics collected:
  - app counters (`framesCaptured`, `framesSkippedBackpressure`, stale observations, worker errors) from persisted session metrics/UI;
  - CDP `Performance.getMetrics`: `TaskDuration`, `ScriptDuration`, `JSHeapUsedSize`, plus `HeapProfiler.collectGarbage` before/after;
  - `PerformanceObserver('longtask')` in the page (main-thread tasks > 50 ms);
  - effective sampling rate = `framesCaptured / activeMs` (target 4 Hz / 250 ms sampling);
  - CPU throttling scenario uses CDP `Emulation.setCPUThrottlingRate { rate: 4 }` on the page as an emulated modest-device stressor (not a physical low-end machine).

## 2. Phase 9 measured results

| Metric | Normal CPU (face fixture, ~10 s active) | 4× CPU throttling (emulated modest device, ~9 s active) |
| --- | --- | --- |
| Session state / save | Completed; saved locally; score 100 available | Completed; saved locally; score 100 available |
| Active time | 10.95 s | 9.65 s |
| Frames captured | ~44 | ~39 |
| Effective sampling rate | **4.02 fps** (target 4 Hz) | **4.04 fps** (target 4 Hz) |
| Skipped backpressure | 0 (0 %) | 0 (0 %) |
| Stale observations | 0 | 0 |
| Worker errors | 0 | 0 |
| Main-thread long tasks | 0 (max 0 ms) | 0 (max 0 ms) |
| JS heap delta after GC (before → after) | **+164 KB** | **+197 KB** |
| Page main-thread `TaskDuration` ratio during session | **2.6 %** | **14.1 %** |
| Page `ScriptDuration`/layout | included in low page task ratio | included; worker inference stays off main thread |
| Camera tracks after end | all `ended` | all `ended` |
| External requests / app errors | 0 / 0 | 0 / 0 |
| Guard blocked | 0 | 0 |

The 4× page CPU throttle increased main-thread task ratio from 2.6 % to 14.1 %, while the vision worker continued sampling at ~4 Hz with zero skipped/stale frames and zero worker errors in this short run — indicating the worker offload keeps the page responsive and session timing intact under this stressor.

## 3. Historical worker inference measurements (Phase 2/5, same stack)

From `research/technical-discovery/PERFORMANCE_REPORT.md` / `OBJECT_DETECTION_BENCHMARK.md` (measurements on the reference machine; not re-instrumented in Phase 9 because the Phase 9 harness measures app-level sampling/CPU/heap rather than per-inference worker timings):

| Operation | Observed |
| --- | --- |
| Worker startup/init (MediaPipe WASM + models, local) | ~0.17 s (prototype benchmark; cold asset load in browser also includes ~18 MB local asset fetch) |
| Face Landmarker CPU inference (VIDEO) | median ~14–16 ms, p95 ~22 ms (small fixture sets) |
| EfficientDet-Lite0 int8 CPU inference (phone) | median ~49.5 ms (range ~46.6–61.6 ms, n=15) |
| Combined per sampled frame (serialized worker) | face ~16 ms + phone ~50 ms ≈ 66 ms, within 250 ms sampling interval (4 Hz theoretical budget) with headroom |
| Worker offload responsiveness | main-thread heartbeat max gap ~11–42 ms during inference; 0 gaps > 50 ms in measured runs |
| WebGPU | not required; app uses WASM/CPU baseline. GPU options existed in Phase 2 prototypes but production path is CPU-only (WebGPU absence does not degrade/block functionality) |
| Worker backpressure policy | single in-flight, no queue, latest-frame sampling; Phase 5/6 browser runs ~4 Hz observed |

## 4. Build/payload footprint (production `dist`, v1.0.0)

| Asset group | Size (bytes) | Gzip JS/CSS note |
| --- | --- | --- |
| `dist/` total (30 files) | **23,771,771 (~22.67 MB)** | Includes self-hosted vision assets below |
| `vision_wasm_internal.wasm` | 13,793,926 (~13.15 MiB) | Self-hosted static, cached by browser |
| `vision_bundle.js` + `vision_wasm_internal.js` | 168,259 + 345,233 | Self-hosted classic worker runtime |
| `face_landmarker.task` | 3,758,596 (~3.58 MiB) | Self-hosted model |
| `efficientdet_lite0_int8.tflite` | 4,602,795 (~4.39 MiB) | Self-hosted model |
| Main `index` JS | 466.61 kB / **141.38 kB gzip** | App shell/providers |
| Charts/`StatCard` chunk | 430.38 kB / 120.88 kB gzip | Recharts (lazy-loaded with chart pages) |
| `AnalyticsPage` | 37.39 kB / 12.52 kB gzip | Lazy route |
| `AICoachPage` | 28.45 kB / 7.51 kB gzip | Lazy route |
| `StudySessionPage` | 20.22 kB / 4.75 kB gzip | Lazy route |
| `SettingsPage` | 16.61 kB / 4.09 kB gzip | Lazy route |
| `SessionHistoryPage` | 14.02 kB / 4.13 kB gzip | Lazy route |
| `DashboardPage` | 7.00 kB / 2.69 kB gzip | Lazy route |
| CSS | 35.65 kB | Tailwind output |

- Payload mostly consists of the two self-hosted MediaPipe models + WASM (~22.15 MB raw) already within the Phase 2/5 required local vision assets; JS app code is small and route-split. No external CDN/font requests.
- Production JS main chunk grew from Phase 8 (~466 kB raw) essentially unchanged; Phase 9 changes were minimal (accessibility/contrast fixes), no new dependencies.

## 5. Performance findings and controls

- Sampling remains ~4 Hz in normal and 4×-throttled runs; no queue buildup/skips; worker stays off main thread.
- Short sessions show no observable heap growth after GC (~0.16–0.20 MB); no leak conclusion over long durations (not a multi-hour soak).
- All camera tracks released on end; no runaway worker after summary (existing Phase 5/6 cleanup tests + browser evidence).
- Under 4× CPU throttling page task ratio rises to ~14 %, still no long tasks >50 ms in this short run.

## 6. Limits and deferred measurements

- **Headless short runs only:** sessions of ~10 s; no sustained 30–60 min/multi-hour thermal, memory or crash soak. A full-study-session leak/stability test remains recommended.
- **Hardware scope:** measurements on the reference desktop class machine (Phase 2 baseline); modest device simulated by page CPU throttling only, not a physical low-end laptop/tablet.
- **Per-inference latency** not re-instrumented in Phase 9 app harness; historical Phase 2/5 benchmarks (small fixture sets) are cited; larger/varied real-world imagery may increase inference time/load.
- **No GPU/WebGPU path in production:** CPU-only by approved design; no fallback validation needed for WebGPU absence, but Firefox/Safari performance not measured.
- **CPU/memory of the worker process** beyond page JS heap/task metrics not profiled with OS-level tools in Phase 9; Phase 2 process working-set data exists for prototypes (not re-run here).
- **Long-task observer** is Chromium-specific and short-window; results are evidence for these runs only.
- **Audio playback latency/audibility** not measured/listened; Web Audio synthesis previously verified functionally in headless Edge.

**Conclusion:** measured v1.0.0 performance meets the 4 Hz sampling design with ample main-thread headroom on the reference environment, including under 4× CPU throttling in short runs; long-duration soak, low-end physical hardware, Tier-2 browsers and real-world workload representativity remain documented Phase 9 follow-up gaps.
