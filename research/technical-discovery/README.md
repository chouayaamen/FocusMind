# Technical Discovery (Research)

| Field | Value |
| --- | --- |
| Status | Phases 1–8 completed and owner-approved (Gates 1–8); Phases 9–10 implemented and verified locally — **Gates 9–10 pending owner sign-off**; see `PHASE8_VALIDATION.md`, `PHASE9_VALIDATION.md`, `PHASE10_VALIDATION.md` |
| Scope | Phase 1 technical research and license verification for FocusMind AI |
| Rule | No package installs, no model/large-dataset downloads, no application code until the relevant phase and decision are approved |

## Purpose

This folder holds the evidence used to choose and justify the FocusMind AI technical stack before any implementation:

- official documentation research;
- browser/platform constraints;
- model, weight, package, asset and dataset license verification;
- technical risk register;
- Phase 2 feasibility/benchmark inputs (deliverables written later in Phase 2).

## Evidence conventions (mandatory for Phase 1+)

1. Prefer **official documentation**, official model cards, official license texts and upstream repositories.
2. Every source records: title, publisher/owner, URL, version/commit/date if shown, and **access date**.
3. Separate clearly:
   - **Verified fact** — directly supported by a cited source or local observation;
   - **Vendor/official claim** — performance or capability claim from the model/package owner, not independently reproduced;
   - **Hypothesis** — to be tested in Phase 2 prototypes;
   - **Unknown / unresolved** — recorded as an open question, never filled in by assumption.
4. Benchmark numbers and test results are **never invented**. Phase 1 may cite official claims as claims; only Phase 2 measurements on the target environment count as measured results.
5. **Licenses are audited separately** for code, packages/dependencies, model weights, model assets/WASM binaries, UI assets (icons, fonts, sounds) and test datasets. Framework license never implies weight/data license.
6. No large model or dataset is downloaded until license and need are approved (Roadmap working rules).

## Phase 1 deliverables (written 2026-12-24 — Gate 1 approval pending)

| File | Content |
| --- | --- |
| `RESEARCH_OVERVIEW.md` | Questions investigated, sources consulted with URLs/access dates, verified facts vs assumptions vs unknowns, conclusions and decisions requested |
| `TECHNOLOGY_EVALUATION.md` | Recommended stack and browser support/fallback strategy with justified alternatives and comparison matrices |
| `LICENSE_AUDIT.md` | Component-by-component license review (code, packages, weights, assets, datasets) with obligations and approval status |
| `TECHNICAL_RISKS.md` | Technical/privacy/licensing risks, impact/likelihood, mitigations and Phase 2 validation items |

## Phase 2 deliverables (written 2026-12-25 — Gate 2 approval pending)

- `CAMERA_FEASIBILITY.md`
- `COMPUTER_VISION_FEASIBILITY.md`
- `OBJECT_DETECTION_BENCHMARK.md`
- `PERFORMANCE_REPORT.md`
- `evidence/phase2/*.json` (raw measurements)
- prototypes under `prototypes/phase2/` (isolated; see its README)

Task breakdown and Gate 1 exit checklist: see `PHASE1_RESEARCH_PLAN.md`.
