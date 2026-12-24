# ADR-0012 — Alerts: channels, cooldown, defaults and audio unlock

- **Status:** Accepted (Gate 3 owner approval, 2026-12-25)
- **Date:** 2026-12-25
- **Deciders:** Project owner, Technical lead

## Context
PRD FR-07/AC-06 require visual and sound alerts, cooldown, settings and prevention of repetitions; PRD risks note browser autoplay restrictions for sound. Roadmap Phase 6 requires AlertManager with alerts, preferences, cooldown, repetition prevention and respecting audio enablement by explicit user action. Phase 0 open question OQ-08 (defaults/matrix/cooldown) and OQ-23 (sound assets/audio unlock) remain; proposed defaults are given for Gate 3 approval. MDN autoplay policy: audio playback generally requires prior user interaction; `play()` may reject `NotAllowedError`.

## Decision
- **AlertManager** subscribes to confirmed events only (uncertain ignored) and evaluates `AlertsConfig` rules (canonical types in `EVENT_TAXONOMY.md` §6):
  - One alert per event occurrence at `/confirmedAt`; while event remains active no repeat; new occurrence after end must respect per-event cooldown; suppressed duplicates/cooldown do not issue alerts.
  - Default rules (experimental, configurable in Settings): `phone_detected` and `eyes_closed_prolonged` → visual ON, sound ON when audio preference enabled + unlocked, cooldown 60 s; `face_absent` → disabled by default (cooldown 120 s if enabled); `head_orientation_changed` → disabled (feature disabled default).
  - Visual alerts: dismissible banner/toast, `aria-live` appropriate, not color-only, respects reduced motion, default display 6 s (config 2–30 s). Multiple alerts queued with accessible ordering; no fake/placeholder alerts.
  - Sound alerts: **synthesized locally via Web Audio API/HTMLAudioElement oscillator tone**, no third-party audio assets (no sound asset licensing). Audio preference default OFF until user explicitly enables sound; enabling via Settings toggle or alert-sound enable control calls `AudioService.unlock()` inside the user gesture. If preference ON but browser still blocks playback, visual alert is still shown and `AlertRecord.channels.sound='failed_not_unlocked'`; other failures `'failed_other'`. Sound playback failure never blocks/drops the visual alert or event logging. Volume default 0.7 configurable 0–1.
  - `AlertRecord` persisted for issued alerts (delivery statuses/cooldown/configVersion); suppressed attempts tracked in memory metrics not persisted.
- **User controls:** toggle visual/sound per event type, enable/disable alert rules, adjust cooldown? (width via settings numeric range e.g., 15–600 s; defaults 60/120 s), volume, dismiss visual; sound enable persists preference but audio context must be unlocked per page load via gesture; Settings UI indicates sound state.
- **Tests/QA:** T-ALERT-01..05 scenario tests, cooldown/repetition virtual-time tests, audio unlock/blocked fallback tests, accessibility; T-ALERT-06 measures false-positive alerts/hour in QA protocol.

## Consequences
- Positive: configurable, non-spammy alerts; respects browser autoplay; no audio asset/license dependency; accessible visual fallback; consentful sound enable.
- Negative/UX: sound off by default until user enables; in some browsers user may need to click enable again after reload because audio unlock is not persisted; no sound asset branding (synthesized tones only); alerts delayed by temporal confirmation thresholds (design intent); visual alert duration may overlap; cooldown numeric setting adds UI complexity (could keep presets in Phase 4).
- Any future external audio assets require license audit; any change to default alert policy requires owner approval/update OQ-08.

## Alternatives considered
- Enable sound by default and autoplay: rejected — browsers block; unexpected noise; privacy/UX.
- Bundled recorded sound: deferred — license/asset audit not needed if synthesized; can add later with owner approval.
- Continuous reminder beeping while event persists: rejected — spam/fatigue; cooldown + per-occurrence rule chosen.
- Alert on uncertain events: rejected — false-positive/noise; PRD requires persistence/confidence.

## References
- `ARCHITECTURE.md` §4.6/§7; `EVENT_TAXONOMY.md` §6; `DATA_MODEL.md`; PRD FR-07/AC-06; Roadmap Phase 6; MDN Autoplay guide (Phase 1 S-05); `OPEN_QUESTIONS.md` OQ-08/OQ-23.
