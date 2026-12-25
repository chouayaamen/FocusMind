# FocusMind AI — Release Checklist (v1.0.0)

| Item | Status | Evidence / notes |
| --- | --- | --- |
| Version aligned (`package.json`, `package-lock.json`, `src/domain/version.ts` = `1.0.0`) | ✅ | Application version `1.0.0`; tests updated to assert current version |
| Pinned dependency tree installed from lockfile | ✅ | `npm ci` in clean copy succeeded (284 packages added; `clean-install.json`) |
| Self-hosted vision assets reproducible | ✅ | `prepare-assets` in clean copy downloaded `face_landmarker.task` (3,758,596 B, SHA-256 `64184e…c9ff`) and `efficientdet_lite0_int8.tflite` (4,602,795 B, SHA-256 `0720bf…3bb`), copied WASM; manifest normalized match with working tree |
| TypeScript | ✅ | `npm run typecheck` passes (root + clean copy) |
| ESLint | ✅ | `npm run lint` passes 0 problems (root + clean copy) |
| Formatting | ✅ | `npm run format:check` passes (root + clean copy) |
| Automated tests | ✅ | `npm run test`: **32 files / 323 tests passed** (root + clean copy) |
| Production build | ✅ | `npm run build` passes; `dist/` 30 files, 22.67 MB incl. self-hosted vision assets; clean `dist/` byte-identical to working tree (30 files) |
| Browser regression: Phase 5 camera/vision | ✅ | 26/26 assertions (historical evidence `evidence/phase5/`) |
| Browser regression: Phase 6 FocusEngine/alerts/audio | ✅ | 20/20 assertions + 7-hour synthetic FP protocol 0 FP (evidence `evidence/phase6/`) |
| Browser regression: Phase 7 persistence/restart/lock/export/delete/retention | ✅ | 12/12 assertions in persistent Edge profile (evidence `evidence/phase7/`) |
| Browser regression: Phase 8 local Coach/assistant | ✅ | 11/11 assertions, zero external requests (evidence `evidence/phase8/`) |
| Phase 9 QA browser harness | ✅ | 16/16 assertions: camera errors/stream loss, baseline, a11y/responsive/contrast/keyboard, 9 fixture robustness, performance normal + 4× CPU throttle, network/CSP (evidence `evidence/phase9/qa-browser.json`, `qa-summary.json`) |
| Phase 9 static privacy/CSP/license audit | ✅ | 0 forbidden APIs/violations, 10/10 CSP checks, production licenses all permissive, 0 missing licenses (`static-audit.json`) |
| QA report & acceptance criteria assessment | ✅ | `docs/qa/QA_REPORT.md` (AC-01–AC-12; gaps documented) |
| Privacy audit | ✅ | `docs/qa/PRIVACY_AUDIT.md` (data inventory, network/CSP, capabilities, storage/deletion, license/privacy) |
| Performance report | ✅ | `docs/qa/PERFORMANCE_REPORT.md` (normal + 4× throttle measurements, payload, limits) |
| Test plan | ✅ | `docs/qa/TEST_PLAN.md` (levels, matrix, entry/exit, defect policy, test data) |
| Third-party notices / license inventory | ✅ | `docs/legal/THIRD_PARTY_NOTICES.md` generated (51 production packages with license texts; 275 dev inventory; 0 missing production license files); `LICENSE_AUDIT.md` updated |
| User guide | ✅ | `USER_GUIDE.md` (setup, sessions, settings, history/analytics/coach, data/privacy, troubleshooting, limits) |
| Developer guide | ✅ | `DEVELOPER_GUIDE.md` (architecture, modules, commands, harnesses, conventions, extension/release workflow) |
| README | ✅ | `README.md` (quick start, features, screenshots, docs map, verification summary, limits) |
| Deployment guide / headers / secure context | ✅ | `docs/DEPLOYMENT.md` (required CSP/COOP/COEP/CORP/Permissions headers, MIME/SPA fallback, examples) — no hosting target configured; OQ-30 remains owner decision |
| Real screenshots with labeled synthetic data | ✅ | `docs/screenshots/*` copied from production validation harnesses; labeled as synthetic validation data |
| Phase 9/10 validation reports & evidence | ✅ | `research/technical-discovery/PHASE9_VALIDATION.md`, `PHASE10_VALIDATION.md`, `evidence/phase9/`, `evidence/phase10/` |
| Traceability & decision log updated | ✅ | `REQUIREMENTS_TRACEABILITY.md` (§17.5–17.7, phase table, DoD), `OPEN_QUESTIONS.md` (Gate 8 approval, Phase 9/10 status), `docs/README.md` |
| Known limitations/gaps documented | ✅ | `QA_REPORT.md` §5, `PRIVACY_AUDIT.md` §7, `PERFORMANCE_REPORT.md` §6, `RELEASE_NOTES.md`, `USER_GUIDE.md` §10 (field/hardware/Tier-2 gaps, OQ-04/05/09/11/16/20/21/30) |
| Owner Gate 9 acceptance (QA/privacy/performance reports & documented gaps) | ⏳ Pending owner sign-off | Gate 9 requires AC validated or gaps explicitly documented; reports and evidence ready for review |
| Owner Gate 10 acceptance / release authorization | ⏳ Pending owner sign-off | v1.0.0 release candidate verified locally; owner approval needed before tagging/committing/publishing |
| Commit / git tag / publish / hosting | ⏳ Not performed | Working tree remains uncommitted (owner has not requested commit/push); no release tag or deployment created |
| Project license decision (`OQ-04`) | ⏳ Open owner decision | Third-party notices ready; project license not chosen |
| Hosting/offline target (`OQ-30`) | ⏳ Open owner decision | Static deployment requirements documented; no host configured; no PWA/service worker |

## Sign-off

- **Prepared by:** development/validation record, 2026-12-25.
- **Release candidate:** FocusMind AI `1.0.0` (local-first single-user build).
- **Gate 9 & Gate 10:** owner acceptance pending. Recommended disposition: accept validated scope with documented field/browser/hardware gaps, decide `OQ-04` project license and `OQ-30` hosting/PWA scope, then commit/tag/publish as desired.
