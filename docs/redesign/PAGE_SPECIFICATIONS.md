# FocusMind AI — Page Specifications (Redesign Phase 3)

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Status | Design proposal — pending STOP GATE approval before implementation |
| Related | `INFORMATION_ARCHITECTURE.md`, `USER_FLOWS.md`, `DESIGN_SYSTEM.md`, `UX_STRATEGY.md`, `AUTH_ARCHITECTURE.md`, `PRIVACY_ARCHITECTURE.md` |
| Wireframes | `docs/redesign/wireframes/index.html` + PNG previews in `docs/redesign/wireframes/screenshots/` |

Legend: **AS** = built from authenticated shell; **PB** = public/auth/onboarding; all copy examples are proposals subject to language decision D-01; every page ships loading/empty/error/permission states as applicable and follows `DESIGN_SYSTEM.md` tokens.

---

## 1. Public pages

### 1.1 Welcome / Landing — `/` (PB)

**Purpose:** communicate the promise, privacy and value in < 60 s; drive “Start focusing”. **SEO:** title “FocusMind AI — Understand your focus. Improve your flow.”, description from brief, OG tags, canonical `/`.

**Desktop (≥1024 px) layout:**
1. **PublicHeader** (sticky, glass): logo mark + FocusMind AI; links Features · How it works · Privacy; right: theme toggle, Sign in (ghost), Start focusing (primary). Signed-in state replaces Sign in/Start with Open dashboard.
2. **Hero (2-col, ~640 px):** left: eyebrow badge (ShieldCheck + “Private by design · Local AI”), H1 “Understand your focus. Improve your flow.” (`display-xl`), lead paragraph (from brief), CTA row [Start focusing primary lg] [Explore how it works secondary lg], trust line with three micro-items (Local processing / No webcam uploads / Explainable focus score). Right: `ProductPreview` card (Focus HUD mock: status “Focused”, timer 24:38 in mono, local-only chip, mini score ring 86, sparkline) with subtle violet/cyan glow on `--gradient-hero`; floating privacy chip + two small stat chips (Today’s focus / Session streak — illustrative, clearly inside a labelled “Product preview” frame; avoid claims). Caption under preview: “Product preview — illustrative interface”.
3. **Problem / solution:** two-column: left “Your attention is your most valuable asset” + 3 pain bullets (drifting tabs, phone pickups you barely notice, no idea where your study time goes); right surface card “A calmer way to understand it” + 3 solution bullets (private local analysis, explainable score, practical coaching). No fabricated statistics.
4. **Features bento (6 cards, 3×2 desktop / 2×3 tablet / 1 col mobile):** Focus sessions (Timer icon), Explainable Focus Score (Gauge), Private by design (ShieldCheck), Analytics & history (ChartNoAxesColumn), AI Coach (Sparkles — described honestly as local, rules-based coach), Adaptive light & dark (SunMoon). Each card: icon chip, H3, 1–2 line body, text link to `/features`/`/how-it-works`/`/privacy`. One or two cards may include mini visual tokens (score ring, chart bars).
5. **How it works (3 steps):** 01 Create your account (cloud identity), 02 Set up your focus space (onboarding explains camera; nothing leaves device), 03 Start a session and improve your flow. Step cards with number in mono, icon, H3, body; link to `/how-it-works`.
6. **Privacy section (full-width subtle band):** left: eyebrow “Privacy-first architecture”, H2 “Cloud identity. Local intelligence.”, paragraph: account handled by Supabase Auth; webcam frames, observations and session history processed/stored only in browser; no webcam image/video upload; no session history sync; bullet list with ShieldCheck / Database / WifiOff icons; CTA link “Read our privacy approach →” `/privacy`. Right: illustrative data-flow diagram card: [This device: Camera → Local vision → Local history] ⟷ [Cloud: Account & sign-in only] with clear boundary.
7. **FAQ (accordion, 6):** Is my camera data uploaded? Do I need a camera to use FocusMind? What does the Focus Score measure? Where is my data stored? Can I use FocusMind on a shared computer? What happens when I sign out? Keep answers honest and concise (limit device); no medical claims.
8. **Final CTA band:** gradient surface card: H2 “Ready to understand your focus?” + copy + [Start focusing] [Sign in].
9. **PublicFooter:** 4 columns (Product, Account, Trust & legal, small brand blurb), theme toggle, disclaimer “FocusMind AI provides behavioural focus estimates and is not a medical device.”, © 2026 FocusMind AI.

**Mobile (390):** header = logo · theme toggle · menu button; drawer with links + auth actions; hero single column centered text then preview; sticky bottom CTA appears after hero scroll (dismiss on drawer open, hidden when footer CTA visible optional); features stack; privacy diagram stacks vertically; FAQ full-width.

**States/interactions:** no loading needed (static); reduced-motion disables decorative float/glow; `aria-hidden` on preview mock plus text alternative. **Acceptance:** H1 visible; one primary CTA per section; no popups; no horizontal overflow; contrast AA; all internal links valid; no external network requests (fonts self-hosted; no analytics).

### 1.2 Features — `/features` (PB)

**Purpose:** depth of features for evaluation-stage visitors. **Layout:** PublicHeader/Footer; page hero (eyebrow, H1 “Everything you need to understand and improve your focus”, lead, CTA); feature blocks alternating text/visual:
1. **Focus sessions** — calm HUD, central timer, local camera preview, statuses (Focused / Possible distraction / Attention needed / Camera unavailable / Paused), pause/resume/end, alerts.
2. **Explainable Focus Score** — score ring, behavioural estimate badge, contribution bars (visible phone exposure, prolonged eye closure, observation coverage), insufficient-data state, “what it is / what it is not”.
3. **Privacy by design** — data-flow diagram, local processing, no uploads, per-account local history, strict CSP/no third-party scripts.
4. **Analytics & history** — daily/weekly charts, session reports, distraction events timeline, subject filter, local export.
5. **AI Coach** — local rules-based insights with evidence links; explicit note “No external model connected”.
6. **Adaptive experience** — Light/Dark/System tokens across app, charts, forms; keyboard & responsive.
Then FAQ-lite (3) + CTA band. **States:** static; accordion interactions accessible. **Mobile:** single column; visuals scale.

### 1.3 How it works — `/how-it-works` (PB)

Hero H1 “How FocusMind works”; 3 large numbered steps (same as landing, more detail); **architecture explainer**: two-column “On your device” vs “In the cloud” cards (local: camera stream, MediaPipe Face Landmarker + EfficientDet-Lite0, temporal rules, Focus Score, IndexedDB history, local coach; cloud: email/password account, email verification, session tokens — Supabase Auth only); note on local-first trade-off (“History stays on this device; signing in on another device does not sync it”); “What we never collect” list; FAQ (6–8 incl. camera denied, limited mode, shared browser, data deletion); CTA. **States:** static/accordion.

### 1.4 Privacy — `/privacy` (PB)

Hero H1 “Your focus is personal. Your data stays yours.”; short promise; **data map table** (Data | Purpose | Where processed | Stored | Shared): webcam frames (never sent, not stored, discarded), landmark/observation summaries (in-memory only), focus session history/analytics/settings/local coach input (IndexedDB in this browser, never sent), account data (email, hashed password, display name metadata — Supabase Auth, per provider), auth session token (browser storage, Supabase). **Sections:** Local intelligence explained; Cloud identity explained (Supabase as auth processor; link to Supabase privacy policy); Your controls (export JSON, delete single/all local data, delete account, sign out preserves local history); retention (default keep, optional ≥7 days); security measures (strict CSP, no third-party trackers, no inline scripts, local-only worker guard); limitations (device-bound history, browser storage clearing, not medical); FAQ; contact placeholder only if real contact exists; CTA. **Implementation note:** content must reflect actual implementation; update after Phase 5–8 verification.

---

## 2. Auth pages (AuthLayout, centred card max-width 440 px)

Shared: minimal header (logo link to `/`, theme toggle), calm gradient background, card `--surface` radius 16/shadow-sm border, title `h1` 28–32 px, subcopy 14 px muted, footer with Privacy link + “Back to home”. All forms: visible labels, 44–48 px inputs, validation on blur/submit (not on every keystroke except password strength hints), `aria-invalid`/`aria-describedby`, disabled+loading submit with spinner and text, values retained on error. General form errors in `Alert` above button; provider errors mapped to friendly messages (never raw).

### 2.1 Sign up — `/auth/sign-up`
- Title “Create your FocusMind account”; subcopy “Start understanding your focus — privately.”
- Fields: Full name (User icon optional, autocomplete name, required, 2–80 chars), Email (autocomplete email, inputmode email, required, format check), Password (autocomplete new-password, min 8 with hint “At least 8 characters”, visibility toggle, strength meter optional 3-segment), Confirm password (autocomplete new-password, match validation live on blur), Checkbox “I agree to the Terms of Service and Privacy Policy” (required; links open in new tab if real pages exist — otherwise Privacy link only; Terms placeholder must not 404).
- Submit “Create account” (full width, lg). Below: “Already have an account? Sign in”.
- States: idle, validating, submitting (“Creating your account…”), success → verify-email screen (if confirmation required) or redirect `/onboarding`; email-already-exists inline error + link to sign in; rate-limit/network banner with retry; password mismatch error; terms unchecked error.
- **Verify email state** (replaces card content): MailCheck icon in soft circle, H2 “Check your inbox”, text “We sent a verification link to {email}. Click it to activate your account.”, hint about spam/expiry, [Resend email] secondary with 45 s cooldown + status message, [Use a different email] ghost → back to form; link “Already verified? Sign in”.
- OAuth: none (no Google login unless separately approved).

### 2.2 Sign in — `/auth/sign-in`
- Title “Welcome back”; subcopy “Sign in to continue your focus journey.”
- Fields Email, Password (visibility toggle), row: Checkbox “Remember me” optional (session persistence is default with Supabase) + link “Forgot password?” right. (If Remember me is not implemented in provider config, omit rather than fake it.)
- Submit “Sign in”; below: “New to FocusMind? Create account”.
- States: invalid-credentials inline alert (“Email or password is incorrect. Try again or reset your password.”) with password cleared or selected; unverified-email alert with [Resend verification email] and cooldown; network error alert [Retry]; rate-limit message; success → safe `next` or `/onboarding` (if incomplete) or `/dashboard`; already-authenticated → redirect immediately.
- If redirected from protected route: small info note “Sign in to continue to {destination label}”.

### 2.3 Forgot password — `/auth/forgot-password`
- Title “Reset your password”; subcopy “Enter your email and we'll send you a secure link to choose a new password.”
- Field Email; submit “Send recovery link”; secondary link “Back to sign in”.
- Confirmation state (always same regardless of account existence): MailCheck icon, H2 “Check your email”, body “If an account exists for {email}, a recovery link is on its way. The link expires in 1 hour.”, [Resend link] with cooldown, [Return to sign in].
- States: submitting, validation error, rate-limit/network banner.

### 2.4 Reset password — `/auth/reset-password`
- Requires valid recovery session/token from `/auth/callback`. If absent/invalid/expired → error card “This reset link has expired or is invalid.” + [Request a new link] → `/auth/forgot-password`, [Back to sign in].
- Title “Choose a new password”; subcopy “Make it strong and unique to FocusMind.”
- Fields New password (hint + visibility toggle + strength indicator), Confirm password (visibility toggle, match indicator).
- Submit “Update password” → success state: CheckCircle icon, H2 “Password updated”, “You can now sign in with your new password.”, primary [Continue to FocusMind] → `/dashboard` (session active) or `/auth/sign-in`.
- States: provider rejection (weak/breached/same as old), session expired → link to re-request.

### 2.5 Auth callback — `/auth/callback`
- Full-screen auth layout, centered brand mark + spinner + “Verifying your email…/Completing sign-in…” (`aria-live`).
- Handles: email verification (signup), recovery link (→ `/auth/reset-password`), expired/invalid token → error card with title “This link didn't work”, explanation, actions [Request a new link] [Back to sign in].
- No form. Redirects only after provider exchange succeeds; no fake success.

---

## 3. Onboarding — `/onboarding` (PB, guarded)

Shell: top bar (logo, step “Step X of 8”, theme toggle optional, “Sign out” text link), progress bar, centered content max-width 720–880 px, sticky bottom action bar (Back ghost left; Continue/primary right; skip link only where allowed). State persisted in user settings (`onboarding` draft) so refresh resumes; auth guard active. Completion sets `onboardingCompletedAt`, redirects `/dashboard` (or `/focus` if “Start first focus session”).

1. **Welcome:** illustration/logo mark + H1 “Welcome to FocusMind{name?}”; 2–3 sentences: understand your focus, improve your flow; time estimate “About 2 minutes”; bullets: private by design, camera explained before asked, can explore without camera; [Get started] / [Skip for now — explore the app].
2. **Preferences:** H1 “What are you focusing on?”; goal RadioCards (Study & exams / Deep work & coding / Writing & creative / General productivity); “Preferred session length” SegmentedControl (25 / 45 / 60 / 90 min); “How do you like to work?” optional choice (Quick sessions / Deep blocks) or focus goal free-text (optional, 80 chars). All saved to settings; [Back] [Continue].
3. **Camera explanation:** H1 “How FocusMind sees focus — without watching you”; visual diagram: Camera → Local browser processing → Observations → Focus Score; 3 privacy cards (Processed on this device; Nothing uploaded or stored as images; Camera off until you allow it / stop anytime); note “FocusMind estimates behavioural signals. It is not a medical device.”; [Back] [Continue].
4. **Camera permission:** H1 “Allow camera access?”; explanation of browser prompt that will appear; bullet list what is analyzed (face presence, prolonged eye closure, visible phone); buttons [Allow camera] primary (triggers `getUserMedia` only on click) and [Continue without camera] secondary → limited mode. If API unsupported/insecure context → message + limited mode. Denied → inline guidance “Camera access was blocked. You can enable it in your browser's site settings and try again.” [Try again] [Continue without camera]. Prompting state shows spinner/skeleton preview + [Cancel].
5. **Camera test (granted):** H1 “Let's check your camera”; 4:3 live preview (mirrored) with privacy chip “Processed on this device”; framing checklist live: Face detected (Check/X), Lighting looks good (heuristic from existing vision? if not available, show static guidance), Camera ready; buttons [Camera looks good — Continue], [Switch camera] if multiple devices, [Restart camera] on error; errors: camera busy / disconnected / unavailable shown in Alert with [Retry] + [Continue without camera]. Continue disabled until preview has frames (or allow “I'll do this later” → limited).
6. **Calibration / readiness check:** H1 “You're all set up”; reuse existing vision readiness: run worker warm-up with face detection on current stream and show “Local vision ready” status (worker initialized, model loaded, face detected). Show 3-row readiness list with spinners → check icons; if vision worker/model fails → honest error with [Retry] / [Continue without camera]. No invented numeric calibration scores; copy: “FocusMind runs a quick readiness check to confirm detection works on your device.” [Back] [Continue].
7. **Alert preferences:** H1 “Choose how you want to be nudged”; toggles: Visual alerts (on by default), Sound alerts (off by default; enabling asks to unlock audio via explicit button “Enable sounds” — plays test chime), plus info “You can change these anytime in Settings → Alerts & notifications.” Optional collapsed “Advanced: sensitivity” link to settings (not in onboarding). [Back] [Continue].
8. **Completion:** H1 “You're ready to focus{name?}”; summary cards: Focus goal, Preferred length, Camera (Enabled / Limited mode), Alerts (Visual on/off, Sound on/off); buttons [Start your first focus session] primary → `/focus`, [Go to dashboard] secondary → `/dashboard`; note “You can rerun setup anytime in Settings.” Progress full.

**Limited-mode path:** steps 5–6 are replaced by a concise “Limited mode” panel explaining sessions run with manual timer only, no focus detection/score; [Continue] → step 7. Dashboard/Focus show persistent but dismissible notice and link “Enable camera in Settings”.

---

## 4. Authenticated app shell (AS)

**`AppLayout`:** desktop ≥1024: 256 px sidebar (`--surface`, right hairline border): brand; workspace section (nav items with icons: Dashboard `/dashboard`, Focus `/focus`, Analytics `/analytics`, AI Coach `/coach`, Settings `/settings`); live session pill (when active/paused: pulsing dot + “Focus session live” + timer, links to `/focus`); bottom: local-privacy chip (“Local processing on this device”) + account menu (avatar initials, name/email, Theme options, Settings, Sign out). Tablet 768–1023: 72 px icon rail with tooltips + top bar with logo, live pill, account/theme. Mobile <768: top bar (drawer button, page title or logo, theme toggle/avatar), left drawer (nav groups, account info, theme toggle, sign out). Main: max-width 1280 px, padding 24–32 px desktop / 16 px mobile, `<main id="main-content">`. Global `ToastHost` + Focus alert toasts. Route guard handles auth state.

---

## 5. Authenticated pages

### 5.1 Dashboard — `/dashboard`

**Purpose:** in 5 seconds, know today’s focus picture and start the next session.
**Header:** greeting H1 “Good evening, {firstName}” (time-of-day aware; fallback “Welcome back”) + date caption; right: [Start focus session primary lg → `/focus`]. Optional “Finish setup” pill if onboarding skipped.
**Notices:** recovered-session info Alert (existing logic), storage-degraded Alert, limited-mode info chip (“Camera off — focus detection unavailable” + Enable camera → settings), active-session banner if a session is already running (“Session in progress — return to focus” primary link).
**Stat row (4 `StatCard`s, 4 cols desktop / 2 tablet / 1–2 mobile):**
1. Today’s focus time — mono metric (sum of tracked active time today); hint “Active study time today”; icon Clock.
2. Focus score — ring or number with “/100”; status badge “Behavioural estimate” / “Not enough data yet”; hint with scored sessions count; icon Gauge/Sparkles.
3. Sessions this week — count; hint “Completed sessions since Monday”; icon CheckCircle2.
4. Distraction indicators — count of confirmed events this week with small breakdown (phone visible · prolonged eye closure); cautious label; icon Activity/Bell. Insufficient-data shown as “—” not 0.
**Main grid (desktop 2 cols 1.5fr/1fr):**
- **Weekly focus chart card:** title “This week’s focus”; description; `PeriodActivityChart` with tracked vs estimated focus per day (Recharts, token colors, legend, accessible summary/table toggle); empty state with illustration + “Start your first session”.
- **Focus score card:** title “Focus score breakdown”; status badge; `ScoreRing` (or big number) + component `Progress` bars: Visible phone exposure, Prolonged eye closure, Observation coverage; disclaimer callout (“Behavioural estimate based on observed events and camera coverage. Not a measure of attention, fatigue or mental state.”) + link “How the score works →” (analytics or modal); link “View analytics →”.
**Coach recommendation card (full width or under grid):** icon Sparkles in soft cyan circle; title “A note from your coach”; one recommendation derived from existing coach rules (e.g., best focus window, phone-free suggestion); if no data: “Complete a session to unlock your first insight”; link “Open AI Coach →”.
**Recent sessions card:** title “Recent sessions”; table (Date, Subject, Active time mono, Score, Status badge) 3–5 rows; row click → analytics `#history` or report; links “View all history →” (`/analytics#history`).
**States:** loading skeleton (4 stat cards, chart block, score card, list), empty (new user: friendly empty state under stats with primary Start focus session + 3-step checklist), error (Alert + Retry), storage degraded banner, camera-limited notice. **Data:** existing `aggregatePeriod`, `buildDailySeries`, `listSessions`, analytics service, coach service. **A11y:** h1 greeting, chart label, progress bars labelled. **Acceptance:** reflection of real local data only; no demo data; no phase badges.

### 5.2 Focus session — `/focus`

**Purpose:** run a calm, trustworthy, private focus session with clear states and zero ambiguity about camera use.
**Header:** H1 “Focus session” + short description; status chip; privacy chip; link to Settings → alerts.
**Setup state (idle):** two-column desktop: left form card: Subject (required, e.g. “Mathematics”), Objective (optional, max 160), Planned duration (SegmentedControl 25/45/60/90/custom minutes or number input 5–180), Alert quick summary row (“Visual alerts on · Sound off” + Edit link → settings), primary [Start focus session lg] full-width, secondary [Start without camera (limited mode)] only when camera unavailable/disabled. Right: `CameraPreflightCard`: privacy explanation + camera status (Ready / Permission not granted → [Enable camera], camera not found/busy messages), framing tips; link “Camera & privacy settings”. No camera request on page load — only when clicking Start (browser prompt) or Enable camera.
**Requesting camera state:** overlay/card with spinner “Waiting for camera permission…”, explanation; [Cancel].
**Active state:** 
- **HUD header row:** status chip (Focused: cyan/green dot + “Focused”; Possible distraction: amber dot + “Possible distraction”; Attention needed: amber/strong dot + “Attention needed”; Paused: neutral; Camera unavailable: warning chip; Limited mode: neutral chip “Manual timer — no camera detection”). H1 becomes session subject or “Focus session”.
- **Central timer card:** huge mono `metric-xl` elapsed “24:38” centered; caption “Elapsed · planned 45:00” or remaining progress bar; status sentence under timer changes calmly (“You're in flow.” / “A phone was visible in the camera frame. Gently refocus.” / “Prolonged eye closure observed. Take a breath and refocus.”). No red flashing.
- **Controls row:** [Pause session secondary/primary? — Pause as secondary or primary when active? Spec: Pause is primary-ghost; End session destructive-outline; Stop camera secondary] — at minimum Pause/Resume primary, End session destructive, and camera toggle. All ≥44 px, keyboard shortcuts optional.
- **Content grid (desktop 1.4fr/1fr):** left: camera preview card 4:3 or 16:9 with video (mirrored), overlay chip “Camera active · processed on this device”, overlay status when paused/error, footer row with camera selector (if multiple) and Stop camera button; right: live session card: current status explanation, latest confirmed events list (timeline mini, cautious wording with timestamps), compact score preview (`ScoreRing` + “Behavioural estimate — final at session end”), coverage %, alerts quick controls (Visual toggle, Sound mute/unmute with unlock button when needed), note “Only observed events are counted”.
- **Paused state:** preview overlay dimmed “Session paused — timer stopped”; controls Resume primary, End session; note camera remains on unless user stops it (show privacy chip + [Stop camera]).
- **Possible distraction / Attention needed:** state driven by confirmed events (existing AlertManager/FocusEngine): status chip + status sentence + alert toast (if visual alerts enabled) + subtle border tint on timer card; no red full-screen takeover; no shaming. Auto-returns when event condition releases (existing engine).
- **Camera unavailable / error state:** if track ends/disconnected/worker error: Alert card with mapped message (CAMERA_TRACK_ENDED / CAMERA_PERMISSION_DENIED / CAMERA_NOT_FOUND / CAMERA_BUSY_OR_UNREADABLE / worker error), actions [Retry camera] [Continue in limited mode] [End session]; tracks stopped; session transitions per existing SessionManager (error state with retry/discard etc. — preserve its state machine).
- **Hidden tab auto-pause:** on return show info alert “Session paused automatically because the tab was hidden. Resume when you're ready.” (existing behavior, no auto-resume).
- **End confirmation modal:** “End this focus session?” summary elapsed; [Keep focusing] [End session destructive].
- **Stopping state:** “Saving your session…” brief spinner.
- **Summary state:** H1 “Session complete”; celebration restrained (CheckCircle in soft cyan circle); stat row: Active time (mono), Estimated focus time (derived), Focus score ring + “Behavioural estimate” badge, Events (phone visible / prolonged eyes closed / face absent); coverage bar; component breakdown; event timeline list; saving status (“Saved locally on this device” with check); disclaimers (not medical); actions [Start another session], [View analytics], [Back to dashboard]. If limited mode: “Manual session — no focus detection or score was recorded.”
**Mobile:** timer card top, status, controls in thumb zone; preview collapses to compact 4:3 below timer or Picture-in-picture style; events/score below; no horizontal scroll. **A11y:** status changes via `role="status"`; timer `aria-live="off"` (avoid constant announcements) with accessible elapsed label updated on demand; all controls labelled; focus not trapped except modals. **Data/preservation:** use existing `SessionManager`, `FocusEngine`, `AlertManager`, `BrowserCameraService`, `FrameSampler`, `VisionWorkerClient`, IndexedDB repository namespaced per user; no changes to inference. **Acceptance:** camera requested only on explicit click; tracks stopped on end/pause error sign-out; all states reachable in tests with fakes; summary persists.

### 5.3 Analytics — `/analytics`

**Purpose:** understand patterns over time from real local data, including session history and report.
**Header:** H1 “Analytics” + description; right: period `SegmentedControl` (7 days / 30 days / 90 days / Custom) + Subject select (All subjects + list).
**Stat row (4):** Daily focus time (average/day mono), Total sessions, Focus score (period average; `Not enough data` if insufficient), Distraction events (confirmed count with breakdown). Each hint explains calculation window; partial/recovered/insufficient session counts shown as caption.
**Charts grid:** 
- **Focus time over time card** (wide): `PeriodActivityChart` bars/area tracked active vs estimated focus; legend; accessible summary/table toggle; empty state.
- **Score trend card:** `PeriodScoreChart` (line/area) with points only for scored sessions; gaps for unscored; caption “Behavioural estimate”.
- **Distraction events card:** breakdown by type (phone visible, prolonged eye closure, face absent) with counts/duration and small stacked bar; empty state “No confirmed distraction events in this period”.
**History section (`id="history"`):** title “Session history” + description + search/filter (subject/state) if cheap; `SessionsTable` with columns Date, Subject, Active time, Score, Events count, Status; sort by date desc; pagination; selecting row opens/updates **Session report** panel (desktop side panel or below; mobile inline expansion): session summary (times, coverage, score breakdown, events timeline with timestamps + cautious descriptions, alert count), link/button “Delete this session” (confirm modal; disabled if session in progress), closing on re-click.
**States:** loading skeleton; empty (no sessions: icon + “Your focus history will appear here after your first session.” + [Start focus session]); insufficient-data variants inside score/trend cards; error Alert + Retry; storage-degraded banner. **Data:** existing `AnalyticsService`, repository queries, `PrivacyService` delete single. **A11y:** table has caption/headers scope; charts labelled + summary; filter controls labelled. **Acceptance:** real local data only (scoped to signed-in user); `/history` redirect lands on `#history`; no demo sessions.

### 5.4 AI Coach — `/coach`

**Purpose:** convert sessions into understanding and next actions, honestly and locally.
**Header:** H1 “AI Coach”; badge next to title “Local coach · Rules-based” with info tooltip/popover: “Insights are computed on this device from your sessions. No external AI model is connected.”; right optional [Start focus session].
**Content:**
- **Latest session summary card:** most recent completed session (or latest with score): subject, date, duration, score ring, top observation sentence, [View report] link; empty state if none: “Complete a session to unlock insights” + [Start focus session].
- **Observation cards (2–3):** each with icon, title (from existing coach rules), concise evidence line (“Based on 3 sessions this week · 2 phone events”), cautious language; generated by `StudyCoachService` daily/weekly/subject rules.
- **Recommendations:** action cards with concrete small steps (e.g., “Try placing your phone out of view for your next 45-minute session”), separated from observations; optional “Add to next session note” (future; skip if not supported).
- **Focus goals:** current goal (from onboarding preferences + editable): session length target, weekly session target or focus intention; edit opens inline modal/popover (saved to settings). Keep simple: preferred session duration + focus goal text + weekly session target (default 5).
- **Local coach assistant panel:** card with chat-like input “Ask about your focus data…” and suggested chips (“What stands out this week?”, “When am I most focused?”, “Any phone distractions?”); responses from existing keyword assistant with evidence lines and links (session refs → analytics report); explicit unknown/no-data refusal text; loading indicator only while computing locally (brief, no fake AI typing); disclaimer “Local, rules-based assistant”.
- **Empty state (no sessions):** centered illustration + “Your coach needs a little data first” + bullets what unlocks + CTA.
**States:** loading skeletons, error + Retry, no-data, populated; disabled send when input empty. **A11y:** chat log polite live region; suggested chips buttons; evidence links keyboard accessible. **Acceptance:** never simulates an external LLM; every insight evidence-linked; consistent with existing coach tests.

### 5.5 Settings — `/settings`

**Layout:** header H1 “Settings” + description; desktop two-column: left sticky section nav (256 px `SettingsNav` with current section highlighted; `?section=` or nested route), right content panels; mobile: section list → detail (or top horizontal scroll tabs); sections deep-linkable.

1. **Account & profile:** avatar (initials) + Full name (editable, validated), Email (read-only with Verified badge or Unverified + resend), Member since; Save button (loading/success toast); provider errors inline. Note about account = cloud identity handled by Supabase.
2. **Appearance:** theme RadioCards (System / Light / Dark) with mini preview swatches; immediate apply + saved; note “System follows your device setting”; maybe “Reduce motion” note (system-level or app toggle if implemented — if not implemented, don't offer fake toggle).
3. **Camera & privacy:** camera device select (populated from `CameraService.listDevices()`; falls back to default; disabled with note if none/labels unavailable until permission), test/request permission button? (explicit), privacy points list (local processing, no uploads, stop anytime, no identity/emotion/diagnosis), local data summary card: sessions count, approx storage if available, data location “This browser only”, [Export my data (JSON)] (existing), retention select (Keep indefinitely / 7 / 30 / 90 days — existing setting validation), [Delete all local data] danger button + confirm modal (typed confirmation/checkbox + explanation; disabled during active session).
4. **Alerts & notifications:** channels: Visual alerts switch, Sound alerts switch + volume slider + [Enable sounds] unlock button (if not unlocked) with test tone, status text; per-event rules table/cards (Phone visible, Prolonged eye closure, Face absent informational, Head orientation experimental off by default): enable/disable alert, visual, sound, cooldown select; note “Alerts only fire for confirmed events and respect cooldown.”; advanced thresholds are in Focus preferences.
5. **Focus preferences:** default session length (25/45/60/90), weekly session goal (1–14), focus intention text optional, focus score visibility/weights? No: weights fixed by spec. “Detection & scoring” collapsible Advanced: existing temporal thresholds grouped with plain labels + helper text and reset-to-defaults (preserve existing domain normalization & tests); bottom note “Experimental defaults — not scientific truths”.
6. **Security:** change password (sends reset/re-auth flow; button “Send password reset email” with neutral status), active sessions info if provider exposes (else omit), link to sign out all devices if supported (optional P1); account email verification status.
7. **Logout:** card explaining sign out stops camera/session and locks app; local history stays on this device for next sign-in; [Sign out] button (confirm if session active).
8. **Account deletion (danger zone):** explanation of what is deleted locally (history, settings, preferences) and what happens to cloud account (per `AUTH_ARCHITECTURE.md` decision); [Delete account] danger → `ConfirmDialog` requiring typed “DELETE” + checkbox; on confirm: delete local data for user → call provider deletion path if implemented (or clear local + sign out) → redirect `/` with toast; error handling if network fails (state clearly what succeeded locally and what remains).

**States:** per-section loading/saving; inline validation; toast confirmations; errors mapped. **Acceptance:** theme applies instantly; camera device list real; alerts & thresholds persisted per user; export/delete work; sign-out stops camera; deletion confirmation unambiguous.

---

## 6. Not Found (`*`)

- Public context: H1 “Page not found”; copy; [Back to home] [Sign in].
- App context (signed in): same card within shell; [Go to dashboard].
- No stack traces; document title “Page not found · FocusMind AI”.

---

## 7. Implementation acceptance checklist (all pages)

- [ ] All routes in `INFORMATION_ARCHITECTURE.md` implemented, guarded, redirects work (`/session`→`/focus`, `/history`→`/analytics#history`).
- [ ] One visible H1 per page; logical headings; landmarks; skip link.
- [ ] All interactive elements keyboard reachable with visible focus; overlays trap/restore focus and close on Escape/backdrop where appropriate.
- [ ] Light, Dark, System themes verified on every route and state; no raw colour hard-codes in new code.
- [ ] Responsive 1440×900 / 1280×800 / 1024×768 / 768×1024 / 390×844 with 0 horizontal overflow and ≥44 px mobile targets.
- [ ] Loading, empty, error, permission states implemented per page.
- [ ] Real data only (no demo data), honest AI/local-coach labelling, cautious wording preserved (guardrails extended).
- [ ] No webcam media uploads; network guard allows only auth origin; worker guard unchanged.
- [ ] Per-user IndexedDB isolation, logout cleanup, export/delete, deletion flows verified.
- [ ] Auth: registration, verification, login, logout, recovery, reset, session restore, invalid credentials, network errors, safe redirects.
- [ ] Existing 323 tests + new tests pass; lint/typecheck/build pass; Playwright E2E for auth/theme/camera/auth-privacy flows per `QA_PLAN.md`.
