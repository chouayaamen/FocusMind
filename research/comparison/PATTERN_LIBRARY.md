# Pattern Library — FocusMind Redesign

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Sources | Observed public interfaces: Opal, Freedom, Sukha (Centered redirect target), Linear — see `research/references/*/REPORT.md` |
| Purpose | Catalogue reusable **principles and interaction patterns** (not visual copies) to guide FocusMind's design system and pages |
| Status | Reference input for `docs/redesign/DESIGN_SYSTEM.md` and `PAGE_SPECIFICATIONS.md` |

Each entry: **Pattern · Observed in · Why it works · FocusMind adaptation (original) · Guardrails.**

---

## A. Navigation & wayfinding

### PAT-NAV-01 — Compact pill navigation over a dark surface
- **Observed:** Linear (32 px pill links, 13 px, hover fill `rgba(255,255,255,0.08)` + text `rgb(247,248,248)`); Opal (floating translucent pill bar); Freedom (pill hover border tint).
- **Why:** Small hit targets paired with generous invisible padding keep the header quiet while links remain precise; pill hover states give clear feedback without colour noise.
- **FocusMind adaptation:** Public header 64–72 px, links in 36 px-high pill hit targets (`rounded-lg`, not full pill), 8 px gaps, hover raises surface token (`--surface-hover`) + text primary; active route underlined/pill; primary CTA button distinct. In-app nav rows use `rounded-lg` with `aria-current="page"` accent bar.
- **Guardrails:** 44 px touch targets on mobile; underline/focus-visible outline always visible for keyboard.

### PAT-NAV-02 — Grouped full-screen mobile menu
- **Observed:** Linear mobile menu at 390 px: dark sheet, category labels (Build, Review, Plan, Other, Company) in muted small caps, large white link rows; close button and auth CTAs in top row.
- **Why:** Large, thumb-friendly rows with grouping scale to many links without cramped dropdowns.
- **FocusMind adaptation:** Mobile drawer/sheet with sections “Product” (Dashboard, Focus, Analytics, AI Coach), “Account” (Settings, Profile), and actions (theme switch, Sign out); for public site: “Explore” (Features, How it works, Privacy) + auth CTAs. Focus trap, Escape closes, backdrop closes, returns focus to trigger.
- **Guardrails:** Escape must close (reference failed in probe); body scroll locked; `role="dialog" aria-modal="true"`.

### PAT-NAV-03 — Sticky conversion CTA on mobile
- **Observed:** Freedom: fixed bottom bar 74 px with “START FOR FREE” pill at 390 and 768 px.
- **Why:** Keeps primary action reachable during long mobile scrolls.
- **FocusMind adaptation:** Public pages: compact bottom-safe CTA bar that appears after scrolling past hero, hides while scrolling down / when mobile menu open; app pages: no persistent CTA bar except live-session pill on `/dashboard`, `/analytics`, `/coach` linking back to `/focus`.
- **Guardrails:** Must not cover content (safe-area inset + extra main padding); dismissible; not on `/auth/*` or `/onboarding` (where primary buttons live in the footer bar).

### PAT-NAV-04 — App-like floating header with announcement bar
- **Observed:** Linear: white 40 px announcement strip + transparent dark rounded container with `backdrop-filter: blur(20px)`, 1 px hairline bottom border, 73 px height.
- **Why:** Separates marketing message from navigation; blur + hairline gives depth without heavy shadow.
- **FocusMind adaptation:** Public header: translucent surface (`--surface-glass`) with blur on scroll + hairline border. Announcement bar **only when there is genuine news** (opt-in), never permanent marketing noise; auth/onboarding headers minimal.
- **Guardrails:** Contrast of translucent header over hero must remain AA; test both themes.

### PAT-NAV-05 — Contextual app shell (sidebar → rail → drawer)
- **Derived from:** Linear product preview UI (sidebar with Home/Issues/Documents/Pulse, workspace groups; 32 px icon buttons with 8 px radius) and brief's adaptive workspace goals.
- **Why:** Familiar productivity-workspace hierarchy reduces learning cost; collapsing to rail then drawer preserves screen space at tablet/mobile.
- **FocusMind adaptation:** Desktop sidebar 256 px with sections “Workspace” (Dashboard, Focus, Analytics, AI Coach) + bottom block (live focus pill, local-privacy chip, account menu); tablet 768–1023: 72 px icon rail with tooltips; mobile: top bar + drawer. Account menu contains theme switch + Sign out.
- **Guardrails:** Keyboard navigation, `aria-current`, focus states; no feature hidden behind hover only.

### PAT-NAV-06 — Full-screen “skip to content” link
- **Observed:** Linear: first Tab focuses “Skip to content →” (indigo `rgb(94,106,210)` pill, white text); custom focus rings across nav.
- **Why:** Fast keyboard escape from long headers/sidebars; sets accessible tone.
- **FocusMind adaptation:** Implement skip link in every layout (public, auth, onboarding, app); visible-on-focus pill using `--accent` background + contrast text; `<main id="main-content" tabIndex={-1}>`.
- **Guardrails:** Must be first focusable element; verify in QA Tab-order test.

---

## B. Storytelling & marketing sections

### PAT-MKT-01 — Cinematic one-line hero with single dominant CTA
- **Observed:** Opal (“Attention on autopilot.” 83.7 px, pill CTA, store badges); Freedom (serif headline + pill CTA); Linear (44 px left-aligned + Get started/Contact sales).
- **Why:** One promise + one action maximizes comprehension and conversion focus.
- **FocusMind adaptation:** Hero: eyebrow chip “Private by design · Local AI”, H1 “Understand your focus. Improve your flow.”, description from brief, primary “Start focusing” (+ secondary “Explore how it works”), trust line with 3 micro-facts (Local processing / No webcam uploads / Explainable focus). Right/below: original product preview built with app tokens. Left-aligned on desktop, centered on mobile.
- **Guardrails:** No autoplay video; no fake metrics/testimonials; H1 ~56–64 px desktop, ~36–40 px mobile; keep LCP fast (no heavy images).

### PAT-MKT-02 — Realistic product preview in rounded frame
- **Observed:** Linear (hero embeds realistic dark app mockup with tabs, sidebar, cards); Opal (phone mockups in narrative); Freedom (phone screenshots inside feature rows).
- **Why:** Lets visitors “see” the product immediately; builds credibility for a software product.
- **FocusMind adaptation:** Build the preview from real design-system components/markup (non-interactive, `aria-hidden` illustration with accessible summary caption) showing a Focus session (timer 24:38, calm “Focused” state, local-processing chip, mini score panel). Label section/caption “Product preview”.
- **Guardrails:** No real user data; no invented numerical claims presented as facts — numbers inside preview are clearly illustrative UI states; reduced motion off.

### PAT-MKT-03 — 3-step “How it works” ladder
- **Observed:** Freedom (“Reclaim your time in 3 easy steps”: Select devices → Choose what to block → Set it and you're free) with numbered headings/illustrations/CTA.
- **Why:** Compresses a complex product into a low-anxiety mental model.
- **FocusMind adaptation:** “Create your account → Set up your private focus space (camera explained, nothing uploaded) → Start a session and review your insights”. Numbered cards with icons (Lucide), one-line descriptions, link to `/how-it-works`.
- **Guardrails:** Do not imply camera is required for the product (mention limited mode).

### PAT-MKT-04 — Problem empathy block before features
- **Observed:** Opal (“5 to 6 hours…” phone-time problem), Freedom (“Whether that's work, hobbies, or a moment of calm”), Sukha (wasted afternoon confession).
- **Why:** Positions features as answers to a felt problem; increases relevance.
- **FocusMind adaptation:** “Your attention is your most valuable asset” — short 2-column problem/solution: drifting during study/work vs. FocusMind’s calm, private awareness; one honest stat-free narrative (avoid unverified statistics). Could show “Sound familiar?” checklist (3 items) with soft card styling.
- **Guardrails:** No scare tactics, no fabricated statistics, no medical framing.

### PAT-MKT-05 — Feature chapter blocks with alternating media + copy
- **Observed:** Freedom feature rows on deep green; Linear chapters with H2 + product cards; Opal feature blocks.
- **Why:** Supports scannable depth; each chapter has a clear heading.
- **FocusMind adaptation:** 6 feature cards in a bento-style grid (Focus sessions, Explainable score, Local-first privacy, Analytics, AI Coach, Adaptive themes) each with icon, H3, 2 lines, link to `/features`; alternating surface tokens (surface, surface-raised) rather than new colours.
- **Guardrails:** No overly long paragraphs; keep each card ≤ 24 words body.

### PAT-MKT-06 — Objection-handling FAQ accordion
- **Observed:** Freedom (FAQ accordion on white card list), Sukha (long FAQ with human objections), Linear (pricing FAQ).
- **Why:** Removes purchase/sign-up friction; also helps SEO with natural questions.
- **FocusMind adaptation:** Landing FAQ (5–6 questions): “Is my camera data uploaded?” “Do I need a camera to use FocusMind?” “What does the Focus Score measure?” “Where is my data stored?” “Can I use FocusMind on a shared computer?” “What happens if I sign out?” Accessible `<button aria-expanded>` + region; one item open by default; smooth but reduced-motion-safe.
- **Guardrails:** Honest answers reflecting actual architecture; no claims beyond implementation.

### PAT-MKT-07 — Chapter colour bands
- **Observed:** Freedom (deep green → cream → lime → light grey → deep green → white); Sukha (dark warm chapters); Opal (black with luminous imagery).
- **Why:** Chapters give the eye rest and mark narrative progress.
- **FocusMind adaptation:** Alternate `--bg` / `--bg-subtle` / `--surface` sections in both themes; use one hero ambient gradient (violet→cyan at low opacity, controlled) and soft section dividers. No rainbow chapters.
- **Guardrails:** Contrast maintained in light/dark; gradient subtle and non-essential.

### PAT-MKT-08 — Customer/quote cards (only with real proof)
- **Observed:** Linear (white/lime quote cards with named customers), Opal (testimonial wall/social embeds), Freedom (review wall), Sukha (review cards linking to sources).
- **Why:** Third-party validation; visual rhythm break.
- **FocusMind adaptation:** No customer proof exists yet. Use **principle cards** (“Built local-first”, “No webcam uploads”, “Explainable by design”, “Not a medical device”) in the same visual rhythm; if real testimonials are collected later, add them with name/role and consent.
- **Guardrails:** Never fabricate names, ratings, logos or results.

### PAT-MKT-09 — Final CTA banner
- **Observed:** All four (Opal “Improve your focus, find your flow.”; Freedom “Make your next hour count.”; Sukha closing founder note + yellow CTA; Linear “Built for the future. Available today.”).
- **Why:** Repeated conversion point after narrative resolution.
- **FocusMind adaptation:** Centered/contained CTA card on subtle gradient surface: “Understand your focus. Improve your flow.” + “Start focusing” primary + “Sign in” ghost for returning users.
- **Guardrails:** No urgency countdown, no fake scarcity.

### PAT-MKT-10 — Mega-footer with grouped links
- **Observed:** Linear (5 columns + social), Freedom (4+ columns + giant wordmark), Sukha (persona/compare/company columns).
- **Why:** Organises secondary pages and legal links; reinforces brand.
- **FocusMind adaptation:** 3–4 concise columns: Product (Features, How it works), Account (Sign in, Create account), Legal/Trust (Privacy, Terms), plus a small disclaimer line (“FocusMind AI provides behavioural focus estimates and is not a medical device.”) and theme toggle icon. No broken/social placeholders.
- **Guardrails:** Only link pages that exist.

### PAT-MKT-11 — Founding-story authenticity block
- **Observed:** Sukha (founder confession + photos + “why” narrative).
- **Why:** Humanises a software product; differentiates from generic competitors.
- **FocusMind adaptation:** Optional compact “Why FocusMind exists” section on `/how-it-works`: 2–3 sentence honest mission tied to privacy and calm productivity (no invented biography); no long personal essay unless the owner provides real copy.

---

## C. Data, dashboard & product patterns

### PAT-PROD-01 — Explainable score with evidence
- **Observed in references:** Opal Score® and Freedom stat counters present a headline number; Linear shows structured context around its data.
- **FocusMind adaptation:** Reuse Focus Score v1, but present it transparently: score ring/number + “Behavioural estimate” badge + component bars (visible phone exposure, prolonged eye closure, coverage) + “How this was calculated” link/accordion + disclaimers. Insufficient data → “Not enough data yet” state (not 0).
- **Guardrails:** No scientific/medical claims; existing wording guardrails preserved.

### PAT-PROD-02 — Stat card row with mono numerals
- **Observed:** Freedom/Lin/Opal use stat rows/counters with large numbers; FocusMind existing dashboard has 4 StatCards.
- **Why:** Scannable summary.
- **FocusMind adaptation:** 4 KPI cards: Today’s focus time (JetBrains Mono), Focus score (ring/compact score), This week’s sessions, Distraction indicators (count with cautious label). Include small context hint line (not just raw number).
- **Guardrails:** Insufficient data states; no fake deltas.

### PAT-PROD-03 — Dark product UI preview cards inside landing
- **Observed:** Linear (product UI screenshots embedded in feature chapters).
- **FocusMind adaptation:** Feature sections on `/features` and `/` show stylised preview cards for Session HUD, Score breakdown, Weekly chart and Coach insight rendered from design tokens/markup (no screenshots that can go stale; optional real app screenshots captured in QA).
- **Guardrails:** Accessible text alternatives; no fabricated benchmark numbers.

### PAT-PROD-04 — Segmented pill tabs / filters
- **Observed:** Linear product preview (Overview/Activity/Signals/Issues pills); modern SaaS convention.
- **FocusMind adaptation:** Period selector (7 days / 30 days / 90 days or custom) and analytics tabs (Overview / History) as segmented pill control with `role="tablist"` or `radiogroup` semantics, keyboard arrow support.
- **Guardrails:** Active state communicated by more than colour (weight/bg/border).

### PAT-PROD-05 — Master-detail report panel
- **Derived from existing app:** session table + selected report.
- **FocusMind adaptation:** Analytics history table with row selection opening a report drawer/panel on desktop or inline expansion on mobile; URL hash `#history` deep-links.

---

## D. Feedback, states & trust

### PAT-STA-01 — Calm status language and colour semantics
- **Observed:** references use restrained palettes with a single accent; FocusMind v1 uses blue/emerald/amber/red.
- **FocusMind adaptation:** Semantic tokens: success (calm teal/green), warning (amber), danger (rose), info (violet/cyan). Focus session states: Focused (cyan/green), Possible distraction / Attention needed (amber, never red), Camera unavailable (neutral slate + warning icon). Always icon + text, never colour alone.
- **Guardrails:** Contrast AA; `prefers-reduced-motion` on pulsing indicators.

### PAT-STA-02 — Skeleton loading mirroring layout
- **Observed:** not visible publicly on references (post-login); existing FocusMind has `Skeleton` primitive.
- **FocusMind adaptation:** Route-level skeletons for Dashboard (stat cards, chart block, list), Analytics (chart + table), Coach (cards), Settings (section) using `--surface-skeleton` shimmer disabled under reduced motion; inline button spinners for auth forms.
- **Guardrails:** Avoid layout shift; announce loading via `aria-busy`/status text where appropriate.

### PAT-STA-03 — Empty states with one clear action
- **FocusMind adaptation:** Illustration/icon in accent-soft circle + title + explanation + primary CTA: “No focus sessions yet → Start your first session”, “Not enough data for a score yet → Complete a session with camera on”, “No insights yet → Complete a session”.
- **Guardrails:** Never pre-fill demo data on production pages; remove `DemoBadge`/demo tables from production surfaces (existing demo-data module can remain unused or be removed if dead code — decision in implementation).

### PAT-STA-04 — Error banner with retry
- **FocusMind adaptation:** Inline `Alert` with error variant, plain-language cause, action buttons (Retry / open settings / dismiss). Forms: field-level error text below input with icon, `aria-invalid`, `aria-describedby`; form-level banner for network/provider failures.
- **Guardrails:** Never show raw DOMException/provider stack; map via error catalog.

### PAT-STA-05 — Toast notifications
- **Observed:** FocusMind existing `AlertHost` (bottom-right reveal alerts) — production pattern to keep for session alerts.
- **FocusMind adaptation:** Expand into a typed toast system (`success`, `info`, `warning`, `error`) with dismiss, auto-timeout for non-critical, persistent for errors, `role="status"` polite / `role="alert"` assertive for critical; positioned bottom-right desktop and bottom-center above safe area mobile; avoids overlapping modals.
- **Guardrails:** Pause auto-dismiss on hover/focus; max 3 stacked.

### PAT-STA-06 — Safe destructive confirmation
- **Observed:** existing app delete-all confirmations.
- **FocusMind adaptation:** Destructive modal for delete-account/delete-all requiring explicit confirmation (checkbox or typing “DELETE” for delete-all local data; simple explicit confirm for sign-out during active session), danger button not purple, focus trapped, cancel default focus, clear list of consequences.
- **Guardrails:** Never auto-delete history on logout; separate “Sign out” from “Delete account”.

### PAT-STA-07 — Privacy chip in-context
- **Derived from audit/brief:** local processing must be continuously visible during camera use.
- **FocusMind adaptation:** `PrivacyChip` component: lock/shield icon + “Processed on this device” / “Camera off”; appears on preview corner, onboarding camera steps, landing privacy section, settings; amber shell banner when camera active outside `/focus`.
- **Guardrails:** Truthful status from camera service; changes announce via `role="status"`.

### PAT-STA-08 — Theme switcher (System / Light / Dark)
- **Not observed in captured reference headers** (a differentiation opportunity).
- **FocusMind adaptation:** Segmented 3-option control in Settings → Appearance + compact cycle item in account menu/public header; applies `data-theme` on `<html>`; respects `prefers-color-scheme` in System, persists per account with pre-auth localStorage mirror; charts/tokens update; no flash (inline boot script or early theme init).
- **Guardrails:** Accessible radio group semantics; test both themes on every page.

### PAT-STA-09 — Password visibility toggle & inline validation
- **FocusMind adaptation:** Input component with trailing icon button (`aria-label="Show password"`/`Hide password`, `aria-pressed`), error state icon + message, success check optional; caps-lock hint optional; preserve values on error; disable submit while loading.
- **Guardrails:** Never block paste (password managers); proper `autocomplete`.

### PAT-STA-10 — Honest AI labelling
- **Observed references:** none use conversational AI on public pages; Sukha markets an AI assistant as part of app.
- **FocusMind adaptation:** Coach page header badge “Local coach · Rules-based” with tooltip/info: “Insights are computed on this device from your sessions. No external AI model is connected.” If a real model is configured later, update label accordingly.
- **Guardrails:** Do not show fake typing indicators/“AI thinking” from a non-existent model.

---

## E. Anti-patterns observed (do not adopt)

| ID | Anti-pattern | Seen in | FocusMind rule |
| --- | --- | --- | --- |
| ANTI-01 | Promotional survey/discount modal interrupting first visit | Opal | No marketing popups/modals on public pages |
| ANTI-02 | Unverifiable proof: star ratings, awards, press walls, big outcome stats | Opal, Freedom | No fabricated proof; only verifiable product facts |
| ANTI-03 | Marketing claims on the landing while many third-party ad/analytics requests fire | Freedom | Public site tracker-free by default; only Supabase auth requests on auth actions |
| ANTI-04 | Missing landmarks (`header/main/footer`), no skip link | Freedom, Sukha | Every layout uses semantic landmarks + skip link |
| ANTI-05 | Icon/menu triggers as focusable `DIV`s without visible focus | Opal/Freedom mobile menus | Use `<button>` with focus-visible ring |
| ANTI-06 | Mobile menu that ignores Escape | Freedom/Linear probes | Drawer/menu closes on Escape, backdrop, route change; focus returns |
| ANTI-07 | Horizontal overflow at tablet (768 px) | Freedom (881 vs 768) | QA asserts `scrollWidth <= innerWidth` at all 5 viewports |
| ANTI-08 | Visually hidden H1 / heading jumps | Sukha, Opal | Visible H1; logical heading order |
| ANTI-09 | Overwhelming 15k–17k px landing length / heavy media | Opal/Freedom/Sukha | Concise ~6–8k px landing; SVG/CSS visuals; lazy below-fold images |
| ANTI-10 | Tiny mobile touch targets in header | Linear (~32 px pills) | ≥44×44 px touch targets on mobile |
| ANTI-11 | Demo/placeholder badges and internal phase labels in production UI | FocusMind v1 (`Phase 7`, `DemoBadge`) | Remove from production surfaces |
| ANTI-12 | Technical thresholds & long disclaimers as first thing users see | FocusMind v1 session/settings | Progressive disclosure: plain summary first, advanced rules under “Advanced” |

---

## F. Pattern → FocusMind component mapping

| Pattern IDs | Design-system components needed |
| --- | --- |
| PAT-NAV-01..06 | `PublicHeader`, `PublicFooter`, `AppSidebar`, `AppTopbar`, `MobileDrawer`, `AccountMenu`, `SkipLink`, `ThemeToggle`, `CommandMenu` (optional P1) |
| PAT-MKT-01..11 | `Hero`, `ProductPreview`, `SectionHeading`, `FeatureCard`, `StepCard`, `FaqAccordion`, `CTABand`, `PrincipleCard`, `TrustLine`, `Pricing/CTA placeholder` (no pricing) |
| PAT-PROD-01..05 | `StatCard`, `ScoreRing/ScoreBreakdown`, `ChartCard`, `TrendBadge`, `SessionTable`, `ReportPanel`, `SegmentedTabs`, `CoachInsightCard`, `GoalCard`, `EmptyState`, `Skeleton` |
| PAT-STA-01..10 | `Button`, `IconButton`, `Input`, `PasswordInput`, `Checkbox`, `Select`, `Switch`, `RadioCard`, `Card`, `Badge`, `Alert`, `ToastHost`, `Modal`, `ConfirmDialog`, `Dropdown`, `Tooltip`, `Tabs`, `PrivacyChip`, `ThemeToggle`, `Progress`, `Stepper` |

This mapping feeds `docs/redesign/DESIGN_SYSTEM.md` (tokens + recipes) and `docs/redesign/PAGE_SPECIFICATIONS.md` (where each pattern appears).
