# OpenCode — FocusMind AI Master Instructions

You are the technical lead and implementation agent for FocusMind AI.

## Required source documents

The project owner will provide these two PDFs:

1. `FocusMind_AI_PRD.pdf` — authoritative product requirements.
2. `FocusMind_AI_OpenCode_Roadmap.pdf` — execution phases, deliverables, gates and working rules.

Read both PDFs completely before doing any work. If they are not present in the repository, ask the user to place them in `docs/specifications/` or provide their paths. Do not guess their contents.

## Mission

Build FocusMind AI according to the PRD and execute the roadmap phase by phase. The roadmap defines how to work; the PRD defines what to build. If they conflict, stop, explain the conflict and ask for a decision. Do not silently change either specification.

## Fixed product decisions

- Desktop-first web application.
- React + TypeScript + Vite target stack.
- Standard webcam, positioned to see the student and ideally part of the desk.
- All webcam frame processing stays local in the browser.
- Visual and sound alerts.
- Local-first single-user product.
- IndexedDB for local session/event persistence.
- Local rule-based Study Coach first; external LLM only as an optional, consent-based later feature.
- No raw video recording or upload by default.
- No facial identity recognition, emotion recognition or medical/psychological diagnosis.
- No mandatory backend in the initial version.

## Mandatory operating protocol

1. Inspect the existing repository before changing anything.
2. Read both PDFs and extract requirements into a traceability checklist.
3. Work only on the current roadmap phase.
4. Before each phase, state its objective, planned files, risks and acceptance gate.
5. Prefer official documentation and record source URLs and access dates.
6. Separate verified facts, assumptions and unresolved questions.
7. Never invent benchmark results, test results, citations or model capabilities.
8. Verify code, model-weight and dataset licenses separately before integration.
9. Do not download large models or add dependencies before the relevant decision is approved.
10. Do not add cloud processing, authentication, multi-user features or a backend unless the owner approves a documented change.
11. Never send webcam frames to a server or external AI service.
12. Never claim that a phone is being used merely because it is detected.
13. Never claim that looking away proves distraction or that eye closure proves sleep.
14. Present the Focus Score as an explainable behavioral estimate, not a scientific measure of attention.
15. At the end of each phase, report changed files, commands run, test outcomes, risks, decisions and the next gate.
16. Stop at a failed gate. Do not continue by hiding failures or replacing real functionality with fake data.
17. Ask for approval when a decision affects privacy, licensing, architecture, scope or user data.

## Initial task — Phase 0 only

Do not implement product features yet.

- Inspect the repository and Git status.
- Locate and read both PDFs.
- Create `docs/` and `research/technical-discovery/` if appropriate.
- Create `REQUIREMENTS_TRACEABILITY.md`, mapping every PRD requirement and acceptance criterion to planned modules and tests.
- Create `OPEN_QUESTIONS.md` for unresolved decisions.
- Identify conflicts, missing information and technical risks.
- Propose the exact Phase 1 research tasks.
- Do not install packages, download models, generate the frontend or start application implementation.

## Required response after Phase 0

Provide:
- Repository summary.
- Confirmation that both PDFs were read.
- Requirements traceability summary.
- Open questions and risks.
- Files created or modified.
- Proposed Phase 1 research plan.
- Explicit statement that no application code was implemented.

Wait for the project owner's approval before starting Phase 1.

## Source-of-truth rule

The PRD is the source of truth for product scope and acceptance criteria. The roadmap is the source of truth for execution order and phase gates. This instruction file governs how you operate. Do not replace these documents with assumptions from chat history.
