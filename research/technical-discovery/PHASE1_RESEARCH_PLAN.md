# FocusMind AI — Proposed Phase 1 Research Plan

| Field | Value |
| --- | --- |
| Phase | 1 — Recherche technique et vérification des licences |
| Status | **Proposal only — not started; waiting for owner approval after Gate 0** |
| Date | 2026-12-24 |
| Inputs | `FocusMind_AI_PRD.pdf` §§8, 13, 15; `FocusMind_AI_OpenCode_Roadmap.pdf` Phase 1 & Gate 1; `OPEN_QUESTIONS.md` |
| Non-goals | No application code, no package installation, no model/weight/large-dataset download, no Phase 2 prototypes or benchmark runs during Phase 1 |

## 1. Phase 1 objective

Verify—using official sources—whether the target technologies in PRD §8 are viable, license-compatible and appropriate for a local-first, single-user, desktop-first browser application, and produce a justified stack recommendation with explicit fallback strategy, license audit and risk register for **Gate 1** approval.

## 2. Exact research tasks

### R1.1 — Source and version inventory
- Identify official documentation, model cards and license sources for each target layer:
  - Web platform: MediaDevices/`getUserMedia`, `MediaStream`, secure-context requirement, permissions, autoplay policy, Web Workers, OffscreenCanvas/transferable frames, IndexedDB, WebGPU/WASM capabilities (W3C/MDN and official browser documentation).
  - Vision/ML: MediaPipe Tasks Vision (Face Landmarker; Object Detector if evaluated), ONNX Runtime Web (WASM/WebGPU execution providers, threading, packaging).
  - Frontend/UI/charts: React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide, Recharts.
  - Object detection candidates: YOLO-family options and alternative browser-capable detectors (official repositories/model cards).
- Record for each source: title, owner, URL, version/commit/date shown, access date.
- **Output:** source register in `RESEARCH_OVERVIEW.md` and reference lists in each deliverable.

### R1.2 — Browser and platform requirements analysis
- Document verified platform constraints:
  - secure context (HTTPS/localhost) for camera access;
  - permission prompt/denial/revocation semantics;
  - audio autoplay/user-activation requirements for alerts;
  - Web Worker/off-main-thread execution, `OffscreenCanvas`/frame transfer options, WASM SIMD/threads and cross-origin isolation (COOP/COEP) requirements if threaded WASM is considered;
  - WebGPU availability and WASM/CPU fallback behavior per desktop browser;
  - IndexedDB availability/limits/eviction caveats;
  - background/hidden tab throttling behavior for timers and workers.
- Propose an explicit minimum desktop browser matrix and fallback strategy for owner approval (`OQ-17`), distinguishing verified facts from unresolved items.
- **Output:** `TECHNOLOGY_EVALUATION.md` browser/platform section + risks in `TECHNICAL_RISKS.md`.

### R1.3 — Face, eye-closure and head-orientation capability research
- Research MediaPipe Tasks Vision / Face Landmarker official capabilities:
  - outputs available (facial landmarks, blendshapes, transformation matrices/head pose if documented);
  - model variants, input/output characteristics, documented asset sizes, runtime/backend requirements (WASM/GPU delegate), worker compatibility;
  - code license vs model asset/model card license and redistribution terms.
- List candidate eye-closure signals (landmark-based closure metric vs documented blendshape outputs) and candidate head-orientation indicators, with assumptions marked as **hypotheses for Phase 2** (`OQ-21`).
- Do **not** select thresholds or claim accuracy; no model download required for Phase 1 document research.
- **Output:** `TECHNOLOGY_EVALUATION.md` face-analysis section; `LICENSE_AUDIT.md` entries.

### R1.4 — Object-detection options evaluation (desktop browser, phone class)
- Identify at least three realistic candidate options, including at least one permissively licensed alternative to AGPL/GPL YOLO variants, e.g.:
  - YOLO-family model(s) exportable to ONNX (verify exact upstream, model variants, weight license);
  - MediaPipe Object Detector / EfficientDet-family assets (verify class set and license);
  - Another ONNX-compatible detector with COCO class support (verify phone class, weights, license, runtime fit).
- Compare using **official sources only** for now:
  - availability of a "cell phone"/phone class;
  - weight size, input size/resolution, architecture notes;
  - documented accuracy claims (clearly quoted as official/vendor claims, never as our measurements);
  - code license, weight license, dataset/license provenance notes if stated;
  - support for ONNX Runtime Web / WASM / WebGPU and worker integration;
  - integration complexity and maintenance status/activity.
- Produce a shortlist (at least two candidates if licenses allow) for Phase 2 testing, with one preferred candidate and rationale subject to Gate 1 approval.
- **Output:** `TECHNOLOGY_EVALUATION.md` object-detection matrix; `LICENSE_AUDIT.md`.

### R1.5 — Separate license audit (code, packages, weights, assets, datasets)
- Build a component-by-component table auditing separately:
  - application dependencies (direct and key transitive obligations) for React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide, Recharts, test/lint tooling candidates;
  - MediaPipe Tasks Vision code/packages and each Face Landmarker model asset;
  - ONNX Runtime Web code, npm package and distributed WASM binaries;
  - candidate object-detection code and each candidate weight file;
  - UI assets eventually used (icons, fonts, alert sounds);
  - planned test datasets/recordings (policy and license requirements for Phase 2, `OQ-20`).
- For each: license name/version, copyright/attribution requirements, redistribution/modification conditions, copyleft/network-use implications, commercial-use considerations, unknowns.
- Mark status: `permissive/approved-candidate`, `needs owner decision`, `rejected for integration`.
- Flag any component whose code or weight license is uncertain as **not integrable** until resolved (Gate 1 rule).
- **Output:** `LICENSE_AUDIT.md`.

### R1.6 — Local-only, offline asset packaging and privacy constraints
- Verify how each runtime/model asset can be self-hosted with the static frontend (no CDN or third-party runtime requests), version-pinned, and loaded by a Web Worker.
- Gather official asset size information and any cross-origin isolation/header requirements for threaded WASM (COOP/COEP) and implications for static HTTPS hosting.
- Confirm architecture implications: no backend, no cloud calls, no raw-frame upload, no video recording; note if any candidate conflicts.
- **Output:** `TECHNOLOGY_EVALUATION.md` packaging/fallback section; risks in `TECHNICAL_RISKS.md`; related open questions (`OQ-19`, `OQ-30`).

### R1.7 — Draft Phase 2 measurement protocol and benchmark plan (no measurements yet)
- Define metric definitions to be measured in Phase 2: inference latency (per stage/end-to-end), effective analysis FPS, dropped/stale frames, CPU, memory, main-thread responsiveness, phone precision/recall/F1/false positives, false-positive alerts per hour.
- List required test scenarios for camera/vision prototypes: lighting levels, face angles/distances, glasses, occlusion, multiple phone positions and negative scenes.
- Specify what must be confirmed with the owner before Phase 2: target hardware/browser baseline (`OQ-17`), phone test corpus/consent (`OQ-20`), measurement targets (`OQ-16`).
- **Output:** measurement-plan section in `RESEARCH_OVERVIEW.md` / `TECHNOLOGY_EVALUATION.md`, feeding Phase 2 `PERFORMANCE_REPORT.md` and `OBJECT_DETECTION_BENCHMARK.md` later.

### R1.8 — Risk register and open-question reconciliation
- Consolidate risks (licensing, browser compatibility, WASM/WebGPU fallback, model asset availability, performance uncertainty, privacy, supply chain, offline packaging, unknown dataset availability) with impact, likelihood, mitigation and phase where verified.
- Update `OPEN_QUESTIONS.md` decision log if the owner provides answers; add any new unresolved items without guessing.
- **Output:** `TECHNICAL_RISKS.md`; proposed updates to `OPEN_QUESTIONS.md`.

### R1.9 — Produce Gate 1 deliverables and presentation
- Write the four required files in `research/technical-discovery/`:
  1. `RESEARCH_OVERVIEW.md`
  2. `TECHNOLOGY_EVALUATION.md`
  3. `LICENSE_AUDIT.md`
  4. `TECHNICAL_RISKS.md`
- Prepare a Gate 1 summary: recommended stack, license status per component, unresolved questions, decisions requested from the owner, and Phase 2 plan.

## 3. Gate 1 exit checklist

- [ ] All four Phase 1 deliverables exist under `research/technical-discovery/` with sources (URLs + access dates) and facts/assumptions/unknowns clearly separated.
- [ ] Recommended stack is justified for each PRD §8 layer, including explicit browser support/fallback proposal and any deviations from target technologies.
- [ ] Face Landmarker and candidate object detectors have separate code/weights/asset license notes.
- [ ] Object-detection options have a license-aware comparison and a shortlist for Phase 2; no uncertain-license component is recommended for integration.
- [ ] No package installed, no model/weight/large dataset downloaded, no application code written, no benchmark results invented.
- [ ] Owner approvals recorded for: license acceptance policy (`OQ-18`), target hardware/browser baseline or permission to propose one (`OQ-17`), test corpus/data policy for Phase 2 (`OQ-20`), and any privacy-affecting decision (e.g., local asset hosting/offline policy, `OQ-19`).
- [ ] Phase 2 task list is refined with the selected candidates and measurement plan.

## 4. Dependencies and owner inputs requested

| Input | Needed for | Timing |
| --- | --- | --- |
| Approval to start Phase 1 | All tasks | After Gate 0 |
| License policy and acceptable licenses (`OQ-18`) | R1.4, R1.5, Gate 1 | Before Gate 1 sign-off |
| Target hardware/browser baseline (`OQ-17`) | R1.2, R1.7, Phase 2 benchmarking | Owner can confirm baseline now or approve Phase 1-proposed matrix before Phase 2 |
| Notification of network/doc access constraints | R1.1 | Start of Phase 1 |
| Test corpus/data policy (`OQ-20`) | R1.7 and Phase 2 | Before any dataset download/recording; not needed for Phase 1 desk research |
| Decision on canonical spec location/root copies (`OQ-02`) | Repository hygiene | Any time before Phase 1 documentation is committed |

## 5. Phase 1 non-goals (explicit)

- No npm/pip/package installation, no Vite/React scaffold, no prototypes.
- No model weight/WASM bundle/large dataset download.
- No empirical benchmark claims or test outcomes; those belong to Phase 2.
- No final product decisions on UI language, alert defaults, Focus Score formula, thresholds or coach scope; these remain in `OPEN_QUESTIONS.md` for the owner.
