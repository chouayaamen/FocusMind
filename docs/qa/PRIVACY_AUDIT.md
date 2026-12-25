# FocusMind AI — Privacy & Security Audit (v1.0.0)

| Field | Value |
| --- | --- |
| Phase | 9 — Assurance qualité, sécurité et performance |
| Version | 1.0.0 |
| Date | 2026-12-25 |
| Scope | Static source/worker audit, CSP/network-guard review, browser network/capture audits (Phases 5–9), storage/media-key audit, dependency/license audit, prohibited-capability review |
| Evidence | `research/technical-discovery/evidence/phase9/static-audit.json`, `qa-browser.json`, `qa-summary.json`; Phases 5–8 browser JSON; `docs/legal/THIRD_PARTY_NOTICES.md`; `LICENSE_AUDIT.md` |
| Status | Audit executed; **no P0/P1 privacy/security findings**; operational and field gaps listed in §8 |

## 1. Data inventory: collected, processed, stored, exported

| Data item | Collected? | Stored? | Where / lifetime | Notes |
| --- | --- | --- | --- | --- |
| Webcam stream / video frames | Only after explicit Start/Resume click + browser permission | **Never** | In-memory `MediaStream` → preview `<video>` → transient `ImageBitmap` in `FrameSampler`/worker; bitmap closed after inference; stream tracks stopped on pause/stop/error/discard | No `MediaRecorder`, `toBlob`, `toDataURL`, `captureStream`, recordings or uploads (static audit 0 hits) |
| Landmarks / blendshapes / pose matrices | Derived in local worker per frame | **Never persisted** (transient in worker memory only; reduced to compact scalars in `FrameObservation`) | In memory only | `FrameObservation` contains eye/phone scalars and pose indicators, not raw landmark arrays |
| Session metadata | User-entered subject/objective/planned duration + timestamps/state/config snapshot | Yes | IndexedDB `focusmind`: `sessions` | Structured only; includes free-text user input |
| Confirmed domain events | Local temporal rules | Yes | IndexedDB `events` | Confirmed only in v1; uncertain candidates remain in memory only; no media keys (validated recursively) |
| Alert delivery records | Local alert manager | Yes | IndexedDB `alerts` | Channel statuses/timestamps only |
| Metrics / Focus Score / config snapshot | Local computation | Yes | Inside `sessions` record / export | Behavioral estimate with formula version and config snapshot |
| Settings | User preferences/rules/retention/camera preference | Yes | IndexedDB `settings` (`key:'app'`) | Validated/clamped; corrupted values repaired with warning |
| Database metadata | Internal | Yes | IndexedDB `meta` (`key:'meta'`) | Schema version, created/migration timestamps, app version |
| Active-session cross-tab lock lease | Generated UUID/owner + expiry | **localStorage fallback only** when Web Locks is unavailable | `localStorage['focusmind-active-session-lease']` while held; removed on release/expiry | Primary path is Web Locks (no storage); lease contains no user data; `session-lock.ts` is the only allowed localStorage user (static audit) |
| Export file | User-triggered on `/settings` | User-managed local download only | `focusmind-export-YYYYMMDD-HHmmss.json` | Contains sessions/events/alerts/settings (incl. free-text subject/objective); no media; no import in v1; user warned to store appropriately |
| Coach recommendations/assistant | Derived at runtime from local records | **No new persistence** | In memory / DOM only | Local deterministic rules/assistant; no external LLM/network; no raw media read |
| Telemetry / analytics / accounts | **None** | None | — | No accounts/auth/cloud/backend; no third-party analytics, cookies or sessionStorage (static audit 0 hits) |

## 2. Network boundary and runtime controls

- **Zero external requests by design:** static SPA; CSP `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'`; plus COOP `same-origin`, COEP `require-corp`, CORP `same-origin`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()` (configured in `vite.config.ts` for dev/preview; deployers must serve equivalent headers).
- **Runtime network guard:** main thread (`src/lib/network-guard.ts`) and classic worker (`public/workers/vision.worker.js`) patch `fetch`, XHR, WebSocket, EventSource, `sendBeacon`, worker/importScripts creation to block non-same-origin requests and increment a diagnostic count only (no user payload logged). Dev mode allows only same-host Vite HMR WebSocket.
- **MediaPipe telemetry disclosure/mitigation (OQ-31):** `@mediapipe/tasks-vision@1.5.0` contains a usage/performance logger that attempts `POST https://odml.pa.googleapis.com/v1/log`. It is blocked by strict CSP `connect-src 'self'` and by the runtime guard in main + worker; every browser harness reported zero external requests and `window.__focusmindNetworkGuardCount()` = 0. This remains an accepted documented vendor behavior/mitigation; re-audit on any MediaPipe upgrade (Phase 9 note: unchanged dependency 1.5.0; static/browser audit repeated).
- **Static audit results (`static-audit.json`):**
  - Forbidden capture/recording/location APIs in app source (`MediaRecorder`, `toBlob`, `toDataURL`, `captureStream`, `audio: true`, `getDisplayMedia`, geolocation, sessionStorage, cookies): **0 hits**.
  - `localStorage` outside `src/application/session-lock.ts`: **0**; `indexedDB` outside `src/adapters/indexeddb-repository.ts`: **0**; network APIs outside `src/lib/network-guard.ts`: **0**.
  - External URL literals in app source (comments stripped): **0**; worker external URLs/remote `importScripts`: **0**; `index.html` external refs: **0** (inline data-URI favicon only).
  - CSP checks: 10/10 passed (default/connect/worker/object/frame-ancestors/base-uri/form-action self/none, script-src self+wasm-unsafe-eval, no plain unsafe-eval in strict policy, COOP/COEP configured).
- **Browser audits (Phases 5–9):** all harnesses (camera/vision, phone/face fixtures, hidden-tab, persistent-profile restart, Web Locks, coach/assistant, error scenarios, 9 QA fixtures, performance/throttled sessions) recorded **zero external requests**, strict CSP/COOP/COEP on worker/WASM/model responses (16–104 header reports per harness aggregate), guard blocked 0, and zero unexpected console/page errors.

## 3. Storage isolation, validation and media-key checks

- **Single IndexedDB database `focusmind`** with stores `sessions`, `events`, `alerts`, `settings`, `meta`; no `blobs`/`files` stores.
- **Structured-only enforcement:** repository recursively rejects forbidden media/observation keys (`image`, `frame`, `video`, `audio`, `blob`, `blobData`, `landmarks`, `embedding`, `blendshapes`) on writes; tests verify rejection for session/event/alert/settings and scan stored/exported records. Browser Phase 7 audit confirmed stores list `alerts,events,meta,sessions,settings` and 0 forbidden keys before/after restart.
- **Schema/migration integrity:** schema v1, typed storage errors, failed migration aborts without data loss, corrupted meta/settings repaired without touching sessions, export consistent transaction.
- **Local storage only:** origin-scoped IndexedDB; clearing site data/browser eviction removes it (user guidance included in user guide); no cross-device sync; no server copy.
- **User control:** explicit JSON export, confirmation-gated single-session cascade delete, confirmation-gated delete-all (blocked during active/paused session), retention pruning default keep/null or opt-in ≥7 days; recovery never extrapolates time.
- **No logger of payloads:** console/page logs used in production only for safe warnings (e.g., settings repair via `console.warn`); no frames/landmarks/user text logged. Browser harnesses observed only vendor TFLite INFO lines (`console.error` from vendor) and no app errors.

## 4. Capability / prohibited-feature audit

- **Face analysis:** MediaPipe Face Landmarker configured only for landmarks + blendshapes (`eyeBlinkLeft/Right`) + face presence/pose matrix indicators; no face recognition/identity embeddings, no emotion classification models, no diagnosis or sleepiness scoring. Head-orientation is opt-in (disabled by default), indicator-only, never a distraction or score input.
- **Phone detection:** MediaPipe EfficientDet-Lite0 int8, only the `cell phone` category retained; detection is presented as “téléphone visible dans le champ” with explicit “ne signifie pas qu’il est utilisé” wording; no app blocking/control.
- **No prohibited capabilities:** no face identification, no emotion recognition, no medical/sleep/fatigue/drowsiness diagnosis, no hidden recording, no microphone capture (no audio track requested), no geolocation, no multi-camera/surveillance, no cloud sync/account.
- **Coach/assistant:** local deterministic TypeScript only; no external model/API; unknown questions refused; no invented advice; no external LLM connected (OQ-05 deferred P2; no consent flow because no external transfer path exists).
- **Demo data:** removed from the production app; only labeled Settings preview cards remain for disabled camera selector/appearance options. No fake data is mixed with persisted records (`source` field exists; production paths always `user`).

## 5. Dependency, asset and license privacy/supply-chain notes

- **Production packages:** 51 lockfile packages (8 direct: `react`, `react-dom`, `react-router-dom`, `@mediapipe/tasks-vision`, `lucide-react`, `clsx`, `tailwind-merge`, `recharts`), all permissive: Apache-2.0 (1), MIT (36), ISC (12), BSD-3-Clause (1), MIT/ISC/BSD-3-Clause compound (1). No GPL/AGPL/SSPL/LGPL/MPL/UNKNOWN in production; **0 missing licenses/licenses files**.
- **Dev-only packages:** 275 lockfile packages including build/test tooling; 12 MPL-2.0 `lightningcss` platform binaries (build-time only, not shipped in app bundle), `caniuse-lite` CC-BY-4.0 data (build-time only), permissive MIT/ISC/Apache/BSD/BlueOak/0BSD. No copyleft in production bundle; see `LICENSE_AUDIT.md` and `THIRD_PARTY_NOTICES.md`.
- **Assets:** self-hosted MediaPipe WASM + two Apache-2.0-declared models with SHA-256 verification (`public/models/manifest.json`); alert tones synthesized with Web Audio (no audio assets); icons via ISC `lucide-react`; demo/fixture images are dev/test only (git-ignored, not bundled). No third-party fonts/CDN/analytics scripts; inline data-URI favicon only.
- **Supply chain caveat:** project license OQ-04 still undecided; full license texts included in `docs/legal/THIRD_PARTY_NOTICES.md`; deployers must preserve notices and CSP headers. Vite dev server is not a production server; production preview/host must apply strict headers.

## 6. User-facing privacy controls verified

| Control | Behavior verified |
| --- | --- |
| Explicit camera start | No `getUserMedia` on page load; only Start/Resume user action requests camera; camera only video (no audio) |
| Visible active indicator/stop | Active monitoring indicator + global “Arrêter la caméra”; stop releases tracks immediately (tracks `ended` verified in browser) |
| Hidden tab auto-pause | Visibility hidden auto-pauses, releases camera, never auto-resumes; explicit Resume gesture |
| Local-only processing/export | No network requests; export is local Blob download; no upload/import |
| Delete data | Single cascade and delete-all with explicit confirmation text; settings reset; reload verified |
| Retention | Default keep; opt-in integer ≥7 days; prune on startup/after completed sessions; active/non-terminal untouched |
| Wording/privacy guardrails | Automated forbidden-claim regex audit over all copy; cautious phone/eye/head/coach wording; disclaimers on score/coach |
| Settings persistence | Local IndexedDB, repair of corrupted/out-of-range values with warning; errors mapped to French messages, never raw DOMException |

## 7. Residual risks and gaps

1. **Client-side app security boundary:** a local static SPA cannot defend against a compromised browser/profile, malicious extensions, or someone with local device access. Browser site data can be cleared/evicted; users should export backups. No server-side access control exists (single-user local-first).
2. **CSP/COOP/COEP deployment dependency (OQ-30):** strict headers verified on Vite preview; any static host must be configured to send them on HTML/JS/worker/WASM/model responses. If headers are missing, MediaPipe telemetry attempts may become network-visible (still blocked only by runtime guard if guard active; CSP is principal defence).
3. **MediaPipe telemetry mitigation (OQ-31):** vendor bundle remains 1.5.0 with built-in logger; re-audit on upgrade/Phase 9 repeats done here; any future upgrade requires re-audit.
4. **Browser coverage:** real-browser privacy/network checks in Edge 159 only; Firefox/Safari not tested (Tier 2 gap).
5. **Quota/eviction:** storage quota errors are mapped/unit-tested and session degrades visibly; real-browser quota exhaustion/eviction not forced.
6. **Coach/external AI:** no external LLM/network AI exists; future optional LLM would require new ADR, explicit consent preview, and privacy audit (OQ-05).
7. **License/governance:** project license OQ-04 undecided; third-party notices generated from installed lockfile; host must include notices for distributed builds.
8. **File export handling:** exported JSON contains free-text subject/objective and settings; once downloaded, it is outside app control and cannot be deleted by app delete-all.

**Conclusion:** the implemented app meets local-only processing, no-media storage, strict network blocking, no prohibited capabilities, structured-only persistence and user data-control requirements within the tested scope; the residual risks above are operational/field/deployment items to be addressed or accepted in the release checklist.
