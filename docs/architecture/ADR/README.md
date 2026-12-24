# Architecture Decision Records (ADR)

| ADR | Title | Status |
| --- | --- | --- |
| [ADR-0001](ADR-0001-local-first-stack-and-module-boundaries.md) | Local-first desktop web stack and module boundaries | Accepted — Gate 3 owner approval 2026-12-25 |
| [ADR-0002](ADR-0002-browser-baseline-and-fallbacks.md) | Browser baseline, secure context, WebGPU optional, CPU/WASM baseline | Accepted — Gate 3 owner approval 2026-12-25 |
| [ADR-0003](ADR-0003-mediapipe-face-landmarker-classic-worker.md) | MediaPipe Face Landmarker in a classic Web Worker with CPU delegate and self-hosted assets | Accepted — Gate 3 owner approval 2026-12-25 |
| [ADR-0004](ADR-0004-phone-detector-efficientdet.md) | Phone detector: MediaPipe EfficientDet-Lite0 int8 CPU; YOLOS/Transformers.js rejected | Accepted — Gate 3 owner approval 2026-12-25 (owner approved direction at Gate 2) |
| [ADR-0005](ADR-0005-zero-external-requests-and-telemetry-block.md) | Zero external requests: strict CSP/network guard and MediaPipe telemetry block | Accepted — Gate 3 owner approval 2026-12-25 |
| [ADR-0006](ADR-0006-frame-sampling-backpressure.md) | 4 Hz frame sampling, single in-flight batch, no queue, stale frame drop | Accepted — Gate 3 owner approval 2026-12-25 |
| [ADR-0007](ADR-0007-temporal-rules-and-configurable-thresholds.md) | Temporal event rules, experimental configurable thresholds, uncertain-event policy | Accepted — Gate 3 owner approval 2026-12-25 |
| [ADR-0008](ADR-0008-persistence-indexeddb-schema-migrations.md) | IndexedDB schema v1, migrations, export/delete/retention | Accepted — Gate 3 owner approval 2026-12-25 |
| [ADR-0009](ADR-0009-focus-score-v1.md) | Focus Score v1 behavioral heuristic and explainability | Accepted — Gate 3 owner approval 2026-12-25 |
| [ADR-0010](ADR-0010-session-timing-hidden-tab-and-recovery.md) | Session timing, tab-hidden auto-pause, and interrupted-session recovery | Accepted — Gate 3 owner approval 2026-12-25 |
| [ADR-0011](ADR-0011-privacy-and-wording-guardrails.md) | Privacy and wording guardrails: no recording, no identity/emotion/diagnosis, cautious claims | Accepted — Gate 3 owner approval 2026-12-25 |
| [ADR-0012](ADR-0012-alert-defaults.md) | Alerts: channels, cooldown, defaults and audio unlock | Accepted — Gate 3 owner approval 2026-12-25 |

Rules for new ADRs:
- One decision per record; immutable once accepted (supersede with a new ADR rather than rewriting history).
- Status lifecycle: `Proposed` → `Accepted` (Gate 3/phase approval) → `Superseded by ADR-xxxx`. Rejected alternatives stay recorded.
- Any decision affecting privacy, licensing, architecture, scope or user data requires owner approval and an entry in `OPEN_QUESTIONS.md`.
