# FocusMind AI — Information Architecture (Redesign Phase 2)

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Status | Design proposal — pending approval at STOP GATE |
| Related | `USER_FLOWS.md`, `UX_STRATEGY.md`, `PAGE_SPECIFICATIONS.md`, `AUTH_ARCHITECTURE.md` |

---

## 1. Sitemap

```mermaid
flowchart TD
  ROOT["/ (Public website)"]

  ROOT --> HOME["/ — Welcome / Landing"]
  ROOT --> FEAT["/features"]
  ROOT --> HOW["/how-it-works"]
  ROOT --> PRIV["/privacy"]
  ROOT --> AUTH["/auth/*"]

  AUTH --> SU["/auth/sign-up"]
  AUTH --> SI["/auth/sign-in"]
  AUTH --> FP["/auth/forgot-password"]
  AUTH --> RP["/auth/reset-password"]
  AUTH --> CB["/auth/callback"]

  APP["Authenticated application (guarded)"] --> ONB["/onboarding"]
  APP --> DASH["/dashboard"]
  APP --> FOCUS["/focus"]
  APP --> AN["/analytics"]
  APP --> COACH["/coach"]
  APP --> SET["/settings"]

  DASH -. redirect legacy .-> LEG1["/session -> /focus"]
  DASH -. redirect legacy .-> LEG2["/history -> /analytics#history"]
  APP --> NF["* — Not found"]
```

---

## 2. Route table

### 2.1 Public routes (PublicLayout: top nav + footer)

| Path | Page | Purpose | Primary CTA | Indexable | Notes |
| --- | --- | --- | --- | --- | --- |
| `/` | Welcome / Landing | Convert + explain value, privacy and product | Start focusing → `/auth/sign-up` (if signed in → `/dashboard`) | Yes | Sticky translucent top nav; sections: nav, hero (headline, subcopy, primary CTA, secondary CTA “Explore how it works” → `/how-it-works`, product preview), problem/solution, features, how it works, privacy, final CTA, footer |
| `/features` | Features | Depth of focus sessions, score, analytics, coach, privacy | Start focusing | Yes | Feature groups with honest product previews; no fake metrics |
| `/how-it-works` | How it works | 3-step explanation + local-processing architecture + FAQ | Start focusing | Yes | Explains cloud identity vs local intelligence |
| `/privacy` | Privacy | Plain-language data map, local processing, what leaves the device (auth only), deletion/export, sub-processors (Supabase), limitations | Start focusing / Create account | Yes | Public legal-friendly page + short FAQ; links to Terms if added |

**Public navigation:** Logo → `/`; links Features, How it works, Privacy; right side: theme toggle (icon), “Sign in” ghost button → `/auth/sign-in` (or “Open dashboard” if signed in), primary “Start focusing” → `/auth/sign-up` (or `/dashboard` when signed in). Mobile: logo + theme toggle + menu button → accessible slide-down/drawer sheet with the same links + Sign in + Start focusing.
**Footer columns:** Product (Features, How it works, Privacy), Account (Sign in, Create account), Legal (Privacy Policy, Terms of Service placeholder only if real terms page exists; otherwise omit/clearly mark), Note “FocusMind AI is not a medical device.” plus copyright. No fake social links/social proof.

### 2.2 Auth routes (AuthLayout: minimal brand header, centred card, minimal footer)

| Path | Page | Access | Behaviour |
| --- | --- | --- | --- |
| `/auth/sign-up` | Sign up | Public only | Signed-in → `/dashboard` (or `next`); form fields: Full name, Email, Password, Confirm password, Terms acceptance; success → verify-email view (or `/onboarding` if provider auto-confirms) |
| `/auth/sign-in` | Sign in | Public only | Signed-in → `/dashboard` or safe `next`; fields Email, Password; links: Forgot password, Create account; unverified state with resend |
| `/auth/forgot-password` | Forgot password | Public only | Email → neutral confirmation; “Return to sign in” |
| `/auth/reset-password` | Reset password | Requires recovery session/token | If no valid recovery session → expired-link state with link to `/auth/forgot-password`; fields New password, Confirm; success state → Sign in/Continue |
| `/auth/callback` | Auth callback | Public | Handles email confirmation / recovery / magic-link-style code exchange; shows processing; success → `/onboarding` or safe `next`; error → actionable error screen (expired/invalid) with resend/back actions |

**Auth layout:** logo mark + wordmark top-left; optional back-to-home link; centred card max-width 440 px; consistent card surface/tokens across all five screens; minimal footer with Privacy and legal disclaimer. Theme toggle available top-right.

### 2.3 Authenticated routes (AppLayout: sidebar/rail/drawer + top bar + main)

| Path | Page | Onboarding required? | Purpose | Legacy mapping |
| --- | --- | --- | --- | --- |
| `/onboarding` | Onboarding | No (this is the gate) | 8-step guided setup (Welcome, Preferences, Camera explanation, Camera permission, Camera test, Calibration, Alert preferences, Completion) | New |
| `/dashboard` | Dashboard | Recommended; accessible after completion or explicit “explore first” | Personalized greeting, today’s focus time, focus score, weekly chart, recent sessions, distraction indicators, AI Coach recommendation, Start Focus Session CTA | `/` today is dashboard → new `/` is public; existing bookmarks to `/` land on public site and rely on nav “Open dashboard” if signed in |
| `/focus` | Focus session | Yes | Setup → active/paused/error/summary session with central timer, camera preview, status, controls, alert controls, privacy indicator | `/session` → redirect `/focus` |
| `/analytics` | Analytics | Yes | Daily focus time, weekly progress, session history + report, distraction events, trends, comparisons | `/history` → redirect `/analytics#history` (history is a section in Analytics) |
| `/coach` | AI Coach | Yes | Session summary, observations, recommendations, focus goals, local assistant | Existing `/coach` kept |
| `/settings` | Settings | Yes | Sections: Account & Profile, Appearance, Camera & Privacy, Alerts & Notifications, Focus Preferences, Security, Logout, Account deletion | Existing `/settings` kept; `/settings?section=appearance` deep-links |

**Legacy redirect map (client-side `<Navigate replace>` or router redirects):**

| Old | New |
| --- | --- |
| `/session` | `/focus` |
| `/history` | `/analytics#history` |
| `/` when signed in | stays public `/` (signed-in users see “Open dashboard”); explicit app links go to `/dashboard` |
| any unknown path | 404 Not Found page (inside current layout context; if signed in, keep app chrome with “Go to dashboard”) |

### 2.4 Route protection rules

1. **Public routes:** accessible to all; auth routes redirect authenticated users to `/dashboard` (or safe `next`).
2. **Protected routes:** `/onboarding`, `/dashboard`, `/focus`, `/analytics`, `/coach`, `/settings` require an authenticated, verified session. Unauthenticated → `/auth/sign-in?next=<path+search+hash>` (URL-encoded, same-origin relative only).
3. **Safe redirects:** `next` accepted only if it starts with `/` and not `//` or `/\`, no protocol-relative or external origin; validate via `new URL(next, origin).origin === origin`.
4. **Auth bootstrap:** while session restoration is pending, protected routes render an accessible full-page loading state (no flash of login page or protected content).
5. **Onboarding gate:** authenticated users without completed onboarding can still reach `/dashboard`, `/settings`, `/analytics`, `/coach` in read-only/local-exploration if they explicitly chose “Explore first”; `/focus` prompts onboarding-complete? → Decision: allow focus only after onboarding completes (to guarantee camera/alerts prefs) OR allow setup directly. **Proposal:** redirect first-time users to `/onboarding` after sign-in/verification; they may click “Skip for now — explore the app” (records `onboardingDismissed`, allows all pages except `/focus` shows a compact “Finish setup” banner inside setup). Keeps onboarding non-coercive while camera/alerts prefs are collected before first session.
6. **Session invalidation:** if auth refresh fails or user signs out in another tab, protected routes redirect to sign-in on next guard evaluation; local camera/session torn down (see `PRIVACY_ARCHITECTURE.md`).
7. **404:** public 404 for unknown public paths; authenticated layout 404 with links to Dashboard; never leak whether an account exists.

---

## 3. Navigation architecture

### 3.1 Public header (desktop ≥ 1024 px)
- Height 64–72 px; sticky with translucent surface + backdrop blur + hairline border on scroll; max-width 1200–1280 px.
- Left: logo mark + “FocusMind” wordmark (AI as subtle accent). Center: Features, How it works, Privacy. Right: theme icon button, Sign in (ghost), Start focusing (primary).
- Scrolled state: solid/elevated surface, no layout shift.

### 3.2 Public header (mobile)
- Logo left; theme toggle + menu icon (44×44) right; primary CTA remains visible as compact button in header or in drawer footer (avoid crowding at 390 px: logo + theme + menu; “Start focusing” appears as sticky bottom bar or first item in drawer). Decision: **logo + theme toggle + menu button in header; “Start focusing” pinned at bottom of open drawer and as a wide CTA after hero — no permanent bottom bar on public pages to keep content unobstructed.**

### 3.3 Auth header
- Minimal: logo link to `/`, theme toggle right. No nav. Card itself contains contextual heading and links.

### 3.4 Authenticated app shell
- **Desktop ≥ 1024 px — sidebar (240–260 px):**
  - Brand row (logo + name).
  - Primary navigation with icons + labels: Dashboard (`LayoutDashboard`), Focus (`Timer` or `CircleDot`), Analytics (`ChartNoAxesColumn`), AI Coach (`Sparkles`), Settings (`Settings`).
  - Section label “Workspace”.
  - Footer block: live focus indicator (if session active: pulsing dot + “Focus session live” link to `/focus`), privacy pill (“Local processing on this device”), account row (avatar initials, name/email truncated, menu with theme options / Settings / Sign out).
- **Tablet 768–1023 px — collapsed rail (72 px):** icons with tooltips/aria-labels, active indicator bar; account/theme in top bar; live focus dot at top.
- **Mobile < 768 px — top bar + drawer:** top bar 56–64 px with menu button left, page title or logo center-left, live-session dot + theme/avatar right; left slide-over drawer (focus trap, Esc/backdrop close) with full nav, account info, sign out. No permanent bottom tab bar to preserve screen space for focus HUD.
- **Top bar (in-page):** page title/breadcrumb context (e.g., Settings sub-section); optional right-side actions supplied by page (e.g., “Start focus session”).
- **Command menu (optional P1, not in MVP):** `Ctrl/⌘ K` overlay to jump to pages/actions with fuzzy search; keyboard-first homage to Linear; must be fully keyboard accessible if added.

### 3.5 Breadcrumb & title conventions
- `document.title` = “{Page} · FocusMind AI” (public pages descriptive; auth pages “Sign in · FocusMind AI” etc.).
- One `h1` per page (PageHeader component); settings deep sections use sub-navigation (tabs/list) with `h2`.
- Back/close patterns: auth pages link back to `/`; onboarding has Back; focus end returns to summary; settings subsections use anchors.

---

## 4. Page hierarchy and content outline

| Page | Outline (top → bottom) |
| --- | --- |
| **`/` Welcome** | Header → Hero (eyebrow badge, H1 “Understand your focus. Improve your flow.”, supporting description, primary “Start focusing”, secondary “Explore how it works”, trust line “Private by design · Local processing · No webcam uploads”, illustrative product preview) → Problem/Solution (“Your attention is your most valuable asset” / “A calmer way to understand it”) → Features (Local focus sessions, Explainable focus score, Private by design, Analytics & insights, AI Coach, Adaptive light/dark experience) → How it works (3 steps) → Privacy section (“Cloud identity. Local intelligence.” with bullets) → Final CTA → Footer |
| **`/features`** | Header → Page hero (H1, short intro, CTA) → Focus session feature block → Focus score & indicators → Analytics & history → AI Coach → Privacy & control → CTA band → Footer |
| **`/how-it-works`** | Header → Intro → Step 1 Create your account → Step 2 Set up your focus space (onboarding, camera explanation) → Step 3 Start a session & review insights → Architecture explanation (what runs locally vs cloud identity) → FAQ accordion → CTA → Footer |
| **`/privacy`** | Header → Intro promise → Data map table (data type / where processed / stored / shared) → Local intelligence details → Cloud identity details (Supabase Auth) → Your controls (export, delete local, delete account) → Retention/limitations → FAQ → CTA → Footer |
| **`/auth/sign-up`** | Logo row → Card: H1 “Create your account”, subcopy, social-free fields (Full name, Email, Password + hint, Confirm password, Terms checkbox), primary “Create account”, loading/errors, “Already have an account? Sign in” → Verify-email state panel → minimal footer |
| **`/auth/sign-in`** | Logo row → Card: H1 “Welcome back”, Email, Password with show/hide, “Forgot password?”, primary “Sign in”, “New to FocusMind? Create account”, error/verification/network states → minimal footer |
| **`/auth/forgot-password`** | Card: H1 “Reset your password”, explanation, Email, “Send recovery link”, confirmation state (“Check your email”), “Return to sign in” |
| **`/auth/reset-password`** | Card: H1 “Choose a new password”, New password, Confirm password, requirements, “Update password”, expired/invalid link state, success state |
| **`/auth/callback`** | Centered brand + spinner + “Completing sign-in…” / error card with “Request new link” / “Back to sign in” |
| **`/onboarding`** | Minimal top (logo, step counter “Step X of 8”, progress bar) → step body (Welcome, Preferences, Camera explanation, Permission CTA, Camera test, Calibration, Alert prefs, Completion) → Back/Continue footer → limited-mode route available |
| **`/dashboard`** | App shell → Greeting (“Good evening, {firstName}” + date) + primary “Start focus session” → Stat row (Today’s focus time, Focus score, This week’s sessions, Distraction events) → Weekly focus chart + Focus-score breakdown/indicator → AI Coach recommendation card + link to `/coach` → Recent sessions (3–5, link to analytics/history) → Empty states for new users |
| **`/focus`** | App shell → Setup state (subject, objective, planned duration, privacy preflight card, alerts quick access, Start) → Active state (HUD: status chip, central mono timer, planned progress, video preview with privacy chip, Pause/End, alert toggles/mute, camera status, compact live score/events panel below) → Paused state → Error/camera-unavailable/limited state → Summary state (metrics, explainable score, events timeline, save status, next actions) |
| **`/analytics`** | App shell → Header + period selector (7 days / 30 days / custom) + subject filter → Stat row (daily focus time, total sessions, score when sufficient, distraction events) → Weekly progress / daily focus time chart → Focus trend + score trend → Distraction events breakdown + timeline → Session history table (search/filter/sort/paginate) + selected session report (`#history`) → Empty/insufficient/error states |
| **`/coach`** | App shell → Header → Latest session summary card → Observations (evidence-linked) → Recommendations (action cards) → Focus goals (view/edit) → Local coach assistant panel (suggested questions, input, grounded responses with evidence + “local, rules-based” badge) → Empty state if no sessions |
| **`/settings`** | App shell → Header → Section nav (Account & Profile, Appearance, Camera & Privacy, Alerts & Notifications, Focus Preferences, Security, Logout, Delete account) → Section panels: profile form; theme radios (Light/Dark/System) + preview; camera select + local processing & data controls (export, retention, delete all local data); alert channels/rules/cooldown/head orientation (advanced); default duration/goal + advanced thresholds disclosure; password/security actions; Sign out button; danger zone delete account dialog |

---

## 5. State model per route group

| Area | Loading | Empty | Error | Permission / special |
| --- | --- | --- | --- | --- |
| Public pages | Font/skeleton only if needed | n/a | Static content fallback | Theme respects system |
| Auth | Button loading, callback spinner, bootstrap splash | n/a | Field errors, form banners, expired link, unverified, network | Password visibility, caps-lock hint optional |
| Onboarding | Step bootstrap skeleton | n/a | Camera/worker/permission errors with retry + limited mode | Unasked/Prompting/Granted/Denied/Unavailable camera states |
| Dashboard | Skeleton stat cards + chart + list | First-run: “Start your first focus session” + setup checklist | Load error + Retry; storage degraded banner | Camera off notice if limited mode |
| Focus | Preparing vision worker / camera overlay | Setup form | Camera/worker/storage/session errors with retry/discard/end | Camera status chips; pause; auto-pause notice; limited mode |
| Analytics | Chart/table skeletons | No sessions CTA | Load error + retry; insufficient data labels | — |
| Coach | Insight card skeletons | “Complete a session to unlock insights” | Load error + retry; assistant unknown/no-data responses | Local-rules label |
| Settings | Section loading skeleton | n/a | Inline save errors, destructive action confirmations, network auth errors | Camera status; disabled/coming-soon only when genuinely unavailable (no DemoBadge) |

---

## 6. Content hierarchy & metadata

- **Public SEO:** unique `<title>` and meta description per public page; Open Graph title/description; canonical URL; `lang` matching chosen language; `robots` indexable for public pages; auth/app routes `noindex` (`<meta name="robots" content="noindex, nofollow">` not needed if not linked but recommended via headers/robots).
- **Open Graph image:** static brand image (no fabricated metrics) if available.
- **Sitemap/robots:** static `robots.txt`/`sitemap.xml` for public routes only (implementation detail).
- **Heading hierarchy:** single H1, sections H2, sub-blocks H3; no skipped levels for screen readers.
- **App routes:** page titles updated via router; auth/app pages not indexable.
- **Structured data:** none required (avoid fake ratings/reviews schema).

---

## 7. Mobile information architecture

| Surface | Mobile behaviour |
| --- | --- |
| Public nav | Logo + theme + menu → slide-over sheet (links, Sign in, Start focusing); closes on navigate/Escape/backdrop; focus trap + restore |
| Auth | Single-column card, 16 px side padding, fields full-width 48–52 px height, no horizontal scroll, keyboard-avoiding layout for password managers |
| Onboarding | Full-screen stepper; sticky bottom action bar above safe area; camera preview 4:3; progress “Step X of 8” always visible |
| App shell | Top bar + left drawer; page content max-width 100%, header sticky; focus HUD uses thumb-zone controls; tables become horizontally scrollable cards or stacked rows |
| Charts | Responsive container heights (180–240 px), tap-friendly tooltips, legend below chart; no clipped labels |

---

## 8. Navigation accessibility contracts

- `<a href>` for navigation (use React Router `Link`), `<button>` for actions; active nav item has `aria-current="page"`.
- Mobile drawer: `role="dialog"` `aria-modal="true"` `aria-label="Navigation menu"`; focus moves to first item/close button on open, trapped inside, restored to trigger on close; Escape closes; background content `inert`/`aria-hidden` as feasible.
- Theme toggle has accessible name including current state (“Switch to light theme” / pressed state) and keyboard operation.
- Live region (`aria-live="polite"`) for route announcements where SPA navigation may not be announced; skip-to-content link first focusable element in each layout.
- All icon-only controls have `aria-label` + tooltip on hover/focus; minimum 44×44 touch targets on mobile (small icon buttons in dense desktop toolbars ≥ 28 px with expanded hit area).

---

## 9. Relationship to existing routes (migration summary)

| Existing | Redesign | Action |
| --- | --- | --- |
| `/` (DashboardPage) | `/` public + `/dashboard` app | New public home; move dashboard to `/dashboard`; update nav/tests. Legacy `/` usage inside app goes to `/dashboard`. |
| `/session` | `/focus` | Redirect + rename; preserve `SessionWorkspace` logic behind redesigned page |
| `/analytics` | `/analytics` | Keep path; redesign; merge history section |
| `/history` | `/analytics#history` | Redirect; keep history report capability inside Analytics |
| `/coach` | `/coach` | Keep path; redesign; honest local-coach labelling |
| `/settings` | `/settings` | Keep path; expand sections (account, appearance, camera/privacy, alerts, focus prefs, security, logout, delete) |
| `*` | `*` | Keep NotFound; adapt layout context |

Implementation should add tests for redirects and guards before replacing pages, and keep `App.test.tsx` route coverage updated.
