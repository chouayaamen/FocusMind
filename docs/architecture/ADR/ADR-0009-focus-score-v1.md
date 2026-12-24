# ADR-0009 — Focus Score v1 behavioral heuristic and explainability

- **Status:** Accepted (Gate 3 owner approval, 2026-12-25)
- **Date:** 2026-12-25
- **Deciders:** Project owner, Technical lead

## Context
PRD FR-06/AC-10/BR-06 require an explainable Focus Score, built from observed events with a documented formula, presented as a behavioral estimate—not a scientific measure of attention; PRD §15 leaves formula/calibration open. Roadmap Phase 3 requires defining initial score calculation with documented formula and visible components. Phase 2 established feasible event signals (phone-visible detection, prolonged eye closure) and measured face coverage limitations; no validated psychometric calibration exists.

## Decision
- Adopt **`focus-score-v1`** exactly as specified in `docs/architecture/FOCUS_SCORING_SPEC.md`:
  - Score 0–100 per session = `clamp(Math.round(100 − totalPenaltyPoints), 0, 100)`.
  - Exposures over session active time: `phoneExposure = phoneDetectedMs / activeMs` (weight 60) and `eyeClosureExposure = prolongedEyesClosedMs / faceObservedMs` (weight 40), using confirmed closed event durations; face absence/head orientation/uncertain events/pauses/alerts are not penalized.
  - `faceComponentAvailable` when `faceObservedMs >= minFaceObservedMs (10 s)` and `faceCoverageRatio >= minFaceCoverageRatio (20%)`; if unavailable, status `partial`, phone weight renormalized to 100, eyes 0; reasons shown.
  - If `activeMs < minScorableActiveMs (30 s)`: status `insufficient_data`, score null, estimatedFocusMs null; show “Données insuffisantes”.
  - `estimatedFocusMs = Math.round(activeMs × score / 100)` derived estimate, used in analytics with explicit label.
  - Per-session config snapshot (`FocusScoreConfig` + weights + coverage) stored in `SessionRecord.configSnapshot`; result includes formulaVersion, inputs, exposures, effective weights, penalty breakdown, coverage, computedAt. Weights/coverage are experimental defaults; formula changes require new `formulaVersion` + ADR; old scores keep stored version.
- **UI/report requirements:** always label behavioral estimate with disclaimer (“ne mesure pas l'attention, la fatigue ou l'état mental”), show integer score/status, expose components/weights/coverage/version, no attention/scientific/diagnosis claims; no color-only display; partial/insufficient clearly explained.
- **Daily/weekly aggregation (proposed OQ-12):** weighted average score by activeMs over scored sessions; estimatedFocusMs summed; periods local calendar dates/Monday week start proposed; insufficient sessions excluded and counted; always display coverage and component totals. Pending owner confirmation at Gate 3.
- **Validation:** deterministic unit tests for algorithm/examples; Phase 6/9 evaluate interpretability and threshold calibration; no claim of scientific validity; caveats documented.

## Consequences
- Positive: transparent, reproducible, simple to explain/test; bounded 0–100; no hidden penalties; partial/coverage honesty; no ML dependency/opacity.
- Negative/limitations: considers only two observed behaviors; misses distractions outside camera view; face occlusion/absence can make eye component unavailable; weights/coverage arbitrary initial defaults pending calibration; score 100 does not mean perfect attention; aggregation rule needs approval.
- Ethical/claim risk mitigated by mandatory disclaimers/wording tests and coach constraints.

## Alternatives considered
- Complex weighted event-count formula or ML-trained score: rejected for v1 — no validated training data/interpretability risk; violates explainability aim.
- Score as % focused time directly: rejected — equates unknown attention with duration, less transparent/claims risk; estimatedFocusMs derived from bounded behavioral score instead.
- No score until scientific validation: rejected — PRD requires explainable behavioral estimate; transparent heuristic with disclaimers meets requirement.

## References
- `FOCUS_SCORING_SPEC.md`; `DATA_MODEL.md` §3.1; `EVENT_TAXONOMY.md`; PRD FR-06/FR-08/BR-06/AC-10/§15; Master rules 14/16; Roadmap Phase 3/6/9.
