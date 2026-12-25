# FocusMind AI — Phase 9 Validation Report: QA, Security & Performance

| Field | Value |
| --- | --- |
| Phase | 9 — Assurance qualité, sécurité et performance |
| Date | 2026-12-25 |
| Status | Implemented and verified; Gate 8 approved by owner 2026-12-25; **Gate 9 pending owner acceptance** (AC-01–AC-12 validated or gaps explicitly documented) |
| Environment | Windows 11, Node 24.18.0, npm 12.2.3, Microsoft Edge 159.0.4402.78 (Playwright headless `msedge`), Vite 8.4.6 strict-CSP preview, `@mediapipe/tasks-vision@1.5.0` self-hosted |
| Version | `APP_VERSION` / `package.json` = `1.0.0` |
| Scope rule | No new package, model, backend, analytics or external network path. Tests/audits/fixes only; external LLM remains deferred P2 (OQ-05). |
| Evidence | `research/technical-discovery/evidence/phase9/{qa-browser.json,qa-summary.json,static-audit.json}`; reports under `docs/qa/`; generated `docs/legal/THIRD_PARTY_NOTICES.md` |

## 1. Deliverables

- `docs/qa/TEST_PLAN.md` — objectives/quality gates, environments/browsers/fixtures, test levels and tooling, requirements→tests matrix, entry/exit/defect policy, test data/privacy/cleanup.
- `docs/qa/QA_REPORT.md` — executed check results, 16/16 QA harness assertions, 9 fixture outcomes, defects found/fixed, AC-01–AC-12 assessment, known gaps.
- `docs/qa/PRIVACY_AUDIT.md` — data inventory, network/CSP boundary, MediaPipe telemetry mitigation, storage isolation/media-key checks, prohibited-capability audit, license/supply-chain notes, user-facing privacy controls, residual risks.
- `docs/qa/PERFORMANCE_REPORT.md` — Phase 9 normal and 4× CPU-throttled measurements, historical Phase 2/5 worker inference timings, `dist/` payload footprint, limits.
- `docs/qa/RELEASE_CHECKLIST.md` — release/gate checklist, validation evidence references, pending owner decisions (OQ-04, OQ-30, Gate 9/10 sign-off).
- `scripts/validation/phase9-qa-validation.cjs` — Edge/Playwright QA harness (camera errors/stream loss, baseline + accessibility/responsive/contrast/keyboard/mobile menu, 9 robustness fixtures, performance normal + 4× CPU throttle, network/CSP aggregate).
- `scripts/validation/phase9-static-audit.mjs` — source/worker/index privacy + CSP + dependency-license audit.
- `scripts/validation/make-phase9-y4m.py` — generates local Phase 9 Y4M fake-camera fixtures (git-ignored, evaluation-only).
- `scripts/validation/generate-third-party-notices.mjs` → `docs/legal/THIRD_PARTY_NOTICES.md` (51 production packages with full license texts + 275 dev-only inventory rows; 0 missing production license files).
- `docs/qa/` reports and `docs/legal/THIRD_PARTY_NOTICES.md` (1,480,741 bytes; includes MediaPipe's `LICENSE` + large upstream `NOTICE`).
- App fixes (small, scoped): Settings cooldown `<select>` uses `aria-label` instead of an absolutely positioned `sr-only` `<label>` to eliminate mobile horizontal overflow; camera overlay secondary text raised from `text-slate-500` to `text-slate-600` for WCAG AA contrast on `bg-slate-100`.

## 2. Executed verification

| Check | Command / artifact | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | Passed |
| ESLint | `npm run lint` | Passed (0 problems) |
| Prettier | `npm run format:check` | Passed |
| Unit/integration/page tests | `npm run test` | **32 files / 323 tests passed** |
| Production build | `npm run build` | Passed; `dist/` 30 files, 23,771,771 B (~22.67 MB) including self-hosted WASM/models; main `index` 466.61 kB / 141.38 kB gzip; charts/`StatCard` 430.38 kB / 120.88 kB gzip; lazy routes ≤37.39 kB |
| Phase 9 QA browser harness | `scripts/validation/phase9-qa-validation.cjs` → `qa-browser.json`, `qa-summary.json` | **16/16 assertions passed** |
| Phase 9 static audit | `scripts/validation/phase9-static-audit.mjs` → `static-audit.json` | **0 static violations, 0 CSP violations, 0 production license violations, 0 missing licenses** |
| Third-party notices | `scripts/validation/generate-third-party-notices.mjs` | 51 production packages with license texts; 275 dev-only packages inventoried; 0 missing production license files |

### 2.1 Static audit detail (`static-audit.json`)

- **Source files scanned:** 81.
- **Forbidden capture/recording/location/browser-storage APIs:** `MediaRecorder`, canvas `toBlob`/`toDataURL`, `captureStream`, `audio:true`, `getDisplayMedia`, geolocation, `sessionStorage`, cookies — **0 hits** each.
- **Storage boundary:** `localStorage` only in `src/application/session-lock.ts` (lock-lease fallback); `indexedDB` only in `src/adapters/indexeddb-repository.ts`; network APIs only in `src/lib/network-guard.ts`; worker external URLs and remote `importScripts` 0; external URL literals in app source 0; `index.html` external references 0.
- **CSP checks:** 10/10 true (`default-src 'self'`, `connect-src 'self'`, `worker-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'none'`, `script-src 'self' 'wasm-unsafe-eval'`, no plain `unsafe-eval`, COOP/COEP present).
- **Dependencies (lockfile 326 packages):**
  - Production: 51 packages (8 direct: `@mediapipe/tasks-vision` Apache-2.0, `clsx` MIT, `lucide-react` ISC, `react` MIT, `react-dom` MIT, `react-router-dom` MIT, `recharts` MIT, `tailwind-merge` MIT); license counts Apache-2.0 1, BSD-3-Clause 1, ISC 12, MIT 36, MIT/ISC/BSD-3-Clause compound 1; flagged non-permissive 0; missing 0.
  - Dev-only: 275 packages; flags documented rather than violations: 12 `lightningcss` platform binaries MPL-2.0 (build-time only, not shipped), `caniuse-lite` CC-BY-4.0 data; others permissive (MIT 217, Apache-2.0 19, ISC 11, BSD-2-Clause 7, BlueOak-1.0.0 4, BSD-3-Clause 3, 0BSD 1).

### 2.2 QA browser harness detail (`qa-browser.json`)

**Camera error & stream-loss scenarios (real browser, injected DOMExceptions/fake devices):**

- `NotAllowedError` → specific French message + `CAMERA_PERMISSION_DENIED`, no active indicator/card, discard returns to clean form.
- `NotFoundError` → `CAMERA_NOT_FOUND`; `NotReadableError` → `CAMERA_BUSY_OR_UNREADABLE`; both no active state and discard returns to form.
- Track `ended` mid-session → session error `CAMERA_TRACK_ENDED`, active monitoring removed, all camera tracks `ended`, discard returns to form.

**Baseline + accessibility/responsive audit:**

- Baseline clean face session (~5.57 s active, lower thresholds set through Settings for the short run): completed, score 100 available (`focus-score-v1`, coverage 94.3 %, face observed 5,255 ms), 22 frames captured, 0 skipped/stale/worker errors, 0 events, 0 alerts, all tracks ended, guard blocked 0.
- 6 routes (`/`, `/session`, `/analytics`, `/history`, `/coach`, `/settings`) × 4 viewports (1440×900, 1024×900, 768×900, 390×844) = 24 audit combinations: 0 unnamed controls, 0 unlabeled fields, 0 chart-label issues, 0 horizontal overflow, 0 text contrast violations; each page has one `h1`, `main`, labelled nav and skip link.
- Keyboard: Tab starts at “Aller au contenu principal”, then six nav links + idle session fields with `:focus-visible`. Mobile nav at 390 px opens, lists all six links, closes with Escape.

**Robustness fixtures (9 scenarios, Edge + real MediaPipe worker/WASM/models):**

| Scenario (local Y4M) | Active / frames | Face observed / coverage | Confirmed events / alert | Outcome |
| --- | --- | --- | --- | --- |
| `face_open_obama` baseline fixture | 4.36 s / 17 | 4.00 s / 91.6 % | none | clean; score insufficient only because < default 30 s min active |
| `face_glasses_rbg` | 4.73 s / 19 | 4.50 s / 95.0 % | none | no false phone/eye events |
| `face_open_far` (~185 px face width) | 4.71 s / 19 | 0 ms / 0 % | `face_absent` (informational) | distance limitation documented |
| `face_open_dark` (synthetic brightness ×0.35) | 4.77 s / 19 | 4.50 s / 94.5 % | none | no false phone/eye events |
| `face_open_rotated` (18° rotation) | 4.27 s / 17 | 4.00 s / 93.8 % | none | no false phone/eye events |
| `face_closed_wellcome` | 1.72 s / 7 | 1.51 s / 87.5 % | `eyes_closed_prolonged` + visual alert | clear closed-eye fixture confirms; cautious wording |
| `phone_burst_hold` (positive control) | 4.58 s / 19 | 0 ms / 0 % | `phone_detected` + visual alert; `face_absent` | alert wording “Téléphone détecté … Cela ne signifie pas qu’il est utilisé.” |
| `phone_hand_artem` (corpus positive, alternate pose) | 4.25 s / 17 | 0 ms / 0 % | `face_absent`; no phone event | **known model recall miss** (Phase 2 EfficientDet int8 score 0.027 < 0.20 threshold); documented, no error |
| `no_face_book` | 2.18 s / 9 | 0 ms / 0 % | `face_absent` only | no phone/eye false event |

All nine: 0 skipped/stale observations, 0 worker errors, all tracks ended, 0 external requests, 0 page/app errors.

**Performance (10 s face-fixture sessions; thresholds lowered via Settings UI only for short-run score availability):**

| Metric | Normal CPU | 4× CPU throttling (emulated modest device) |
| --- | --- | --- |
| Active time / frames | 10.95 s / 44 | 9.65 s / 39 |
| Effective sampling rate | 4.02 fps | 4.04 fps |
| Skipped backpressure / stale / worker errors | 0 / 0 / 0 | 0 / 0 / 0 |
| Main-thread long tasks (>50 ms) | 0 | 0 |
| JS heap delta after GC | +164,104 B (~+160 KB) | +197,476 B (~+193 KB) |
| Main-thread `TaskDuration` ratio | 2.6 % | 14.1 % |
| Outcome | Completed/saved, score 100 available, tracks ended | Completed/saved, score 100 available, tracks ended |

**Network/privacy aggregate across all scenarios:** 0 external requests; 0 unexpected console errors (only vendor TFLite INFO lines); 0 page errors; network guard blocked 0; 104 header reports (13 reports × 8 scenario/session contexts) all with strict CSP + COOP `same-origin` + COEP `require-corp` on worker/WASM/model responses.

## 3. Defects found and fixed during Phase 9

| Severity | Finding | Fix / decision | Verification |
| --- | --- | --- | --- |
| P2 (accessibility/responsive) | `/settings` at 390 px horizontal overflow (`scrollWidth` 543 vs 390) caused by `sr-only` cooldown `<label>` positioned outside the scroll container | Removed the hidden label; cooldown `<select>` now has `aria-label={`${label} — ${text.columns.cooldown}`}` | 24/24 route×viewport audits show no overflow; Settings tests still pass (label lookup preserved) |
| P2 (accessibility/contrast) | Session camera-overlay helper text `text-slate-500` on `bg-slate-100` measured 4.35:1 (< 4.5 AA) | Changed paused/stopping/error-idle overlay helper text to `text-slate-600` | Contrast audit: 0 violations |
| Test tooling | QA harness contrast parser only handled `rgb()`, while Tailwind v4 computed `background-color` as `lab(...)` (false positives on primary/destructive buttons) | Fixed harness to resolve any CSS color through a 1×1 canvas to sRGB before computing ratios | Rerun: 0 contrast violations; real contrast issue found and fixed separately |
| Test fixture selection | Initial closed-eye run used `face_closed_caroline` (Phase 2 eyeBlinkAvg ~0.419, below the experimental 0.55 closure threshold) and produced no event | Switched the QA fixture to the documented clear closed-eye portrait `face_closed_wellcome` (eyeBlinkAvg ~0.686; Phase 2 evidence), and documented that weaker closed-eye candidates can be missed at defaults | `eyes_closed_prolonged` + alert confirmed; limitation recorded in `QA_REPORT.md` §2.3/§5 and OQ-21 |

No P0/P1 defects found. No changes to FocusEngine thresholds, Focus Score weights/formula, persistence schema or privacy boundaries.

## 4. Acceptance criteria and gates

- PRD AC-01–AC-12 assessment is recorded in `docs/qa/QA_REPORT.md` §4: AC-01–AC-04, AC-06–AC-12 validated within the local/tested scope; AC-05 partially validated (positive control + synthetic FP protocol, with corpus/field recall gap) and explicitly documented.
- Documented gaps: no representative real phone corpus or field FP/FN protocol (OQ-16/OQ-20), no real blink/prolonged-closure calibration (OQ-21), no physical low-end hardware/long soak, Edge 159 Chromium-only (Firefox/Safari Tier-2 untested), audible audio not listened to, native OS permission prompt UI not visually exercised, real-browser quota/eviction not forced, OQ-30 hosting target not configured, OQ-04 project license undecided, OQ-05 external LLM deferred, OQ-09 broader head-orientation role open.
- **Gate 9 recommendation:** accept validated local scope with the explicitly documented field/hardware/browser/production gaps above; no P0/P1 blockers in tested scope. **Owner sign-off pending.**
