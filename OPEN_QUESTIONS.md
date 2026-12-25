# FocusMind AI — Open Questions & Decision Register

| Field | Value |
| --- | --- |
| Phase | 0 — Initialisation et lecture des spécifications |
| Date | 2026-12-24 |
| Status | Open for project-owner review — **Gate 0 pending approval** |
| Sources read | `docs/specifications/FocusMind_AI_PRD.pdf` (5 pages, complete) · `docs/specifications/FocusMind_AI_OpenCode_Roadmap.pdf` (5 pages, complete) · `OpenCode_Master_Instructions.md` |

> Nothing in this file decides a product question. Each item separates **what the specifications say**, **what is missing or ambiguous**, and **what decision or research is needed**. Proposed next steps are research actions or option lists, not adopted decisions.

## 1. Verified facts / assumptions / unresolved questions

### 1.1 Verified facts (observed during Phase 0)

- **F-01** — Before Phase 0 changes, the working directory contained exactly three files: `FocusMind_AI_PRD.pdf`, `FocusMind_AI_OpenCode_Roadmap.pdf`, `OpenCode_Master_Instructions.md`. There was no `package.json`, `src/`, `docs/`, `research/`, `.git/`, tests or configuration.
- **F-02** — `git status` reported `fatal: not a git repository`. A repository was initialized locally with `git init -b main` (empty repository, no commit created).
- **F-03** — Both PDFs are 5 pages and were extracted and read completely on 2026-12-24. SHA-256: PRD `20802C055EC651051325030BE9D4F9B76CB8C5592032B5758CAE33900DDE816D`; Roadmap `74D0B9C56AC5047714F6BA656AEE831767E19B70FBDFE13B9F8AA6B3379841CB`.
- **F-04** — The PDFs were located at the repository root, not under `docs/specifications/`. Byte-identical copies were placed under `docs/specifications/`; the root originals were left in place.
- **F-05** — No dependency was installed, no model/weight/dataset was downloaded, no frontend was generated, no application code or test code was written, and no feature was implemented.
- **F-06** — The roadmap names the repository "FocusMind-AI"; the local directory is named `FocusMind`.

### 1.2 Assumptions to validate

- **A-01** — The copies under `docs/specifications/` are treated as the canonical repository copies; this must be confirmed and the root duplicates dispositioned (`OQ-02`).
- **A-02** — The current folder (`FocusMind`) is the intended project repository despite the name difference from "FocusMind-AI" (`OQ-01`).
- **A-03** — Extracted PDF text faithfully represents the specifications (including tables); no page-rendering or signature validation was done.
- **A-04** — "Modern desktop browsers" will be narrowed to an explicit, owner-approved support matrix in Phase 1 (`OQ-17`). No browser versions are assumed yet.
- **A-05** — Target technologies listed in PRD §8 are candidates to validate, not approved integrations. No model, weight, package or license is assumed acceptable.

### 1.3 Conflicts, ambiguities and gaps identified

| ID | Finding | Type | Handling |
| --- | --- | --- | --- |
| `C-01` | User/spec expected PDFs in `docs/specifications/`; files were at repository root. | Location mismatch | Read from provided root paths; copied to `docs/specifications/`; root originals untouched. Resolve canonical copy in `OQ-02`. |
| `C-02` | Roadmap Phase 0 says create or verify Git repo; directory was not a Git repo. | Missing repository setup | Initialized local `main` branch; no commit, remote or `.gitignore` created. Policy in `OQ-01`. |
| `C-03` | Roadmap names repo "FocusMind-AI"; folder is `FocusMind`. | Naming ambiguity | No rename attempted; `OQ-01`. |
| `C-04` | Roadmap Phase 8 includes a conversational interface, while the priority table places "Coach conversationnel, LLM externe optionnel" in P2 (after validation); FR-10 lists optional interactive assistant. | Scope boundary ambiguity | Local deterministic coach clearly required; whether a conversational UI is in MVP and whether it must be LLM-free needs confirmation (`OQ-05`). |
| `C-05` | Roadmap Phase 4 asks for pages with clearly identified demo data, while working rules forbid presenting fake data as real. | Apparent tension, reconcilable | Demo/fixture data must be explicitly labeled and isolated from real records (`OQ-14`). |
| `C-06` | FR-04 requires head orientation; business rule §6 says gaze-away/head-turn indicators are optional and must be presented cautiously; Roadmap Phase 6 lists `head_orientation_changed` as an event. | Role ambiguity | Research capability, then owner confirms whether it affects alerts/score or is indicator-only (`OQ-09`). |
| `C-07` | PRD lists success measures but no numeric targets or reference machine/dataset. | Missing acceptance thresholds | Define target hardware, corpus and thresholds (`OQ-16`, `OQ-17`, `OQ-20`). |
| `C-08` | PRD §8 targets YOLO "or validated alternative"; licenses of code vs weights can differ. | Licensing risk | Mandatory Phase 1 license audit and owner-approved license policy (`OQ-18`). |
| `C-09` | Initial version has no mandatory backend; optional external LLM later could require a backend or expose keys in the browser. | Future architecture tension | Deferred P2; any backend/cloud needs documented owner approval (`OQ-24`). |
| `C-10` | PRD does not specify UI language/localization despite being written in French. | Missing requirement | Owner confirms product language(s) (`OQ-03`). |
| `C-11` | PRD does not define retention period, export format, or import/restore behavior. | Missing details | Clarify before Phase 7 persistence/export design (`OQ-11`). |
| `C-12` | PRD defines "temps estimé de concentration" / study time but not exact time boundaries, week start or what counts as study time. | Missing metric definition | Clarify before analytics implementation (`OQ-12`). |

---

## 2. Governance and repository questions

### OQ-01 — Git repository policy, naming and remote
- **Status:** Open (owner decision) — part of repository setup; not required to start Phase 1 research.
- **Context:** Directory was not a Git repository (`F-02`); Roadmap names it "FocusMind-AI" (`F-06`); local repository was initialized on `main` with no commit.
- **Questions:** Is the current folder the intended repository? Should it be renamed or is `FocusMind` accepted? Is a remote (GitHub/GitLab/private) required, and if so public or private? What commit convention/branch strategy is expected? Should root PDF duplicates be tracked? Should Phase 0 deliverables be committed now or after approval?
- **Options:** Keep local-only vs add remote later; keep folder name vs rename; commit Phase 0 baseline vs leave uncommitted for review.
- **Decision needed by:** Before Phase 1 work is committed.

### OQ-02 — Canonical specification location and root duplicates
- **Status:** Open (owner decision) — non-blocking; copies verified identical.
- **Context:** Two identical pairs exist: root PDFs and `docs/specifications/` copies (`F-04`). Duplicate source-of-truth files can drift if one pair is edited.
- **Question:** May the root originals be removed (or moved) so `docs/specifications/` is the single canonical location? Should the root `OpenCode_Master_Instructions.md` stay at root?
- **Decision needed by:** Before Phase 1 starts, ideally; harmless to Phase 1 research.

### OQ-03 — Product/UI language and localization
- **Status:** Open (owner decision product scope) — needed before Phase 4 UI content.
- **Context:** PRD is written in French; tagline and product name are English ("Stay focused. Study smarter."). No localization requirement is specified.
- **Options:** French only; English only; bilingual with i18n framework; other. Also decide date/number formats and whether event identifiers remain English technical codes.
- **Decision needed by:** Before Phase 4 (foundation/UI copy).

### OQ-04 — Project license and third-party attribution policy
- **Status:** Open (owner decision) — licensing.
- **Context:** No license is stated for the application code or documentation. Master rule 8 requires separate license verification before integration.
- **Question:** What license should the project use (or is it private/proprietary)? What attribution/NOTICE obligations must the app display for third-party code, model weights and assets?
- **Decision needed by:** Before distributing any build; ideally alongside Phase 1 `LICENSE_AUDIT.md`.

---

## 3. Product scope and behavior questions

### OQ-05 — MVP scope of AI Study Coach and interactive assistant
- **Status:** Open (owner decision scope) — needed before Phase 8, but affects expectations earlier.
- **Context:** FR-10 includes local advice, daily/weekly summaries and optional interactive assistant. PRD priority treats "Coach conversationnel, LLM externe optionnel" as P2 "after validation", while Roadmap Phase 8 (before QA/release) asks for a conversational interface answering from local data. Master instructions say local rule-based coach first; external LLM optional/consent-based later.
- **Questions:** Is the local deterministic coach (recommendations + daily/weekly summaries) part of the MVP? Is a conversational interface part of the MVP if it is purely local/deterministic (no LLM), or is it P2? Is any external LLM excluded from the first release entirely?
- **Constraint:** No external LLM without explicit consent and data preview; no webcam images/video to any LLM; no backend unless approved.
- **Decision needed by:** Before Phase 8 scope is finalized; ideally before Gate 3 architecture sign-off.

### OQ-06 — Session timing, pause, duration and hidden-tab semantics
- **Status:** Open (owner decision product behavior) — needed before Phase 6/7.
- **Context:** FR-02 requires subject, objective, optional duration and timer; PRD allows pause/resume/end at any time. Semantics are unspecified.
- **Questions:**
  - Is duration optional and should the timer count up, count down, or switch to overtime when the duration is reached?
  - Does pause stop the session timer, monitoring, or both? Does audio/alert stay active while paused?
  - What happens if the tab is hidden/minimized and browsers throttle timers/workers? Should the session continue, auto-pause, or warn?
  - When ending, is elapsed study time based on active (unpaused) time only?
- **Decision needed by:** Before Phase 6 state machine and Phase 7 persistence.

### OQ-07 — Recovery of an active session after reload, crash or close
- **Status:** Open (owner decision product behavior) — needed before Phase 7.
- **Context:** AC-09 requires completed history to survive reload. Behavior for a session still active at reload/crash is unspecified.
- **Options:** Resume active session with camera re-permission; auto-close it as interrupted with recorded gap; prompt the user to recover/discard. Must avoid corrupt records and must not silently claim monitoring continued.
- **Decision needed by:** Before Phase 7 implementation; architecture impact noted in Phase 3.

### OQ-08 — Alert defaults and configuration matrix
- **Status:** Open (owner decision product behavior) — needed before Phase 6.
- **Context:** FR-07 requires visual and sound alerts, cooldown, settings and prevention of repetitions; Roadmap says audio needs explicit user action to enable. No defaults or event-to-alert mapping are specified.
- **Questions:** Which events can trigger alerts (`eyes_closed_prolonged`, `phone_detected`, `face_absent`, `head_orientation_changed`, score threshold?) and which are timeline-only? What are initial cooldown values and per-event repetition rules? Are alerts enabled by default with sound off until unlocked? What visual alert form/duration and dismissal semantics? How are experimental thresholds exposed in settings?
- **Decision needed by:** Before Phase 6 (thresholds themselves may be refined after Phase 2/3 research, but default behavior needs approval).

### OQ-09 — Role of head orientation / gaze-away indicators
- **Status:** Open (scope/privacy wording) — needed before Phase 5/6.
- **Context:** FR-04 requires "orientation de la tête"; PRD §6 says gaze-away/head-turn does not prove distraction and these indicators are optional; Roadmap Phase 6 emits `head_orientation_changed` but forbids automatic interpretation as distraction; Master instructions 12–13 require cautious wording.
- **Questions:** Should head-orientation detection be implemented in the MVP at all? Is it indicator-only in timeline, an input to Focus Score, or allowed to trigger a disabled-by-default alert? What precise wording is required ("tête orientée..." vs "regard détourné")?
- **Decision needed by:** Before Phase 5 integration and Phase 6 scoring.

### OQ-10 — Face-absent semantics and phone detection without a face
- **Status:** Open (product behavior) — needed before Phase 6.
- **Context:** Business rule §6: face absence suspends face-related indicators and the time must not automatically count as distraction. Roadmap includes `face_absent` event. Phone detection depends only on phone visibility.
- **Questions:** Should `face_absent` appear only in timeline, or also alert (e.g., after a grace period)? Should phone detection continue while no face is detected? How should face-absent time affect Focus Score denominator and "study time" vs "focused time"? What grace period avoids noise when the user briefly looks down at notes?
- **Decision needed by:** Before Phase 6 scoring/event rules and Phase 7 analytics.

### OQ-11 — Retention policy, export format and import
- **Status:** Open (owner decision privacy/data) — needed before Phase 7.
- **Context:** FR-11 mentions "rétention, export et suppression des données"; PRD does not specify a retention period, default, exact export contents/format, or whether import/restore is required.
- **Questions:** Are data kept indefinitely until user deletes them by default, or is there automatic retention (and what default)? Can the user configure retention? What export format(s) (JSON, CSV, both) and which data (sessions, events, settings, coach history)? Should import/restore be supported? How is deletion confirmed (single session vs all data)?
- **Decision needed by:** Before Phase 3 data model (`DATA_MODEL.md`) and Phase 7.

### OQ-12 — Daily/weekly analytics definitions
- **Status:** Open (owner decision product metric) — needed before Phase 7.
- **Context:** FR-01/FR-08 require daily/weekly statistics, study time, estimated focus time, interruptions, timeline and trends; definitions are not given.
- **Questions:** What is the day boundary and week start (local timezone? locale-dependent?)? What is "study time" vs "monitored time" vs "estimated focus time"? How are paused, face-absent, uncertain and error intervals aggregated? How is subject filtering applied to weekly trends? Any minimum session duration to count in stats?
- **Decision needed by:** Before Phase 7 analytics.

### OQ-13 — Subject/objective model and session editing/deletion
- **Status:** Open (product data behavior) — needed before Phase 7 (and UI design).
- **Context:** FR-02 requires choosing a subject and objective; FR-09 filters by subject. Nothing says whether subjects are predefined or free-text, whether objectives are tracked to completion, or whether users can edit/delete an individual session in history.
- **Questions:** Free-text subjects with suggestions, or managed list? Is "objective" a text note or measurable goal? Can sessions be renamed/edited or only deleted? Does deleting a single session require confirmation?
- **Decision needed by:** Before Phase 3 `DATA_MODEL.md` / Phase 4 Study Session UI.

### OQ-14 — Quick launch, session comparison and demo data
- **Status:** Open (product behavior) — needed before Phase 4/7.
- **Context:** FR-01 requires "lancement rapide"; FR-09 requires "comparaison" of sessions; Roadmap Phase 4 requires demo data clearly identified. None are further defined.
- **Questions:** What does quick launch do (repeat last subject, start blank session, presets)? What does session comparison compare (two sessions, week-over-week, by subject) and in which views? How is demo data visually labeled and can it be toggled/removed without mixing with real data?
- **Decision needed by:** Before Phase 4 shell (for demo labeling) and Phase 7 (comparison).

### OQ-15 — Accessibility target and session preview/monitoring indicator
- **Status:** Open (owner decision UX) — needed before Phase 4/5.
- **Context:** NFR requires desktop-first responsive, keyboard accessible; no WCAG level is stated. FR-03 requires preview, active indicator and stop; nothing says whether preview must remain visible throughout a session.
- **Questions:** Which accessibility target (e.g., WCAG 2.1/2.2 AA)? Any browser zoom/screen-reader requirements? Must the live camera preview be visible during active monitoring, or may it be minimized while keeping a persistent "monitoring active" indicator? What should the active indicator look like/wording?
- **Decision needed by:** Before Phase 4 design system and Phase 5 camera UI.

---

## 4. Technical research and validation questions (Phase 1/2 inputs)

### OQ-16 — Numeric success thresholds and evaluation protocols
- **Status:** Open (owner decision after research input) — needed before Gate 2 measurement and Gate 9 acceptance.
- **Context:** PRD §14 lists measures but no numeric targets: precision/recall/F1, false alerts per hour, latency, analysis frequency, CPU/memory, persistence reliability, camera recovery, perceived usefulness.
- **Questions:** What minimum targets define MVP success? Must they come from research recommendations after baseline measurements? Who defines the documented protocols/scenarios (e.g., false-positive alerts per hour, usability test size)?
- **Decision needed by:** Proposed targets in Phase 1/2 research, approved before Gate 2/Gate 9; no fabricated metrics.

### OQ-17 — Target hardware and browser support matrix
- **Status:** Open (owner decision architecture) — **needed to focus Phase 1/2 benchmarks.**
- **Context:** PRD targets "modern desktop browsers" and a "defined target machine" without listing OS, CPU/RAM, GPU, browser names/minimum versions, or WebGPU availability expectations.
- **Questions:** What reference machine(s) and OS define performance targets? Which desktop browsers/minimum versions must be supported? Is WebGPU required, progressive enhancement, or optional with mandatory WASM/CPU fallback? Any support for Firefox/Safari with their different WebGPU/WASM capabilities? Phase 1 will propose a matrix from official support data, but the owner must approve the baseline.
- **Decision needed by:** Owner input before Phase 2 benchmark planning; Phase 1 can produce the options/proposal.

### OQ-18 — Object-detection model choice and license acceptance policy
- **Status:** Open (owner decision licensing) — **Gate 1 blocker.**
- **Context:** PRD §8 names "YOLO ou alternative validée"; PRD §15 flags exact model and weight license as unresolved; Roadmap Gate 1 forbids integrating uncertain-license models/packages. Code and weight licenses can differ (e.g., framework vs trained weights).
- **Questions:** What licenses are acceptable for bundled model code/weights (permissive only, copyleft/AGPL acceptable, commercial)? Must weights be redistributable and usable offline? Is a COCO "cell phone" class model sufficient or is a custom/alternative detector needed? Who gives final approval after Phase 1 `LICENSE_AUDIT.md`?
- **Decision needed by:** Before any model/weight download or integration; must be resolved at Gate 1.

### OQ-19 — MediaPipe and ONNX Runtime versions, model assets and offline packaging
- **Status:** Open (research-driven; owner approval for hosting/network policy) — Phase 1 investigates.
- **Context:** PRD targets MediaPipe Tasks Vision / Face Landmarker and ONNX Runtime Web, local processing, no mandatory backend. Asset hosting (bundled local files vs CDN), version pinning, WASM binaries and model files affect privacy/offline behavior and bundle size.
- **Questions:** Must all WASM/model assets be self-hosted and version-pinned locally so the app makes no third-party runtime requests? What is the approved total bundle/download size? Is full offline use after first load required? Phase 1 will verify actual licenses/sizes from official sources.
- **Decision needed by:** Gate 1 recommendation; architecture confirmed in Phase 3.

### OQ-20 — Phone detection test corpus, consent and dataset licensing
- **Status:** Open (owner decision data/privacy) — needed before Phase 2 prototype benchmarking.
- **Context:** AC-05 and MS-01 require measured false positives, precision, recall and F1 on a documented test set. No dataset or recordings are provided. Master rule 8 requires dataset license verification; no large downloads before approval.
- **Questions:** May public licensed datasets be used (which license criteria)? May the owner provide or permit recording of consented test clips (including varied phones, positions, lighting, no-phone negatives)? Where are test assets stored (outside the app, evaluation-only) and when deleted? What labeling/protocol defines ground truth?
- **Decision needed by:** Before Phase 2 downloads/uses any dataset or recordings.

### OQ-21 — Eye-closure signal, thresholds and calibration
- **Status:** Open (technical validation; owner approves experimental defaults) — Phase 2/3.
- **Context:** FR-04/AC-04/BR-02/BR-07 require prolonged closure detected with tested, documented, configurable thresholds; single blink must not count. MediaPipe outputs must be researched.
- **Questions for Phase 2:** Use eye landmarks with an EAR-like metric, blendshape scores, or both? What default duration/smoothing values are supported by prototype tests? Is per-user calibration needed/available? How are glasses and low light handled? Thresholds remain experimental until tested; no values are set in Phase 0.
- **Decision needed by:** Proposed in Phase 2 feasibility report; documented in Phase 3 and confirmed at Gate 6.

### OQ-22 — Focus Score formula, components and calibration
- **Status:** Open (owner decision after Phase 3 proposal) — needed before Phase 6 implementation.
- **Context:** PRD requires a documented, explainable behavioral estimate; formula is explicitly unresolved (PRD §15). Must not be presented as scientific attention measure.
- **Questions:** Which observed events/components enter the score and with what weights? How are face-absent, paused, uncertain and device-error intervals treated? Is the score per session, daily, or both? How is it normalized and explained in UI/reports? How are formula/threshold versions stored with sessions for reproducibility? Phase 3 will specify the formula in `FOCUS_SCORING_SPEC.md`; no formula is invented in Phase 0.
- **Decision needed by:** Gate 3 approval.

### OQ-23 — Alert sound/visual assets and audio-unlock UX
- **Status:** Open (owner decision assets/privacy) — needed before Phase 6.
- **Context:** FR-07 requires visual and sound alerts; browser autoplay rules can require prior user action (PRD §13).
- **Questions:** What sound asset(s) will be used and under what license (or synthesized locally)? What is the explicit "enable sound" interaction and its persisted state? Visual alert style, duration, dismiss behavior? Respect reduced motion and not rely on color alone?
- **Decision needed by:** Before Phase 6.

### OQ-24 — Optional external LLM design (deferred, P2)
- **Status:** Open / deferred — not part of initial version; any change requires documented owner approval.
- **Context:** PRD allows an optional external LLM only after explicit consent and only for user-chosen text/statistics, never images/video. No backend is mandatory initially; browser calls can raise key-exposure/CORS concerns; provider/data-processing terms and licensing need review.
- **Questions (later):** Should this feature exist at all? Which provider/model/terms? Is a backend permitted for it (would change architecture/privacy)? How are API keys handled? What exact data preview/consent log is shown? What is the default (must be off)?
- **Decision needed by:** Post-MVP; before any related architecture or code.

### OQ-25 — Frame sampling, inference frequency, resolution and backpressure
- **Status:** Open (research-driven; owner approves performance budget) — Phase 1/2/3.
- **Context:** PRD requires non-blocking inference and effective analysis frequency measurement; no sampling rate, frame size, model input resolution or backpressure policy is specified.
- **Questions for Phase 2/3:** What frame capture rate and per-model inference cadence meet fluid UI and accuracy needs? Drop stale frames or queue them? How are face and phone models scheduled (same worker vs separate)? What resolution balances latency and eye/phone accuracy? Values must derive from measured prototypes.
- **Decision needed by:** Phase 2 proposal; contracts fixed Gate 3.

### OQ-26 — Camera error taxonomy, recovery and low-light guidance
- **Status:** Open (technical/product behavior) — needed before Phase 5.
- **Context:** NFR requires robust handling of permissions, camera loss and errors; PRD risks mention lighting/framing. No exact messages, retries or fallback behaviors are defined.
- **Questions:** What errors must be distinguished (insecure context, permission denied, no device, device busy, track ended, overconstrained, model failure)? Should the app offer retry, camera re-selection, or degraded mode? Should low-light/poor-framing be detected and surfaced as guidance only (not scored)? What session state applies when camera is lost?
- **Decision needed by:** Before Phase 5 error-handling implementation.

### OQ-27 — Raw-frame debugging and telemetry policy
- **Status:** Open (owner decision privacy) — needed before Phase 5 QA.
- **Context:** PRD says no video recording by default and video recording/replay is out of scope for v1; Master rule 11 forbids sending webcam frames externally. No telemetry/analytics is specified.
- **Questions:** Confirm that v1 has no raw-frame capture/recording even for debugging (QA uses synthetic/sample fixture inputs only)? Confirm no third-party telemetry or crash reporting? If debug snapshots are ever needed, what explicit consent/local-only workflow is allowed, or is it disallowed entirely?
- **Decision needed by:** Before Phase 5 and Phase 9 privacy audit.

### OQ-28 — Multi-tab behavior and storage quota handling
- **Status:** Open (technical behavior) — Phase 3/7.
- **Context:** Local-first single-user app in IndexedDB; user may open multiple tabs. PRD notes browser storage/performance limits but not multi-tab conflicts.
- **Questions:** Should only one tab own camera/monitoring at a time? How are concurrent writes prevented/merged? What user-visible behavior when IndexedDB quota is exceeded or storage is cleared by browser?
- **Decision needed by:** Phase 3 data model / Phase 7.

### OQ-29 — Visual design and branding direction
- **Status:** Open (owner input) — needed before Phase 4.
- **Context:** PRD gives name "FocusMind AI" and tagline "Stay focused. Study smarter." and target UI stack, but no visual identity, color palette, typography, iconography style, or brand constraints.
- **Questions:** Does the owner have brand assets/preferences or approve a proposed clean, accessible desktop-first design direction? Any must-have colors/dark mode requirement?
- **Decision needed by:** Before Phase 4 design system.

### OQ-30 — Deployment/hosting target and offline expectations
- **Status:** Open (owner decision) — needed before Phase 10 (some input helpful in Phase 1).
- **Context:** Roadmap Phase 10 says configure static HTTPS hosting if deployment is desired, and camera requires a secure context. No hosting target or offline/PWA requirement is specified.
- **Questions:** Local-only usage, or deploy to a static HTTPS host (which)? Is installable/offline PWA behavior required or optional? Any content security policy (CSP) / cross-origin isolation constraints if threaded WASM needs COOP/COEP headers? (Phase 1 will research technical requirements; owner decides product deployment scope.)
- **Decision needed by:** Phase 1 can inform; final decision before Phase 10.

### OQ-31 — MediaPipe usage telemetry handling (NEW, Phase 2 blocker)
- **Status:** Resolved by owner approval 2026-12-25 — **option 1 accepted:** MediaPipe may be used only behind mandatory strict CSP/network guard + disclosure, with automated network audit tests required before release. **Verified in Phase 5 and re-audited in Phase 9** (static audit 0 violations; all browser harnesses zero external requests, guard blocked 0; with unchanged dependency `@mediapipe/tasks-vision@1.5.0`, re-audit required on any upgrade). (Historic context while open below.)
- **Finding:** During Phase 2 prototyping, `@mediapipe/tasks-vision` 1.5.0 was observed attempting outbound POST requests to `https://odml.pa.googleapis.com/v1/log` (protobuf usage/performance metrics with an embedded API key). Code inspection of the installed bundle found an always-constructed logger flushed on task close / 60 s interval. In our harnesses these attempts occurred on every Face Landmarker and EfficientDet run unless blocked (face: 5 attempts across 5 runs; EfficientDet: 1 per accuracy run). External reports `google-ai-edge/mediapipe#6407`, `#6291`, `#6306` describe the same behavior; a maintainer response says only aggregated performance/usage data is collected (not input data), blocking the host is supported, and no opt-out is planned.
- **Mitigation tested in Phase 2:** a production-like build served with strict CSP `connect-src 'self'` (plus COOP/COEP, worker-src 'self') completed Face Landmarker and EfficientDet int8 scenarios with zero non-local requests observed and `crossOriginIsolated=true`. Test harnesses also blocked the host with route abort; tasks functioned normally.
- **Options for owner:**
  1. **Recommended:** permit MediaPipe behind mandatory strict CSP/network guard (`connect-src 'self'`, worker responses included) + documented disclosure; add automated network audit in Phase 4/5/9 so no telemetry can leave the browser.
  2. Pin/search for an older MediaPipe version without this logger (not verified available/safe; would need license/security audit).
  3. Vendor/patch the Apache-2.0 bundle to remove the logger (maintenance and update risk; license modification notices required).
  4. Replace the MediaPipe runtime for face and/or phone detection with another permissively licensed browser model (largest rework; YOLOS/ORT path already rejected for latency).
- **Why it matters:** PRD/Master require local-only processing and no unexpected external transmission; telemetry is not webcam imagery, but any outbound request contradicts a strict zero-external-network promise and must be a conscious, disclosed decision.
- **Decision needed by:** Before Gate 2 sign-off and before Phase 5 MediaPipe integration.

---

## 5. Decision log (to be completed as the owner decides)

| OQ ID | Decision | Decided by | Date | Evidence / ADR link |
| --- | --- | --- | --- | --- |
| Gate 1 | Owner approved Gate 1 with message “aprove”; Phase 2 authorized. Recommended stack accepted as basis for isolated prototypes: React/TS/Vite, MediaPipe Face Landmarker, YOLOS-tiny + EfficientDet-Lite0 candidates, self-hosted assets, no third-party runtime requests; exact reference hardware still to be confirmed explicitly. | Project owner | 2026-12-24 | `RESEARCH_OVERVIEW.md` Gate 1 checklist |
| Gate 2 | Owner approved **all** Gate 2 recommendations with message “i approve all”: (1) OQ-31 mandatory strict CSP + runtime network guard + disclosure blocking MediaPipe usage telemetry; (2) revised OQ-18 — MediaPipe EfficientDet-Lite0 int8 CPU as primary phone detector, YOLOS-tiny/Transformers.js/ORT dropped from MVP; (3) OQ-17 reference baseline = tested Dell G15 class machine + Edge 159/Chromium 147, WebGPU optional, CPU baseline, Firefox/Safari Tier-2; (4) OQ-19 payload budget ~18 MiB for MediaPipe path; (5) OQ-20 smoke corpus acceptable only as preliminary, expand with approved corpus; Phase 3 authorized. | Project owner | 2026-12-25 | `CAMERA_FEASIBILITY.md`, `COMPUTER_VISION_FEASIBILITY.md`, `OBJECT_DETECTION_BENCHMARK.md`, `PERFORMANCE_REPORT.md` |
| OQ-18 | Revised primary detector: EfficientDet-Lite0 int8 CPU via MediaPipe in classic worker; YOLOS rejected on measured latency/memory. | Project owner | 2026-12-25 | `OBJECT_DETECTION_BENCHMARK.md`, `PERFORMANCE_REPORT.md` |
| OQ-31 | MediaPipe telemetry mitigated by mandatory strict CSP (`connect-src 'self'`) + runtime network guard + disclosure; automated network audit required in Phase 4/5/9. | Project owner | 2026-12-25 | `COMPUTER_VISION_FEASIBILITY.md` §1.3, ADR-0005 |
| Gate 3 | Owner approved Gate 3 with “approved go”: architecture/docs/ADRs accepted; proposed Phase 3 defaults confirmed (French-first UI, pause/hidden-tab semantics, interrupted-session recovery, alert defaults/cooldown, head orientation disabled default, face-absence handling, retention/export, analytics aggregation proposal, subject/objective model, accessibility target, single-active-session policy); Phase 4 authorized. | Project owner | 2026-12-25 | `docs/architecture/ARCHITECTURE.md`, ADR-0001..0012 |
| Gate 4 | Owner approved Gate 4 with “approved go” after the Phase 4 completion report: app foundation accepted; Phase 5 authorized. | Project owner | 2026-12-25 | Phase 4 report; `src/`, tests, build/preview smoke |
| Phase 5 verification | Implemented and verified per accepted architecture (no new product decision): camera lifecycle + local vision engine; 106 tests, 26/26 browser assertions, zero external requests. | Development record | 2026-12-25 | `research/technical-discovery/PHASE5_VALIDATION.md`, `evidence/phase5/` |
| Gate 5 | Owner approved Gate 5 with “approved go”: camera + vision implementation/evidence accepted; Phase 6 authorized. | Project owner | 2026-12-25 | Phase 5 report, `evidence/phase5/summary.json` |
| Phase 6 verification | Implemented and verified per accepted architecture: FocusEngine (4 event types, uncertain diagnostics in memory), Focus Score v1, AlertManager + synthesized Web Audio + cooldown/dedupe, in-memory settings/rules UI, SessionManager state machine + session UI with global alerts. 240 tests, 7-hour synthetic FP protocol = 0 FP alerts/hour, 20/20 browser assertions. | Development record | 2026-12-25 | `research/technical-discovery/PHASE6_VALIDATION.md`, `evidence/phase6/` |
| Gate 6 | Owner approved Gate 6 with “approved go”: FocusEngine, Focus Score v1, alerts, in-memory settings UI and session workspace accepted; Phase 7 authorized. Gate 6 items confirmed: opt-in head-orientation thresholds disabled by default, consolidated `AppSettings` shape (gap/stale timing only in `vision`), async `AlertManager.onEvents`, memory-only Phase 6 boundaries, unchanged Focus Score defaults. | Project owner | 2026-12-25 | Phase 6 report, `evidence/phase6/browser-summary.json` |
| Phase 7 verification | Implemented and verified per accepted architecture: IndexedDB `focusmind` schema v1 + migrations, persistent settings, SessionManager checkpoints/recovery/single-active-session lock, real history/analytics/reports/comparison, JSON export/delete/retention. 304 tests, 12/12 browser assertions. | Development record | 2026-12-25 | `research/technical-discovery/PHASE7_VALIDATION.md`, `research/technical-discovery/evidence/phase7/` |
| Gate 7 | Owner approved Gate 7 with “go”: persistence, recovery, real history/analytics, export/delete/retention and migration evidence accepted; Phase 8 authorized. Gate 7 items confirmed: repository extensions `listSubjects`/`commitCheckpoint`, local `createdAt` period anchor, recovered metrics boundary, error-record retention/initial-cancel deletion, retention/delete scopes, lock fallback limits, JSON-only export without import, synthetic v1→v2 migration test. | Project owner | 2026-12-25 | Phase 7 report, `evidence/phase7/browser-summary.json` |
| Phase 8 verification | Implemented and verified per accepted architecture: pure deterministic `StudyCoachService` (5 data-grounded recommendation rules with session/event/value evidence, daily summary, weekly trend, subject breakdown, local deterministic assistant intents), real Coach page (daily/weekly cards, observation vs method suggestions with evidence links, local assistant with sources/refusals, empty/error states), no demo data. 323 tests, 11/11 browser assertions, zero external requests. | Development record | 2026-12-25 | `research/technical-discovery/PHASE8_VALIDATION.md`, `research/technical-discovery/evidence/phase8/` |
| Gate 8 | Owner approved Gate 8 and instructed “make all the phases done”: local deterministic Coach/assistant and evidence accepted; Phases 9–10 authorized to completion. Gate 8 items confirmed: fixed local rule thresholds/windows, local `createdAt` anchor, fixed keyword assistant without external LLM/consent flow (no external path), evidence format, demo removal. | Project owner | 2026-12-25 | Phase 8 report, `evidence/phase8/browser-summary.json` |
| Phase 9 verification | Implemented and verified per accepted architecture: `TEST_PLAN.md`, `QA_REPORT.md`, `PRIVACY_AUDIT.md`, `PERFORMANCE_REPORT.md`, `RELEASE_CHECKLIST.md`; Phase 9 QA browser harness 16/16 assertions; static privacy/CSP/license audit 0 violations; 323 tests; 3 QA-found P2/test issues fixed (Settings mobile overflow, overlay contrast, QA color parser); generated third-party notices. Gaps documented (field accuracy/calibration, 4×-throttle-only modest device, Edge-only, audio not listened, OQ-04/OQ-30). | Development record | 2026-12-25 | `research/technical-discovery/PHASE9_VALIDATION.md`, `evidence/phase9/`, `docs/qa/` |
| Phase 10 verification | Implemented and verified per accepted architecture: app version `1.0.0`; root `README.md`, `USER_GUIDE.md`, `DEVELOPER_GUIDE.md`, `RELEASE_NOTES.md`, `docs/DEPLOYMENT.md`, `docs/screenshots/` (9 real captures), `docs/legal/THIRD_PARTY_NOTICES.md`; clean-install verification passed (`npm ci` → `prepare-assets` with fresh hash-verified model downloads → typecheck/lint/format/tests/build; `dist/` 30 files byte-identical). No commit/tag/push or hosting configured. | Development record | 2026-12-25 | `research/technical-discovery/PHASE10_VALIDATION.md`, `evidence/phase10/clean-install.json` |

## 6. How answers will be handled

1. Owner answers are recorded here with date and, from Phase 3 onward, linked to an ADR where architecture/privacy/licensing/scope is affected.
2. If an answer changes scope, privacy, licensing or architecture, the change must be explicit and documented; neither PRD nor Roadmap is silently rewritten.
3. Until answered, items keep their open status and no default is invented. Research-driven items (`OQ-17`–`OQ-22`, `OQ-25`, `OQ-26`, `OQ-28`, `OQ-30`) are investigated in Phase 1/2 using official sources with URLs and access dates; findings will be recorded as facts, hypotheses or unresolved questions in `research/technical-discovery/`.
4. **Gate 0** only requires requirements and open questions to be understood and no product code written; blocking Phase 1 decisions are listed in the Phase 1 research plan.

## 7. Phase 1 research updates (2026-12-24) — findings only, no owner decisions recorded

Full evidence is in `research/technical-discovery/RESEARCH_OVERVIEW.md` (source IDs `S-xx`, findings `F-xx`, vendor claims `V-xx`, hypotheses `H-xx`), `TECHNOLOGY_EVALUATION.md`, `LICENSE_AUDIT.md` and `TECHNICAL_RISKS.md`.

| OQ | Phase 1 finding / recommendation (pending owner decision) |
| --- | --- |
| `OQ-17` | WebGPU shipping details verified from W3C Implementation Status (Chrome/Edge 113+ Mac/Win/ChromeOS, limited Linux; Firefox 141+ Windows / 145+ macOS 26+ / 147+ all macOS; Safari 26+; MDN still labels limited availability). Recommended: WASM/CPU mandatory baseline, WebGPU progressive enhancement, Tier-1 = current Chrome/Edge on owner reference machine, Tier-2 = Firefox/Safari. Exact reference hardware/browser versions still required from owner. |
| `OQ-18` | Recommended Phase 2 candidates: **primary** `Xenova/yolos-tiny` ONNX (Apache-2.0 weights, 6.49M-param base, includes `cell phone`) via Transformers.js/ONNX Runtime Web; **second/fallback** MediaPipe ObjectDetector + EfficientDet-Lite0 (Apache-2.0, includes `cell phone`, 4.6/7.25/13.84 MB, Web backend legacy TFLite/WebGL2 per docs). **Ultralytics YOLO26/YOLO11/YOLOv8 = AGPL-3.0 or Enterprise License**; excluded unless owner chooses AGPL-3.0 or Enterprise. `Xenova/detr-resnet-50` conversion has no declared license; not approved. Transformers.js 4.3.2 registry metadata lists dev-tagged `onnxruntime-web` dependency — Phase 2 must verify pinned release; direct ORT 1.31.1 is fallback. |
| `OQ-19` | Self-hosting is documented/feasible: MediaPipe requires copying `wasm` and calling `FilesetResolver.forVisionTasks(localPath)` (default auto-loads from gstatic CDN); Transformers.js requires `env.allowRemoteModels=false`, `env.allowLocalModels=true`, `env.localModelPath=...` (browser defaults are remote=true/local=false); ORT supports local `ort.env.wasm.wasmPaths`. Self-host all assets, zero third-party runtime requests recommended; payload budget still open. |
| `OQ-20` | Still open. Official COCO Terms of Use page text could not be fully extracted; per-image/dataset terms require review before using any COCO images. No dataset/recording acquired. Owner approval needed for licensed public data and/or consented recordings, storage and deletion plan. |
| `OQ-21` | MediaPipe Face Landmarker outputs 478 landmarks + optional 52 blendshapes (docs name eyeBlinkRight) + optional 4×4 transformation matrices; eye-closure approach (blendshapes vs landmark aperture vs hybrid) remains Phase 2 hypothesis; no thresholds set. |
| `OQ-25` | Sampling/backpressure remains a Phase 2/3 decision; `ort.env.wasm.proxy` offloads WASM to a Worker but cannot be used with WebGPU EP and fails under CSP-restricted environments (Blob worker); WebGPU in Worker requires importing library in Worker per docs. |
| `OQ-27` | Still open. Recommended policy: zero third-party runtime requests, no telemetry, no raw-frame capture; defaults must be explicitly overridden to prevent CDN/HF Hub calls. |
| `OQ-30` | Secure context confirmed (HTTPS/localhost). ORT WASM multi-threading requires `crossOriginIsolated` (COOP/COEP) and CSP headers must allow self-hosted workers/WASM; static host header support to verify Phase 2/3. |
| `OQ-04` | Project license still undecided; permissive-only stack recommended if project remains closed-source. |

**New technical risk surfaced:** `R-01` — MediaPipe Face Landmarker Web docs show main-thread `requestAnimationFrame` usage; running it reliably in a Web Worker (or worker-compatible architecture) is **unproven** and must be the first Phase 2 spike. If it fails, stop and escalate rather than blocking the UI.

## 8. Phase 2 prototype findings (2026-12-24 / 2026-12-25) — decisions requested

Full results: `research/technical-discovery/CAMERA_FEASIBILITY.md`, `COMPUTER_VISION_FEASIBILITY.md`, `OBJECT_DETECTION_BENCHMARK.md`, `PERFORMANCE_REPORT.md`, raw JSON in `research/technical-discovery/evidence/phase2/`; prototype code in `prototypes/phase2/`.

| OQ | Phase 2 result / updated status |
| --- | --- |
| `OQ-17` | Tested environment: Dell G15 5530, i5-13450HX (10C/16T), ~24 GB RAM, RTX 3050 + Intel UHD, Windows 11 Home 26300; Edge 159.0.4402.78 and Playwright Chromium 147.0.7727.15 (both headless). WebGPU adapter available in Edge headless (Intel Gen-12LP) and Chromium only with flags; Chromium WebGPU YOLOS failed (`9950248`). Firefox/Safari untested. Owner should confirm this machine/browser pair as reference baseline. |
| `OQ-18` | **Owner approved revised recommendation 2026-12-25:** YOLOS-tiny via Transformers.js/ORT Web is **not viable**: ~7.9 s/frame WebGPU, ~19.7 s/frame WASM single-thread, ~10.2 GB peak working set (WebGPU benchmark). MediaPipe EfficientDet-Lite0 int8 CPU is the only near-real-time candidate (~50 ms median/frame). Smoke corpus accuracy: EfficientDet int8 3/6 recall, 0 FP at ≥0.1 (F1 0.667); YOLOS WebGPU 4/6 recall, 0 FP (F1 0.80) but too slow; tiny corpus only (6 positives/11 negatives) — not production validation. Production MVP uses EfficientDet-Lite0 int8 CPU + CSP telemetry block; larger corpus still required (OQ-20). |
| `OQ-19` | Self-hosting worked for MediaPipe (classic worker + local `FilesetResolver`) and Transformers.js/ORT (local model + local wasmPaths). Production-like built scenario payload: mediapipe `vision_wasm_internal.wasm` 13.15 MiB + `face_landmarker.task` 3.58 MiB (face) or `efficientdet_lite0_int8.tflite` 4.39 MiB (phone), ~17.6–18.1 MiB total per scenario including prototype JS/fixture. Transformer.js/YOLOS ORT asyncify wasm 26.86 MB emitted only if YOLOS included; exclude from production bundle. Payload budget owner approval still pending. |
| `OQ-20` | Smoke corpus acquired and documented: 17 local fixtures (6 phone positives, 11 negatives) from CC0/PDM/Public Domain/CC-BY Wikimedia/Openverse sources with manifest; images git-ignored. All visually inspected; one wrong “smartphone” result (puppy) reclassified negative. This corpus is too small/non-representative for product accuracy; larger scenario-matched approved corpus needed. |
| `OQ-21` | MediaPipe V2 outputs verified: 478 landmarks, 52 blendshapes incl. `eyeBlinkLeft`/`eyeBlinkRight`, transformation matrix present. Clear closed-eye portrait: eyeBlinkAvg 0.686 vs open portraits ~0.05–0.33; EAR 0.045 vs 0.19–0.35. Occluded/two-person closed-eye photos scored 0.37–0.45 (below experimental 0.55 closure threshold) → calibration/robustness needed. Experimental temporal logic works on synthetic tests and scripted VIDEO sequences; no real blink video yet. |
| `OQ-25` | Worker offload keeps main thread responsive (heartbeat max gap 11–42 ms in all worker runs). MediaPipe requires classic Worker (ES-module Worker fails `ModuleFactory not set`); YOLOS/Transformers works in module worker. Sampling/backpressure policy still to be set in Phase 3. |
| `OQ-26` | Camera prototype verified explicit-click permission, real integrated webcam stream (640×480 @30fps, preview readyState 4, Edge headless), fake device lifecycle, stop/release (`allEnded:true`), restart, and mapped errors (NotAllowed, NotFound, NotReadable, NotSupported). Native permission prompt denial and multi-camera/unplug/revoke not automated. |
| `OQ-27` | MediaPipe 1.5.0 attempts telemetry to odml.pa.googleapis.com (see OQ-31); YOLOS/Transformers local-only run had zero external requests. CSP audit on built app (`connect-src 'self'` + COOP/COEP) had zero non-local requests for face and EfficientDet scenarios. |
| `OQ-30` | COOP/COEP static headers yield `crossOriginIsolated=true`; built app worked under strict CSP with `'wasm-unsafe-eval'`, worker-src 'self', connect-src 'self'. Vite dev needs custom handling for local `.mjs` WASM factories and 404 for missing model metadata; note for production server config. |
| `OQ-31` | **Owner approved 2026-12-25 (option 1):** mandatory strict CSP/network guard + disclosure for MediaPipe telemetry to `https://odml.pa.googleapis.com/v1/log`. See §4 OQ-31. Implementation verification required Phase 4/5/9. |

## 9. Phase 3 architecture status (2026-12-25) — **Gate 3 approved by owner (“approved go”, 2026-12-25)**

Phase 3 deliverables written (no production code):
- `docs/architecture/ARCHITECTURE.md`
- `docs/architecture/DATA_MODEL.md`
- `docs/architecture/EVENT_TAXONOMY.md`
- `docs/architecture/FOCUS_SCORING_SPEC.md`
- `docs/architecture/ADR/ADR-0001` … `ADR-0012` (+ `ADR/README.md`)

The architecture consolidates concrete **proposed defaults** for product questions that were open in Phase 0. They are not silently adopted; they require owner confirmation at Gate 3 (details in `ARCHITECTURE.md` §10):

| OQ | Proposed default for Gate 3 approval | Status |
| --- | --- | --- |
| `OQ-03` | French UI copy first, all strings through i18n keys; identifiers English; bilingual deferred | Proposed |
| `OQ-05` | Local deterministic coach in scope; conversational interface/external LLM remains deferred (no network path implemented) | Open (Phase 8) |
| `OQ-06` | Pause stops camera, sampling and timer; resume explicit click; hidden tab auto-pauses; planned duration countdown with overtime (no silent auto-stop) | Proposed (ADR-0010) |
| `OQ-07` | Startup finalizes orphaned non-terminal sessions as `completed`/`endReason:'interrupted'` from last checkpoint (≤5 s loss), clearly marked recovered; no auto-resume/extrapolation | Proposed (ADR-0010) |
| `OQ-08` | phone/eyes: visual ON, sound ON when enabled+unlocked, cooldown 60 s; one alert per occurrence; face_absent/head orientation alerts OFF by default | Proposed (ADR-0012) |
| `OQ-09` | `head_orientation_changed` event schema exists but feature disabled by default; no score/alert; never auto-distraction | Proposed |
| `OQ-10` | Face absent suspends face indicators (event informational, no score penalty/default alert); phone detection continues during face absence | Proposed |
| `OQ-11` | Retention default `null` (keep until manual delete); optional integer days ≥7 prune; export JSON bundle v1; no import/restore v1 | Proposed (ADR-0008) |
| `OQ-12` | Local-time day boundaries, ISO week Monday start; tracked time=activeMs; period score = activeMs-weighted session score; estimated focus time from Focus Score; insufficient sessions excluded and counted | Proposed (FOCUS_SCORING_SPEC §7) |
| `OQ-13` | Subject required free text 1–60 chars; objective optional ≤200 chars; normalized `subjectKey` filter; completed sessions not editable, individually deletable | Proposed |
| `OQ-14` | Quick launch = new session prefilled with last subject; comparison/demo details deferred to Phase 7 UI with clearly labeled demo data | Proposed |
| `OQ-15` | Target WCAG 2.2 AA; preview may be collapsed while persistent monitoring-active indicator + immediate Stop remain visible | Proposed |
| `OQ-16` | Numeric KPI thresholds still to be set after Phase 2 baselines; score thresholds experimental/configurable | Partially open |
| `OQ-19` | Payload budget ~18 MiB for MediaPipe path; no ORT/YOLOS bundle in production | Approved Gate 2 (verify Phase 4 build) |
| `OQ-23` | Synthesized local alert tones (no third-party sounds), default volume 0.7, explicit audio enable gesture | Proposed (ADR-0012) |
| `OQ-28` | One active monitoring session per browser profile via cross-tab lock; second tab cannot start/overwrite active session; exact lock API verified Phase 4/7 | Proposed |
| `OQ-29` | Clean accessible desktop-first Tailwind/shadcn design system; palette/typography proposal deferred to Phase 4 | Proposed |
| `OQ-30` | HTTPS static hosting/offline/PWA target deferred to Phase 10; CSP/self-hosting constraints already fixed | Open (Phase 10) |

**Phase 2 verification note:** Camera/face/temporal/phone prototypes and CSP audit were executed; smoke corpus only; real blink video and larger phone corpus still required before production accuracy claims.

## 10. Phase 4 approval and Phase 5 status (2026-12-25)

| Date | Event / decision | Owner | Evidence |
| --- | --- | --- | --- |
| 2026-12-25 | **Gate 4 approved:** owner replied “approved go” to the Phase 4 completion report; application foundation accepted and Phase 5 authorized. | Project owner | Phase 4 report; `src/`, root configs and 14 Phase 4 tests at that gate |
| 2026-12-25 | **Phase 5 implemented and verified** (reported for Gate 5 approval; no new product/scope decision requested). | Development record | `research/technical-discovery/PHASE5_VALIDATION.md`; `research/technical-discovery/evidence/phase5/` |

Phase 5 work followed the accepted Gate 3 architecture and defaults without new ADRs: `BrowserCameraService` (explicit permission, 640×480 ideal video-only stream, device selection, immediate track release, error mapping), classic `VisionWorker` hosting self-hosted MediaPipe Face Landmarker + EfficientDet-Lite0 int8 (CPU), `FrameSampler` (4 Hz, single in-flight, no queue), `VisionWorkerClient` (startup 15 s / shutdown 2 s timeouts, generation and stale-result filtering), `VisionStabilizer` (memory-only structured events), strict CSP headers + main/worker runtime network guard, and the camera + vision diagnostic UI on "Session d’étude". Session lifecycle, alerts, persistence, Focus Score, analytics, coach and export/delete remain unimplemented (Phases 6–8). Verification: 106 automated tests (10 files), typecheck, lint, format check, production build and 26/26 real-browser assertions in Edge 159 with zero external requests; raw evidence and limits are recorded in `PHASE5_VALIDATION.md`.

Open-question effects: `OQ-09` remains open for Phase 6 scope, with head orientation currently an opt-in diagnostic only (disabled by default, no event/score/alert, never interpreted as distraction); `OQ-21` thresholds remain experimental defaults pending real blink-video calibration; `OQ-27` no raw-frame capture/recording exists in the app (local synthetic Y4M fixtures used only by the external validation harness); `OQ-31` CSP/network-guard mitigation verified in Phase 5 but must be re-audited on MediaPipe upgrades and in Phase 9; `OQ-20` larger corpus still pending; `OQ-04` project license still undecided. **Gate 5 approval was pending at the time of the Phase 5 report; it was subsequently approved (see §11). Phase 6 has since been implemented and verified.**

## 11. Phase 6 status (2026-12-25) — Gate 5 approved; Gate 6 approved; Phase 7 implemented

**Gate 5 approved** by owner (“approved go”, 2026-12-25); Phase 6 authorized and implemented. **Gate 6 approved** by owner (“approved go”, 2026-12-25); Phase 7 authorized and implemented (see §12).

Phase 6 deliverable summary: `FocusEngine` (canonical confirmed events for `face_absent`, `eyes_closed_prolonged`, `phone_detected`, and opt-in `head_orientation_changed`; in-memory-only uncertain candidates; gap/ordering/boundary rules), Focus Score v1 (`computeFocusScore` + `SessionMetrics` + explainable score panel), `AlertManager` (confirmed-only rules, one alert per occurrence, per-type cooldown, dismissible accessible visual directives with auto-expiry, synthesized Web Audio tones with gesture unlock and non-fatal sound failure), in-memory `SettingsStore` + Settings rules UI, and `SessionManager` (state machine `idle/starting/active/paused/stopping/completed/error`, monotonic active timing, pause/resume keeping worker resident, hidden-tab auto-pause, immediate camera stop, error→retry/discard, cancel start, in-memory completed summary) plus the real Session workspace and global alert host. Phase 5 `VisionStabilizer`/diagnostic UI were replaced; no persistence, history/analytics from stored data, or coach was implemented.

Verification: **240 tests / 21 files passed**; typecheck, ESLint and Prettier check pass; production build passes; deterministic 7-negative-scenario-hour protocol (100,800 observations through real FocusEngine + AlertManager) measured **0 false-positive confirmed events and 0 false-positive alerts (0/hour)**, with 2 positive controls issuing 1 event + 1 alert each (`evidence/phase6/false-positive-protocol.json`); real-browser validation in Edge 159 passed **20/20 assertions** (`browser-summary.json`: clean face fixture session with available score 100, pause/resume, hidden-tab auto-pause, real sound unlock + played phone alert, partial score with phone exposure, summary events/alerts, track release, zero external requests, strict CSP headers). Full details/limits in `research/technical-discovery/PHASE6_VALIDATION.md`.

Items proposed for Gate 6 confirmation (see PHASE6_VALIDATION §2): opt-in head-orientation experimental thresholds (disabled by default; no score/alert default), AppSettings shape consolidation (sampling gap/stale timing only in `vision`), async `AlertManager.onEvents` for sound outcome, memory-only boundaries, and unchanged Focus Score defaults. `OQ-09` still open for any broader head-orientation role; `OQ-21` thresholds remain experimental; `OQ-20` larger corpus pending; `OQ-04` project license still undecided. **Gate 6 was approved by the owner (“approved go”, 2026-12-25); Phase 7 has been implemented and is reported separately (see §12).**

## 12. Phase 7 status (2026-12-25) — Gate 6 approved; Gate 7 approved; Phase 8 implemented

**Gate 6 approved** by owner (“approved go”, 2026-12-25); Phase 7 authorized and implemented per the Gate 3-approved defaults (no new product decision required; OQ-11/12/13/14/28 confirmed at Gate 3).

Phase 7 deliverable summary: IndexedDB `focusmind` v1 repository with versioned migrations, typed error mapping, cascade delete, retention prune, export bundle v1 and atomic checkpoints; persistent settings store with repair/normalization; `SessionManager` checkpoints (5 s + events/transitions), startup recovery of non-terminal sessions as `completed`/`interrupted`, cross-tab single-active-session lock (Web Locks + localStorage lease fallback); pure analytics with local-time day boundaries and ISO weeks starting Monday, activeMs-weighted period score, estimated-focus sum, insufficient-session counts, daily/weekly series, subject filter, session report/timeline and comparison; real Dashboard, Analytics and History pages; Settings data controls (retention, JSON export download, confirmed deletion); Session page persistence status/report links. `fake-indexeddb@6.2.9` (Apache-2.0) added as a devDependency for adapter/migration tests. `APP_VERSION` is `0.7.0`.

Verification and evidence are recorded in `research/technical-discovery/PHASE7_VALIDATION.md` and `research/technical-discovery/evidence/phase7/`. **Gate 7 approved by owner (“go”, 2026-12-25); Phase 8 implemented and reported in §13.** `OQ-04` project license, `OQ-05` coach scope beyond the local deterministic version, `OQ-09` broader head-orientation role, `OQ-16` numeric KPI targets, `OQ-20`/`OQ-21` corpus/real blink calibration, Tier-2 Firefox/Safari validation and real-world false-positive field protocol remain open for later phases as applicable.

## 13. Phase 8 status (2026-12-25) — Gate 7 approved; Gate 8 approved; Phases 9–10 implemented

**Gate 7 approved** by owner (“go”, 2026-12-25); Phase 8 authorized and implemented. Phase 8 introduced no new schema/package/model/network path.

Phase 8 deliverable summary: `src/application/study-coach-service.ts` (pure deterministic, local-only: five recommendation rules `phone_visible_repeated`, `eyes_closed_repeated`, `low_face_coverage`, `regular_week`, `positive_routine` with supporting session/event IDs and computed values, no recommendation when thresholds/data are unmet; subject breakdown; daily summary; current-vs-previous ISO week trend + four-week buckets with deltas; local keyword assistant over fixed intents with sources, explicit `unknown` and insufficient-data answers and no invented facts), real `AICoachPage` (Résumé du jour, Tendance hebdomadaire, Recommandations with Observation/Piste de méthode/Sources locales linking to persisted session reports, Assistant local with example questions/input/conversation/sources/clear, loading/error/empty states, local-only/no-external-LLM disclosure and disclaimers), removal of demo banner/data (`DemoBanner`, `demo-data`), extended copy guardrails, and `APP_VERSION` `0.8.0`. External LLM remains deferred P2 (OQ-05): no port/consent flow exists because there is no external transfer path.

Verification: **323 tests / 32 files passed**; typecheck, ESLint, Prettier and production build pass; browser validation in Edge 159 passed **11/11 assertions** (`evidence/phase8/browser-summary.json`: empty Coach state, two real persisted face-fixture sessions, daily/weekly/4-week summaries, traceable `positive_routine` recommendation with actual session links, local assistant weekly/phone/recommendations/score/subjects/unknown answers, zero external requests, strict CSP/COOP/COEP, no guard leaks/page errors, tracks released). Full details/limits are in `research/technical-discovery/PHASE8_VALIDATION.md`. **Gate 8 approved by owner (“make all the phases done”, 2026-12-25); Phases 9–10 authorized.**

## 14. Phase 9–10 status (2026-12-25) — Gate 8 approved; Phases 9–10 implemented and verified; Gates 9–10 pending owner sign-off

**Gate 8 approved** by owner (“make all the phases done”, 2026-12-25); Phases 9–10 authorized and completed locally. No new product scope, package, model, schema or external network path was introduced.

Phase 9 summary: `docs/qa/TEST_PLAN.md`, `QA_REPORT.md`, `PRIVACY_AUDIT.md`, `PERFORMANCE_REPORT.md`, `RELEASE_CHECKLIST.md`; `scripts/validation/phase9-qa-validation.cjs` (real-browser camera permission/missing/busy errors, mid-session stream loss, baseline, 9 robustness fixtures including glasses/far/dark/rotated/closed-eyes/phone-positive/phone-miss/no-face, 6 routes × 4 viewports accessibility/overflow/contrast/keyboard/mobile nav, performance normal + 4× CPU throttling, aggregate network/CSP); `scripts/validation/phase9-static-audit.mjs` (0 forbidden APIs, 10/10 CSP checks, 51 production packages all permissive, 0 missing licenses); `scripts/validation/generate-third-party-notices.mjs` → `docs/legal/THIRD_PARTY_NOTICES.md`; `scripts/validation/make-phase9-y4m.py`. Fixes: Settings cooldown select `aria-label` removes 390 px horizontal overflow; session overlay helper text contrast raised to `text-slate-600`; QA harness color parsing normalized via canvas. Verification: **323 tests / 32 files**, typecheck/lint/format/build pass; **16/16 QA assertions**; **0 static/CSP/production-license violations**; all 9 fixture scenarios and both performance sessions with zero external requests, strict CSP/COOP/COEP, guard blocked 0, no app errors. Evidence: `evidence/phase9/{qa-browser,qa-summary,static-audit}.json`; report: `research/technical-discovery/PHASE9_VALIDATION.md`.

Phase 10 summary: version `1.0.0` (`package.json`, `package-lock.json`, `src/domain/version.ts`, tests); `README.md`, `USER_GUIDE.md`, `DEVELOPER_GUIDE.md`, `RELEASE_NOTES.md`, `docs/DEPLOYMENT.md` (static HTTPS hosting + required CSP/COOP/COEP/CORP/Permissions headers, MIME/caching, SPA fallback, sample configs, post-deploy checks), `docs/screenshots/` (9 real production-preview captures with synthetic validation data), `scripts/validation/phase10-clean-install.mjs`. Clean-install verification passed all steps (`npm ci` 284 packages → `prepare-assets` fresh model downloads with matching SHA-256 → typecheck → lint → format check → tests → build); clean `dist/` 30 files byte-identical to working-tree build. Evidence: `evidence/phase10/clean-install.json`; report: `research/technical-discovery/PHASE10_VALIDATION.md`.

**Gate status and remaining owner decisions:**
- **Gate 9:** reports/evidence ready; recommendation = accept validated local scope with explicitly documented gaps (representative phone/eye field corpus/calibration OQ-16/OQ-20/OQ-21, physical low-end hardware and long soak, Firefox/Safari Tier-2, audible audio, native permission prompt UI, real-browser quota/eviction, hosting headers OQ-30). Owner sign-off pending.
- **Gate 10:** release candidate `1.0.0` reproducible/documented/tested on clean install; owner sign-off pending. No git commit/tag/push or external publication was performed.
- **Open owner decisions:** `OQ-04` project license; `OQ-30` hosting target/offline-PWA scope; `OQ-05` external LLM deferred P2 (local deterministic coach only); `OQ-09` broader head-orientation role; `OQ-11` import/restore still not included; `OQ-16` numeric KPI targets; `OQ-20`/`OQ-21` corpus and blink calibration; `OQ-01`/`OQ-02` repository naming/canonical specs; `OQ-17` Tier-2 browser support.
