# ADR-0001 — Local-first desktop web stack and module boundaries

- **Status:** Accepted (Gate 3 owner approval, 2026-12-25)
- **Date:** 2026-12-25
- **Deciders:** Project owner (pending), Technical lead

## Context
PRD §8/§10 and Master fixed decisions require a desktop-first React + TypeScript + Vite web app, local-only browser webcam processing, IndexedDB persistence, local deterministic Study Coach, no mandatory backend, and strict separation between UI, domain logic, vision, persistence and privacy operations. Phase 0–2 established requirements, data rules and measured feasibility.

## Decision
- Build a **static React + TypeScript + Vite SPA** (no backend). UI primitives: Tailwind CSS, shadcn/ui, Lucide; charts: Recharts. Single-user local-first product; IndexedDB database `focusmind`.
- Use the layered module boundaries defined in `docs/architecture/ARCHITECTURE.md` §2/§4:
  - **Adapters:** `CameraService`, `FrameSampler`, `VisionWorkerClient`, `PersistenceRepository`, `AudioService`.
  - **Worker:** classic `VisionWorker` hosting `FaceAnalyzer` and `ObjectDetector` (MediaPipe only).
  - **Domain/pure:** `FocusEngine`, event taxonomy, scoring (`FOCUS_SCORING_SPEC`), analytics/coach pure functions, settings validation.
  - **Application/orchestration:** `SessionManager`, `AlertManager`, `SettingsStore`, `AnalyticsService`, `StudyCoachService`, `PrivacyService`.
  - **UI pages:** Dashboard, Study Session, Analytics, Session History, AI Coach, Settings.
- Dependency rule: **UI → application → domain/ports → adapters**; domain imports no React/browser adapters/worker libraries; UI never imports MediaPipe or IndexedDB directly; worker never touches DOM/IndexedDB.
- `SessionManager` is the only coordinator that starts/stops camera, vision, persistence and alerts for a session; no UI component directly manipulates tracks, models or stores.
- Prepare a `src/` layout and test strategy (unit, fake-timer lifecycle, IndexedDB/migration, worker integration, Playwright E2E/network/a11y) for Phase 4; actual implementation begins only after Gate 3 approval.

## Consequences
- Positive: clear testability, privacy review boundaries, local-first guarantees, no backend attack surface.
- Negative/constraints: more wiring/ports than a quick page-level app; strict lint boundary tests needed to prevent leakage (e.g., UI importing `@mediapipe/tasks-vision` or `indexedDB`).
- Requires enforcing the classic-worker build and CSP/network guard architecture (ADR-0003/0005).

## Alternatives considered
- Next.js/full-stack framework: rejected — adds server/runtime not needed; conflicts with no backend/local-first.
- Single-module or page-centric architecture: rejected — high coupling, harder privacy/score testability and phase gates.
- Electron/native wrapper: rejected — out of target scope (desktop-first web app).

## References
- PRD §8, §10; Roadmap Phases 3–4; `ARCHITECTURE.md`; `TECHNOLOGY_EVALUATION.md`; `LICENSE_AUDIT.md`.
