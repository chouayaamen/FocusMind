# FocusMind AI — User Flows (Redesign Phase 2)

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Status | Design proposal — pending approval at STOP GATE |
| Related | `INFORMATION_ARCHITECTURE.md`, `UX_STRATEGY.md`, `AUTH_ARCHITECTURE.md`, `PRIVACY_ARCHITECTURE.md`, `PAGE_SPECIFICATIONS.md` |

Routes used below match the brief: public `/`, `/features`, `/how-it-works`, `/privacy`, `/auth/*`; authenticated `/onboarding`, `/dashboard`, `/focus`, `/analytics`, `/coach`, `/settings`. Mermaid diagrams describe the intended experience; error/edge cases are listed under each flow so implementation and QA share one source of truth.

---

## 1. First website visit

**Entry points:** search/social/referral → `/` (also `/features`, `/how-it-works`, `/privacy` from footer/nav).  
**Goal:** understand the promise, privacy stance and next action in < 60 seconds.

```mermaid
flowchart TD
  A[Arrive on /] --> B[Read hero: Understand your focus. Improve your flow.]
  B --> C{Intent}
  C -->|Convinced| D[Click Start focusing -> /auth/sign-up]
  C -->|Curious| E[Explore /features or /how-it-works]
  C -->|Trust check| F[Open /privacy]
  E --> G[Read sections + honest product preview]
  F --> G
  G --> H{Ready?}
  H -->|Yes| D
  H -->|Existing account| I[Click Sign in -> /auth/sign-in]
  H -->|Not yet| J[Continue reading / final CTA]
  J --> D
```

- Theme follows system preference; theme toggle available in public header/footer (persists once changed; shared with app).
- Mobile: sticky “Start focusing” CTA never covers content; nav opens accessible drawer; Escape/backdrop closes.
- **Loading state:** static/server-rendered-feel content; fonts use `font-display: swap`; hero product preview is illustrative and labelled as a product preview (no fabricated metrics/testimonials).
- **Edge cases:** JS disabled → static shell should still explain product & provide links if feasible (progressive enhancement note for implementation); slow network → skeleton for below-the-fold images; reduced motion → hero ambient motion stops.

---

## 2. Account registration

**Entry:** `/auth/sign-up` from any “Start focusing” CTA. **Provider:** Supabase Auth (`signUp`).

```mermaid
flowchart TD
  A[Open /auth/sign-up] --> B[Enter full name, email, password, confirm password]
  B --> C[Check terms acceptance checkbox]
  C --> D[Click Create account]
  D --> E{Client validation}
  E -->|Invalid| F[Inline errors under fields; focus first invalid]
  F --> B
  E -->|Valid| G[Submit -> disable button + loading spinner/label]
  G --> H{Provider response}
  H -->|Rate limited / network| I[Show error banner + keep values; retry allowed]
  I --> G
  H -->|Email already registered| J[Show clear message + link to Sign in / Forgot password]
  H -->|Validation error from provider| K[Map to field or form error]
  H -->|Success, session created immediately| L[Redirect -> /onboarding]
  H -->|Success, email confirmation required| M[Show Verify your email state on /auth/sign-up/check-email or inline]
  M --> N[User opens verification email]
```

- Fields: Full name (`autocomplete="name"`), Email (`autocomplete="email"`, inputmode email), Password (`autocomplete="new-password"`, visibility toggle, live requirement hints, no arbitrary composition restrictions beyond a documented minimum), Confirm password, Terms checkbox with links to Terms/Privacy. No Google/social login (not approved).
- Button shows loading label (“Creating account…”), `aria-busy`; inputs disabled while submitting; values preserved on error.
- Success behavior depends on Supabase email-confirmation configuration: **if confirmation is enabled (required for production)** → go to flow 3; if auto-confirm in a dev project → session is active and user goes to `/onboarding`.
- **Edge cases:** double-submit prevented; Enter submits; password manager compatible; rate-limit message; truncated/unverified name handled gracefully.

---

## 3. Email verification

```mermaid
flowchart TD
  A[Sign-up success requiring verification] --> B[Verify-email screen: check inbox + email shown + Resend button with cooldown]
  B --> C{User opens email link}
  C --> D[Link -> /auth/callback?code=...&type=signup or token_hash/type]
  D --> E[Callback screen: Processing verification...]
  E --> F{Provider exchange}
  F -->|Success| G[Session established -> /onboarding]
  F -->|Expired / invalid / already used| H[Friendly error: link expired or invalid + Request new link / Back to sign in]
  H --> I[Return to sign-in or resend verification]
  B --> J{User tries signing in before verifying}
  J --> K[/auth/sign-in returns Email not verified state + Resend verification email/]
  K --> B
```

- Resend button calls provider resend with 30–60 s cooldown, accessible status message (“Email sent again”).
- Allowed redirect URLs must include `<origin>/auth/callback` in Supabase Auth settings.
- **Do not claim verification success until provider session exists**; if callback exchange fails, show an actionable error, never a fake success.
- **Edge cases:** link opened in different browser (PKCE code verifier missing → explain “open the link in the browser where you signed up” or use token-hash flow configured accordingly); callback with no code → redirect to sign-in with info; already verified → straight to sign-in/next.

---

## 4. Login

**Entry:** `/auth/sign-in` (header or redirect from protected route with `?next=/focus`).

```mermaid
flowchart TD
  A[Open /auth/sign-in] --> B[Enter email + password]
  B --> C[Toggle show/hide password]
  C --> D[Click Sign in]
  D --> E{Client validation}
  E -->|Missing/invalid| F[Inline field errors]
  E -->|Valid| G[Submit -> loading state]
  G --> H{Provider result}
  H -->|Invalid credentials| I[Form error: email or password incorrect; keep email; clear or keep password per policy]
  H -->|Email not verified| J[Unverified state + resend verification action]
  H -->|Rate limited| K[Retry later message]
  H -->|Network error| L[Connection error banner + Retry]
  H -->|Success + next is safe internal path| M{Safe redirect check}
  H -->|Success no next| N{Profile/onboarding complete?}
  M -->|Allowed| O[Redirect to next (e.g. /focus)]
  M -->|Rejected external URL| N
  N -->|No| P[Redirect -> /onboarding]
  N -->|Yes| Q[Redirect -> /dashboard]
```

- `next` must be a relative same-origin path (must start with `/`, no `//`, no scheme, no `\`), validated before use.
- Password field has visibility toggle; “Forgot password?” link → flow 5; “Create account” link → `/auth/sign-up`.
- Session restoration: on reload, show a brief full-page auth bootstrap state; valid session → app; invalid/expired → sign-in.
- **Edge cases:** already signed in → redirect; inactive account → provider message; malformed email.

---

## 5. Password recovery

**Flow A — request link** (`/auth/forgot-password`):

```mermaid
flowchart TD
  A[Forgot password? from sign-in] --> B[Enter email]
  B --> C[Send recovery link]
  C --> D{Provider response}
  D -->|Any response for well-formed email| E[Same neutral confirmation: If an account exists, we sent a link. Check spam. + Return to sign in]
  D -->|Rate limit / network| F[Error + retry]
  A --> G[Back to sign in link]
```

**Flow B — set new password** (`/auth/reset-password`, reached via recovery link → `/auth/callback` → recovery session/token):

```mermaid
flowchart TD
  A[Open recovery email link] --> B[/auth/callback type=recovery]
  B --> C{Exchange result}
  C -->|Valid| D[/auth/reset-password: new password + confirm]
  C -->|Expired/invalid| E[Error card: link expired + Request a new link -> /auth/forgot-password]
  D --> F[Client validation: min length, match, not same? optional]
  F --> G[Update password]
  G --> H{Provider result}
  H -->|Success| I[Success state: password updated -> Continue to sign in / app]
  H -->|Weak/breached rejected| J[Field error explaining requirement]
  H -->|Same as old / expired session| K[Actionable error + request new link]
```

- Neutral messages on request prevent account enumeration; no “email not found” error.
- Password update requires the temporary recovery session; if missing/expired, show expired state and allow re-request.
- **Edge cases:** link opened after use; user navigates away mid-reset; mismatch error clears on input.

---

## 6. First-time onboarding

**Entry:** after verification/sign-in when onboarding not completed (`/onboarding`), resumable. **Exit:** completion → `/dashboard` (or “Start first session” → `/focus`).

```mermaid
flowchart TD
  S1[1. Welcome: what FocusMind is + promise + time estimate] --> S2[2. Preferences: focus goal, role, preferred session length, work style]
  S2 --> S3[3. Camera explanation: why + local processing + no upload + what is/isn't stored]
  S3 --> S4[4. Camera permission: explicit Allow camera button -> browser prompt]
  S4 -->|Granted| S5[5. Camera test: live preview, face framing check, local-only chip]
  S4 -->|Denied / dismissed| L[Limited mode explanation]
  L --> S5B[Camera unavailable state: retry instructions + Continue in limited mode]
  S5 --> S6[6. Calibration: verify local detection works - face detected, eye/phone check; reuse existing vision readiness checks; skip if camera not available]
  S5B --> S7[7. Alert preferences]
  S6 --> S7
  S7 --> S8[8. Completion: summary + Go to dashboard / Start first focus session]
  S8 --> D[/dashboard or /focus/]
```

- Each step is skippable only where explicitly allowed; Back allowed; progress dots/“Step X of 8”; saved to user settings/local storage as draft so refresh resumes.
- **Camera permission:** requested **only** after pressing “Allow camera” on step 4 (user gesture), never on page load or during registration. If permission API is unavailable or `getUserMedia` errors, map codes to plain-language copy (permission denied, no camera, camera busy, insecure context) with retry + limited mode.
- **Calibration:** existing repo has no dedicated user-facing calibration UI (it has live vision diagnostics/validation); implementation should reuse existing camera/vision readiness logic (e.g., face detected, worker ready) as a **setup check** rather than inventing clinical thresholds. If a capability is missing, communicate “camera check passed” honestly.
- **Limited mode:** user can finish onboarding without camera; `/dashboard` and `/focus` show non-blocking “Camera off — sessions run without focus detection” state; score/events not fabricated.
- **Alert preferences:** visual + sound (audio enable requires explicit click to unlock Web Audio; defaults from existing `AlertsConfig`), cooldown defaults, optional head orientation left off by default (existing OQ-09 decision). Can be changed later in Settings.
- **Completion summary:** shows chosen preferences, camera status, alert channels; CTAs “Go to dashboard” and “Start your first focus session”.

---

## 7. Camera permission (standalone state model)

```mermaid
stateDiagram-v2
  [*] --> Unasked
  Unasked --> Explaining: Open onboarding step 4 or /focus setup
  Explaining --> Prompting: Press Allow camera
  Prompting --> Granted: Permission granted
  Prompting --> Denied: Permission denied
  Prompting --> Unavailable: No camera / busy / insecure context
  Granted --> Live: Preview active
  Live --> Denied: Permission revoked
  Live --> Unavailable: Device disconnected / track ended
  Denied --> Explaining: Retry / instructions
  Unavailable --> Explaining: Retry
  Granted --> Idle: Stop / pause / leave session
```

- Every state has a label, icon, explanatory sentence, primary action. In-session: persistent privacy chip “Camera active — processed on this device only” + immediate stop button; amber global banner when camera is active outside /focus (preserves existing `AppShell` safety pattern).
- On logout/sign-out, route change out of `/focus`, page hide, or session end: all tracks stopped; UI confirms camera off.

---

## 8. Focus session

**Entry:** `/focus` (or “Start focus session” CTA on dashboard/coach). **Outcome:** session saved locally under current user with summary, events and behavioural score; camera stopped.

```mermaid
flowchart TD
  A[Open /focus] --> B{Setup form}
  B --> C[Optional: subject, objective, planned duration]
  C --> D[Click Start focus session]
  D --> E{Camera available & permitted?}
  E -->|Yes| F[Start session -> active monitoring]
  E -->|No| G[Offer Limited mode: manual timer without camera OR Retry camera]
  F --> H[ACTIVE: central timer, video preview, status chip Focused, privacy indicator]
  H --> I{Event or user action}
  I -->|Confirmed event| J[POSSIBLE DISTRACTION / ATTENTION NEEDED: amber status, event description, alert per settings]
  J --> H
  I -->|Pause| K[PAUSED: timer frozen, camera optional kept or stopped, Resume / End]
  K -->|Resume| H
  K -->|End| O
  I -->|Camera error / disconnect| L[CAMERA UNAVAILABLE state: error + Retry / Pause / End; stop tracks]
  L -->|Retry| H
  L -->|End| O
  I -->|Hidden tab| M[Auto-pause (never auto-resume) + notice on return]
  M --> K
  I -->|End session| N[Confirm end]
  N --> O[Stopping -> stop camera tracks -> finalize + persist]
  O --> P[Summary: duration, events, coverage, explainable score, save status]
  P --> Q[Start another / View analytics / Back to dashboard]
```

- **Statuses shown in the HUD:** `Focused` (calm neutral/cyan), `Possible distraction` (amber, with what was observed), `Attention needed` (amber/strong, non-judgmental), `Paused`, `Camera unavailable`, `Limited mode (manual timer)`.
- Timer uses JetBrains Mono; elapsed time derived from the existing monotonic active-clock logic; planned-duration countdown optional; no drift from tab throttling.
- Pause/Resume/End always visible; keyboard-operable; confirmation dialog on End; on End/error/discard all tracks stopped and verified.
- Crash/reload during session: existing startup recovery marks interrupted session from last checkpoint (no extrapolation); dashboard shows recovered-session notice.
- Multiple tabs: existing single-active-session lock retained; second tab shows lock notice.
- **Refusal/limited mode:** `Limited mode` uses manual timer only; no events/score; summary explicitly says focus detection was not run.

---

## 9. Analytics exploration

```mermaid
flowchart TD
  A[/analytics from sidebar/CTA/] --> B{Loading}
  B --> C{Local data for user?}
  C -->|None| D[Empty state: No sessions yet + Start focusing]
  C -->|Yes| E[Today/day summary: focus time, score when enough data, sessions count]
  E --> F[Weekly progress chart + daily focus time]
  F --> G[Distraction events & trends]
  G --> H[Session history table]
  H --> I{Row selected}
  I -->|Yes| J[Session report panel/page: timeline of events, score breakdown, coverage, disclaimers]
  I -->|No| H
  E --> K[Change period / filters: 7d, 30d, custom; subject]
  K --> B
```

- Data comes **only** from local IndexedDB scoped to the signed-in user. No fabricated demo/sample values on production pages (demo badges removed).
- Partial/insufficient data states are explicit (e.g., “Not enough observation time to compute a score”).
- Trend/comparison copy remains cautious (“compared with previous 7 days — fewer visible-phone events”), never causal claims.
- Empty/loading/error states defined; `History` remains reachable (either as section within `/analytics` or a legacy redirect `/history` → `/analytics#history`; see IA decision).

---

## 10. AI Coach interaction

```mermaid
flowchart TD
  A[/coach] --> B{Local data?}
  B -->|None| C[Empty: Complete a session to unlock insights + Start focusing]
  B -->|Yes| D[Session summary: latest completed session + key observations]
  D --> E[Productivity observations grounded in local events/time]
  E --> F[Personalized recommendations: next-session actions + focus goals]
  F --> G{User interaction}
  G -->|Ask a question| H[Local deterministic assistant: keyword intent over local data]
  H -->|Known intent + data| I[Answer with evidence links: session/event references]
  H -->|Known intent no data| J[Honest no-data response + suggestion]
  H -->|Unknown| K[Honest limitation: I can answer questions about your local focus data, e.g. ...]
  I --> G
  G -->|Set/refresh focus goal| L[Goal saved with preferences]
```

- **Honesty requirement:** because no external LLM is configured in this version, the coach must describe itself as a *local, rules-based coach* (“Insights computed on this device from your sessions”). Do not simulate a connected AI model or “thinking” chat with pretend cloud AI.
- Deterministic rules from existing `StudyCoachService` remain the engine: session summary, daily summary, ISO-week trend, subject breakdown, keyword assistant with explicit refusals, evidence (session/event IDs + values), observation vs suggestion separated.
- Coach suggestions never claim medical benefit or certainty.

---

## 11. Account settings

**Sections (sidebar/tabbed within `/settings`):** Account & profile · Appearance · Camera & privacy · Alerts & notifications · Focus preferences · Security · Logout · Delete account.

```mermaid
flowchart TD
  A[/settings] --> B{Section}
  B -->|Account & profile| C[Full name, email, verified badge, member since; edit display name]
  B -->|Appearance| D[Theme: Light / Dark / System + reduce motion info; saved per account]
  B -->|Camera & privacy| E[Camera device preference, local processing explanation, local data location, export JSON, retention, delete all local data]
  B -->|Alerts & notifications| F[Visual/sound channels, audio unlock, per-event rules, cooldown, experimental head orientation (advanced)]
  B -->|Focus preferences| G[Default session length, focus goal, thresholds behind Advanced disclosure]
  B -->|Security| H[Change password (re-auth/email flow), active session info, sign out other sessions if supported by provider]
  B -->|Logout| I[Sign out -> flow 12]
  B -->|Delete account| J[Destructive confirmation dialog -> delete local history for this user + sign out; cloud deletion path as documented]
  C --> K[Save action + inline validation + toast]
  D --> K
  F --> K
  G --> K
  E --> L[Export keeps JSON local; delete-all requires typed/check confirmation]
```

- Profile edits use Supabase `updateUser` metadata (full name) and reflect in header avatar/greeting; email change (if offered) requires provider confirmation with redirect — keep P2 or implement per provider support decision.
- **Delete account semantics (decision):** browser cannot delete Supabase auth user with anon key; implement `Delete local data & sign out` + (if full deletion approved) a documented server-side Edge Function/RPC using the service role only on the server. This must be decided before Phase 5/9.
- Theme changes apply instantly and persist; logout button also in account menu.

---

## 12. Logout

```mermaid
flowchart TD
  A[Click Sign out from menu or Settings] --> B{Active session or camera on?}
  B -->|Yes| C[Confirm: ending session and turning off camera]
  B -->|No| D[Sign out]
  C --> D
  D --> E[Stop camera tracks + end/pause session safely]
  E --> F[Clear sensitive in-memory state: session, camera, settings cache, coach data, UI stores]
  F --> G[Supabase signOut -> clear auth session]
  G --> H[Reset derived persistence handles for user]
  H --> I[Redirect -> /auth/sign-in]
  I --> J[Protected routes locked; local IndexedDB history preserved for this user]
  J --> K[Signing back in restores only this user's local history]
```

- Sign-out order matters: stop tracking before/while revoking session; if provider sign-out fails (network), still clear local session state and route to sign-in with a notice to retry? (Report: clear local app state regardless; document provider error.)
- Local history is **not** deleted on logout; it is namespaced by user id so another account on the same browser cannot read it.
- Back button after logout must not reveal protected cached pages (role guard re-checks session).

---

## 13. Cross-flow state matrix

| Surface | Loading | Empty | Error | Permission | Success |
| --- | --- | --- | --- | --- | --- |
| Public pages | Skeletons for media/preview | n/a | Static fallback content | n/a | — |
| Auth forms | Button spinner + disabled fields | n/a | Inline field + form banners; provider errors mapped | Email verification pending | Verify-email screen / redirect |
| Onboarding | Step bootstrap skeleton | n/a | Camera/worker errors with retry/limited mode | Unasked → Denied → Granted states | Completion summary |
| Dashboard | Skeleton cards/chart | “Start your first session” | Storage-degraded / load error + retry | Camera off banner when limited mode | Greeting + today/score/chart/coach |
| Focus | “Preparing session…” | Setup form | Camera/worker/storage errors with recovery actions | Camera states | Active HUD → summary |
| Analytics | Skeleton charts/table | No sessions CTA | Load error + retry | n/a | Charts + table + report |
| Coach | Skeleton insight cards | Unlock with first session | Load error + retry | n/a | Summary/observations/recommendations |
| Settings | Section skeleton | n/a | Save error toast + inline; storage-degraded banner | Camera status | Saved toast + reflected state |

## 14. Mobile navigation behaviour

- Public: sticky compact header (logo + menu button), slide-down/overlay nav sheet with links, Sign in, primary CTA; closes on route change, Escape, backdrop, or close button; focus returns to trigger; body scroll locked while open.
- App (<1024 px): top bar with page title, live-session indicator and menu button opening a left drawer with nav, account block (avatar/email), theme toggle and sign out; bottom optional quick “Start focus” only on non-focus pages; safe-area padding respected.
- On /focus mobile: HUD stays above the fold (timer + status + preview aspect 4:3 or smaller + controls in thumb zone); all controls ≥ 44 px.
