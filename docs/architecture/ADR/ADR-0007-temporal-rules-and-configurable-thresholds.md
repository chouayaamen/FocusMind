# ADR-0007 — Temporal event rules, experimental configurable thresholds, uncertain-event policy

- **Status:** Accepted (Gate 3 owner approval, 2026-12-25)
- **Date:** 2026-12-25
- **Deciders:** Project owner, Technical lead

## Context
PRD §6/FR-06 requires temporal analysis, event classification, false-positive reduction and explainable behavior; AC-04/AC-05 require tested thresholds/persistence; PRD §15 lists temporal thresholds as still to validate. Roadmap Phase 3 asks to define initial thresholds as experimental, configurable parameters, not scientific truths. Phase 2 showed clean signal separation on fixtures but missed occluded/two-person closed-eye cases and small phones; thresholds/weights cannot be treated as validated.

## Decision
- Define a pure, deterministic `FocusEngine` reducer over accepted `FrameObservation`s with four domain event types: `face_absent`, `eyes_closed_prolonged`, `phone_detected`, `head_orientation_changed` (disabled default). Canonical types, state machines, interactions and threshold ranges are in `docs/architecture/EVENT_TAXONOMY.md`.
- **Confirmed vs uncertain:** Temporal persistence and confidence thresholds are mandatory. Confirmed events satisfy rules and are the only events persisted in v1, eligible for alerts (if configured) and Focus Score penalties. Uncertain candidates (partial evidence) remain in-memory diagnostics only in v1: no persistence, alerts, score, or interruption counts. Schema includes `certainty` for future approved changes.
- **Experimental initial thresholds (configurable, snapshotted per session; ranges in EVENT_TAXONOMY §5):** analysis interval 250 ms; `eyeBlinkClosedThreshold 0.55`, `eyeClosureEarThreshold 0.12`, release thresholds 0.35 / 0.20, smoothing median window 3; `prolongedClosureMs 1500`; `eyeReleaseMs 250`; `faceAbsentConfirmMs 1500`; `phoneScoreThreshold 0.20`, `phoneMinPositiveSamples 3`, `phoneWindowSamples 5`, `phoneClearSamples 3`; `observationGapResetMs 1000`; `headOrientation.enabled=false`.
- **Rules:**
  - normal blink (< `prolongedClosureMs`) must not confirm prolonged closure; closure evidence uses hysteresis + median smoothing; mediapipe absent face suspends eye processing and closes active eye events at absence time.
  - phone event requires ≥3 positive samples in last 5 valid observations (latest positive) and ends after 3 consecutive negatives; isolated detections never confirm/alert.
  - `face_absent` confirmed after 1500 ms absent samples; informational, not a distraction, no default alert/score penalty; phone detection continues independently.
  - `head_orientation_changed` optional/cautious, disabled by default; never auto-distraction, no score impact.
  - pause/stop/hidden tab boundaries close open events and reset windows; observation gaps >1000 ms close events at last accepted observation, no extrapolation.
- **Configuration governance:** all thresholds validated/clamped by `SettingsStore`; defaults stored in one place; per-session immutable config snapshot saved in `SessionRecord.configSnapshot`; changing defaults/threshold semantics must update docs/tests and, where meaning changes, bump config/formula version. Thresholds remain explicitly experimental until calibrated with approved data (Phase 6/9; OQ-16/OQ-21).
- **Wording:** event display keys are cautious (see ADR-0011); no diagnosis/usage claims.

## Consequences
- Positive: transparent/deterministic event logic testable with synthetic sequences and fixtures; avoids single-frame alert spam; device/config reproducibility via snapshots; safe privacy behavior on face absence.
- Negative: 4 Hz sampling + smoothing/duration defaults may delay confirmations (e.g., prolonged closure confirmed at ~1.5 s of closure; phone ~0.5–1.25 s) and miss very brief events; thresholds are not empirically calibrated yet; occluded closed eyes can be missed at current thresholds; changing settings mid-session won't affect active session (by design).
- Requires Phase 6 temporal test scenarios (normal blink, prolonged closure, noise, face absence, phone persistence/cooldown, pause/stop boundaries) and Phase 9 false-positive-rate protocol.

## Alternatives considered
- Event-count alerts thresholds only (e.g., 1–2 frames): rejected — false positives/noise; violates BR-01.
- Hard-coded non-configurable thresholds: rejected — PRD BR-07 says experimental/configurable.
- Persisting all uncertain events + showing them: deferred — data/UX complexity; v1 in-memory diagnostics only.
- Use head orientation/gaze in score: rejected — not validated and PRD BR-05 says not proof of distraction.

## References
- `EVENT_TAXONOMY.md`; `COMPUTER_VISION_FEASIBILITY.md`; `OBJECT_DETECTION_BENCHMARK.md`; PRD §6 BR-01..07; Roadmap Phase 3/6; Phase 2 evidence.
