# FocusMind AI — Requirements Traceability Matrix

| Field | Value |
| --- | --- |
| Phase | Phases 0–8 completed and owner-approved (Gate 8 approved 2026-12-25); Phases 9–10 implemented and verified |
| Date | 2026-12-25 |
| Status | Living document — **Gates 9–10 pending owner sign-off** on QA reports/release checklist; Phase 8 approved |
| Implementation status | Phases 0–8 completed and owner-approved. Phase 9 delivered test plan, QA report, privacy audit, performance report, static privacy/CSP/license audit, 16/16 real-browser QA harness assertions (camera errors/stream loss, 9 fixtures, accessibility/responsive, performance + 4× CPU throttling, network/CSP), three scoped fixes and generated third-party notices. Phase 10 delivered version `1.0.0`, README, user/developer guides, release notes, deployment guide, 9 real screenshots, release checklist and clean-install reproducibility (`npm ci` → `prepare-assets` → checks/tests/build; `dist/` byte-identical). Verified by 323 automated tests (32 files), retained Phase 5–8 browser evidence, Phase 9 QA/static audits and Phase 10 clean-install evidence. Gates 9–10 await owner acceptance; field/hardware/Tier-2 gaps are documented; OQ-04/OQ-30 remain open. |
| Authoritative sources | `docs/specifications/FocusMind_AI_PRD.pdf` (5 pages) and `docs/specifications/FocusMind_AI_OpenCode_Roadmap.pdf` (5 pages), both read in full on 2026-12-24 |
| Operating rules | `OpenCode_Master_Instructions.md` |

> **Source-of-truth rule.** The PRD defines *what* to build and its acceptance criteria. The Roadmap defines *in what order* and the phase gates. Master instructions govern how work is performed. This document does not add, remove or reinterpret any PRD requirement.

## 1. Source documents and integrity

| Document | Repository location | Pages | SHA-256 |
| --- | --- | --- | --- |
| PRD v1.0 — *Spécification produit finalisée* | `docs/specifications/FocusMind_AI_PRD.pdf` (copy of root file) | 5 | `20802C055EC651051325030BE9D4F9B76CB8C5592032B5758CAE33900DDE816D` |
| Execution roadmap | `docs/specifications/FocusMind_AI_OpenCode_Roadmap.pdf` (copy of root file) | 5 | `74D0B9C56AC5047714F6BA656AEE831767E19B70FBDFE13B9F8AA6B3379841CB` |

- Both PDFs were supplied at the repository root (`FocusMind_AI_PRD.pdf`, `FocusMind_AI_OpenCode_Roadmap.pdf`) rather than under `docs/specifications/`. Byte-identical copies were placed under `docs/specifications/` for the canonical repository layout; the root originals were left untouched. See `OQ-02`.
- Text was extracted with PyMuPDF and read completely (all 5 + 5 pages). No content was inferred from titles or summaries.
- PRD identifiers are preserved verbatim: `FR-01`–`FR-11`, `AC-01`–`AC-12`.
- The PRD contains many requirements without IDs. For traceability only, this matrix assigns **derived IDs** (`OBJ-*`, `JRN-*`, `BR-*`, `NFR-*`, `TEC-*`, `COACH-*`, `SEC-*`, `OOS-*`, `RSK-*`, `MS-*`, `TD-*`). Derived IDs are bookkeeping labels, not changes to the PRD.
- Repository/setup questions (`OQ-01`, `OQ-02`, `OQ-04`) are tracked in `OPEN_QUESTIONS.md`; they do not change any PRD requirement.

### 1.1 PRD page map (for verification)

| PRD section | Page |
| --- | --- |
| 1. Résumé du produit · 2. Vision et objectifs · 3. Utilisateurs et contexte · 4. Parcours utilisateur principal | 1 |
| 5. Exigences fonctionnelles (FR-01–FR-11) · 6. Règles métier · 7. Exigences non fonctionnelles | 2 |
| 8. Architecture et technologies cibles · 9. AI Study Coach · 10. Confidentialité et sécurité | 3 |
| 11. Critères d'acceptation du MVP (AC-01–AC-12) · 12. Hors périmètre · 13. Risques et limites connus · 14. Mesures de succès (first three) | 4 |
| 14. Mesures de succès (rest) · 15. Décisions restant à valider techniquement · Définition de la réussite | 5 |

### 1.2 Roadmap page map

| Roadmap content | Page |
| --- | --- |
| Fixed parameters, how to use the document, Phase 0 | 1 |
| Phase 0 deliverables/gate, Phase 1, Phase 2, Phase 3 | 2 |
| Phase 3 gate, Phase 4, Phase 5, Phase 6, Phase 7 | 3 |
| Phase 7 gate, Phase 8, Phase 9, Phase 10 | 4 |
| Mandatory working rules, global Definition of Done, priority order (P0/P1/P2) | 5 |

## 2. Planned modules and test approach

Module names below are the **planned/working names** given in the Roadmap (Phase 3 fixes the detailed boundaries and TypeScript contracts at Gate 3).

| Planned module | Responsibility | Roadmap phase |
| --- | --- | --- |
| `CameraService` | Explicit permission, stream preview, camera selection, active indicator, stop/track release, error handling | 5 |
| `VisionWorker` | Off-main-thread inference hosting, frame sampling/backpressure, WASM/WebGPU fallback, cleanup | 5 |
| `FaceAnalyzer` | Face presence, eye landmarks, eye-closure signals, head-orientation indicators | 5 |
| `ObjectDetector` | Phone detection, confidence threshold, multi-frame observation output | 5 |
| `FocusEngine` | Temporal analysis, event confirmation (confirmed/uncertain), false-positive reduction, explainable Focus Score | 6 |
| `AlertManager` | Visual and sound alerts, preferences, cooldown, repetition prevention, audio unlock | 6 |
| `SessionManager` | Session state machine (`idle`, `starting`, `active`, `paused`, `stopping`, `completed`, `error`), timer, pause/resume/end | 6–7 |
| `PersistenceRepository` | IndexedDB schema/versioning/migrations for sessions, events, metrics, preferences; export and deletion support | 7 |
| `AnalyticsService` + `Charts` (Recharts target) | Daily/weekly aggregates, focus-time estimate, interruptions, timeline, trends | 7 |
| `StudyCoachService` + coach UI | Local deterministic recommendations, daily/weekly summaries, optional interactive assistant | 8 |
| `PrivacyService` | Data export, deletion, retention controls, consent gating for any optional external feature | 7 / 9 |
| UI shell and pages | AppShell, Dashboard, Study Session, Analytics, Session History, AI Coach, Settings; accessibility and state feedback | 4+ |

**Test tooling note.** The PRD/Roadmap do not mandate a specific test runner, lint tool or browser automation framework. Those are chosen in Phase 4 and recorded in ADRs. Test IDs in this matrix describe *planned behaviors*, not existing test files. No test has been run in Phase 0.

## 3. Planned verification test catalogue

Every entry is **planned and not executed**. Test IDs are referenced throughout the matrices in §4–§15.

### 3.1 Camera and permission tests

| Test ID | Planned verification |
| --- | --- |
| `T-CAM-01` | Camera permission is requested only from an explicit user action; if granted, live preview is displayed (AC-01). |
| `T-CAM-02` | Permission-denied state is clearly explained, recoverable, does not crash and leaves monitoring off. |
| `T-CAM-03` | Missing camera, camera busy/occupied and unreadable stream each show a specific error state. |
| `T-CAM-04` | Camera selector lists devices when multiple exist, selects one active camera, and falls back to default; no simultaneous multi-camera monitoring. |
| `T-CAM-05` | Stop releases all `MediaStream` tracks immediately, preview stops and active-monitoring indicator turns off (AC-02). |
| `T-CAM-06` | Camera unplugged / track ended mid-use leads to an error state and a recovery path. |
| `T-CAM-07` | Camera is only requested in a secure context (HTTPS or localhost); clear message otherwise. |
| `T-CAM-08` | Permission revoked mid-session stops monitoring cleanly and reports status. |
| `T-CAM-09` | Framing guidance lets the user verify face (and ideally desk) placement before/at session start, with a clear monitoring-active indicator. |

### 3.2 Face, eye and worker tests

| Test ID | Planned verification |
| --- | --- |
| `T-FACE-01` | Fixture with a face yields face presence and the required landmarks (AC-03). |
| `T-FACE-02` | No-face state suspends face-dependent indicators; absence is not automatically counted as a distraction. |
| `T-FACE-03` | Robustness matrix: several positions/distances, lighting levels, glasses and head movements. |
| `T-FACE-04` | Head-orientation indicator is derived and presented only as an optional, cautious indicator; never auto-classified as distraction. |
| `T-FACE-05` | Worker startup, termination and error paths release resources cleanly without leaks. |
| `T-FACE-06` | Face reacquisition resets temporal windows; stale observations do not carry over. |
| `T-MODEL-01` | Model/WASM load failure produces an explicit error state and safe fallback; session never silently continues with fake outputs. |
| `T-EYE-01` | A normal blink shorter than the closure threshold produces no prolonged-closure event or alert. |
| `T-EYE-02` | Sustained closure beyond the threshold and temporal smoothing yields an `eyes_closed_prolonged` event with cautious, non-diagnostic wording (AC-04). |
| `T-EYE-03` | Intermittent/noisy closure that does not persist produces no event (false-positive reduction). |
| `T-EYE-04` | Thresholds are configurable experimental parameters; changing them changes classification deterministically and is documented. |

### 3.3 Phone detection tests

| Test ID | Planned verification |
| --- | --- |
| `T-PHONE-01` | Visible phone above the confidence threshold is observed; below-threshold detections are ignored. |
| `T-PHONE-02` | An isolated single-frame detection does not produce a confirmed event or alert; multi-frame persistence is required. |
| `T-PHONE-03` | No-phone scenes and non-phone objects do not produce confirmed events under the documented test protocol. |
| `T-PHONE-04` | Phone out of frame, hidden or occluded is not detected; the camera-visibility limitation is documented and surfaced. |
| `T-PHONE-05` | Benchmark on an approved labeled test corpus reports precision, recall, F1 and false positives, with dataset, protocol and license recorded (AC-05). |
| `T-PHONE-06` | UI/report wording says “téléphone détecté” (object observed), never that the user is using it. |

### 3.4 Focus Engine and alert tests

| Test ID | Planned verification |
| --- | --- |
| `T-FE-01` | Observations become confirmed or uncertain events under documented temporal rules; deterministic fixtures. |
| `T-FE-02` | Event taxonomy emits `face_absent`, `eyes_closed_prolonged`, `phone_detected`, `head_orientation_changed`. |
| `T-FE-03` | Temporal persistence, smoothing, confidence thresholds and per-event logic suppress isolated false positives. |
| `T-FE-04` | Focus Score is computed from the documented formula, components are visible/explainable, and the UI labels it a behavioral estimate. |
| `T-FE-05` | Paused, face-absent and uncertain intervals are handled per documented scoring rules and are not counted as distraction. |
| `T-FE-06` | Deterministic event-stream fixtures verify score calculation, rounding, bounds, configuration and versioning. |
| `T-ALERT-01` | Visual and sound alerts fire according to the event/preferences matrix and chosen settings. |
| `T-ALERT-02` | Cooldown and per-event repetition prevention stop repeat spam (AC-06). |
| `T-ALERT-03` | Sound starts only after an explicit user enable/unlock action; otherwise alerts are visual-only with clear status. |
| `T-ALERT-04` | Alert settings and cooldown persist across reloads. |
| `T-ALERT-05` | Alerts are accessible: keyboard-dismissible, not color-only, exposed to assistive technology, reduced-motion respected. |
| `T-ALERT-06` | QA protocol counts false-positive alerts per hour on documented scenarios. |

### 3.5 Session tests

| Test ID | Planned verification |
| --- | --- |
| `T-SESS-01` | Create a session with subject, objective and optional duration; input validation works. |
| `T-SESS-02` | Start moves `starting → active`; monitoring-active state is clearly visible (AC-07). |
| `T-SESS-03` | Pause suspends monitoring/timer per approved semantics; resume continues without corrupting data. |
| `T-SESS-04` | End transitions `stopping → completed` and produces the session summary. |
| `T-SESS-05` | Optional-duration timer handles elapsed/countdown/overtime per approved decision (`OQ-06`). |
| `T-SESS-06` | Invalid transitions are rejected; only one session can be active at a time. |
| `T-SESS-07` | Reload/crash during an active session behaves per approved recovery decision (`OQ-07`), without corrupt records. |
| `T-SESS-08` | State machine covers `idle`, `starting`, `active`, `paused`, `stopping`, `completed`, `error` including error paths. |

### 3.6 Persistence, analytics, history and UI tests

| Test ID | Planned verification |
| --- | --- |
| `T-PERSIST-01` | IndexedDB persists session metadata, events, metrics and preferences; schema contains no image/video blobs. |
| `T-PERSIST-02` | A completed session, events and statistics remain after page reload and browser restart (same origin/profile) (AC-09). |
| `T-PERSIST-03` | Schema-version and migration tests run from seeded older versions; failure handling is defined. |
| `T-PERSIST-04` | Quota/storage failure shows a clear error and preserves consistent existing data (`OQ-28`). |
| `T-PERSIST-05` | Daily/weekly aggregates match stored events under the approved definitions (`OQ-12`). |
| `T-AN-01` | Analytics page renders focus-time estimate, interruptions, timeline, charts and trends from real stored data. |
| `T-AN-02` | History lists sessions, shows detail, filters by subject, and compares sessions per approved definition. |
| `T-AN-03` | Session report presents events/indicators without claiming a scientific measure of attention (AC-10). |
| `T-UI-01` | Pages/routes exist for Dashboard, Study Session, Analytics, Session History, AI Coach and Settings; navigation is keyboard-operable. |
| `T-UI-02` | Dashboard shows daily/weekly stats, study time, recent sessions and quick launch. |
| `T-UI-03` | Accessibility checks cover keyboard-only flows, focus management, contrast, labels and reduced motion at the target level (`OQ-15`). |
| `T-UI-04` | Desktop-first responsive layouts verified at agreed target viewports. |
| `T-UI-05` | Loading, empty and error states work; no demo data is presented as real. |
| `T-UI-06` | Wording/claims audit: no “attention measured”, “sleep diagnosed”, “phone in use”, identity or emotion claims; Focus Score is an estimate. |

### 3.7 Privacy and coach tests

| Test ID | Planned verification |
| --- | --- |
| `T-PRIV-01` | Network audit proves no webcam frame, image or video is sent anywhere; no unexpected external requests (AC-11). |
| `T-PRIV-02` | Export produces a complete, readable user-data file in the approved format (`OQ-11`). |
| `T-PRIV-03` | Deletion removes local sessions/events/settings after confirmation, verified on a fresh reload (AC-12). |
| `T-PRIV-04` | No raw video/audio/frame recording by default; storage and network inspected for media artifacts (`OQ-27`). |
| `T-PRIV-05` | Any optional external LLM path is off by default and gated by explicit consent with a preview of the exact text/statistics shared; never includes images/video. |
| `T-PRIV-06` | Retention setting/policy is applied and documented. |
| `T-PRIV-07` | Prohibited-capability audit confirms no face identification, emotion recognition or diagnosis features/models. |
| `T-COACH-01` | Recommendations are deterministic, derived from recorded local events/statistics, and link back to the supporting data. |
| `T-COACH-02` | Daily and weekly summaries are generated from local aggregates and are traceable to data. |
| `T-COACH-03` | Coach wording separates observation from interpretation and never claims knowledge of mental state. |
| `T-COACH-04` | Conversational interface answers only from authorized local data (scope per `OQ-05`) and states when data is unavailable. |
| `T-COACH-05` | Coach makes zero external network calls unless the optional consent flow is activated. |
| `T-COACH-06` | Insufficient/unknown data yields a clear empty state, not an invented recommendation. |

### 3.8 Performance and quality-assurance tests

| Test ID | Planned verification |
| --- | --- |
| `T-PERF-01` | Measure inference latency, effective analysis frequency and main-thread responsiveness on target hardware/browsers (`OQ-17`, `OQ-25`). |
| `T-PERF-02` | Measure CPU and memory usage on the defined target machine under a documented session scenario. |
| `T-PERF-03` | Verify WASM/CPU fallback when WebGPU is unavailable/disabled; same functional outputs, documented performance delta. |
| `T-PERF-04` | Observe background/hidden-tab throttling and verify handling per approved session semantics (`OQ-06`). |
| `T-PERF-05` | Error/recovery QA suite: denied permission, absent camera, busy camera, stream loss, low light, no face. |
| `T-QA-01` | Build, lint, typecheck and automated tests pass on a clean checkout. |
| `T-QA-02` | Dependency/license/security audit passes separately for code, packages, model weights, assets and datasets. |
| `T-QA-03` | Clean-environment install/build reproduces per documentation; production build verified. |
| `T-QA-04` | User-test/usability protocol records perceived usefulness of reports and recommendations; results are measured, never invented. |

## 4. Functional requirements (PRD §5, page 2)

| ID | PRD requirement (paraphrased from source) | Planned module(s) | Planned tests | Roadmap phase / gate |
| --- | --- | --- | --- | --- |
| `FR-01.1` | Dashboard: daily/weekly statistics | `UI/Dashboard`, `AnalyticsService`, `PersistenceRepository` | `T-UI-02`, `T-AN-01`, `T-PERSIST-05` | 4 shell; 7 real data / Gate 7 |
| `FR-01.2` | Dashboard: study time | `AnalyticsService`, `UI/Dashboard` | `T-AN-01`, `T-PERSIST-05` | 7 / Gate 7 |
| `FR-01.3` | Dashboard: recent sessions | `UI/Dashboard`, history read model, `PersistenceRepository` | `T-UI-02`, `T-AN-02` | 7 / Gate 7 |
| `FR-01.4` | Dashboard: quick launch | `UI/Dashboard`, `SessionManager`, `UI/StudySession` | `T-UI-02`, `T-SESS-01` | 4 shell; 7 wired / Gate 7 |
| `FR-02.1` | Sessions: create, start, pause, resume, end | `SessionManager`, `UI/StudySession` | `T-SESS-01`, `T-SESS-02`, `T-SESS-03`, `T-SESS-04`, `T-SESS-06`, `T-SESS-08` | 6 state machine; 7 complete / Gates 6–7 |
| `FR-02.2` | Sessions: subject, objective, duration and timer | `SessionManager`, `UI/StudySession` | `T-SESS-01`, `T-SESS-05` | 7 / Gate 7 (`OQ-06`, `OQ-13`) |
| `FR-03.1` | Webcam: explicit permission and preview | `CameraService`, `UI/StudySession` | `T-CAM-01`, `T-CAM-02`, `T-CAM-07` | 5 / Gate 5 |
| `FR-03.2` | Webcam: camera selection if possible | `CameraService` | `T-CAM-04` | 5 / Gate 5 |
| `FR-03.3` | Webcam: active indicator, stop | `CameraService`, `UI/AppShell` | `T-CAM-05`, `T-CAM-09` | 5 / Gate 5 |
| `FR-03.4` | Webcam: error handling | `CameraService`, `VisionWorker` | `T-CAM-02`, `T-CAM-03`, `T-CAM-06`, `T-CAM-08`, `T-MODEL-01` | 5 / Gate 5 |
| `FR-04.1` | Face analysis: face presence | `FaceAnalyzer`, `VisionWorker` | `T-FACE-01`, `T-FACE-02`, `T-FACE-03`, `T-FACE-06` | 2 prototype; 5 integration / Gates 2, 5 |
| `FR-04.2` | Face analysis: eye landmarks | `FaceAnalyzer`, `VisionWorker` | `T-FACE-01`, `T-FACE-03` | 2 prototype; 5 integration / Gates 2, 5 |
| `FR-04.3` | Face analysis: prolonged eye closure | `FaceAnalyzer`, `FocusEngine`, `VisionWorker` | `T-EYE-01`, `T-EYE-02`, `T-EYE-03`, `T-EYE-04` | 2 prototype; 5–6 / Gates 2, 5, 6 |
| `FR-04.4` | Face analysis: head orientation | `FaceAnalyzer`, `VisionWorker` | `T-FACE-03`, `T-FACE-04` | 5 / Gate 5 (scope decision `OQ-09`) |
| `FR-05.1` | Object detection: visible phone detection | `ObjectDetector`, `VisionWorker` | `T-PHONE-01`, `T-PHONE-03`, `T-PHONE-04`, `T-PHONE-05` | 1–2 research/prototype; 5 integration / Gates 1, 2, 5 |
| `FR-05.2` | Object detection: confidence threshold | `ObjectDetector` | `T-PHONE-01` | 2 prototype; 5 / Gates 2, 5 |
| `FR-05.3` | Object detection: multi-frame persistence | `ObjectDetector`, `FocusEngine` | `T-PHONE-02` | 2 prototype; 5–6 / Gates 2, 5, 6 |
| `FR-06.1` | Focus Engine: temporal analysis | `FocusEngine` | `T-FE-01`, `T-FE-03` | 2 prototype; 6 / Gates 2, 6 |
| `FR-06.2` | Focus Engine: event classification | `FocusEngine` | `T-FE-02` | 6 / Gate 6 |
| `FR-06.3` | Focus Engine: false-positive reduction | `FocusEngine`, `FaceAnalyzer`, `ObjectDetector` | `T-FE-03`, `T-EYE-03`, `T-PHONE-02` | 2 prototype; 6 / Gates 2, 6 |
| `FR-06.4` | Focus Engine: explainable score | `FocusEngine`, `AnalyticsService`, UI | `T-FE-04`, `T-FE-05`, `T-FE-06`, `T-UI-06` | 3 spec; 6 implementation / Gates 3, 6 |
| `FR-07.1` | Alerts: visual and sound | `AlertManager`, `UI/StudySession` | `T-ALERT-01`, `T-ALERT-03`, `T-ALERT-05` | 6 / Gate 6 (`OQ-08`, `OQ-23`) |
| `FR-07.2` | Alerts: cooldown | `AlertManager` | `T-ALERT-02` | 6 / Gate 6 |
| `FR-07.3` | Alerts: settings | `AlertManager`, `UI/Settings`, settings store | `T-ALERT-04` | 6 / Gate 6 (`OQ-08`) |
| `FR-07.4` | Alerts: prevention of repetitions | `AlertManager` | `T-ALERT-02` | 6 / Gate 6 |
| `FR-08.1` | Analytics: estimated focus time | `AnalyticsService`, `FocusEngine`, `PersistenceRepository` | `T-AN-01`, `T-FE-04`, `T-PERSIST-05` | 7 / Gate 7 |
| `FR-08.2` | Analytics: detected interruptions | `AnalyticsService`, `FocusEngine` | `T-AN-01`, `T-FE-02` | 7 / Gate 7 |
| `FR-08.3` | Analytics: timeline | `AnalyticsService`, `Charts`, `UI/Analytics` | `T-AN-01`, `T-AN-03` | 7 / Gate 7 |
| `FR-08.4` | Analytics: trends | `AnalyticsService`, `Charts`, `UI/Analytics` | `T-AN-01`, `T-PERSIST-05` | 7 / Gate 7 |
| `FR-09.1` | History: list | `UI/SessionHistory`, `PersistenceRepository` | `T-AN-02`, `T-PERSIST-02` | 7 / Gate 7 |
| `FR-09.2` | History: detail | `UI/SessionHistory`, `PersistenceRepository` | `T-AN-02`, `T-AN-03` | 7 / Gate 7 |
| `FR-09.3` | History: filter by subject | `UI/SessionHistory`, query layer | `T-AN-02` | 7 / Gate 7 |
| `FR-09.4` | History: comparison | `UI/SessionHistory`, `AnalyticsService` | `T-AN-02` | 7 / Gate 7 (definition `OQ-14`) |
| `FR-09.5` | History: session reports | `UI/SessionHistory` / report view, `AnalyticsService` | `T-AN-03` | 7 / Gate 7 |
| `FR-10.1` | AI Coach: local advice | `StudyCoachService`, `UI/AICoach` | `T-COACH-01`, `T-COACH-03`, `T-COACH-06` | 8 / Gate 8 |
| `FR-10.2` | AI Coach: daily/weekly summaries | `StudyCoachService`, `UI/AICoach` | `T-COACH-02` | 8 / Gate 8 |
| `FR-10.3` | AI Coach: optional interactive assistant | `StudyCoachService`, `UI/AICoach` | `T-COACH-04`, `T-COACH-05` | 8 (scope `OQ-05`; external LLM deferred, P2) / Gate 8 |
| `FR-11.1` | Privacy: camera control and settings | `CameraService`, `UI/Settings` | `T-CAM-05`, `T-UI-01`, `T-UI-03` | 5 settings; 9 audit / Gate 9 |
| `FR-11.2` | Privacy: retention | `PrivacyService`, `PersistenceRepository`, `UI/Settings` | `T-PRIV-06` | 7 (policy `OQ-11`) / Gate 7 |
| `FR-11.3` | Privacy: export | `PrivacyService` | `T-PRIV-02` | 7 / Gate 7 |
| `FR-11.4` | Privacy: deletion | `PrivacyService`, `PersistenceRepository` | `T-PRIV-03` | 7 / Gate 7 |

**FR → AC cross-reference:** FR-01 → AC-08/09/10; FR-02 → AC-07/08; FR-03 → AC-01/02; FR-04 → AC-03/04; FR-05 → AC-05; FR-06 → AC-04/05/06/10; FR-07 → AC-06; FR-08 → AC-08/10; FR-09 → AC-09/10; FR-10 → AC-10; FR-11 → AC-01/02/11/12.

## 5. Business rules and interpretation (PRD §6, page 2)

| ID | PRD rule | Planned module(s) | Planned tests | Phase / gate |
| --- | --- | --- | --- | --- |
| `BR-01` | An isolated detection is not enough to trigger an alert: apply temporal persistence and confidence thresholds. | `FocusEngine`, `ObjectDetector`, `FaceAnalyzer` | `T-EYE-03`, `T-PHONE-02`, `T-FE-01`, `T-FE-03` | 6 / Gate 6 |
| `BR-02` | A normal blink must not be treated as drowsiness; analyze closure duration. | `FaceAnalyzer`, `FocusEngine` | `T-EYE-01`, `T-EYE-02`, `T-EYE-04` | 2 prototype; 6 / Gates 2, 6 |
| `BR-03` | Phone presence does not establish that the user is using it; use wording like “téléphone détecté”. | `ObjectDetector`, UI, `StudyCoachService` | `T-PHONE-06`, `T-UI-06` | 5–8 / Gates 5, 6, 8 |
| `BR-04` | Face absence suspends face-related indicator calculation; do not automatically count that time as distraction. | `FaceAnalyzer`, `FocusEngine`, `AnalyticsService` | `T-FACE-02`, `T-FE-05` | 6 / Gate 6 (`OQ-10`) |
| `BR-05` | Looking away or turning the head does not prove distraction; these indicators are optional and must be presented cautiously. | `FaceAnalyzer`, `FocusEngine`, UI | `T-FACE-04`, `T-UI-06` | 5–6 / Gates 5, 6 (`OQ-09`) |
| `BR-06` | Focus Score is a behavioral estimate built from observed events; its formula must be documented. | `FocusEngine`, docs `FOCUS_SCORING_SPEC.md` | `T-FE-04`, `T-FE-06`, `T-UI-06` | 3 spec; 6 implementation / Gates 3, 6 |
| `BR-07` | Initial thresholds are experimental, configurable and adjusted after testing. | Settings store, `FocusEngine`, `ObjectDetector`, `FaceAnalyzer` | `T-EYE-04`, `T-PHONE-01`, `T-ALERT-04` | 2–3; 6 / Gates 2, 3, 6 |

## 6. Non-functional requirements (PRD §7, page 2)

| ID | PRD NFR | Planned module(s) | Planned tests | Phase / gate |
| --- | --- | --- | --- | --- |
| `NFR-01` | Image processing happens locally in the browser. | `CameraService`, `VisionWorker`, `ObjectDetector`, `FaceAnalyzer` | `T-PRIV-01`, `T-PERSIST-01` | 5; audited 9 / Gates 5, 9 |
| `NFR-02` | Fluid UI: heavy inference must not block the main thread. | `VisionWorker`, `CameraService` | `T-PERF-01`, `T-PERF-02` | 2 prototype; 5 / Gates 2, 5, 9 |
| `NFR-03` | Robust handling of permissions, camera loss and model errors. | `CameraService`, `VisionWorker` | `T-CAM-02`, `T-CAM-03`, `T-CAM-06`, `T-CAM-08`, `T-FACE-05`, `T-MODEL-01`, `T-PERF-05` | 5; QA 9 / Gates 5, 9 (`OQ-26`) |
| `NFR-04` | Local persistence of sessions and events. | `PersistenceRepository` | `T-PERSIST-01`, `T-PERSIST-02`, `T-PERSIST-04` | 7 / Gate 7 |
| `NFR-05` | Desktop-first responsive application, keyboard accessible. | UI shell/pages, design system | `T-UI-01`, `T-UI-03`, `T-UI-04` | 4; tested 9 / Gates 4, 9 (`OQ-03`, `OQ-15`, `OQ-29`) |
| `NFR-06` | Browser compatibility and documented fallback. | `VisionWorker`, platform support layer, docs | `T-PERF-03`, `T-CAM-07`, `T-QA-02` | 1 research; 2 prototype; 9 QA / Gates 1, 2, 9 |
| `NFR-07` | Modular architecture, automated tests and maintainable dependencies. | Whole codebase, ADRs, CI/quality scripts | `T-QA-01`, `T-QA-02`, `T-QA-03` | 3 architecture; 4 quality / Gates 3, 4, 9 |

## 7. Product summary, objectives, users and journey (PRD §§1–4, page 1)

### 7.1 Product definition and objectives

| ID | PRD statement | Planned module(s) / treatment | Planned verification | Phase |
| --- | --- | --- | --- | --- |
| `OBJ-01` | Help the user identify potential interruptions during study. | `FocusEngine`, `AnalyticsService`, `UI/SessionHistory` | `T-FE-02`, `T-AN-01`, `T-AN-03` | 6–7 |
| `OBJ-02` | Detect prolonged eye closure and possible signs of drowsiness, without diagnosis. | `FaceAnalyzer`, `FocusEngine` | `T-EYE-01`–`04`, `T-UI-06`, `T-COACH-03` | 5–6 |
| `OBJ-03` | Detect a phone when visible in the camera field of view. | `ObjectDetector` | `T-PHONE-01`–`06` | 1–2, 5 |
| `OBJ-04` | Provide configurable visual and sound alerts. | `AlertManager`, `UI/Settings` | `T-ALERT-01`–`05` | 6 |
| `OBJ-05` | Keep a local history of sessions and present understandable statistics. | `PersistenceRepository`, `AnalyticsService`, `UI/History`, `UI/Analytics` | `T-PERSIST-01`–`05`, `T-AN-01`–`03` | 7 |
| `OBJ-06` | Offer a local coach and, later, an optional interactive assistant. | `StudyCoachService`, `UI/AICoach` | `T-COACH-01`–`06`, `T-PRIV-05` | 8 (external LLM deferred, P2) |
| `PRD-01` | Product does not claim to measure attention or a person's mental state directly. | All UI, reports, `StudyCoachService` | `T-UI-06`, `T-AN-03`, `T-COACH-03`, `T-COACH-06` | 4+ continuous; audited 9 |

### 7.2 Users and context

| ID | PRD context requirement | Treatment | Planned verification | Phase |
| --- | --- | --- | --- | --- |
| `USR-01` | Initial user: a single person revising on a desktop/laptop computer; single-user first version. | No accounts/auth/multi-user features; local single-user data model | `T-PRIV-07`, code-scope review; no auth flows | 3–4 |
| `USR-02` | Targets modern desktop browsers and requires a webcam. | `CameraService`, `VisionWorker`; browser matrix in Phase 1 | `T-CAM-01`, `T-CAM-03`, `T-CAM-07`, `T-PERF-03` | 1, 5, 9 |
| `USR-03` | Camera must show the face and ideally part of the desk; phone detection depends entirely on visibility in the field of view. | Framing guidance and documentation; UI limitation messaging | `T-CAM-09`, `T-PHONE-04`, `T-UI-05` | 4–5, 10 |

### 7.3 Main user journey

| ID | PRD journey step | Planned module(s) | Planned tests | Phase |
| --- | --- | --- | --- | --- |
| `JRN-01` | Open dashboard and view recent statistics. | `UI/Dashboard`, `AnalyticsService` | `T-UI-02`, `T-AN-01` | 4 shell; 7 |
| `JRN-02` | Create a session with subject, objective and optional duration. | `UI/StudySession`, `SessionManager` | `T-SESS-01` | 7 |
| `JRN-03` | Explicitly allow webcam access and verify framing. | `CameraService`, `UI/StudySession` | `T-CAM-01`, `T-CAM-02`, `T-CAM-04`, `T-CAM-09` | 5 |
| `JRN-04` | Start session; clearly see monitoring is active. | `SessionManager`, `CameraService`, `VisionWorker`, UI | `T-SESS-02`, `T-CAM-09` | 5–6 |
| `JRN-05` | Receive visual and sound alerts according to preferences. | `AlertManager` | `T-ALERT-01`, `T-ALERT-03` | 6 |
| `JRN-06` | Pause, resume or end the session at any time. | `SessionManager`, `CameraService` | `T-SESS-03`, `T-SESS-04`, `T-SESS-06` | 6–7 |
| `JRN-07` | Consult summary, timeline and recommendations. | `AnalyticsService`, `StudyCoachService`, UI | `T-AN-01`, `T-AN-03`, `T-COACH-01`, `T-COACH-02` | 7–8 |
| `JRN-08` | Find the session in history. | `UI/SessionHistory`, `PersistenceRepository` | `T-AN-02`, `T-PERSIST-02` | 7 |

## 8. Acceptance criteria (PRD §11, page 4)

| AC ID | Verifiable criterion (PRD text, summarized faithfully) | Planned module(s) | Planned tests | Evidence / gate |
| --- | --- | --- | --- | --- |
| `AC-01` | App requests camera permission and displays the stream if granted. | `CameraService`, `UI/StudySession` | `T-CAM-01`, `T-CAM-02`, `T-CAM-07` | Phase 5 demo + test report / Gate 5 |
| `AC-02` | User can stop the stream and camera tracks are released. | `CameraService` | `T-CAM-05`, `T-CAM-06` | Phase 5 / Gate 5 |
| `AC-03` | System detects face presence and extracts necessary landmarks. | `FaceAnalyzer`, `VisionWorker` | `T-FACE-01`, `T-FACE-02`, `T-FACE-03` | Phase 2 prototype; Phase 5 / Gates 2, 5 |
| `AC-04` | Prolonged eye closure is detected with tested, documented thresholds. | `FaceAnalyzer`, `FocusEngine` | `T-EYE-01`, `T-EYE-02`, `T-EYE-03`, `T-EYE-04`, `T-FACE-03` | Phase 2 prototype; threshold doc Phase 3/5; Phase 6 / Gates 2, 3, 5, 6 |
| `AC-05` | Visible phone can be detected by the validated model; false positives are measured. | `ObjectDetector`, `VisionWorker` | `T-PHONE-01`, `T-PHONE-02`, `T-PHONE-03`, `T-PHONE-04`, `T-PHONE-05` | Benchmark Phase 2 (`OBJECT_DETECTION_BENCHMARK.md`); Phase 5/9 / Gates 1, 2, 5, 9 |
| `AC-06` | Visual and sound alerts respect settings and cooldown. | `AlertManager`, settings store | `T-ALERT-01`, `T-ALERT-02`, `T-ALERT-03`, `T-ALERT-04`, `T-ALERT-05` | Phase 6 / Gate 6 |
| `AC-07` | A session can be created, paused, resumed and ended. | `SessionManager`, `UI/StudySession` | `T-SESS-01`, `T-SESS-02`, `T-SESS-03`, `T-SESS-04`, `T-SESS-06`, `T-SESS-08` | Phase 6 state machine; Phase 7 lifecycle / Gates 6, 7 |
| `AC-08` | Events and statistics are persisted locally. | `PersistenceRepository`, `FocusEngine`, `AnalyticsService` | `T-PERSIST-01`, `T-PERSIST-05`, `T-FE-06` | Phase 7 / Gate 7 |
| `AC-09` | History remains accessible after browser reload. | `PersistenceRepository`, `UI/SessionHistory` | `T-PERSIST-02`, `T-PERSIST-03` | Phase 7 / Gate 7 |
| `AC-10` | A session report presents events and indicators without claiming to measure attention scientifically. | `AnalyticsService`, report UI, `StudyCoachService` | `T-AN-03`, `T-UI-06`, `T-FE-04`, `T-COACH-03` | Phase 6 docs; Phase 7 report; Phase 8 wording; audited Phase 9 / Gates 6, 7, 8, 9 |
| `AC-11` | No webcam image or video is sent over the network. | `CameraService`, `VisionWorker`, `PrivacyService` | `T-PRIV-01`, `T-PRIV-04`, network audit | Continuous; Phase 9 `PRIVACY_AUDIT.md` / Gates 5, 9 |
| `AC-12` | User can delete their local data. | `PrivacyService`, `PersistenceRepository`, `UI/Settings` | `T-PRIV-03` | Phase 7 / Gate 7; re-verified Phase 9 |

## 9. Architecture and target technologies (PRD §8, page 3)

> PRD caveat: these are **target choices, not validated performance**. Versions, models, licenses, compatibility and benchmark results must be verified before integration. No backend is mandatory in the initial version.

| ID | Target element | Role | Planned validation / owner | Phase / gate |
| --- | --- | --- | --- | --- |
| `TEC-01` | Frontend: React, TypeScript, Vite | Web app and UI | License audit; strict config; `T-QA-01`, `T-QA-03` | 1 audit; 4 / Gates 1, 4 |
| `TEC-02` | UI: Tailwind CSS, shadcn/ui, Lucide | Design system and components | License audit per package/assets; `T-UI-03`, `T-UI-04` | 1 audit; 4 / Gates 1, 4 |
| `TEC-03` | Camera: MediaDevices API | Local capture with permission | Official docs; `T-CAM-01`–`T-CAM-09` | 1 research; 2 proto; 5 / Gates 1, 2, 5 |
| `TEC-04` | Face analysis: MediaPipe Tasks Vision / Face Landmarker | Landmarks, eyes and head indicators | Official docs + model/code license audit; `T-FACE-01`–`06`, `T-EYE-01`–`04` | 1 research; 2 proto; 5 / Gates 1, 2, 5 (`OQ-19`) |
| `TEC-05` | Object detection: YOLO or validated alternative | Visible phone detection | `TECHNOLOGY_EVALUATION.md`, `LICENSE_AUDIT.md`, `OBJECT_DETECTION_BENCHMARK.md`; `T-PHONE-01`–`05` | 1 research; 2 proto; 5 / Gates 1, 2, 5 |
| `TEC-06` | Inference: ONNX Runtime Web | Browser execution via WASM/WebGPU depending on support | Official docs; license audit; `T-PERF-01`–`03` | 1 research; 2 proto; 5 / Gates 1, 2, 5 (`OQ-19`) |
| `TEC-07` | Isolation: Web Workers | Keep heavy inference off main thread | Official docs; `T-FACE-05`, `T-PERF-01`, `T-PERF-02` | 1 research; 2 proto; 5 / Gates 1, 2, 5 |
| `TEC-08` | Persistence: IndexedDB | Sessions, events, preferences | Official docs; `T-PERSIST-01`–`05` | 1 research; 3 schema; 7 / Gates 3, 7 |
| `TEC-09` | Charts: Recharts | Analytics and history | License audit; `T-AN-01`, `T-AN-02` | 1 audit; 4/7 / Gates 1, 4, 7 (`OQ-04`) |
| `TEC-10` | No mandatory backend in initial version; all versions/models/licenses/benchmarks verified before integration | Architecture constraint | `T-PRIV-01`, `T-QA-02`; ADRs; no backend added without approved change | 1, 3, 9 / Gates 1, 3, 9 (`OQ-24`, `OQ-30`) |

## 10. AI Study Coach (PRD §9, page 3)

| ID | PRD requirement | Planned module(s) | Planned tests | Phase / gate |
| --- | --- | --- | --- | --- |
| `COACH-01` | Local coach: deterministic recommendations based on recorded events and statistics. | `StudyCoachService` | `T-COACH-01`, `T-COACH-03`, `T-COACH-06` | 8 / Gate 8 |
| `COACH-02` | Reports: session summary, daily summary and weekly trends. | `StudyCoachService`, `AnalyticsService`, report UI | `T-COACH-02`, `T-AN-03` | 7–8 / Gates 7, 8 |
| `COACH-03` | Interactive assistant: answers about sessions and study-method advice. | `StudyCoachService`, `UI/AICoach` | `T-COACH-04`, `T-COACH-05` | 8 (scope `OQ-05`) / Gate 8 |
| `COACH-04` | External LLM is optional and added only after explicit consent. | `PrivacyService`, `StudyCoachService` | `T-COACH-05`, `T-PRIV-05` | Deferred P2; not initial MVP / Gate 8 |
| `COACH-05` | Only user-selected textual/statistical data may be shared; no webcam image or video ever. | `PrivacyService`, `StudyCoachService`, `VisionWorker` | `T-COACH-05`, `T-PRIV-01`, `T-PRIV-05` | Deferred P2; enforced from Phase 5 |

## 11. Privacy and security (PRD §10, page 3)

| ID | PRD requirement | Planned module(s) | Planned tests | Phase / gate |
| --- | --- | --- | --- | --- |
| `SEC-01` | No video recording by default. | `CameraService`, `VisionWorker`, `PersistenceRepository` | `T-PRIV-04`, `T-PERSIST-01` | 5, 7; audit 9 / Gate 9 |
| `SEC-02` | No raw images sent to a backend or external service. | `CameraService`, `VisionWorker`, `PrivacyService` | `T-PRIV-01` | 5; audit 9 / Gate 9 |
| `SEC-03` | Camera permission requested explicitly and monitoring clearly signaled. | `CameraService`, UI | `T-CAM-01`, `T-CAM-09`, `T-SESS-02` | 5–6 / Gates 5, 6 |
| `SEC-04` | Immediate camera stop available. | `CameraService`, UI | `T-CAM-05`, `T-CAM-08` | 5 / Gate 5 |
| `SEC-05` | Session data stays local by default. | `PersistenceRepository`, `AppShell` | `T-PRIV-01`, `T-PERSIST-01` | 5–7 / Gates 5, 7 |
| `SEC-06` | User can view, export and delete their history. | `UI/History`, `PrivacyService`, `PersistenceRepository` | `T-AN-02`, `T-PRIV-02`, `T-PRIV-03` | 7 / Gate 7 |
| `SEC-07` | No facial identity recognition, medical diagnosis or emotion recognition. | Scope constraint across models/UI/coach | `T-PRIV-07`, `T-UI-06`, `T-COACH-03` | Audit 9 (design constraint from Phase 1) / Gate 9 |

## 12. Out of scope for the first version (PRD §12, page 4)

| ID | Excluded item | How exclusion is enforced / justified | Planned check |
| --- | --- | --- | --- |
| `OOS-01` | Multiple accounts, authentication, team management. | Single-user local app; no auth/account modules; prohibited without owner-approved documented change. | Scope review; no auth routes/storage |
| `OOS-02` | Native mobile application. | Desktop-first web application only. | `T-UI-04`; scope review |
| `OOS-03` | Multiple cameras / multi-angle surveillance. | One selected active camera at a time. | `T-CAM-04` |
| `OOS-04` | Video recording and session replay. | No media recording/storage; events are structured data only. | `T-PRIV-04`, `T-PERSIST-01` |
| `OOS-05` | Facial recognition or person identification. | No identity models/features. | `T-PRIV-07` |
| `OOS-06` | Diagnosis of fatigue, attention or health. | Cautious wording; Focus Score is an estimate; no diagnostic claims. | `T-UI-06`, `T-COACH-03`, `T-COACH-06` |
| `OOS-07` | Forced phone blocking or control of other applications. | Browser app only observes; no device/app control. | Scope review; `T-PHONE-06` wording |
| `OOS-08` | Mandatory cloud synchronization. | Local persistence only; no backend required. | `T-PRIV-01`, `T-PERSIST-01` |

## 13. Risks and known limitations (PRD §13, page 4)

| ID | PRD risk/limitation | Mitigation / verification | Planned tests | Phase |
| --- | --- | --- | --- | --- |
| `RSK-01` | Camera cannot detect a phone that is out of frame or hidden. | Documented limitation, framing guidance, cautious wording. | `T-PHONE-04`, `T-CAM-09`, `T-UI-06` | 4–5, 10 |
| `RSK-02` | Performance depends on lighting, framing, resolution and hardware. | Define target hardware/browser matrix; benchmark on defined scenarios. | `T-FACE-03`, `T-PERF-01`, `T-PERF-02`, `T-PERF-05` | 1–2, 9 |
| `RSK-03` | Glasses, movements and occlusions can degrade eye tracking. | Robustness test matrix; cautious thresholds; no medical claims. | `T-FACE-03`, `T-EYE-01`–`04` | 2, 5–6, 9 |
| `RSK-04` | WebGPU is not available everywhere; WASM/CPU fallback must be studied. | Phase 1 compatibility research; Phase 2 WASM vs WebGPU comparison; documented fallback. | `T-PERF-03`, `T-CAM-07` | 1–2, 5, 9 |
| `RSK-05` | Browsers may suspend some processing in the background. | Research behavior; define session/timer semantics for hidden tab. | `T-PERF-04`, `T-SESS-07` | 1, 6–7, 9 |
| `RSK-06` | Sound alerts may require prior user interaction. | Explicit sound enable/unlock; visual-only fallback status. | `T-ALERT-03` | 6, 9 |
| `RSK-07` | Models and weights may have different licenses; mandatory audit. | Separate audit of code, packages, weights, assets, datasets before integration/download. | `T-QA-02`; `LICENSE_AUDIT.md` | 1 / Gate 1 |

## 14. Success measures (PRD §14, pages 4–5)

No numeric targets are given in the PRD. Targets require owner approval and research evidence (`OQ-16`, `OQ-20`, `OQ-24`).

| ID | PRD success measure | Planned measurement | Phase / gate |
| --- | --- | --- | --- |
| `MS-01` | Precision, recall and F1 on a documented test set for phone detection. | `T-PHONE-05`; `OBJECT_DETECTION_BENCHMARK.md` records corpus, protocol, metrics. | 2 / Gate 2 |
| `MS-02` | False-positive alerts per hour of session. | `T-ALERT-06`; documented scenario protocol. | 6, re-run 9 / Gates 6, 9 |
| `MS-03` | Inference latency and effective analysis frequency. | `T-PERF-01`; `PERFORMANCE_REPORT.md`. | 2 prototype; 9 final / Gates 2, 9 |
| `MS-04` | Memory and CPU usage on a defined target machine. | `T-PERF-02`; target machine approved in `OQ-17`. | 2; 9 / Gates 2, 9 |
| `MS-05` | Reliability of persistence and session restoration. | `T-PERSIST-02`, `T-PERSIST-03`, `T-PERSIST-04`, `T-SESS-07`. | 7; 9 / Gates 7, 9 |
| `MS-06` | Number of camera failures and recovery quality. | `T-CAM-02`, `T-CAM-03`, `T-CAM-06`, `T-CAM-08`, `T-PERF-05`. | 5; 9 / Gates 5, 9 |
| `MS-07` | Perceived usefulness of reports and recommendations, via user testing. | `T-QA-04`; usability protocol in Phase 9/10; results recorded honestly. | 9–10 / Gates 9, 10 |

## 15. Technical decisions remaining to validate (PRD §15, page 5)

| ID | Open technical decision | Resolution owner / document | Planned evidence | Phase / gate | Open question |
| --- | --- | --- | --- | --- | --- |
| `TD-01` | Exact object-detection model and weight license. | Phase 1 `LICENSE_AUDIT.md` + `TECHNOLOGY_EVALUATION.md`; owner approval required | Official license texts and model cards; `T-QA-02` | 1 / Gate 1 | `OQ-18` |
| `TD-02` | Actual performance on target hardware and selected browsers. | Phase 2 `PERFORMANCE_REPORT.md`; target baseline approved | `T-PERF-01`, `T-PERF-02`, `T-PERF-03` | 1–2 / Gates 1, 2 | `OQ-17`, `OQ-25` |
| `TD-03` | Temporal thresholds for eye closure and phone persistence. | Phase 2 prototypes; Phase 3 `FOCUS_SCORING_SPEC.md` / rules docs; calibrated in 6 | `T-EYE-01`–`04`, `T-PHONE-02`, `T-FE-03` | 2–3, 6 / Gates 2, 3, 6 | `OQ-21` |
| `TD-04` | Focus Score formula and calibration. | Phase 3 `FOCUS_SCORING_SPEC.md`; owner approval | `T-FE-04`, `T-FE-05`, `T-FE-06`, `T-UI-06` | 3; 6 / Gates 3, 6 | `OQ-22` |
| `TD-05` | Minimum browser support and fallback strategy. | Phase 1 `TECHNOLOGY_EVALUATION.md`; owner approves matrix | `T-PERF-03`, `T-CAM-07` | 1–2; 9 / Gates 1, 2, 9 | `OQ-17` |
| `TD-06` | Possible need for a backend in a later version. | Not in initial scope; requires documented owner-approved change | Architecture review; `TEC-10` | Deferred (post-MVP) | `OQ-24` |

## 16. Definition of success (PRD page 5) → trace

| Element of PRD success definition | Trace |
| --- | --- |
| User can complete a revision session with locally processed webcam | `JRN-01`–`08`, `FR-02`, `FR-03`, `AC-01`, `AC-02`, `AC-07`, `AC-11` |
| Receive cautious, configurable alerts | `FR-07`, `BR-01`–`03`, `AC-06`, `T-ALERT-01`–`05` |
| Consult explainable events and statistics | `FR-06`, `FR-08`, `BR-06`, `AC-08`, `AC-10`, `T-FE-04`–`06`, `T-AN-01`–`03` |
| Retrieve or delete history | `FR-09`, `FR-11.4`, `AC-09`, `AC-12`, `T-PERSIST-02`, `T-PRIV-03` |
| No video transmission | `SEC-02`, `AC-11`, `T-PRIV-01`, `T-PRIV-04` |

## 17. Roadmap phase and gate coverage

| Phase | Roadmap deliverables | Gate | Status (2026-12-24) |
| --- | --- | --- | --- |
| 0 — Initialisation et lecture des spécifications | `REQUIREMENTS_TRACEABILITY.md`, `OPEN_QUESTIONS.md`, `docs/`, `research/technical-discovery/` | Gate 0: requirements and open questions understood; no product code | **Completed; Gate 0 approved by owner (“go”, 2026-12-24).** |
| 1 - Recherche technique et vérification des licences | `RESEARCH_OVERVIEW.md`, `TECHNOLOGY_EVALUATION.md`, `LICENSE_AUDIT.md`, `TECHNICAL_RISKS.md` | Gate 1: recommended stack justified; no uncertain-license model/package integrated | **Deliverables accepted; owner approved Gate 1 on 2026-12-24 and authorized Phase 2.** |
| 2 - Prototypes de faisabilité isolés | Independent prototypes; `CAMERA_FEASIBILITY.md`, `COMPUTER_VISION_FEASIBILITY.md`, `OBJECT_DETECTION_BENCHMARK.md`, `PERFORMANCE_REPORT.md` | Gate 2: critical functions demonstrated on target machine; limits/performance documented | **Completed 2026-12-25; Gate 2 approved by owner (“i approve all”, 2026-12-25) including OQ-31 CSP/network guard, revised OQ-18 EfficientDet-Lite0 int8 primary + YOLOS excluded, OQ-17 baseline, OQ-19 budget, OQ-20 corpus expansion.** |
| 3 - Architecture et conception détaillée | `ARCHITECTURE.md`, `DATA_MODEL.md`, `EVENT_TAXONOMY.md`, `FOCUS_SCORING_SPEC.md`, `ADR/` | Gate 3: architecture, data flows and module contracts approved before main implementation | **Deliverables completed 2026-12-25 under `docs/architecture/`; Gate 3 approved by owner (“approved go”, 2026-12-25), all proposed defaults accepted.** |
| 4 — Fondation de l'application | App shell, design system, quality scripts, base tests, pages with clearly identified demo data | Gate 4: build, lint, typecheck, tests pass; no fake data shown as real | **Completed 2026-12-25 at repo root: React/TS/Vite shell, accessible routing/layout, design-system components, six demo-labeled pages, loading/error states, ESLint/Prettier/TypeScript/Vitest tooling; verified typecheck, lint, format check, Vitest tests, build and production preview smoke. Gate 4 approved by owner (“approved go”, 2026-12-25); Phase 5 authorized.** |
| 5 — Webcam et moteur Computer Vision | `CameraService`, `VisionWorker`, `FaceAnalyzer`, `ObjectDetector`, tests, validation report | Gate 5: local-only video flow; camera and detection tested and cleanly stoppable | **Implemented and verified 2026-12-25: `BrowserCameraService`, classic `VisionWorker` hosting self-hosted MediaPipe Face Landmarker + EfficientDet-Lite0 int8 (CPU), `FrameSampler` (4 Hz, single in-flight, no queue), `VisionWorkerClient`, `VisionStabilizer` (memory-only structured events; replaced in Phase 6 by FocusEngine), strict CSP + runtime network guard, camera + diagnostic UI on Session d’étude, `PHASE5_VALIDATION.md`. Evidence: 106 Vitest tests passed, typecheck/lint/format/build passed, 26/26 browser assertions in Edge 159 against the strict-CSP preview build with zero external requests. Gate 5 approved by owner (“approved go”, 2026-12-25); Phase 6 authorized.** |
| 6 — Focus Engine et alertes | `FocusEngine`, `AlertManager`, configurable rules, temporal tests, score docs | Gate 6: normal and edge scenario tests; false-positive rate measured on documented protocol | **Implemented and verified 2026-12-25: canonical `FocusEngine` (`face_absent`, `eyes_closed_prolonged`, `phone_detected`, opt-in disabled-by-default `head_orientation_changed`; uncertain candidates in-memory only), `computeFocusScore` (`focus-score-v1`), `SessionMetrics`, `AlertManager` + synthesized `WebAudioService` (one alert/occurrence, cooldown, explicit unlock, non-fatal sound failure), in-memory `SettingsStore` + Settings rules UI, `SessionManager` state machine + real Session workspace and global alert host, `PHASE6_VALIDATION.md`. Evidence: 240 Vitest tests passed, typecheck/lint/format/build passed, 7-negative-hour protocol = 0 false-positive events/alerts (0/hour) with 2 positive controls, 20/20 browser assertions in Edge 159 (real sound unlock/playback, pause/resume, hidden-tab auto-pause, available & partial scores, zero external requests). Gate 6 approved by owner (“approved go”, 2026-12-25); Phase 7 authorized.** |
| 7 — Sessions, stockage et analytics | `SessionManager` persistence, `IndexedDbPersistenceRepository`, `PersistentSettingsStore`, `BrowserSessionLock`, `AnalyticsService`, `PrivacyService`, real Dashboard/Analytics/History pages, persistence tests | Gate 7: completed session available after restart; delete and export work; migrations tested | **Implemented and verified 2026-12-25: IndexedDB `focusmind` schema v1 + versioned migrations + typed errors + structured-only validation, atomic checkpoints, settings persistence/repair, startup recovery as `completed`/`interrupted` without extrapolation, Web Locks + lease fallback single-active-session lock, local-time/ISO-week analytics with activeMs-weighted period score and estimated-focus sums, real Dashboard/Analytics/History reports/timeline/comparison/subject filter/pagination, JSON v1 export download, confirmation-gated cascade single/all deletion, retention pruning, `PHASE7_VALIDATION.md`. Evidence: 304 Vitest tests (30 files) passed, typecheck/lint/format/build passed, **12/12 browser assertions** in Edge 159 with persistent-profile browser restart, real Web Locks second-tab block, reload recovery, export download content, retention prune, delete/delete-all persistence, zero external requests and structured-only IndexedDB. `fake-indexeddb@6.2.9` (Apache-2.0) added as devDependency. Gate 7 approved by owner (“go”, 2026-12-25); Phase 8 authorized.** |
| 8 — AI Study Coach | `StudyCoachService` pure functions, `AICoachPage`, recommendation rules, daily/weekly summaries, local assistant, tests | Gate 8: recommendations traceable to data; no external transfer without consent | **Implemented and verified 2026-12-25: pure deterministic `StudyCoachService` (5 data-grounded rules with session/event IDs + computed values, daily summary, current/previous ISO-week trend + 4-week buckets, subject breakdown, local keyword assistant over 8 fixed intents with local sources, explicit unknown/no-data answers, no invented advice; external LLM deferred P2/OQ-05 with no network path), real Coach page (daily/weekly/4-week tables, Observation/Piste de méthode/Sources locales with `/history?session=` links, local assistant with example questions/conversation/sources/clear/validation, loading/error/empty states, local-only/no-external-LLM disclosure and disclaimers), removal of demo banner/data, expanded copy guardrails, `PHASE8_VALIDATION.md`. Evidence: 323 Vitest tests (32 files) passed, typecheck/lint/format/build passed, **11/11 browser assertions** in Edge 159 (empty Coach state, two real persisted sessions, daily/weekly summaries, traceable `positive_routine` recommendation, assistant weekly/phone/recommendations/score/subjects/unknown answers, zero external requests, strict CSP/COOP/COEP, guard blocked 0). No new packages/assets. Gate 8 approved by owner (“make all the phases done”, 2026-12-25); Phases 9–10 authorized.** |
| 9 — Assurance qualité, sécurité et performance | `TEST_PLAN.md`, `QA_REPORT.md`, `PRIVACY_AUDIT.md`, `PERFORMANCE_REPORT.md`, release checklist | Gate 9: PRD acceptance criteria validated or gaps explicitly documented | **Implemented and verified 2026-12-25 (Gate 9 pending owner sign-off):** `docs/qa/{TEST_PLAN,QA_REPORT,PRIVACY_AUDIT,PERFORMANCE_REPORT,RELEASE_CHECKLIST}.md`; `scripts/validation/phase9-qa-validation.cjs` **16/16 assertions** in Edge 159 (camera denied/missing/busy + stream loss, baseline score 100, 6 routes × 4 viewports accessibility/overflow/contrast/keyboard/mobile menu, 9 robustness fixtures, performance normal 4.02 fps / 4× throttle 4.04 fps with 0 skipped/stale/worker/long tasks, zero external requests + strict CSP/COOP/COEP); `scripts/validation/phase9-static-audit.mjs` **0 static/CSP/production-license violations**, 51 production packages all permissive, 0 missing licenses; generated `docs/legal/THIRD_PARTY_NOTICES.md`; fixes for Settings mobile overflow and session overlay contrast; AC-01–AC-12 assessed with explicit field/hardware/Tier-2 gaps; `PHASE9_VALIDATION.md`. Evidence: `evidence/phase9/{qa-browser,qa-summary,static-audit}.json`. |
| 10 — Packaging, documentation et livraison | `README.md`, `USER_GUIDE.md`, `DEVELOPER_GUIDE.md`, production build, release notes | Gate 10: app reproducible, documented, tested on clean install | **Implemented and verified locally 2026-12-25 (Gate 10 pending owner sign-off):** version `1.0.0`; root `README.md`, `USER_GUIDE.md`, `DEVELOPER_GUIDE.md`, `RELEASE_NOTES.md`; `docs/DEPLOYMENT.md`; `docs/screenshots/` (9 real captures with synthetic validation data); `docs/legal/THIRD_PARTY_NOTICES.md`; `scripts/validation/phase10-clean-install.mjs` passed all steps (clean copy → `npm ci` 284 pkgs → `prepare-assets` fresh hash-verified model downloads → typecheck → lint → format check → 323 tests → build; clean `dist/` 30 files byte-identical to working tree); final gates 32 files/323 tests passed. No commit/tag/push or hosting configured; `PHASE10_VALIDATION.md`, `evidence/phase10/clean-install.json`. |

### 17.1 Phase 5 executed verification evidence (2026-12-25)

**Environment:** Windows 11, Node 24.18.0, npm 12.2.3, Microsoft Edge 159.0.4402.78 (Playwright headless `msedge`), Vite 8.4.6 preview with strict CSP, `@mediapipe/tasks-vision@1.5.0` pinned and self-hosted (model SHA-256 re-verified by `npm run prepare-assets`).

**Executed commands and results:**
- `npm run typecheck` — passed.
- `npm run lint` — passed (0 problems).
- `npm run format:check` — passed.
- `npm run test` — **10 files, 106 tests passed** (`camera-service` 19, `network-guard` 15, `vision-worker-client` 16, `vision-stabilizer` 14, `App` 11, `face-metrics` 8, `StudySessionPage` 8, `frame-sampler` 7, `phone-metrics` 5, `ErrorBoundary` 3).
- `npm run build` — passed (Vite 8.4.6; main chunk 334.94 kB / 107.69 kB gzip; session page 46.04 kB / 12.19 kB gzip).
- `node scripts/validation/phase5-browser-validation.cjs` — **26/26 assertions passed** against the production preview build in Edge; raw evidence in `research/technical-discovery/evidence/phase5/` (`summary.json`, `browser-face-fixture.json`, `browser-phone-fixture.json`, `browser-extra-scenarios.json`, screenshots). Report: `research/technical-discovery/PHASE5_VALIDATION.md`.

| Evidence area | Executed tests / evidence | Result | Planned test IDs covered / partial | Not yet evidenced (deferred) |
| --- | --- | --- | --- | --- |
| Camera lifecycle & permissions | `camera-service.test.ts`, `StudySessionPage.test.tsx` (camera tests), browser face/phone fixtures + extra scenarios | Explicit click → 640×480 preview, active indicator, stop/restart, global stop; zero external requests | `T-CAM-01`, `T-CAM-02` (denied browser + unit), `T-CAM-04` (unit/UI device selection), `T-CAM-05`, `T-CAM-07` (unit + secure-context browser), `T-CAM-09` | `T-CAM-03` real missing/busy device only mapped in unit tests; `T-CAM-06`/`T-CAM-08` native unplug/revocation mid-session not automated (track `ended`/`mute` unit-tested); physical webcam re-check in Phase 9 |
| Face, eyes, temporal rules | `face-metrics.test.ts`, `vision-stabilizer.test.ts`, `StudySessionPage.test.tsx`, browser fixtures | Face detected on portrait fixture (blink 0.231, EAR 0.309); absence confirmed at 1.5 s with suspended face indicators; normal blink/intermittent closure produce no event; prolonged closure confirmed at 1.5 s and ended on 0.25 s open evidence (synthetic sequences) | `T-FACE-01`, `T-FACE-02`, `T-FACE-04` (opt-in indicator only), `T-FACE-06`, `T-EYE-01`–`04` (unit; browser face fixture shows no spurious closure event) | `T-FACE-03` robustness matrix not repeated; no real blink/prolonged-closure video calibration; head orientation sensitivity not yet tested on varied real poses; thresholds remain experimental (OQ-21) |
| Phone detection & false-positive control | `phone-metrics.test.ts`, `vision-stabilizer.test.ts`, browser phone fixture + face fixture | Phone fixture: confirmed score 0.801 after 3/5 positive samples, wording "Téléphone détecté (observation)", cleared/ended on stop; face fixture score 0.059 → no phone event (no FP); isolated frames ignored in unit tests | `T-PHONE-01`, `T-PHONE-02`, `T-PHONE-03` (browser face fixture + unit negatives), `T-PHONE-04` (visibility limitation documented in UI/report), `T-PHONE-06` | `T-PHONE-05` larger benchmark corpus (OQ-20) still pending; Phase 2 smoke corpus only |
| Worker, sampling and model errors | `vision-worker-client.test.ts`, `frame-sampler.test.ts`, browser fixtures + model-failure/stop-during-analysis scenarios | Classic worker + self-hosted WASM/models; ~16 frames per ~3.6 s window, 0 skipped/stale/errors; startup timeout, shutdown timeout, crash, stale generation, partial issues unit-tested; missing model aborts with `VISION_MODEL_LOAD_FAILED` and releases camera/track; global stop mid-analysis leaves no error | `T-FACE-05`, `T-MODEL-01`, `T-PERF-01` (queue/effective 4 Hz aspect), `T-PERF-05` partial | `T-PERF-01` full latency benchmark (single-run figures only), `T-PERF-02` CPU/memory, `T-PERF-03` WebGPU fallback (CPU-only MVP), `T-PERF-04` hidden-tab semantics (Phase 6/7), `T-ALERT-*`, `T-FE-*` (Phase 6) |
| Local-only processing, CSP and privacy | `network-guard.test.ts`, browser audit, code scope review | Zero external requests in every browser scenario; strict CSP/COOP/COEP on worker/WASM/model responses; main + worker guard counters; no storage/recording APIs; only compact structured observations displayed (events memory-only) | `T-PRIV-01` (Phase 5 layer), `SEC-01`/`SEC-02` (Phase 5 environment), `T-PRIV-04` (no raw recording), `T-UI-06` partial (phone/absence wording audited in UI + report) | `T-PRIV-02`/`03` export/delete and `T-PERSIST-*` (Phase 7); `T-PRIV-07` final prohibited-capability audit and full `PRIVACY_AUDIT.md` (Phase 9); OQ-31 telemetry re-audit on upgrades/Phase 9 |
| Quality gates | Commands above | All pass | `T-QA-01` (build/lint/typecheck/tests), `T-QA-02` partial (LICENSE_AUDIT §9) | `T-QA-03` clean-install reproducibility (Phase 10), `T-QA-04` usability (Phase 9/10), full transitive license inventory and notices (Phases 9–10) |

**Gate 4:** owner approved with “approved go” (2026-12-25); Phase 5 was authorized. **Gate 5 approved with “approved go” (2026-12-25); Phase 6 was authorized.** The Phase 5 tests listed above are the historical Phase 5 record; in Phase 6 the `VisionStabilizer` module/tests and the Phase 5 diagnostic-only `StudySessionPage` test file were replaced by `FocusEngine` and the session workspace (coverage expanded in §17.2).

### 17.2 Phase 6 executed verification evidence (2026-12-25)

**Environment:** Windows 11, Node 24.18.0, npm 12.2.3, Microsoft Edge 159.0.4402.78 (Playwright headless `msedge`), Vite 8.4.6 preview with strict CSP, `@mediapipe/tasks-vision@1.5.0` self-hosted.

**Executed commands and results:**
- `npm run typecheck` — passed.
- `npm run lint` — passed (0 problems).
- `npm run format:check` — passed.
- `npm run test` — **21 files, 240 tests passed** (`session` 43, `focus-engine` 22, `camera-service` 19, `alert-manager` 16, `vision-worker-client` 16, `focus-score` 15, `session-manager` 15, `network-guard` 15, `settings` 11, `App` 11, `face-metrics` 8, `StudySessionPage` 8, `frame-sampler` 7, `audio-service` 6, `SettingsPage` 6, `phone-metrics` 5, `settings-store` 5, `session-metrics` 4, `copy-guardrails` 4, `ErrorBoundary` 3, `false-positive-protocol` 1).
- `npm run build` — passed (Vite 8.4.6; main chunk 411.90 kB / 127.76 kB gzip; session page ~28 kB; settings page ~14 kB; chart chunk unchanged ~430 kB).
- Deterministic false-positive protocol (run inside `npm run test`) → `research/technical-discovery/evidence/phase6/false-positive-protocol.json`: 7 negative scenario-hours / 100,800 observations through real FocusEngine + AlertManager produced **0 false-positive confirmed events and 0 false-positive alerts (0/hour)**; 2 positive controls produced 1 phone event + 1 alert and 1 eye-closure event + 1 alert.
- `node scripts/validation/phase6-browser-validation.cjs` — **20/20 assertions passed** against the production preview build in Edge; raw evidence in `research/technical-discovery/evidence/phase6/` (`browser-face-session.json`, `browser-phone-session.json`, `browser-summary.json`, screenshots). Report: `research/technical-discovery/PHASE6_VALIDATION.md`.

| Evidence area | Executed tests / evidence | Result | Planned test IDs covered / partial | Not yet evidenced (deferred) |
| --- | --- | --- | --- | --- |
| Session state machine & orchestration | `session.test.ts`, `session-manager.test.ts`, `StudySessionPage.test.tsx`, browser face/hidden/phone scenarios | Start/pause/resume/end; error→retry/discard; cancel initial start; hidden-tab auto-pause + no auto-resume; shell camera stop → paused; timer freeze; in-memory summary; worker reused on resume | `T-SESS-01`, `T-SESS-02`, `T-SESS-03`, `T-SESS-04`, `T-SESS-06`, `T-SESS-08`; `T-SESS-05` partial (planned duration/remaining display shown in browser; overtime path code-only) | `T-SESS-07` reload/crash recovery and persistence (Phase 7); cross-tab single-session lock (OQ-28, Phase 7) |
| FocusEngine temporal rules & false-positive control | `focus-engine.test.ts`, `false-positive-protocol.test.ts`, browser face/phone fixtures | Four event types; normal blink/isolated/2-frame/sub-threshold noise → no events; sustained closure/phone persistence → confirmed events; gap/ordering/boundary rules; uncertain diagnostics never alert/score; 7 simulated scenario-hours 0 FP alerts; browser phone + face-absence events confirmed and closed | `T-FE-01`, `T-FE-02`, `T-FE-03`, `T-FE-05`; `T-EYE-01`–`04`; `T-PHONE-01`–`04`, `T-PHONE-06`; `T-FACE-02`, `T-FACE-04`, `T-FACE-06` | `T-FACE-03` robustness on real varied poses/video; `T-PHONE-05` larger annotated corpus (OQ-20); real-world false-positive rate (OQ-16/OQ-20/Phase 9); head-orientation real-pose validation; uncertainty display UI |
| Focus Score v1 & explainability | `focus-score.test.ts`, `session-metrics.test.ts`, `StudySessionPage.test.tsx`, `ScorePanel` browser checks | Examples A–E, boundary/clamping/partial renormalization; confirmed-only aggregation; live provisional + final score panels with status, components, weights, penalties, reasons, formula version and behavioral-estimate disclaimer; browser face = 100 available, phone fixture = partial with weight 100/0 and exposure 100 % | `T-FE-04`, `T-FE-06`; `BR-06`/`AC-10` for Phase 6 surfaces; `T-UI-06` partial | Persisted/checkpoint metrics & recovery recomputation (Phase 7); daily/weekly aggregation analytics (Phase 7, OQ-12); calibration/interpretability study (Phase 9) |
| Alerts, cooldown, repetition & audio | `alert-manager.test.ts`, `audio-service.test.ts`, `SettingsPage.test.tsx`, `StudySessionPage.test.tsx`, browser phone scenario | Confirmed-only rules, default matrix, duplicate guard, per-type cooldown, re-alert after cooldown, visual auto-expiry/dismiss, no-channel rules, sound preference + explicit gesture unlock, played / failed_not_unlocked / failed_other outcomes, real Web Audio unlock + played in headless Edge, one alert per phone occurrence and visual fallback unchanged | `T-ALERT-01`–`05`; `T-ALERT-06` partial (synthetic protocol 7 hours → 0 false alerts/hour) | Real-world/field alert FP rate and audible listening check; Firefox/Safari audio behavior; persisted AlertRecords and dedupe across reload (Phase 7) |
| Configurable rules & settings | `settings.test.ts`, `settings-store.test.ts`, `SettingsPage.test.tsx`, browser Settings edits | Canonical defaults, ranges, hysteresis/phone invariants, nested patch merge, immutable session snapshot; real Settings UI sound unlock/failure, volume, per-event enabled/visual/sound controls, cooldown presets, threshold commit/clamp and head-orientation toggle; in-memory scope disclosed | Configurable thresholds/rules (FR-07.3 partial); `T-EYE-04` (config validation); Phase 6 settings subset | Settings persistence via IndexedDB (Phase 7); all remaining thresholds only in code/normalizer (not all exposed in UI); retention/export/delete controls remain disabled previews |
| Privacy, wording & quality gates | `copy-guardrails.test.ts`, browser network/CSP audit, commands above | Forbidden-claim regex audit passes; cautious phone/eye/head wording; memory-only disclosures; zero external requests; strict CSP/COOP/COEP on worker/WASM/model responses; guard blocked 0; no app console/page errors | `T-UI-06` (Phase 6 copy), `T-PRIV-01`/`T-PRIV-04` (Phase 6 layer), `T-QA-01`, `T-QA-02` partial | Export/delete/retention and IndexedDB no-media audit (Phase 7); full `PRIVACY_AUDIT.md`, prohibited-capability audit, performance/QA field protocols (Phase 9); clean-install reproducibility (Phase 10) |

**Gate 5 approved by owner (“approved go”, 2026-12-25). Gate 6 approved by owner (“approved go”, 2026-12-25); Phase 7 authorized.** Phase 6 implementation choices were confirmed at Gate 6 (opt-in head-orientation thresholds, settings shape consolidation, async `AlertManager.onEvents`, unchanged score defaults); the memory-only Phase 6 boundary was superseded by Phase 7 persistence (see §17.3).

### 17.3 Phase 7 executed verification evidence (2026-12-25)

**Environment:** Windows 11, Node 24.18.0, npm 12.2.3, Microsoft Edge 159.0.4402.78 (Playwright headless persistent profile `msedge`), Vite 8.4.6 preview with strict CSP, `@mediapipe/tasks-vision@1.5.0` self-hosted, `fake-indexeddb@6.2.9` (devDependency, Apache-2.0).

> Historical note: Phase 7 ran 30 files / 304 tests at Gate 7; the total after Phase 8 is 32 files / 323 tests.

**Executed commands and results:**
- `npm run typecheck` — passed.
- `npm run lint` — passed (0 problems).
- `npm run format:check` — passed.
- `npm run test` — **30 files, 304 tests passed** (new/expanded Phase 7 tests: `indexeddb-repository` 17, `analytics-service` 9, `privacy-service` 8, `session-manager-persistence` 9, `session-lock` 4, `persistent-settings-store` 5, `DashboardPage` 3, `AnalyticsPage` 3, `SessionHistoryPage` 2, `SettingsPage` 10, plus updated `StudySessionPage`, `App`, `copy-guardrails`, `session-manager`, `settings`).
- `npm run build` — passed (Vite 8.4.6; main `index` 458.33 kB / 139.45 kB gzip; charts chunk 430.67 kB / 121.03 kB gzip; `AnalyticsPage` 37.35 kB / 12.51 kB gzip; `StudySessionPage` 20.22 kB / 4.75 kB gzip; `SettingsPage` 16.62 kB / 4.09 kB gzip; `SessionHistoryPage` 14.01 kB / 4.13 kB gzip; `DashboardPage` 6.96 kB / 2.67 kB gzip).
- `node scripts/validation/phase7-browser-validation.cjs` — **12/12 assertions passed** against the production preview build in Edge with a persistent profile across two launches; raw evidence in `research/technical-discovery/evidence/phase7/` (`browser-launch1.json`, `browser-launch2.json`, `browser-export.json`, `browser-summary.json`, 10 screenshots). Report: `research/technical-discovery/PHASE7_VALIDATION.md`.

| Evidence area | Executed tests / evidence | Result | Planned test IDs covered / partial | Not yet evidenced (deferred) |
| --- | --- | --- | --- | --- |
| IndexedDB persistence, schema & migrations | `indexeddb-repository.test.ts`, browser IDB audit after session and after restart | Schema v1 stores/indexes; structured-only stores; forbidden media keys rejected/absent; export bundle consistent; cascade delete/delete-all/prune; synthetic v1→v2 migration preserves data; failing migration abort preserves v1; `VersionError`/blocked/`versionchange` handled; corrupted meta/settings repaired | `T-PERSIST-01`, `T-PERSIST-03`, `T-PRIV-04` (storage layer), `T-PRIV-06` (policy); `T-UI-05` no-media wording | Real disk-quota/eviction field tests (`T-PERSIST-04` logic mapped in unit + storage-failure session test); no production v2 schema yet |
| Session checkpoints, recovery & cross-tab lock | `session-manager-persistence.test.ts`, `session-lock.test.ts`, browser launch 1 (abrupt reload + second tab) | 5 s + event/state checkpoints persisted; starting/active/paused/error/completed records with events/alerts; storage failure keeps in-memory summary and never marks saved; cancel removes never-active starting record; reload recovery closes open events at last checkpoint, preserves observed time, recomputes score at boundary, no extrapolation; second tab blocked via real Web Locks (no camera); lock released; lease fallback unit-tested | `T-SESS-07`, `T-PERSIST-02` (recovery layer), `T-PERSIST-04` (degradation), OQ-28 lock; `T-FE-06` persisted/recovered metrics | OS crash/power loss not automated (page reload used); localStorage fallback not cross-browser tested; error/discard record retention policy noted for Gate 7 |
| Analytics, reports, timeline, comparison & subject filter | `analytics-service.test.ts`, `DashboardPage/AnalyticsPage/SessionHistoryPage` tests, browser Dashboard/History after restart | Local day boundaries, ISO Monday weeks, local `createdAt` anchor, activeMs-weighted period score, estimated-focus sum, insufficient/partial/recovered counts, subject/range filters, daily/weekly series, confirmed-only timeline, comparison deltas with null handling; real pages loading/empty/error states | `T-PERSIST-05`, `T-AN-01`, `T-AN-02`, `T-AN-03`, `T-UI-02`, `FR-01`/`FR-08`/`FR-09` UI data paths | Very large histories/perf and comparison beyond loaded pages; advanced comparison forms remain P2 (OQ-14) |
| Export, single/all deletion & retention | `privacy-service.test.ts`, `SettingsPage.test.tsx`, browser launch 2 (download content, confirmations, reload persistence, seeded old-session prune) | Local timestamped JSON v1 bundle with sessions/events/alerts/settings and no media/import; `EXPORT_FAILED` mapping; confirmation-gated cascade single deletion keeping settings; confirmation-gated delete-all restoring default settings; retention null default / ≥7 days pruned on startup and after completed sessions; active sessions guarded | `T-PRIV-02`, `T-PRIV-03`, `T-PRIV-06`, `T-PERSIST-02`; `AC-08`/`AC-09`/`AC-12`; `T-UI-05` | Import/restore not implemented by design (OQ-11); quota-exceeded browser scenario not forced in real browser; exported file handling remains user-managed |
| Settings persistence & data controls | `persistent-settings-store.test.ts`, `SettingsPage.test.tsx`, browser reload/restart | Defaults seeded; updates flushed in order; normalized/out-of-range and corrupted settings repaired with warning and persisted; load/write failures reported without silent overwrite; retention/export/delete UI; delete-all blocked while active | Settings persistence (Phase 6/7 scope), `T-PRIV-06`, `T-UI-05` | Camera selector and appearance settings remain labeled demo previews; not all thresholds exposed in UI |
| Privacy, wording & quality gates | `copy-guardrails.test.ts`, browser network/CSP audit, commands above | Centralized French copy; cautious phone/eye/head wording; local-persistence/no-media/no-extrapolation disclosures; zero external requests across two launches; strict CSP/COOP/COEP on 16 worker/WASM/model headers; 0 guard leaks, 0 unexpected console/page errors; demo banner only on Coach page | `T-UI-06` (Phase 7 copy), `T-PRIV-01`/`T-PRIV-04` (Phase 7 layer), `T-QA-01`, `T-QA-02` partial | Full `PRIVACY_AUDIT.md`, prohibited-capability audit, real-world false-positive/field protocols, Firefox/Safari, clean-install reproducibility and third-party notices (Phases 9–10) |

**Gate 6 approved by owner (“approved go”, 2026-12-25). Gate 7 approved by owner (“go”, 2026-12-25); Phase 8 authorized.** Phase 7 implementation notes requiring Gate 7 acknowledgment (repository extensions `listSubjects`/`commitCheckpoint`, local `createdAt` period anchor, recovered metrics boundary, error-record retention, delete-all active guard, lock fallback limits, no import) are listed in `PHASE7_VALIDATION.md` §2 and were accepted at Gate 7.

### 17.4 Phase 8 executed verification evidence (2026-12-25)

**Environment:** Windows 11, Node 24.18.0, npm 12.2.3, Microsoft Edge 159.0.4402.78 (Playwright headless `msedge`), Vite 8.4.6 preview with strict CSP, `@mediapipe/tasks-vision@1.5.0` self-hosted, `fake-indexeddb@6.2.9` devDependency.

**Executed commands and results:**
- `npm run typecheck` — passed.
- `npm run lint` — passed (0 problems).
- `npm run format:check` — passed.
- `npm run test` — **32 files, 323 tests passed** (`study-coach-service` 14, `AICoachPage` 4, `copy-guardrails` 5, plus all Phase 4–7 tests retained).
- `npm run build` — passed (Vite 8.4.6; main `index` 466.61 kB / 141.37 kB gzip; charts/`StatCard` chunk 430.38 kB / 120.88 kB gzip; `AnalyticsPage` 37.39 kB / 12.51 kB gzip; `AICoachPage` 28.45 kB / 7.51 kB gzip; `StudySessionPage` 20.22 kB / 4.75 kB gzip; `SettingsPage` 16.61 kB / 4.08 kB gzip; `SessionHistoryPage` 14.02 kB / 4.13 kB gzip; `DashboardPage` 7.00 kB / 2.69 kB gzip).
- `node scripts/validation/phase8-browser-validation.cjs` — **11/11 assertions passed** against the production preview build in Edge; raw evidence in `research/technical-discovery/evidence/phase8/` (`browser-coach.json`, `browser-summary.json`, 4 screenshots). Report: `research/technical-discovery/PHASE8_VALIDATION.md`.

| Evidence area | Executed tests / evidence | Result | Planned test IDs covered / partial | Not yet evidenced (deferred) |
| --- | --- | --- | --- | --- |
| Recommendation rules & traceability | `study-coach-service.test.ts` (rules/thresholds/evidence/determinism/subject/daily/weekly), `AICoachPage.test.tsx`, browser overview recommendation | Five deterministic rules; empty/sparse/out-of-window/uncertain ignored; every recommendation carries supporting session IDs, event IDs and computed values; UI shows separate Observation/Piste de méthode and links to actual persisted reports; no recommendation when thresholds unmet | `T-COACH-01`, `T-COACH-06`, `COACH-01`; `FR-10.1`; `PRD-01`/`AC-10` wording via guardrails | Real-user longitudinal data/field validation and threshold calibration (OQ-16/OQ-20, Phase 9); additional rules/personalization deferred |
| Daily summary & weekly trends | `study-coach-service.test.ts` (daily local boundaries, weekly current/previous + 4-week buckets + null delta), `AICoachPage.test.tsx`, browser daily/weekly/4-week tables | Daily summary from today’s closed sessions; current vs previous ISO week deltas (tracked time, score or unavailable, events); four-week table; empty day/week messaged clearly | `T-COACH-02`, `COACH-02`; `FR-10.2` | Multi-week longer trends/advanced analytics remain Phase 9+; real field data not yet available |
| Local assistant (no external LLM) | `study-coach-service.test.ts` (all intents, accent/case, sources, unknown/no-data/old exclusion), `AICoachPage.test.tsx`, browser example/typed/unknown questions | Fixed local deterministic intents answer from local sessions/events with source links/event counts; unknown refused; insufficient data states no data and invents nothing; no sources/advice for unknown; assistant clears and validates input; explicit local-only/no-external-LLM disclosure | `T-COACH-04`, `T-COACH-05`, `COACH-03`, `FR-10.3` (local deterministic scope); `T-PRIV-05` (no external path exists); `T-COACH-06` | External optional LLM/consent flow intentionally not implemented (deferred P2, OQ-05; would need ADR/consent preview); open-domain NLU/paraphrasing not provided (keyword assistant) |
| Wording guardrails & privacy/network | `copy-guardrails.test.ts` (all coach copy), browser CSP/network audit, code review | No phone-use/sleep-diagnosis/scientific-attention claims; cautious phone/eyes/face wording; observation vs method separation; non-diagnostic/behavioral-estimate disclaimers; zero external requests across settings + sessions + coach/assistant (65 local requests); strict CSP/COOP/COEP on 16 worker/WASM/model headers; guard blocked 0; no app errors; camera tracks ended | `T-COACH-03`, `T-UI-06`, `T-PRIV-01`, `T-PRIV-04`; `AC-10`, `AC-11` | Full `PRIVACY_AUDIT.md`, prohibited-capability audit, Firefox/Safari, clean-install and third-party notices (Phase 9–10) |
| Demo removal & quality gates | `App.test.tsx`, `AICoachPage.test.tsx`, build/tests | Coach is real (no demo banner/data); `DemoBanner`/`demo-data` removed; `DemoBadge` remains only on Settings camera/appearance previews; all six routes render without demo banner; typecheck/lint/format/build/tests pass | `T-UI-05`, `T-QA-01` | Clean-install reproducibility, dependency/license notices and final release checklist (Phase 10) |

**Gate 7 approved by owner (“go”, 2026-12-25). Gate 8 approved by owner (“make all the phases done”, 2026-12-25); Phases 9–10 authorized.** Phase 8 implementation notes acknowledged at Gate 8 (14-day/7-day windows and rule thresholds, local `createdAt` anchor, fixed deterministic keyword assistant with no external LLM/consent flow because no network path exists, evidence structure, demo removal) are listed in `PHASE8_VALIDATION.md` §2.

### 17.5 Phase 9 executed verification evidence (2026-12-25)

**Environment:** Windows 11, Node 24.18.0, npm 12.2.3, Microsoft Edge 159.0.4402.78 (Playwright headless `msedge`), Vite 8.4.6 preview with strict CSP, `@mediapipe/tasks-vision@1.5.0` self-hosted; local Phase 2/5/9 Y4M fixtures (git-ignored, evaluation-only).

**Executed commands and results:**
- `npm run typecheck` — passed.
- `npm run lint` — passed (0 problems).
- `npm run format:check` — passed.
- `npm run test` — **32 files, 323 tests passed**.
- `npm run build` — passed (Vite 8.4.6; `dist/` 30 files, 23,771,771 B / ~22.67 MB including self-hosted WASM + models; main `index` 466.61 kB / 141.38 kB gzip; charts/`StatCard` 430.38 kB / 120.88 kB gzip; lazy routes ≤37.39 kB).
- `node scripts/validation/phase9-qa-validation.cjs` — **16/16 assertions passed**; raw evidence in `evidence/phase9/qa-browser.json` + `qa-summary.json`. Report: `PHASE9_VALIDATION.md`; QA report: `docs/qa/QA_REPORT.md`.
- `node scripts/validation/phase9-static-audit.mjs` — **0 static violations, 0 CSP violations, 0 production license violations, 0 missing licenses**; 81 source files, 51 production packages all permissive, 275 dev-only packages (12 MPL-2.0 `lightningcss` binaries + 1 CC-BY-4.0 `caniuse-lite` documented as build-time only); evidence `evidence/phase9/static-audit.json`; report `docs/qa/PRIVACY_AUDIT.md`.
- `node scripts/validation/generate-third-party-notices.mjs` → `docs/legal/THIRD_PARTY_NOTICES.md` (51 production packages with license texts, 275 dev inventory rows; 1,480,741 bytes; 0 missing production license files).

| Evidence area | Executed tests / evidence | Result | Planned test IDs covered / partial | Not yet evidenced (deferred) |
| --- | --- | --- | --- | --- |
| Camera errors, permission & stream loss | QA harness injected `NotAllowedError`/`NotFoundError`/`NotReadableError` + mid-session track `ended`; `camera-service.test.ts` | Specific French messages/codes (`CAMERA_PERMISSION_DENIED`, `CAMERA_NOT_FOUND`, `CAMERA_BUSY_OR_UNREADABLE`, `CAMERA_TRACK_ENDED`), no active state, all tracks ended, discard returns to form | `T-CAM-02`, `T-CAM-03`, `T-CAM-06`, `T-CAM-08`; `AC-01`, `AC-02`; `T-PERF-05` | Native OS/browser permission prompt UI and physical unplug/revocation not automated; unit/injected-error coverage only |
| Robustness fixtures (face/eyes/phone/lighting/position) | 9 real-worker Y4M scenarios: baseline, glasses, far, dark, rotated, closed-eyes, phone positive, phone alternate-pose miss, no-face book | Baseline score 100 + coverage 94.3 %; glasses 95.0 %, dark 94.5 %, rotated 93.8 % coverage with no false phone/eye events; far face undetected (documented distance limit); clear closed-eyes event + alert; phone positive event + cautious alert; `phone_hand_artem` known recall miss (score 0.027 < 0.20); no-face only informational; all 0 skipped/stale/worker errors, tracks ended | `T-FACE-01`–`06`, `T-EYE-01`–`04`, `T-PHONE-01`–`04`/`06`, `T-PERF-05`; `AC-03`, `AC-04`, `AC-05` (partial); regression of Phase 2/5 fixture checks | Representative real annotated phone corpus/field FP/FN (OQ-20/AC-05 gap); real blink/closure calibration and weaker closed-eye candidates missed (OQ-21); real glasses/low-light/pose study |
| Accessibility, keyboard & responsive UX | 6 routes × 4 viewports (1440/1024/768/390) automated audit; Tab order; mobile menu | 0 unnamed controls, 0 unlabeled fields, 0 chart-label issues, 0 horizontal overflow, 0 contrast violations; one `h1`/`main`/skip link; Tab starts at skip link then 6 nav links + fields with `:focus-visible`; mobile menu opens/6 links/Escape close | `T-UI-01`–`06`; NFR-05 | Screen-reader/VoiceOver/NVDA manual walkthrough and zoom/200 % checks not run; automated DOM/contrast audit only |
| Performance & modest-device stress | Normal CPU ~10 s session + CDP 4× CPU throttling session; historical Phase 2/5 inference benchmarks | Normal: 4.02 fps, 0 skipped/stale/worker errors, 0 long tasks, +164,104 B heap after GC, 2.6 % task ratio, completed/score 100; 4× throttle: 4.04 fps, 0 skipped/stale/worker errors, 0 long tasks, +197,476 B heap, 14.1 % task ratio, completed/score 100; tracks ended | `T-PERF-01` (app sampling/backpressure), `T-PERF-02` (partial), `T-PERF-03` (CPU-only baseline, no WebGPU dependency), `T-PERF-04` (Phase 6/7 hidden-tab evidence) | Physical low-end hardware not used (4× page throttle emulation only); no multi-hour soak/thermal/memory-leak test; per-inference worker latency not re-instrumented in Phase 9 (historical Phase 2/5 figures cited); OS-level worker CPU/memory not profiled; Firefox/Safari not tested |
| Privacy, capability & network audit | Static audit + all browser harnesses + `network-guard.test.ts` + storage/media-key checks | 0 forbidden capture/recording/storage APIs outside approved modules; 0 external URL literals; CSP 10/10; zero external requests across all 9 fixtures + baseline + perf/throttle + camera-error scenarios; strict CSP/COOP/COEP on worker/WASM/model headers (104 header reports); guard blocked 0; no app errors; structured-only IndexedDB (Phase 7) | `T-PRIV-01`–`07` (local scope), `SEC-01`–`07`, `AC-11`, `AC-12`; prohibited capabilities absent | Hosting headers must be applied by deployer (OQ-30); real-browser quota/eviction not forced; Firefox/Safari network audit not run; MediaPipe telemetry mitigation re-audit required on any upgrade (OQ-31) |
| Licensing & release QA | `phase9-static-audit.mjs`, `generate-third-party-notices.mjs`, final gates | Production licenses all permissive (51 packages), dev flags documented (12 MPL-2.0 build-time `lightningcss`, 1 CC-BY-4.0 data), 0 missing licenses; notices generated; typecheck/lint/format/tests/build pass | `T-QA-01`, `T-QA-02`, `T-QA-03` (Phase 10), `T-QA-04` (not run — no user study) | Project license OQ-04 undecided; usability/perceived-usefulness user test (T-QA-04) not conducted (documented gap) |

**AC-01–AC-12 assessment:** AC-01–AC-04, AC-06–AC-12 validated within the local/tested scope; AC-05 partially validated (positive fixture + 7-hour synthetic 0-FP protocol; alternate-pose corpus positive missed; no representative field corpus). Full per-AC evidence/gap table in `docs/qa/QA_REPORT.md` §4. Gates: Gate 8 approved; **Gate 9 pending owner sign-off**.

### 17.6 Phase 10 executed verification evidence (2026-12-25)

**Environment:** Windows 11, Node 24.18.0, npm 12.2.3; clean sibling temp copy of repository without `node_modules`/`dist`/`.git`/`prototypes`/prepared vision binaries.

**Executed commands and results:**
- Final working-tree gates: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test` (**32 files / 323 tests**), `npm run build` — all passed.
- `node scripts/validation/phase10-clean-install.mjs` → `evidence/phase10/clean-install.json` — **aborted: false**:
  - `npm ci --no-audit --no-fund` passed (284 packages added, 11.4 s);
  - `npm run prepare-assets` passed (6.1 s; copied MediaPipe WASM; downloaded `face_landmarker.task` 3,758,596 B SHA-256 `64184e22…c9ff` and `efficientdet_lite0_int8.tflite` 4,602,795 B SHA-256 `0720bf24…3bb`, both `downloadedNow: true`; manifest normalized match `true`);
  - `npm run typecheck` (5.1 s), `npm run lint` (6.8 s), `npm run format:check` (3.1 s), `npm run test` (13.1 s), `npm run build` (6.3 s) all passed;
  - `dist/` comparison: **identical**, 30 root files / 30 clean files, 0 differences (SHA-256 all equal; `models/manifest.json` excluded from byte comparison because it embeds preparation timestamp; model hashes/sizes compared separately and match); temp clean dir removed.
- Phase 9 static audit + QA harness rerun on final build: 0 violations; 16/16 assertions.
- Deliverables verified present: `README.md`, `USER_GUIDE.md`, `DEVELOPER_GUIDE.md`, `RELEASE_NOTES.md`, `docs/DEPLOYMENT.md`, `docs/qa/*` (5 reports), `docs/legal/THIRD_PARTY_NOTICES.md`, `docs/screenshots/` (9 real production-preview PNGs with synthetic validation data), updated `docs/README.md`, `OPEN_QUESTIONS.md`, `LICENSE_AUDIT.md`, this matrix.

**Gate 10 assessment:** app reproducible, documented and tested on clean install within local scope; no commit/tag/push or external hosting configured; OQ-04 project license and OQ-30 hosting/PWA target remain owner decisions. **Gate 10 pending owner sign-off.**

### 17.7 Global Definition of Done tracking (Roadmap page 5)

| DoD item | Trace | Status |
| --- | --- | --- |
| PRD requirements linked to tests or exclusion justification | This document, §4–§15; Phase 5–10 mapping §17.1–17.6 | Maintained; Phase 5–10 evidence recorded; AC-01–AC-12 assessment in `docs/qa/QA_REPORT.md` §4 |
| Browser processes webcam images locally | `NFR-01`, `SEC-02`, `AC-11`, `T-PRIV-01` | **Verified Phase 5–9** (local classic worker, strict CSP/COOP/COEP, zero external requests across all harnesses including 9 Phase 9 fixtures/perf; static audit 0 external URL literals/forbidden APIs; IndexedDB structured-only audit; MediaPipe telemetry blocked and guard 0) — residual deployment-header dependency OQ-30 documented |
| Phone detected only when visible; limitation documented | `RSK-01`, `USR-03`, `T-PHONE-04`, `T-UI-05` | **Verified within documented limits** — visibility limitation and cautious wording everywhere; positive control + synthetic 0-FP protocol; Phase 9 fixture suite confirms positive alert and documents alternate-pose recall miss; no representative field corpus (OQ-20 gap) |
| Alerts configurable and limited by cooldown | `FR-07`, `AC-06`, `T-ALERT-01`–`05` | **Verified Phase 6/7/9** (rules UI persisted, one alert/occurrence, cooldown, synthesized sound with explicit unlock, real alert in browser; real-world alert FP rate = synthetic 7-hour protocol 0 FP; audible listening not performed) |
| Sessions/events kept locally and deletable | `FR-11`, `AC-08`, `AC-09`, `AC-12` | **Verified Phase 7/9** (IndexedDB persistence/restart/recovery, JSON export download, confirmation-gated single/all deletion, retention pruning, no media fields; privacy audit + static audit confirm no capture/storage APIs; real-browser quota eviction not forced) |
| Focus Score presented as estimate, never scientific attention measure | `BR-06`, `PRD-01`, `AC-10`, `T-UI-06`, `T-COACH-03` | **Verified Phase 6–9** for session, history, dashboard, analytics and Coach/assistant surfaces (`focus-score-v1`, components + weighted disclaimer, no scientific claims, copy guardrails); score calibration/interpretability field study remains open (OQ-16/OQ-22) |
| Coach does not claim to know user's mental state | `COACH-01`, `T-COACH-03`, `T-COACH-06` | **Verified Phase 8/9** (local deterministic rules/assistant, explicit unknown/no-data refusal, no invented advice, observation vs method separation, non-diagnostic disclaimers, copy guardrails, 11/11 browser assertions, zero external requests; external LLM deferred P2/OQ-05) |
| Build, lint, typecheck and tests pass | `NFR-07`, `T-QA-01` | **Verified Phase 10** (final + clean-install: 323 Vitest tests / 32 files, typecheck, lint, format check, build; `dist/` 30 files byte-identical; Phase 5–9 browser harnesses 26/26, 20/20, 12/12, 11/11, 16/16 retained) |
| QA/security/performance evidence and documented gaps | `T-PERF-01`–`05`, `T-QA-01`–`04`, `T-PRIV-01`–`07`, PRD AC-01–AC-12 | **Verified Phase 9** (`docs/qa/*`, `evidence/phase9/`, `PHASE9_VALIDATION.md`); gaps documented (field corpus/calibration, physical low-end hardware/long soak, Firefox/Safari, audible audio, native permission prompt UI, quota/eviction, usability study T-QA-04 not run) |
| Dependencies/licenses/assets audited; notices shipped | `T-QA-02`, `OQ-04` | **Verified Phase 9/10** (51 production packages all permissive, 0 missing licenses; dev MPL-2.0/CC-BY-4.0 build-time notes; `docs/legal/THIRD_PARTY_NOTICES.md`; asset hashes in manifest; project license OQ-04 still owner decision) |
| Clean install reproducible; documentation complete | `T-QA-03`; Roadmap Phase 10 | **Verified Phase 10** (clean copy `npm ci` → `prepare-assets` fresh hash-verified downloads → checks/tests/build; `dist/` byte-identical; README/user/developer guides/release notes/deployment guide/screenshots; Gates 9–10 pending owner sign-off; no commit/tag/push; OQ-30 hosting target open) |

## 18. Priority alignment (Roadmap page 5)

| Priority | PRD scope | Trace |
| --- | --- | --- |
| P0 — Indispensable | Local webcam, face/eye detection, feasible phone detection, alerts, sessions, events, history, privacy | `FR-02`–`FR-09`, `FR-11`, `AC-01`–`AC-09`, `AC-11`, `AC-12` |
| P1 — Important | Dashboard, analytics, explainable score, reports, settings and export | `FR-01`, `FR-06.4`, `FR-08`, `FR-09.5`, `FR-11.3`, `AC-10` |
| P2 — After validation | Conversational coach, optional external LLM, advanced comparisons and personalization | `FR-10.3`, `COACH-03`, `COACH-04`, `FR-09.4` advanced forms |

## 19. Traceability maintenance rules

1. Any new requirement or clarification from the owner is recorded with its source (PRD revision, owner decision, ADR) and linked here; the PRD text is not silently altered.
2. Every test added later must reference at least one requirement ID; every requirement must reference at least one planned test or an approved exclusion justification.
3. When a test is executed, record date, environment, result and evidence path in the relevant phase QA report; do not mark this matrix's planned tests as passed without evidence.
4. Decisions that change privacy, licensing, architecture, scope or user data require owner approval and an entry in `OPEN_QUESTIONS.md` plus an ADR from Phase 3 onward.
5. Threshold values, Focus Score weights and browser support are **not** fixed in Phase 0; they are intentionally tracked as open items.
