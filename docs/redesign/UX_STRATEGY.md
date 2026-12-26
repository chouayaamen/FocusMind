# FocusMind AI — UX Strategy (Redesign Phase 2)

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Inputs | `PROJECT_AUDIT.md`, reference reports (`research/references/*/REPORT.md`), `research/comparison/UX_COMPARISON.md`, `PATTERN_LIBRARY.md` |
| Status | **Design proposal — pending human approval at the STOP GATE** |
| Scope | Public website, authentication, onboarding, authenticated application, cross-cutting UX systems (themes, states, accessibility, responsive) |

---

## 1. Product vision and positioning

**One-liner:** *FocusMind AI is a premium focus companion that helps people understand and improve how they work — combining browser-local computer vision with cloud identity you can trust.*

**Tagline:** “Understand your focus. Improve your flow.”

**What the product is:**
- A calm, intelligent productivity workspace with a real-time **Focus session** that observes behavioural signals (face presence, prolonged eye closure, visible phone) **entirely locally in the browser**.
- A transparent **behavioural Focus Score** plus **local analytics** and an honest **local AI Coach** that turns session data into plain-language observations and practical suggestions.
- A **cloud account** (email/password, verified, persistent session) that owns identity and preferences — while **focus history stays local to each device**.

**What the product is not:** not a medical or attention-measurement device, not an employee surveillance tool, not a blocker (FocusMind informs, it does not block apps), not a cloud sync service for webcam or session data, and not a "connected AI" when no model is configured.

**Core principles (from the brief) mapped to UX behaviour:**

| Principle | UX expression |
| --- | --- |
| Intelligent productivity | The product’s intelligence is visible and explainable: every score, alert and coach insight links back to observed evidence; nothing is a black box |
| Calm, distraction-free interface | Generous spacing, restrained motion, one primary action per view, no promotional popups, no red alarm aesthetics, optional alerts only |
| Privacy-first architecture | Privacy is explained in context (onboarding, session HUD, settings, footer); “Cloud identity — local intelligence” is stated in plain language; no dark-pattern consent |
| Premium, professional experience | Consistent tokens, precise typography (Inter + JetBrains Mono for metrics), polished states (loading/empty/error), considered micro-interactions |
| Fast, accessible, responsive | Mobile-first layouts from 390 px, keyboard-complete flows, visible focus, WCAG AA contrast, reduced-motion support, code-split public/auth routes |

---

## 2. Users, jobs-to-be-done and provisional personas

> These personas are **planning hypotheses derived from the existing PRD/audit**, not findings from new user research. They guide hierarchy and copy; they must be validated after launch.

| Persona | Context | Job to be done | Pains today | What FocusMind must prove |
| --- | --- | --- | --- | --- |
| **Léa, 20 — student revising for exams** (primary) | Laptop + phone, long evening study sessions, easily pulled into social feeds | “Help me notice when I drift and feel in control of my revision.” | Generic timers don’t show *when* focus broke; productivity apps judge her | A session takes ≤ 2 clicks after onboarding; feedback is non-judgmental, plain-language; mobile-friendly check-ins |
| **Mehdi, 29 — knowledge worker** | Hybrid worker doing deep work blocks at home | “Protect my deep-work blocks and show me my real focus pattern over the week.” | Too many dashboards; tracking tools feel invasive or corporate | Local processing guarantee; quick start; meaningful weekly trends without spreadsheets |
| **Claire, 38 — lifelong learner / returning student** | Studies evenings, shared family laptop occasionally | “Let me understand my habits without feeling watched by a cloud service.” | Privacy concerns about camera; forgets passwords; wants clarity | Privacy architecture explained; account separation on shared browsers; password recovery that is simple; limited mode without camera |

**Account model:** single-user personal accounts. No teams, no org management, no admin console.

---

## 3. Jobs → product pillars

1. **Understand my focus** → Focus session status, explainable Focus Score, distraction indicators, evidence-first semantics, cautious wording.
2. **Improve my flow** → alerts that are useful and controllable, AI Coach recommendations grounded in local data, focus goals.
3. **Trust the experience** → explicit camera explanation, local-only processing visible in-session, honest AI labelling, no fabricated metrics/social proof, secure auth flows.
4. **See progress** → dashboard with today’s focus time + weekly chart + recent sessions; analytics with trends, comparisons, distraction events; history retained locally and exportable.

---

## 4. Experience principles derived from research

| Source | Principle adopted | How it appears in FocusMind |
| --- | --- | --- |
| Opal | Cinematic focus narrative; single dominant CTA; product shown inside the story | Landing hero uses a stylised, clearly illustrative **product preview** (no fabricated live metrics/testimonials) and a single primary CTA “Start focusing” |
| Freedom | Human warmth; 3-step clarity; visible proof structure (adapted honestly) | Warm, plain-language problem/benefits section; a 3-step “How it works” (1. Create your account 2. Set up your focus space 3. Start a local, private session); proof replaced by product truth (local processing, explainable score, no uploads) |
| Centered / Sukha | Authentic founder voice; calm low-pressure invitation; one bold accent against dark surfaces | Direct, human microcopy on the public site and empty states; one accent (violet or cyan) reserved for progress and action; no hype language |
| Linear | Restraint, precision, keyboard-first navigation, monochrome surfaces, dark/light parity, high-craft states | Tokenised dark/light theme, keyboard shortcuts (`⌘K`/`Ctrl K` command menu optional P1; `/` to focus search if present; Esc closes overlays), compact sidebar with clear sections, tight typographic scale, dense but scannable data views, consistent 8/12/16 px radii |

**Anti-patterns explicitly rejected:**
- Promotional/exit discount modals (Opal observation), dark-pattern cookie consent.
- Fake social proof, fake counters, fake “live” metrics or testimonials.
- Alarm-red “distraction” shaming; focus states use calm language (“Possible distraction”, “Attention needed”) and never medical claims.
- Over-crowded technical readouts as default view (current v1.0 issue): advanced thresholds move to Settings → Focus preferences/Advanced.

---

## 5. Emotional arc & design tone

| Stage | User feeling we want | UX expression |
| --- | --- | --- |
| First visit (public) | Curious, reassured | Calm dark/light hero, clear promise, honest privacy statement, no tracking gimmicks |
| Sign-up & verification | Safe, guided | One-column card, clear validation, explicit “check your email” state, resend available |
| Onboarding | In control | Step progress, “You can skip this” where allowed, camera explained before asked, limited mode after refusal |
| First session | Focused, not watched | Central timer, quiet HUD, explicit “camera active — local only” indicator, easy pause/end |
| Session summary | Reflective, not judged | Evidence-based summary in plain language, explainable score, one coach takeaway |
| Weekly use | Insightful | Weekly focus chart, streak-free honest comparisons, trend language with insufficient-data honesty |
| Account & logout | Secure | Visible signed-in identity, session end cleanup explained, local data stays unless explicitly deleted |

**Voice & tone:** calm, precise, encouraging, human; short sentences; active voice; metric labels in sentence case with mono numerals; no exclamation marks in product UI; no “AI magic” claims. All user-facing copy must pass a wording test (no medical/scientific attention claims, no “phone use” accusations — only “visible phone in camera field”, no “distraction” certainty; keep the existing French guardrails or their English equivalent — see decision D-01).

**Language strategy (decision needed, see §14):** the brief is written in English with English hero copy while the v1.0.0 app is French-only. The design system is copy-agnostic; implementation needs an explicit decision on launch language(s).

---

## 6. Cross-cutting UX systems

### 6.1 Navigation & page hierarchy
- **Public layout:** top nav (logo, Features, How it works, Privacy, Sign in, primary “Start focusing”), footer with Product / Company / Legal / Privacy pillars. Minimal, sticky translucent bar on scroll.
- **Auth layout:** centred card on a calm gradient surface, brand mark, minimal footer (Privacy · Terms); consistent across sign-up, sign-in, forgot, reset, callback.
- **Onboarding layout:** full-screen stepper with progress indicator, skip/back controls where allowed, no app sidebar yet.
- **App layout:** persistent left sidebar (desktop ≥1024 px) with workspace nav (Dashboard, Focus, Analytics, AI Coach, Settings), account switcher/footer (avatar initials, email, theme toggle, sign out); collapsed icon rail at 768–1023; top header + slide-over drawer on mobile. Global focus-session “live” indicator when camera/session active.
- **Routes:** `/`, `/features`, `/how-it-works`, `/privacy`, `/auth/sign-up`, `/auth/sign-in`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/callback`; authenticated `/onboarding`, `/dashboard`, `/focus`, `/analytics`, `/coach`, `/settings`; redirects for legacy `/session` → `/focus`, `/history` → `/analytics` (history section).

### 6.2 Route protection & redirects
- **Public-only auth routes:** signed-in users visiting `/auth/sign-in` or `/auth/sign-up` redirect to `/dashboard` (or safe `next`).
- **Protected routes:** unauthenticated visits to `/onboarding`, `/dashboard`, `/focus`, `/analytics`, `/coach`, `/settings` redirect to `/auth/sign-in?next=<safe path>`; only same-origin relative paths allowed in `next` (no open redirects).
- **Email verification:** after sign-up, show “Verify your email” state until confirmed; verification link lands on `/auth/callback` → exchanges code for session → redirects to `/onboarding` (first time) or `next`/`/dashboard`.
- **Onboarding gate:** authenticated but not onboarded users are guided to `/onboarding`; they may leave onboarding only via explicit “Explore app first” (limited exploration allowed; onboarding remains resumable). Onboarded users visiting `/onboarding` can re-run it intentionally from Settings.
- **Password recovery:** `/auth/forgot-password` always shows the same confirmation state (no account enumeration); recovery link → `/auth/callback` (recovery type) → `/auth/reset-password`; expired link shows a clear error + “Request a new link”.

### 6.3 Real-time focus session states
- **IDLE / SETUP:** subject, objective, planned duration (optional), pre-flight camera/privacy summary, “Start focus session” primary action.
- **REQUESTING CAMERA:** explicit “Allow camera” step (browser permission) with explanation; never auto-request on page load.
- **FOCUSED:** calm green/cyan dot + timer + “Focused”; subtle breathing ring optional (reduced-motion respected).
- **POSSIBLE DISTRACTION:** amber state when the engine flags a confirmed event (visible phone / prolonged eye closure); wording cautious; never red shaming; shows what was observed and when.
- **ATTENTION NEEDED:** persistent state when multiple/continuing confirmed events occur; suggests pause or adjust environment; non-judgmental.
- **PAUSED:** overlay on video preview, timer frozen, camera can persist for quick resume (existing behaviour) but always with visible “camera active” indicator and stop control.
- **CAMERA UNAVAILABLE / LIMITED MODE:** if refused, unavailable, disconnected, or insecure context: clear status card with retry, fallback to manual timer-only session (no fabricated score/observations; score shown as “unavailable — no camera”), and link to settings/help.
- **ENDING / SUMMARY:** confirm end → stop tracks → summary with duration, events, coverage and explainable score; save locally under current user namespace.

### 6.4 State library (every page/component must define)
- **Loading:** route-level progress bar or skeleton mirroring final layout (no spinners-only pages); timeout/retry copy.
- **Empty:** friendly icon + one-sentence explanation + primary action (e.g., “No focus sessions yet → Start focusing”).
- **Error:** what happened + what to do next + retry; never raw exceptions or stack traces; inline validation for forms, page-level for data; storage-degraded banner with export/retry.
- **Permission states:** default (not asked) → explaining → prompting → granted → denied (with browser instructions) → unavailable; camera preview shows explicit state chip.
- **Offline / network error (auth):** forms show inline “Check your connection and try again” without losing entered data; verification/reset links explain expiry.

### 6.5 Motion & feedback
- 150–200 ms ease-out for hover/focus/press; 200–300 ms for entrance/overlay; no looping attention-seeking animations in the app; ambient hero motion only on public site and disabled under `prefers-reduced-motion`.
- Toasts: bottom-right desktop, top/bottom-safe mobile; auto-dismiss 5 s for success, persistent for errors with action; `role="status"`/`role="alert"` as appropriate.
- Hover: subtle surface/border shift; Focus-visible: 2 px ring + 2 px offset using accent token; Active/pressed: slight darken; Disabled: 50% opacity, no pointer, `aria-disabled` where needed.

### 6.6 Accessibility standards (WCAG 2.2 AA target)
- Semantic landmarks (`header`, `nav`, `main`, `footer`), skip link on every layout, one `h1` per page, logical heading order.
- All controls reachable and operable by keyboard; modals/drawers trap focus, restore focus, close with Esc; menus use `aria-expanded`/`aria-controls`; tooltips not sole label.
- Contrast: text ≥ 4.5:1 (3:1 for large), UI boundaries ≥ 3:1; focus indicator ≥ 3:1 against adjacent colours.
- Forms: persistent visible labels (not placeholder-only), inline errors associated with `aria-describedby`, `aria-invalid`, password visibility toggle with accessible name, autocomplete attributes, no CAPTCHA.
- Charts: labelled titles/descriptions, data tables or accessible summaries; never colour-only status (icon + text).
- Motion: respect `prefers-reduced-motion`; no autoplay video on the public site with sound; pause/controls if motion persists.
- Touch targets ≥ 44×44 px on mobile; zoom to 200% supported.

### 6.7 Responsive strategy
- **Breakpoints:** `sm 640`, `md 768`, `lg 1024`, `xl 1280`; test at 390×844, 768×1024, 1024×768, 1280×800, 1440×900 on every page.
- **Layout shifts:** public pages single column ≤ 767; 2-column split hero ≥ 1024; app sidebar ≥ 1024, icon rail 768–1023, off-canvas drawer < 768.
- **Tables:** horizontal scroll container with sticky first column + accessible scroll region; cards/stacked layout alternative on mobile for sessions.
- **No horizontal overflow** at any of the five viewports (a regression observed on a reference at 768 px must not be repeated).

### 6.8 Theme system UX
- Theme preference: **System** (default) / **Light** / **Dark**, persisted per account (and mirrored to `localStorage` only for pre-auth boot to avoid flash; final decision in `DESIGN_SYSTEM.md`).
- Toggle accessible in the app header account menu and in Settings → Appearance; theme switch has no transition flash; charts, focus rings, masks, badges, camera overlays all follow tokens.
- Public site and auth support both themes with system default; hero artwork uses theme-aware surfaces (no pure-white flash in dark).

---

## 7. Onboarding strategy (summary; details in `PAGE_SPECIFICATIONS.md`)

**Goal:** get the user to their first confident focus session while establishing trust.

8 steps (as brief): Welcome → Preferences (focus goals, study/working style, preferred session length) → Camera explanation → Camera permission (explicit button) → Camera test (preview + face-framing guidance, local-only note) → Calibration (reuse existing vision/engine calibration logic where applicable: verify face detection and eye/phone signals on device; if no existing calibration UI, perform a live readiness check rather than inventing new numeric calibration) → Alert preferences (visual/audio channels, cooldown defaults; audio requires explicit enable/unlock) → Completion (summary of choices + “Go to dashboard” / “Start first focus session”).

**Rules:** never request camera during sign-up; refusal is a first-class path (“Continue in limited mode”); onboarding progress saved with the user’s settings so refresh resumes; every step has back/skip where safe; total time target ≤ 2 minutes excluding camera calibration; mobile friendly.

---

## 8. Privacy & trust UX (summary; details in `PRIVACY_ARCHITECTURE.md`)

- **“Cloud identity — local intelligence”** stated on the landing privacy section, during onboarding camera explanation, in-session HUD (“Camera active · processed on this device”), and in Settings → Camera & privacy.
- **No uploads:** never send webcam stream, frames, landmarks, session history, or analytics to the cloud; only Supabase Auth requests leave the browser.
- **Per-account local data:** IndexedDB records namespaced by authenticated user id; switching/signing in as a different account on the same browser shows only that account’s local history.
- **Logout:** stops camera tracks and active session, clears in-memory sensitive state, locks protected routes, preserves local history until explicit deletion.
- **Account deletion:** confirmation dialog with consequences listed; deletes that user’s local history; cloud account deletion path explicitly documented (see `AUTH_ARCHITECTURE.md`).
- **Honest AI:** AI Coach labels itself as local, rules-based (“Insights from your local sessions”) — no simulated connected LLM unless a real model is configured; no fake “AI is thinking” states.

---

## 9. Success signals (privacy-respecting, no default telemetry)

Because FocusMind is privacy-first and ships no analytics by default:
- **Local product signals** (optional, shown to user in Settings): onboarding completed, first session started, camera permission granted vs limited mode, weekly active days (stored locally only).
- **UX quality gates before release:** completion of sign-up → verify → onboarding → first session path in Playwright; zero console errors; no horizontal overflow at 5 viewports; WCAG AA contrast audit; keyboard-only walkthrough; zero webcam/media network requests verified with Playwright request interception.
- If product analytics are ever added, they must be opt-in, documented, and never include media or session content.

---

## 10. Page-level UX intent (summary)

| Page | Primary intent | Primary action | Key states |
| --- | --- | --- | --- |
| `/` Welcome | Communicate promise + trust in 5 seconds | Start focusing | Default, mobile nav, theme |
| `/features` | Show capability depth without hype | Start focusing | Default |
| `/how-it-works` | Explain privacy engine + 3 steps | Start focusing | Default |
| `/privacy` | Make data flows transparent | Read/understand; back to start | Default |
| `/auth/sign-up` | Create account with minimal friction | Create account | Idle, validating, submitting, success/verify-email, error |
| `/auth/sign-in` | Return quickly | Sign in | Idle, submitting, invalid credentials, unverified, network error |
| `/auth/forgot-password` | Request reset safely | Send recovery link | Idle, submitting, confirmation (same for any email), error |
| `/auth/reset-password` | Set new password | Update password | Valid, weak/mismatch errors, expired/invalid link, success |
| `/auth/callback` | Complete verification/recovery redirect | — | Processing, error + retry |
| `/onboarding` | Reach first confident session | Continue / Allow camera | 8 steps + limited mode |
| `/dashboard` | Today’s picture at a glance | Start focus session | Loading, empty, populated, camera-session-active, error |
| `/focus` | Run a calm, trustworthy focus session | Start / Pause / End | Setup, requesting, focused, possible distraction, attention needed, paused, camera unavailable, summary |
| `/analytics` | Understand patterns over time | Change period/filter | Loading, empty, partial/insufficient data, populated, error |
| `/coach` | Turn data into next action | Ask/explore insights | Loading, empty/no data, insights available, unknown question response |
| `/settings` | Control account, look, privacy, alerts, preferences | Save/apply per section | All sections incl. signed-in, theme, camera, deletions |

Detailed specifications and wireframes: `PAGE_SPECIFICATIONS.md` + `docs/redesign/wireframes/`.

---

## 11. UX risks and mitigations

| Risk | Mitigation |
| --- | --- |
| User fears webcam surveillance | Explain before asking; request only on explicit click; process locally; visible privacy HUD; limited mode; privacy page plain-language |
| Auth friction / email deliverability | Clear “check your email” screens, resend with cooldown, spam hint, safe redirects, autocomplete and password managers supported |
| “Yet another dashboard” feeling | Dashboard centred on today’s story: greeting, today’s focus time, explainable score, one coach recommendation, one CTA — not a wall of metrics |
| Dense advanced settings overwhelm | Group into collapsible “Advanced” sections; plain-language names; defaults first; technical rule editor moved behind disclosure |
| Mixed language / copy inconsistency | Decide D-01 before implementation; single dictionary/store; copy review included in each phase |
| Theme partial application | Tokens only; no raw colours in new components; visual regression at both themes; charts styled via tokens |
| Local data leakage across accounts | Namespaced persistence keyed by user id; automated isolation tests; logout cleanup; explicit account-switch messaging |

---

## 12. Decisions requested at the stop gate

1. Approve the vision, principles, personas and journeys.
2. **D-01 Language:** choose English-first, French-first or bilingual launch strategy (recommendation: English-first for the new public/auth/onboarding experience and redesigned app, with the French dictionary kept as the second locale; see `IMPLEMENTATION_PLAN.md` §2).
3. Approve the route map and redirects (`/session` → `/focus`, `/history` → history within `/analytics` or a sub-view kept at `/analytics#history`), including legacy bookmark handling.
4. Approve limited mode semantics (focus sessions without camera show no score/events and a clear “camera unavailable” state).
5. Approve the proposed brand voice and the removal of internal artefacts (Phase badges, DemoBadge) from production surfaces.
6. Approve the design direction and component library scope in `DESIGN_SYSTEM.md` and `PAGE_SPECIFICATIONS.md`, then authorise Phase 4 implementation.

After approval, implementation proceeds Phase 4 → Phase 9 as described in `IMPLEMENTATION_PLAN.md`.
