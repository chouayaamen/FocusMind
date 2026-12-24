# ADR-0010 — Session timing, tab-hidden auto-pause, and interrupted-session recovery

- **Status:** Accepted (Gate 3 owner approval, 2026-12-25)
- **Date:** 2026-12-25
- **Deciders:** Project owner, Technical lead

## Context
PRD FR-02/AC-07 require session create/start/pause/resume/end with subject, objective, optional duration and timer; Roadmap Phase 6/7 defines state machine `idle, starting, active, paused, stopping, completed, error` and requires history after reload. PRD/Master require clear monitoring indication, immediate camera stop, no false claims of monitoring. Phase 0 open questions: pause/timer/hidden-tab semantics (OQ-06); active session recovery after reload/crash (OQ-07). Browser throttling in hidden tabs and MediaPipe sampler design (ADR-0006) make hidden-tab behavior relevant to accuracy and privacy.

## Decision
- **State machine & monitoring:** states per Roadmap; `monitoring=true` only in `active` with live camera + sampler + worker ready. Starting sequence: camera active AND worker ready before entering `active`. Pause/stop/error/hidden release camera tracks.
- **Timing:** active time accrues from monotonic `performance.now()` only during `active`; paused/starting/stopping/error excluded. Planned duration (optional 1..600 min) is countdown display only; reaching zero shows “Durée atteinte” and continues in overtime until user ends (no silent auto-stop). Paused time excluded from active timer and phone/eye metrics.
- **Pause semantics:** user Pause or immediate “Stop camera” control stops sampler, increments generation (late results ignored), releases camera tracks, closes active events at boundary, checkpoints session (`paused` + activeMs), and keeps worker/model loaded for fast resume (no frames processed while paused). Resume requires explicit user click → re-request camera → on success new generation active; failure → `error`.
- **Hidden tab (proposed OQ-06):** on `document.visibilityState === 'hidden'`, SessionManager **auto-pauses immediately** (`pausedReason:'tab_hidden'`), releases camera, stops sampling, checkpoints; on return user sees paused reason and must click Resume (new camera gesture). This avoids counting unmonitored/throttled time and background camera use.
- **Checkpointing:** persist session state/events/metrics every 5 s and on every confirmed event/state transition; close open events at pause/stop boundaries. Works even if browser timers are throttled because state transitions/changes trigger writes.
- **Startup recovery (proposed OQ-07):** reconcile persisted non-terminal sessions (`starting|active|paused|stopping`) on app start: close open events at last checkpoint/updatedAt, set state `completed`, `endReason:'interrupted'`, `endedAt = last checkpoint/updatedAt`, `recoveredAt = now`; preserve last checkpoint `activeMs`/`faceObservedMs`/metrics and recompute score from closed events/config snapshot; mark history clearly “interrompue / récupérée”; never resume monitoring automatically or extrapolate unobserved time. User may delete recovered record.
- **Error handling:** camera/worker errors → `error` state with Retry (restart `starting`, error time excluded from activeMs) or Discard/End; audio failures non-fatal; persistence write failures flag degraded/retry, never falsely mark saved.
- **Single active session** per browser profile via cross-tab lock (ADR-0008).

## Consequences
- Positive: honest monitoring status, privacy-respecting hidden tab, deterministic active time unaffected by throttling, bounded crash data loss (≤5 s), no corrupt/misleading session history.
- Negative/UX: auto-pause on tab switch may require manual resume; users may find pausing on hidden tab surprising (clear explanation needed); very short sessions <30 s yield insufficient Focus Score; recovery loses up to 5 s and face coverage detail not reconstructable (last checkpoint metrics preserved); worker stays resident during pause (memory retained, no capture).
- Requires two-step resume UX and explicit messaging; to change to auto-resume/background monitoring would require new ADR + browser throttling validation + privacy review.

## Alternatives considered
- Continue monitoring/timer when tab hidden: rejected for MVP — background camera use, throttled sampling causes inaccurate metrics/monitoring claims, privacy concerns.
- Auto-resume on return: rejected — camera needs explicit user gesture in practice; avoid silent monitoring resumption.
- Resume interrupted session seamlessly after reload: rejected — cannot re-establish camera/worker state transparently; risk of fake monitoring/incorrect time; finalize as interrupted instead.
- Auto-stop at planned duration: rejected — user may be mid-study; countdown + overtime is less disruptive; revisit if owner prefers auto-stop.

## References
- `ARCHITECTURE.md` §5–§6; `DATA_MODEL.md` §6; `FOCUS_SCORING_SPEC.md` §6; PRD FR-02/FR-03/AC-07/AC-09; Roadmap Phase 3/6/7; `OPEN_QUESTIONS.md` OQ-06/OQ-07/OQ-15.
