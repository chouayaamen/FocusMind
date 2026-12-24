# FocusMind AI — Documentation Index

| Field | Value |
| --- | --- |
| Status | Phase 4 application foundation implemented — **Gate 4 verification pending owner approval**; Phases 5+ (webcam, vision, sessions, persistence) not started |
| Date | 2026-12-25 |
| Implementation | Production foundation exists at repo root (`index.html`, `src/`, `package.json`, configs) with demo-only pages; no camera/MediaPipe/IndexedDB/product feature logic yet. Phase 2 isolated prototypes remain under `prototypes/phase2/`. |

## Repository documentation map

| Path | Purpose | Phase |
| --- | --- | --- |
| `OpenCode_Master_Instructions.md` | Operating rules (source of truth for how work is performed) | Provided |
| `docs/specifications/FocusMind_AI_PRD.pdf` | Product requirements — source of truth for scope and acceptance criteria | Provided (copied from root) |
| `docs/specifications/FocusMind_AI_OpenCode_Roadmap.pdf` | Execution phases, deliverables, gates and working rules | Provided (copied from root) |
| `REQUIREMENTS_TRACEABILITY.md` | Requirement register mapping every PRD requirement and acceptance criterion to planned modules, tests and phases | 0 |
| `OPEN_QUESTIONS.md` | Verified facts, assumptions, conflicts/ambiguities and unresolved decisions | 0 |
| `research/technical-discovery/README.md` | Purpose, method and evidence rules for Phase 1 research | 0 |
| `research/technical-discovery/PHASE1_RESEARCH_PLAN.md` | Phase 1 research tasks, deliverables and Gate 1 checklist | 0 |
| `research/technical-discovery/RESEARCH_OVERVIEW.md` | Phase 1 source register, verified facts, vendor claims, hypotheses, measurement protocol draft | 1 |
| `research/technical-discovery/TECHNOLOGY_EVALUATION.md` | Recommended stack, browser matrix proposal, object-detection comparison, local-packaging controls | 1 |
| `research/technical-discovery/LICENSE_AUDIT.md` | Separate audit of code, packages, weights, assets, datasets; obligations and exclusions | 1 |
| `research/technical-discovery/TECHNICAL_RISKS.md` | Phase 1 risk register; see Phase 2 deliverables below for empirical updates | 1 |
| `research/technical-discovery/CAMERA_FEASIBILITY.md` | Phase 2 camera prototype results | 2 |
| `research/technical-discovery/COMPUTER_VISION_FEASIBILITY.md` | Phase 2 face/eye/temporal results and MediaPipe worker/telemetry findings | 2 |
| `research/technical-discovery/OBJECT_DETECTION_BENCHMARK.md` | Phase 2 EfficientDet-Lite0 vs YOLOS-tiny smoke-corpus benchmark | 2 |
| `research/technical-discovery/PERFORMANCE_REPORT.md` | Phase 2 latency, memory, heartbeat, payload and network/CSP audit | 2 |
| `research/technical-discovery/evidence/phase2/` | Raw JSON measurements (camera, face, phone accuracy/benchmark, CSP/network audit) | 2 |
| `prototypes/phase2/` | Isolated Phase 2 feasibility prototypes (Vite pages, workers, scripts, local asset/fixture manifests); **not the production app** | 2 |
| `docs/architecture/ARCHITECTURE.md` | Phase 3 module boundaries, TypeScript contracts, lifecycle, data flow, privacy/security, proposed defaults | 3 |
| `docs/architecture/DATA_MODEL.md` | Phase 3 IndexedDB schema v1, record types, repository contract, migrations, export/delete/retention | 3 |
| `docs/architecture/EVENT_TAXONOMY.md` | Phase 3 observation/event/alert types, temporal rules, experimental thresholds | 3 |
| `docs/architecture/FOCUS_SCORING_SPEC.md` | Phase 3 Focus Score v1 formula, coverage rules, explainability, aggregation proposal | 3 |
| `docs/architecture/ADR/` | Phase 3 Architecture Decision Records `ADR-0001`–`ADR-0012` (accepted at Gate 3) | 3 |
| Root app (`package.json`, `index.html`, `src/`, `eslint.config.js`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `.prettierrc.json`, `.prettierignore`) | Phase 4 production application foundation: React/TS/Vite app shell, routing, accessible layout, design-system components, demo-labeled pages, loading/error states, lint/format/typecheck/unit-test tooling | 4 |

## Specification copies

- The PDFs were supplied at the repository root and copied byte-for-byte to `docs/specifications/` (SHA-256 identical; see `REQUIREMENTS_TRACEABILITY.md` §1).
- The root originals were left untouched. Whether to remove them once `docs/specifications/` is confirmed canonical is tracked in `OPEN_QUESTIONS.md` (`OQ-02`).

## Planned Phase 1 deliverables (not yet created)

All to be placed in `research/technical-discovery/`:

- `RESEARCH_OVERVIEW.md`
- `TECHNOLOGY_EVALUATION.md`
- `LICENSE_AUDIT.md`
- `TECHNICAL_RISKS.md`

Later phases add architecture/design docs, QA reports and guides as listed in the Roadmap (see `REQUIREMENTS_TRACEABILITY.md` §17).
