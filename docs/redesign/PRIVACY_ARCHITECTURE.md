# FocusMind AI — Privacy Architecture (Redesign)

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Status | Design — to be implemented in Phases 5–8 **after STOP GATE approval** |
| Principle | **Cloud identity — local intelligence.** Cloud is used for account identity only; webcam processing, inference, focus history, analytics and coach data stay in the browser. |
| Related | `PROJECT_AUDIT.md`, `AUTH_ARCHITECTURE.md`, `INFORMATION_ARCHITECTURE.md`, existing `docs/qa/PRIVACY_AUDIT.md`, `docs/architecture/ARCHITECTURE.md` |

---

## 1. Non-negotiable guarantees

1. **No webcam image, frame, video, landmark, blendshape or observation leaves the device.** Inference stays local (MediaPipe Face Landmarker + EfficientDet-Lite0 int8 in the classic worker, self-hosted WASM/models). No upload, no cloud inference, no third-party AI.
2. **Only account identity and auth traffic goes to the cloud:** Supabase Auth requests to `<project>.supabase.co` (sign-up, sign-in, token refresh, sign-out, verification/reset emails, optional account-deletion function). No focus history, analytics, coach content, or camera data is sent.
3. **Focus history stays local per browser/device and is not synchronized.** Signing in on another device shows an empty local history until sessions are created there (plus explicit copy of this limitation in UI/privacy page).
4. **Per-account isolation on shared browsers:** one signed-in account cannot read another account's local sessions, events, alerts, settings or coach data.
5. **Logout is a security boundary:** stops camera tracks and active sessions, clears sensitive in-memory state, locks protected views — while preserving that user's local history unless they explicitly delete it.
6. **No raw media persistence, export or logging:** IndexedDB records, JSON export, logs and telemetry-free design never contain images/video/landmarks/blendshapes.
7. **No analytics/tracking/ads** in FocusMind; public site loads no third-party scripts or fonts.
8. **Honest disclosure:** public `/privacy`, onboarding, in-session HUD and settings state exactly what is local and what is cloud.

---

## 2. Data inventory (target architecture)

| Data | Source | Where processed | Where stored | Sent to cloud? | Retention / deletion |
| --- | --- | --- | --- | --- | --- |
| Webcam frames | `getUserMedia` stream | Transiently in browser: `<video>` → `FrameSampler` → worker; closed in `finally` | **Never** (no blobs, no IndexedDB, no export, no logs) | **No** | Discarded immediately after inference |
| Vision observations (face present, eye blink scores, phone detections, head pose summary) | Worker `FrameObservation` | Main thread `FocusEngine` | In memory during active session only (confirmed events persisted as compact records) | **No** | Discarded on pause/end; events remain as local records |
| Session records (subject, objective, timestamps, duration, score, coverage, event summaries) | `SessionManager` | Browser | IndexedDB, **per-user database/namespace** | **No** | Kept locally until user deletes or retention prunes |
| Events / alerts / analytics / coach outputs | `FocusEngine`, `AnalyticsService`, `StudyCoachService` | Browser | IndexedDB per user; computed on demand | **No** | Same as sessions |
| Settings & preferences (camera device id, alert config, thresholds, theme, onboarding prefs, focus goal) | User | Browser | IndexedDB per user; theme mirror in `localStorage` (`focusmind:theme`, non-sensitive, for pre-auth paint) | **No** (account `full_name` only in Supabase metadata) | Deleted with local data / account |
| Account identity: email, password (hashed by Supabase), full name in `user_metadata`, user id, email-confirmed flag | Sign-up form | Supabase Auth | Supabase Auth (`auth.users`), session token in browser `localStorage` under `focusmind-auth` | **Yes — auth only** | Managed by Supabase; deleted on account deletion (Option A, see AUTH_ARCHITECTURE §7) |
| Auth session tokens (JWT/refresh) | Supabase client | Browser | `localStorage` `focusmind-auth` | Refreshed with Supabase | Cleared on sign-out/expiry |
| Local export file (JSON) | User action | Browser download (`Blob` + anchor) | User's downloads folder (outside app) | **No** | User-managed; app cannot delete exported files (disclose) |
| Session lock lease (`localStorage` fallback) | `SessionLock` | Browser | `localStorage` (non-sensitive owner id/expiry) | **No** | Expires/cleared automatically |

**Network boundary table (expected outbound requests):**

| Destination | When | Payload | Purpose |
| --- | --- | --- | --- |
| Same origin (`/`) | App load | Static assets, WASM/models/worker (self-hosted) | App delivery |
| `https://<project-ref>.supabase.co/auth/v1/*`, `/rest/v1/*` (if profile), `/functions/v1/delete-account` (if A) | User-triggered auth actions, token refresh, session restore | Credentials/email/token/name only | Cloud identity |
| **Blocked:** `odml.pa.googleapis.com` (MediaPipe telemetry), any CDN, analytics, ads, fonts, other origins | Always (main thread & worker guards + CSP) | — | Privacy/security |

---

## 3. Per-user local data isolation (IndexedDB namespacing)

### 3.1 Options

| Option | Mechanism | Isolation strength | Migration/complexity |
| --- | --- | --- | --- |
| **A (recommended): database-per-user** | `dbName = focusmind_<sanitizedUserId>`; same schema v1/migrations in each DB | Strong: namespaces are separate IDB databases; listing/deleting per user is clean; a bug in a query cannot cross users | `IndexedDbPersistenceRepository` already accepts options (`dbName`, `version`); extend factory to take `userId`; migration/test updates moderate; DB per user avoids composite key changes across all stores |
| B: user-key-scoped records | Add `userId` to every record and index; every query filters by `userId` | Medium: one missed filter leaks data; requires schema v2 migration across sessions/events/alerts/settings/meta | Higher risk and more invasive |
| C: namespaced object stores | Store names `u:<id>:sessions` etc. | Strong-ish | Messy migrations/versioning per user; not recommended |

**Decision:** Option A — one IndexedDB database per authenticated user, named `focusmind_u_<userId>` where `<userId>` is the Supabase UUID (contains only `[a-z0-9-]`; validate/encode to be safe). Pre-auth/public pages never open IndexedDB. DB version/schema stays identical to current `focusmind` v1 so existing migrations and tests apply per DB. `SessionLock` lease key must also include user id (`focusmind:session-lock:<uid>`) so two accounts in two tabs don't block each other — or keep single active session per browser? **Decision:** scope lock by user id; camera is still one physical device per tab/browser, and session manager lock prevents same-user duplicate sessions; cross-account simultaneous sessions on same device are a rare edge — document that only one camera stream can run and existing camera service owns one stream per tab. Keep global camera indicator behavior.

### 3.2 Legacy v1.0.0 anonymous data (`focusmind` database)

Before auth, data lived in the single `focusmind` DB. Options: (a) leave it untouched/not shown to any account; (b) offer a one-time explicit “Import this device's previous local history into my account” after first sign-in; (c) auto-attach to first account (rejected: implicit data association on shared devices). **Recommendation:** (a) default with (b) as a clearly consented one-time import in a later enhancement; never auto-attach. Document this as decision D-03 for the gate. Until decided, the new app must not read/write the legacy `focusmind` DB for signed-in users.

### 3.3 Lifecycle

- On `SIGNED_IN` / session restore: mount authenticated services with `userId`; open `focusmind_u_<uid>`; load settings; recover interrupted sessions; apply retention.
- On `SIGNED_OUT` or auth loss: (1) if session active/paused → end/pause safely via SessionManager; (2) stop all camera tracks and detach listeners; (3) clear in-memory stores (React unmount of authenticated subtree, coach/analytics caches, pending toasts/alerts); (4) close IDB handle; (5) clear auth tokens (provider); (6) redirect to sign-in. Local DB remains for the owner.
- On account switch (rare, same tab after logout): subtree keyed by `user.id` remounts; verify no stale repository/service instances (React key on provider).
- On sign-in as another user: only their DB opens; previous user's DB is never opened/listed.

### 3.4 Tests for isolation

1. Seed sessions in `focusmind_u_A`; sign in as B → lists/analytics/coach show empty (no A data) and B's DB name is used.
2. Logout while camera/session active → all tracks `ended`, session finalized/paused per rules, protected routes redirect, IndexedDB for A still contains its sessions after re-login.
3. Delete all local data as B → only `focusmind_u_B` deleted; A's DB remains intact.
4. Export as B contains only B records; forbidden media keys rejection unchanged.
5. Auth account id with unusual characters (if possible) handled defensively; DB name construction test.

---

## 4. Camera & session teardown contract

- **Explicit permission only:** `getUserMedia` invoked from click handlers (onboarding camera step, focus start, camera test); never on page load, never during sign-up/sign-in, never in background.
- **No auto-start on session resume:** existing hidden-tab auto-pause (no auto-resume) retained.
- **Teardown triggers:** end session, pause with explicit stop, route change away from `/focus` (session manager rules), page hide/unload (`CameraProvider` already listens), sign-out, account switch, auth expiry.
- **Verification:** after every trigger, all camera tracks report `readyState === 'ended'`; worker may stay resident for reuse but holds no frames; preview `srcObject` cleared.
- **In-session transparency:** persistent `PrivacyChip` on preview (“Processed on this device”), amber global shell banner with “Stop camera” when camera is active (existing safety pattern), and plain-language status when paused/limited.

---

## 5. CSP, network guard and worker boundary (after Supabase)

| Control | Target configuration |
| --- | --- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self' https://<project-ref>.supabase.co; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'` |
| Headers | Keep `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`, `Cross-Origin-Resource-Policy: same-origin`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()` |
| Local-only policy (static deploy) | Static host must serve identical headers (update `docs/DEPLOYMENT.md` and hosting examples/_headers; `connect-src` includes exact Supabase origin only). If auth is not configured, build should keep `connect-src 'self'`. |
| Main-thread guard | Allowlist = same-origin + `data:`/`blob:`/dev HMR + exact Supabase auth origin (from validated env URL; ignore invalid/empty config). All other cross-origin fetch/XHR/WS/EventSource/sendBeacon/Worker remain blocked + counted. |
| Worker guard | Unchanged: same-origin only, only `/wasm/mediapipe/` and `/models/` allowlisted asset paths + worker scope; no Supabase origin. MediaPipe telemetry blocked. |
| Fonts/assets | Self-hosted fonts only (no Google Fonts / CDN). No remote images. |
| Third-party scripts | None. No analytics, session replay, error reporting SDK. |

**Audit tests to add:** static scan that only the Supabase adapter imports `@supabase/supabase-js`; guard unit tests (allowed/blocked URLs incl. lookalikes); Playwright network assertions during auth flow (requests only same-origin + Supabase origin; no requests with camera/frame payloads; no telemetry); worker network guard tests unchanged.

---

## 6. Shared-browser & multi-account experience

- Auth forms clearly show which account is signed in (email in sidebar account menu/top bar) and Settings → Account.
- Sign-out is prominent and always available in the account menu (no need to find Settings).
- Signing in as another account after logout opens an empty local history for that account (unless it previously used this browser).
- If two tabs are signed in as different users (possible if storage sync lag), each tab's app scopes persistence by the user id active in that tab; session lock is per-user; camera hardware contention resolves through existing camera error mapping.
- The privacy page explains shared-computer behavior in plain language: “Your history is stored in this browser, per account. Someone using a different account on this browser cannot see it. If you share your browser profile with someone signed into the same account, they can see your local history — use a separate browser profile or delete your local data.”

---

## 7. Export, deletion, retention

- **Export (JSON v1):** local-only download; namespaced to user; includes sessions/events/alerts/settings; no media; no import (existing limitation; keep documented). UI explains exported files are outside the app's control.
- **Delete single session:** confirmation; cascade events/alerts; disabled for in-progress session.
- **Delete all local data (per user):** confirmation modal with explicit consequences; resets settings to defaults (or deletes DB + recreates); does not affect cloud account; preserves auth session.
- **Account deletion:** per `AUTH_ARCHITECTURE.md` §7 decision: delete local user DB/settings + sign out + provider/Edge Function cloud deletion (if approved) — consequences and completion state explicit; failures reported truthfully.
- **Retention:** existing per-user setting (keep by default; prune ≥ 7 days) applied on startup and session finalize within the user's DB only.
- **Browser-level deletion:** clearing site data removes local history and auth session (user must sign in again); documented.

---

## 8. Consent & disclosure copy touchpoints

| Location | Must state |
| --- | --- |
| Landing privacy section | Cloud identity (Supabase Auth) vs local processing; no webcam uploads; history device-local; no third-party trackers |
| `/privacy` | Full data map (as §2), Supabase role, controls, limitations, retention, shared-browser note, contact path |
| Sign-up form | Terms acceptance + Privacy link; account is cloud; history stays local |
| Onboarding camera explanation | What the camera is used for, that frames are processed locally and never stored/uploaded, refusal → limited mode, not medical |
| In-session HUD | Persistent “Processed on this device” chip; amber global camera indicator + stop |
| Settings → Camera & privacy | Local data location, export, retention, delete all, device preference, what is not collected |
| Settings → Account/Delete | What local deletion removes; what cloud deletion removes; export reminder |
| Coach | Local rules-based labelling |

---

## 9. Residual risks & mitigations

| Risk | Mitigation |
| --- | --- |
| Auth origin allowlist accidentally too broad (e.g. `*.supabase.co`) | Exact project origin from env; unit tests with lookalike domains; CSP review in QA |
| XSS stealing auth token from localStorage | Strict CSP (no inline scripts, no third-party scripts), no untrusted `dangerouslySetInnerHTML`, React escaping, dependency audit; consider httpOnly cookie proxy as future P2 |
| Namespace bug leaking data across accounts | DB-per-user + integration tests + code path single factory; no direct IDB outside adapter |
| Camera left running after logout | Teardown sequence tested (track ended assertions) + shell safety banner; camera provider unmount cleanup |
| Legacy `focusmind` DB data remains readable by old app version / user confusion | Decision D-03; document; optional consented import later; old site replaced at same origin by new app |
| COEP/COOP incompatible with an auth endpoint | Verify in Phase 5; adjust only with documented decision; never remove worker/local guarantees |
| Account deletion promise vs implementation (anon key cannot delete user) | Choose Option A (Edge Function) or Option B with explicit copy; never claim cloud deletion if not actually performed |
| Public site leaks user data via OG/preview or errors | Static content only; no personal data in public pages; error messages generic |
| Supabase email deliverability | Document custom SMTP/SPF/DKIM in deployment guide; user-facing resend + spam hints |

---

## 10. Privacy acceptance checklist (Phase 8/9)

- [ ] Build & runtime: no external requests except exact Supabase origin during auth actions; fonts/assets self-hosted; MediaPipe telemetry blocked; worker guard unchanged.
- [ ] Camera requested only after explicit click; frames never stored/logged/sent (static audit + network assertions + IDB inspection).
- [ ] Per-user DB namespacing verified for sessions/events/alerts/settings/coach/analytics/export; account B sees none of A's data.
- [ ] Logout: tracks ended, active session ended safely, in-memory state cleared, routes locked, history preserved for re-login.
- [ ] Account deletion & delete-all: accurate scope, confirmations, verified local deletion; cloud deletion path tested/documented.
- [ ] Export contains only current user's local data, no media keys; retention per user.
- [ ] Privacy copy matches implementation on landing, onboarding, privacy page, settings, HUD.
- [ ] `docs/qa/PRIVACY_AUDIT.md`, `AUTH_ARCHITECTURE.md`, `DEPLOYMENT.md`, `.env.example`, third-party notices updated with Supabase dependency/license.
