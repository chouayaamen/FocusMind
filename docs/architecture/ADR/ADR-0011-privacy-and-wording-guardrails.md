# ADR-0011 — Privacy and wording guardrails: no recording, no identity/emotion/diagnosis, cautious claims

- **Status:** Accepted (Gate 3 owner approval, 2026-12-25)
- **Date:** 2026-12-25
- **Deciders:** Project owner, Technical lead

## Context
PRD §10 and Master rules require: no raw video recording/upload by default; explicit permission and clear monitoring indicator; immediate stop; local data; no facial identity recognition, emotion recognition, or medical/psychological diagnosis; phone presence ≠ phone use; looking away/head turn ≠ distraction; Focus Score = explainable behavioral estimate; never claim phone use merely from detection; never claim eyes closed = sleep; no fabricated data/results. Phase 2 surfaced vendor telemetry (ADR-0005) and head-orientation limitations.

## Decision
- **No media capture/storage/transmission:** no `MediaRecorder`, no image/video/audio persistence, no debug snapshot/frame upload, no canvas/URL exports of camera frames; only transient in-memory bitmaps closed immediately. No raw-frame debug capture in v1 (OQ-27); QA uses synthetic/fixture inputs only. Camera tracks stopped on pause/stop/error/hidden tab; explicit Stop-camera control available during active state.
- **Prohibited capabilities:** no face identification/verification/embeddings, no emotion/affect classification, no drowsiness/sleep/medical/psychological diagnosis, no multi-user/accounts/cloud, no phone blocking/control. MediaPipe Face Landmarker outputs limited to landmarks/blendshapes/pose-matrix presence needed for eye closure and optional head indicator; never persist vectors/matrices.
- **Consent/transparency:** camera permission only from explicit gesture; UI clearly shows “Surveillance active / Monitoring active” only when actually active; browser indicator complements; privacy settings expose camera stop, retention, export, delete-all; third-party notices disclose MediaPipe usage logger blocked by CSP; no telemetry/analytics.
- **Wording guardrails (localization keys tested):**
  - Phone event: “Téléphone détecté” / “Phone detected” (object visible; never “uses phone”, “distracted by phone”, “phone usage detected”).
  - Prolonged eye closure: “Yeux fermés de façon prolongée” (observation; never “sleep/drowsiness/fatigue diagnosed”).
  - Face absent: “Visage non détecté” / informational; time not labelled distraction.
  - Head orientation (if later enabled): cautious optional indicator; never “regard détourné = distraction”; not an alert/score by default.
  - Focus Score: always labelled behavioral estimate with disclaimer “ne mesure pas l'attention, la fatigue ou l'état mental”; components/weights/coverage visible; no “attention score”, “scientific measure”.
  - Coach/reports: observation vs interpretation distinguished; recommendations cite stored data; no claims to know mental state or medical condition; disclaimer visible; no fabricated results/citations.
- **CSP/network guard** mandatory (ADR-0005); prohibited media field validation in persistence (DATA_MODEL §2); automated wording/claims tests and privacy audit in Phase 4/9 (T-UI-06, T-PRIV-07, T-COACH-03/06).

## Consequences
- Positive: aligns with PRD/Master ethical/privacy constraints; reduces legal/trust risk; clear UI language prevents misinterpretation.
- Negative/limits: fewer features (no recording/replay, no identity/emotion, no phone-use claim, no head-orientation alerts); some users may expect stronger claims; requires ongoing copy review & tests.
- Any future feature touching this (external LLM, recording, head-orientation alerts, identity/emotion) requires explicit documented owner approval + new ADR + PRD/Master check.

## Alternatives considered
- Store annotated frames for debugging: rejected — violates no-recording/default privacy; use fixtures/structured diagnostics only.
- Phrase phone event as distraction/usage: rejected — violates PRD business rule.
- Include head orientation in score for richer signal: rejected — unvalidated and PRD says not proof of distraction.

## References
- PRD §2/§6/§9/§10/§12/§13; Master instructions 10–14; Roadmap Phase 9 (`PRIVACY_AUDIT.md`, `QA_REPORT.md`); ADR-0005; `EVENT_TAXONOMY.md` §1/§7; `FOCUS_SCORING_SPEC.md` §8.
