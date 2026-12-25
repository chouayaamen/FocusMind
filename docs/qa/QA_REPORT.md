# FocusMind AI — QA Report (v1.0.0)

| Field | Value |
| --- | --- |
| Phase | 9 — Assurance qualité, sécurité et performance |
| Version | 1.0.0 |
| Date | 2026-12-25 |
| Environment | Windows 11, Node 24.18.0, npm 12.2.3, Microsoft Edge 159.0.4402.78 (Playwright headless `msedge`), Vite 8.4.6 strict-CSP preview, `@mediapipe/tasks-vision@1.5.0` self-hosted |
| Status | Executed; no P0/P1 release blockers found; known gaps documented below |
| Related | `TEST_PLAN.md`, `PRIVACY_AUDIT.md`, `PERFORMANCE_REPORT.md`, `RELEASE_CHECKLIST.md`, `research/technical-discovery/PHASE9_VALIDATION.md`, `evidence/phase9/` |

## 1. Summary of execution

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed (0 problems) |
| `npm run format:check` | Passed |
| `npm run test` | **32 files / 323 tests passed** |
| `npm run build` | Passed (Vite 8.4.6; production `dist` = 22.67 MB including self-hosted WASM + models) |
| Phase 5 browser regression (historical evidence) | 26/26 assertions passed (Edge 159) |
| Phase 6 browser regression (historical evidence) | 20/20 assertions passed (Edge 159, synthetic FP protocol 0 FP alerts/hour) |
| Phase 7 browser regression (historical evidence) | 12/12 assertions passed (persistent-profile restart, Web Locks, recovery, export/delete/retention) |
| Phase 8 browser regression (historical evidence) | 11/11 assertions passed (local coach/assistant, zero external requests) |
| **Phase 9 QA browser harness** | **16/16 assertions passed** (`scripts/validation/phase9-qa-validation.cjs`, Edge 159) |
| **Phase 9 static privacy/CSP/license audit** | **0 violations** (`scripts/validation/phase9-static-audit.mjs`: 0 forbidden APIs outside approved modules, 10/10 CSP checks, 0 production license issues, 0 missing licenses) |
| Third-party notices | Generated `docs/legal/THIRD_PARTY_NOTICES.md` (51 production packages with full license texts + 275 dev-only inventory entries; 0 missing production license files) |
| Phase 10 clean-install reproduction | Recorded separately in `research/technical-discovery/PHASE10_VALIDATION.md` / `evidence/phase10/clean-install.json` |

**Evidence location:** `research/technical-discovery/evidence/phase9/qa-browser.json` (full scenario data), `qa-summary.json` (assertions/metrics), `static-audit.json` (static/dependency audit).

## 2. Phase 9 browser QA results (16/16)

### 2.1 Camera errors and stream loss (real browser)

| Scenario | Observed behavior | Result |
| --- | --- | --- |
| `NotAllowedError` (permission denied, injected at `getUserMedia`) | Error card with `CAMERA_PERMISSION_DENIED` French message, no active monitoring/card, no shell indicator, discard returns to clean form | Passed |
| `NotFoundError` (missing camera) | Error card with `CAMERA_NOT_FOUND` French message, no active state, discard returns to form | Passed |
| `NotReadableError` (busy/unreadable) | Error card with `CAMERA_BUSY_OR_UNREADABLE` French message, no active state, discard returns to form | Passed |
| Track `ended` mid-session (stream loss) | Session enters error with `CAMERA_TRACK_ENDED`, active monitoring removed, all tracks `ended`, discard returns to form | Passed |

### 2.2 Baseline clean session & accessibility audit

- Baseline face-fixture session (`face_open_obama`): available score **100**, 0 events, 0 alerts, tracks released, saved locally; frames sampled at ~4 Hz.
- Audit across all six routes (`/`, `/session`, `/analytics`, `/history`, `/coach`, `/settings`) × four viewports (**1440, 1024, 768, 390 px**):
  - exactly one `h1`, one `main`, labelled nav, skip link present; charts have `aria-label`;
  - **0** unnamed buttons/links, **0** unlabeled form fields, **0** charts without labels;
  - **0** horizontal overflow; **0** text contrast violations (WCAG AA 4.5:1 normal / 3:1 large) after fixes below;
  - Tab order starts at “Aller au contenu principal”, then all 6 nav links and idle session form fields with `:focus-visible`;
  - mobile nav (390 px) opens, lists all 6 links, closes with Escape.

### 2.3 Robustness fixtures (local evaluation fixtures, Edge + real MediaPipe)

All 9 scenarios ran with 0 worker errors, 0 skipped/stale observations (recorded from session metrics), all camera tracks ended, zero external requests, zero page/unexpected console errors.

| Fixture | Observed metrics | Events / findings |
| --- | --- | --- |
| `face_open_obama` baseline | 17 frames, active ~4.36 s, face observed ~4.00 s (91.6 % coverage), 0 worker errors | No events |
| `face_glasses_rbg` (eyeglasses) | 19 frames, ~4.50 s face observed (95.0 % coverage) | No false phone/eye events |
| `face_open_far` (face ~185 px wide on 640×480) | 19 frames, face observed 0 ms (0 % coverage) | `face_absent` informational event confirmed; no phone/eye false event — **distance limitation** |
| `face_open_dark` (brightness ×0.35 synthetic low light) | 19 frames, ~4.50 s face observed (94.5 % coverage) | No false phone/eye events (synthetic darkened portrait only; not a full low-light study) |
| `face_open_rotated` (rotated 18°, pose/position approximation) | 17 frames, ~4.00 s face observed (93.8 % coverage) | No false phone/eye events |
| `face_closed_wellcome` (documented clear closed-eye fixture) | 7 frames until event, ~1.5 s face observed | `eyes_closed_prolonged` confirmed + visual alert with cautious wording; no phone event |
| `phone_burst_hold` (positive control) | 19 frames, face observed 0 ms | `phone_detected` confirmed + visual alert “Téléphone détecté … Cela ne signifie pas qu’il est utilisé.”; `face_absent` informational; tracks ended |
| `phone_hand_artem` (corpus positive, alternate position) | 17 frames, face observed 0 ms | **Known model miss**: Phase 2 EfficientDet int8 score 0.027 < 0.20 threshold → no phone event, no error; documented recall limitation (OQ-20) |
| `no_face_book` (no face/no phone) | 9 frames, face observed 0 ms | `face_absent` informational event; no phone/eye events |

**Robustness limits recorded:** Phase 2 closed-eye candidates `face_closed_caroline` (eyeBlinkAvg ~0.419) and `face_closed_dsc` (~0.453) stay below the experimental closure threshold (0.55) and would be missed; only the clear closed-eye fixture (`face_closed_wellcome`, ~0.686) confirms. Real glasses/low-light/pose/phone-position corpus validation remains OQ-20/OQ-21.

### 2.4 Performance summary (details in `PERFORMANCE_REPORT.md`)

| Measurement | Normal CPU | 4× CPU throttling (emulated modest device) |
| --- | --- | --- |
| Active time | 10.95 s | 9.65 s |
| Effective sampling rate | **4.02 fps** | **4.04 fps** |
| Skipped backpressure ratio | 0 % | 0 % |
| Worker errors / stale observations | 0 / 0 | 0 / 0 |
| Main-thread long tasks (>50 ms) | 0 (max 0 ms) | 0 (max 0 ms) |
| JS heap delta after GC | +164 KB | +197 KB |
| Page main-thread TaskDuration ratio during session | 2.6 % | 14.1 % |
| Session outcome | Completed, score 100 available, saved | Completed, saved, no errors; tracks ended |

Phase 2/5 measurements (historical, same stack): worker init ~0.17 s, face inference median ~16 ms, phone EfficientDet int8 median ~50 ms, worker offload keeps main-thread heartbeat gaps ~11–42 ms. The Phase 9 harness measured only app-level session sampling/CPU/heap; per-inference worker timing was not re-instrumented in Phase 9 (see Performance Report limits).

## 3. Defects found and fixed during Phase 9

| Severity | Finding | Fix | Verification |
| --- | --- | --- | --- |
| P2 (accessibility/responsive) | `/settings` at 390 px had document horizontal overflow (`scrollWidth 543` vs 390) because an `sr-only` cooldown `<label>` sat absolutely outside its scroll container | Replaced the hidden label with `aria-label` on the cooldown `<select>` (same accessible name; existing tests still pass) | Browser audit: 0 horizontal overflow at all 6 routes × 4 viewports |
| P2 (accessibility/contrast) | Camera overlay secondary text (`previewInactiveBody`) used `text-slate-500` on `bg-slate-100`, ratio 4.35:1 (< 4.5 AA) | Changed paused/stopping/error-idle overlay helper text to `text-slate-600` | Browser contrast audit: 0 violations |
| Test fixture selection (not an app defect) | Initial Phase 9 closed-eye run used `face_closed_caroline` (Phase 2 eyeBlinkAvg 0.419, below threshold) and produced no event | Switched QA fixture to the documented clear closed-eye fixture `face_closed_wellcome` (0.686) and documented threshold misses | Closed-eyes fixture confirms `eyes_closed_prolonged`; unit tests unchanged |
| Prior verification-driven fixes retained | Phase 7: history report clearing when re-clicking the already-selected row; Phase 9 static/accessibility audits clean | Covered by unit/browser regression tests | Phase 7/8/9 evidence |

No P0/P1 defects were found. No code changes were made to FocusEngine thresholds, scoring weights, persistence schema, or privacy boundaries.

## 4. Acceptance criteria assessment (PRD AC-01–AC-12)

| AC | Assessment | Evidence | Remaining gap / status |
| --- | --- | --- | --- |
| AC-01 Camera permission requested and preview shown if granted | **Validated** with fake camera device (explicit user click → permission/camera → 640×480 preview), plus injected NotAllowed/NotFound/NotReadable error states and French messages | Phase 6/7/8/9 browser harnesses; `camera-service.test.ts`; `StudySessionPage.test.tsx` | Native OS/browser permission prompt UI itself was not visually exercised (auto-grant/fake device); error mapping was verified via injected DOMExceptions. Documented gap. |
| AC-02 Stop releases camera tracks | **Validated** across pause/stop/error/discard/stream-loss scenarios; all tracks `ended` | Phase 6/7/9 browser evidence; `camera-service.test.ts` | None. |
| AC-03 Face presence & landmarks | **Validated** on open-face fixture (face observed ~90–95% coverage) and glasses/dark/rotated fixtures; far small face not detected (documented distance/scale limitation) | Phase 2/5/6 evidence; Phase 9 fixtures | Robustness on varied real faces/distances/lighting remains limited (OQ-21); documented. |
| AC-04 Prolonged eye closure detected with tested thresholds | **Validated** in synthetic temporal tests and clear closed-eye browser fixture (event + alert, cautious wording); other closed-eye candidates below threshold documented; no drowsiness diagnosis wording | `focus-engine.test.ts`, Phase 6/9 browser evidence, `copy-guardrails.test.ts` | No real blink/prolonged-closure video calibration or representative corpus (OQ-21); documented gap. |
| AC-05 Visible phone detected; false positives measured | **Partially validated**: positive control (`phone_burst_hold`) detected with alert; 7 synthetic scenario-hours produced 0 false-positive confirmed events/alerts; smoke corpus 17 images evaluated in Phase 2 (small); alternate-position corpus positive `phone_hand_artem` missed at default threshold | Phase 2 `phone_accuracy_results.json`; Phase 6 protocol/browser; Phase 9 fixture evidence | **Gap (OQ-20):** no large representative real annotated corpus/field false-positive rate; recall varies by position/scale; documented limitation. |
| AC-06 Alerts respect settings/cooldown | **Validated** for rule toggles, visual/sound channels, cooldown, one alert/occurrence, explicit audio unlock, playback failure fallback, real Web Audio in Edge | `alert-manager.test.ts`, `audio-service.test.ts`, `SettingsPage.test.tsx`, Phase 6/9 browser evidence | Audible listening check and Firefox/Safari audio behavior not tested; documented. |
| AC-07 Session create/pause/resume/end | **Validated** including hidden-tab auto-pause (no auto-resume), camera-stop → pause, error → retry/discard, cancel start, timers, summary | `session.test.ts`, `session-manager*.test.ts`, Phase 6/9 browser evidence | None. |
| AC-08 Events/statistics persisted locally | **Validated**: IndexedDB `focusmind` structured records, checkpoints, events/alerts, metrics/score; no media fields; migrations/repair tested | 17 adapter tests; session-manager-persistence tests; Phase 7 browser IDB audit | Quota/eviction behavior in real browser not forced; error mapping/unit coverage exists; documented. |
| AC-09 History accessible after reload | **Validated** across reload and full browser restart (persistent profile), recovered sessions, real reports/analytics after restart | Phase 7 browser evidence; page tests | None. |
| AC-10 Report presents events/indicators without scientific attention claims | **Validated** by score/explanation UI, cautious wording guardrails (phone use, sleep/diagnosis, attention claims), coach observation vs interpretation, disclaimers | `copy-guardrails.test.ts`, `focus-score.test.ts`, page tests, Phase 6–9 browser text checks | Calibration/interpretability study remains Phase 9/field gap; wording is validated. |
| AC-11 No webcam image/video sent over network | **Validated** across all harnesses (zero external requests), strict CSP/COOP/COEP + network guard, static audit of source/worker for forbidden capture/network APIs and media keys | Phase 5–9 browser evidence; `network-guard.test.ts`; `static-audit.json` | Hosting headers must be replicated by deployer (CSP/COOP/COEP); only Vite preview/local host was audited; Firefox/Safari not tested. |
| AC-12 User can delete local data | **Validated** for confirmation-gated single-session cascade, delete-all (defaults restored), retention prune; persists after reload; coach/assistant read local data only | Phase 7 browser evidence; `privacy-service.test.ts`, `settings-store` tests; Phase 9 e2e regression | Exported user files remain outside app; browser clear-site-data is user-controlled; documented. |

## 5. Known gaps and accepted limitations

1. **Field accuracy/calibration:** synthetic fixtures and synthetic 7-hour protocol only; no representative annotated phone corpus, real blink/eye-closure video calibration, real glasses/low-light/pose study, or real-user field false-positive rate (OQ-16, OQ-20, OQ-21). One clear closed-eye fixture confirmed; two weaker closed-eye candidates and one alternate-position phone positive missed at defaults.
2. **Hardware/browser matrix:** Edge 159 (Chromium) Tier-1 only; Firefox/Safari Tier-2 not executed here. Performance measured on the reference Windows machine in headless Edge; “modest device” approximated by 4× CPU throttling, not a physical low-end machine. No thermal/sustained multi-hour soak or physical webcam permission prompt/audible check.
3. **Privacy/security operational limits:** CSP/COOP/COEP headers must be served by the chosen static host (no hosting target yet, OQ-30); IndexedDB quota/eviction behavior in real browsers not field-tested; local storage is origin/profile-bound; no import/restore (OQ-11 by design); no external LLM/network AI (OQ-05 deferred).
4. **Product/governance open items:** project license OQ-04 remains undecided; OQ-05 coach scope beyond deterministic local assistant; OQ-09 broader head-orientation role; OQ-30 hosting/offline/PWA. Not release blockers for a local-first v1.0.0 evaluation build if accepted in Gate 10 checklist.

**QA conclusion:** No P0/P1 blockers in tested scope; all automated suites and Phase 9 QA harness pass; AC-01–AC-12 are validated for the local implementation with the explicitly documented field/hardware/browser gaps above.
