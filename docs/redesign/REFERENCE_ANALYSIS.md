# FocusMind AI — Reference Analysis (Phase 1 Synthesis)

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Scope | Synthesis of reverse-engineering research on Opal, Freedom, Centered (→ Sukha) and Linear |
| Detailed reports | `research/references/opal/REPORT.md`, `freedom/REPORT.md`, `centered/REPORT.md`, `linear/REPORT.md` |
| Cross-reference analysis | `research/comparison/UX_COMPARISON.md`, `research/comparison/PATTERN_LIBRARY.md` |
| Evidence | `research/evidence/EVIDENCE_INDEX.md`, `research/evidence/rea/rea-inspections.json`, screenshots/JSON under `research/references/` |
| Tooling | REA passive page inspection (Chrome 147, 1440×900) + Playwright 1.59.1 (5 viewports, screenshots, DOM/design extraction, interaction probes, secondary public pages) |

---

## 1. What was inspected (and what was not)

| Reference | URL(s) inspected | Public pages captured | Notes / limitations |
| --- | --- | --- | --- |
| **Opal** | `https://opalapp.com/` | Home, `/pricing`, `/features`, 2 blog articles | `/mac/download` starts a file download (not captured). A “mystery discount” survey modal appeared on load (recorded). Headless console: one 401 resource error; inactive demo videos aborted. |
| **Freedom** | `https://freedom.to/` | Home, `/features`, `/downloads`, `/about`, `/blog`, `/privacy` | Aborted Google collect/remarketing requests observed. **Horizontal overflow at 768 px** (881 vs 768). Fixed bottom CTA on mobile/tablet. |
| **Centered** | `https://www.centered.app/` → **308** `https://www.thesukha.co/` | Home (Sukha), `/pricing`, `/ourstory`, `/blog`, `/privacy`, `/terms` | Centered now redirects to Sukha; observations describe the live successor. No mobile hamburger (brand + CTA only). |
| **Linear** | `https://linear.app/` | Home, `/pricing`, `/download`, `/about`, `/integrations`, `/security` | Clean capture (0 console errors/failed requests). Skip link + custom focus rings observed. Escape did not close the mobile menu in the automated probe. |

All captures were **public only**: no sign-in, no account creation, no form submission, no bypass of authentication. Onboarding behind login was therefore **not observable**; FocusMind onboarding design comes from the brief and the existing app’s capabilities. Every number/testimonial on reference sites is recorded as *their displayed claim*, not verified; FocusMind must not reuse them. No proprietary code, assets, copy or branding were copied.

Full evidence: 22–24 screenshots per reference (5 viewports × viewport/full, interaction states, mobile menu where present, secondary pages), per-viewport `observations-*.json`, accessibility snapshot at 1440, and `observations-summary.json`.

---

## 2. Key findings from each reference

### 2.1 Opal — cinematic aspiration + product-as-story
- **Hero:** full-viewport muted autoplay background video, floating translucent pill nav, centered display H1 “Attention on autopilot.” at **83.7 px/700** (56 px tablet, 57.7 px mobile), store badges, ratings/awards, launch-video affordance.
- **Narrative:** ~16.8k px landing / 12 sections: need (“5 to 6 hours on your phone”), Opal Score®, Rules, Gems/milestones, platforms, time-saved counter, testimonial wall, press, community, final CTA.
- **System:** near-black `#040404` canvas, white + translucent-white surfaces, very large radii (32–50 px cards, pill CTAs), system font stack, 49 CSS custom properties (including Untyped UI variables), 3 `<video>` elements.
- **Weak spots / cautions:** promo “mystery discount” survey modal interrupts the first visit; no skip link; heading order starts H1→H3; ratings/press are unverified marketing; one focusable element inside `aria-hidden`.
- **FocusMind takeaway:** use Opal’s **confidence and narrative pacing** (one promise, product shown in the story, single dominant CTA) — without its popups, unverifiable proof, or heavy media.

### 2.2 Freedom — warm clarity + objection-handling structure
- **Hero:** split layout on deep green `#1f4a30`, three device mockups showing blocked apps, **Young Serif 80 px** display headline (56 px at 768, 37 px at 390), cream pill CTA “START FOR FREE →”; “As seen in” press strip directly below.
- **Narrative:** ~14.3k px landing / 14 sections: hero → press → empathy → review wall → results counters → use-case video band → research/benefit grid → device sync → platforms (lime `#dbff80`) → 3-step “Reclaim your time” → deep-green feature rows → FAQ → final CTA → footer.
- **System:** semantic brand tokens (16 CSS vars: focus-mist `#fbfff0`, deep-work `#1f4a30`, concentration `#386c4d`, lime `#dbff80`, accent oranges/blues), Gabarito + Young Serif, radii 10/16/100 px, **no shadows**, 4 autoplay videos, 129 images (all have alt, 50 empty/decorative).
- **Weak spots / cautions:** **tablet horizontal overflow at 768 px**; no `<header>/<main>/<footer>` landmarks; no skip link; focusable DIV menu trigger without outline; Escape fails to close mobile menu; Google analytics/remarketing requests observed; proof-heavy unverifiable stats; privacy is footer-level only.
- **FocusMind takeaway:** **warmth, 3-step explanation, chaptered colour bands, persistent mobile CTA, FAQ objection handling** — and a reminder that privacy should be visible (not footer-only) as a FocusMind differentiator.

### 2.3 Centered → Sukha — authentic founder story + objection-led conversion
- **Redirect:** `www.centered.app` → HTTP 308 → `www.thesukha.co`.
- **Hero:** split-screen founder photo with dark glass card: yellow eyebrow “A CONFESSION”, first-person founder paragraph, attribution “Steven P. / Founder, Sukha”, two choice buttons (“I've already heard about your focus app. Lemme try it!” → app login/trial; “Nah, distract me” → tiktok.com).
- **Narrative:** ~15.6k px / 12 sections: failed productivity apps & research → self-experimentation → 3 pillars (music, to-do list/timer, friendly voice) → product reveal → review wall (X/Trustpilot/G2/Medium) → feature comparison table → member quote → 3-day trial card → long FAQ in visitor’s voice → founder closing note + yellow CTA.
- **System:** warm dark-brown/black (`rgb(20,17,10)` / `rgb(22,19,13)`), cream `rgb(243,238,227)`, **yellow `rgb(242,195,0)`** accent; Roundo + Gill Sans; card radii ~20 px, circular icons, soft large shadows; 1,005 images (712 decorative); no `<video>` tags; 330 focusable links on landing.
- **Weak spots / cautions:** H1 is visually hidden at 16 px (visible hero is not a heading); no header/main landmarks; no skip link; no mobile menu (CTA only); long personal essay; no forms on public pages.
- **FocusMind takeaway:** **plain, human, trustworthy voice** and **answering objections in the visitor’s words**; a single warm accent on dark surfaces; a low-pressure invitation. Avoid the overly long confessional format and the missing mobile navigation.

### 2.4 Linear — system craft and interaction precision
- **Hero:** white 40 px announcement bar above a rounded dark frame; translucent blur header (73 px) with pill nav (13 px, 32 px targets), Log in, white Sign up pill; left-aligned **44 px / weight 590** H1 (24 px at 390), two pill CTAs (“Get started”, “Contact sales”), “New Workbench →”; realistic dark product workspace preview (sidebar, tabs, issue cards, agent panel).
- **Narrative:** ~8.8k px / 9 sections — shortest and airiest of the four: feature chapters with real product UI, customer quote cards (white/lime), platform links, final CTA, mega-footer.
- **System:** near-black `#08090a`, elevated `#23252a`, translucent white overlays, Inter Variable + Berkeley Mono, radii 9999 px pills / 6–8 px controls / 20 px product frames, subtle inset rings, **820 CSS custom properties**, 34 images + 336 inline SVGs, no video.
- **Strengths:** full semantic landmarks, **skip link**, visible **focus rings** on every tab stop, clean keyboard probe, no console/failed requests, no overflow at any viewport.
- **Weak spots / cautions:** mobile menu did not close with Escape in probe; header pills are ~32 px (below 44 px mobile target); an H3 from the product mock precedes the first page-section H2; 2 icon links flagged as unnamed by heuristic.
- **FocusMind takeaway:** **design tokens, typography discipline, restrained surfaces with sparse accent, grouped full-screen mobile menu, realistic product preview, keyboard/focus excellence** — translated into FocusMind’s violet/cyan adaptive light/dark system.

---

## 3. Cross-cutting insights

1. **Four references, four different emotional registers** — cinematic (Opal), warm/organic (Freedom), personal/confessional (Sukha), precise/engineered (Linear). Each is coherent because every element (palette, type, spacing, copy, proof, motion) supports one register. FocusMind’s register: **“Premium Intelligent Focus Environment”** — calm, intelligent, precise, trustworthy, quietly human.
2. **All four compress the product into one hero promise + one dominant CTA**; long-form pages then follow a familiar narrative ladder (empathy → mechanism/how it works → proof → objection handling → final CTA). FocusMind should follow this ladder with **honest proof** and **shorter length** (~6–8k px on desktop).
3. **Category convention = social proof everywhere** (ratings, press, counters, review walls, named customers). FocusMind has no testimonials/ratings yet: the credible alternative is **verifiable product truth**: local inference, zero webcam uploads, explainable score, per-account local history, honest local coach. No fabricated counters or logos.
4. **Privacy is under-expressed in the category.** None of the four makes privacy/local processing its hero message; Freedom hides privacy in the footer; Opal/Freedom run third-party analytics. **This is FocusMind’s differentiation:** “Cloud identity. Local intelligence.” must appear on the landing, in onboarding, in-session, and in settings.
5. **Color discipline wins:** each reference uses a narrow canvas palette plus one/two accents (white/yellow/lime/yellow). FocusMind’s approved palette already does this (light `#F7F8FC/#FFFFFF`, dark `#111827/#17152B`, primary violet `#6D5CE8/#8B78FF`, cyan `#16A6B2/#54D6DF`); use surfaces/spacing/typography for hierarchy, colour for meaning only.
6. **Motion and media are heavy on 3 of 4 sites** (autoplay videos, 1,000-image pages). FocusMind can feel more premium by being **lighter and faster**: SVG/CSS product preview, lazy images, font-display swap, reduced-motion support, no autoplay video.
7. **Accessibility quality is uneven even at the top of the category:** only Linear has a skip link + proper custom focus rings; two sites lack header/main landmarks; two mobile menus ignore Escape; one has tablet overflow; two have heading-order or hidden-H1 issues. FocusMind should treat these as baseline requirements — not differentiators — and verify each in QA.
8. **Keyboard/focus and token systems are what make “Linear-grade” UI credible:** tokenized colors/typography/spacing, visible focus, skip link, semantic landmarks, grouped mobile menu, ≥44 px mobile targets.
9. **Reference onboarding is not observable publicly** — FocusMind’s 8-step onboarding, camera explanation/permission/test, calibration, alert preferences and limited mode are designed from the brief + existing local capabilities; the design borrows only the *principles* of calm progress (step counter, plain explanations, explicit choices).
10. **Forms are largely absent from reference landing pages** (0 forms on all four home pages; auth happens on dedicated routes/subdomains). FocusMind’s auth screens must set their own high bar: clear labels, inline validation, loading/success/error states, password visibility, safe redirects, email-verification states.

---

## 4. Recommended design direction for FocusMind (handoff to Phases 2–3)

| Dimension | Recommendation | Reference basis |
| --- | --- | --- |
| **Visual identity** | Dark midnight `#111827` + deep-violet surface `#17152B` with violet `#8B78FF` and cyan `#54D6DF`; light `#F7F8FC` + white surfaces with violet `#6D5CE8` and cyan `#16A6B2`; Inter UI + JetBrains Mono metrics/timers; Lucide icons; 8–16 px radii; subtle shadows; controlled hero gradient only | Linear craft + Opal confidence + approved brief palette |
| **Public site** | Concise 9-section landing (~6–8k px) with left-aligned hero, original product preview (built with FocusMind tokens), problem/solution, 6-feature bento, 3-step how-it-works, privacy section (“Cloud identity. Local intelligence.”), honest FAQ, final CTA, grouped footer. Nav: Features, How it works, Privacy, Sign in, Start focusing. Theme toggle in header | Opal hero/story; Freedom 3-step + FAQ; Sukha honest voice; Linear restraint + navigation |
| **Auth experience** | Consistent centred card layout across sign-up/sign-in/forgot/reset/callback with calm gradient surface; password visibility; inline validation; loading/success/verify/error states; open-redirect-safe `next`; accessible focus and keyboard | Own design + brief |
| **Onboarding** | 8-step guided flow with progress, plain camera explanation, explicit permission click, live camera test/readiness check, alert prefs, limited mode path | Brief + existing camera/vision capabilities |
| **App shell** | Sidebar 256 px (desktop) → 72 px rail (tablet) → top bar + grouped drawer (mobile); workspace nav (Dashboard, Focus, Analytics, AI Coach, Settings); account menu (theme, settings, sign out); live focus pill; local-privacy chip | Linear sidebar/nav discipline |
| **Dashboard** | Greeting + Start focus CTA; today’s focus time, score ring/breakdown, sessions, distraction indicators; weekly chart; one coach recommendation; recent sessions; empty state | Brief + existing FocusMind analytics/coach |
| **Focus session** | Calm HUD: status chip (Focused / Possible distraction / Attention needed / Camera unavailable / Paused), mono central timer, 4:3 preview with local-only chip, Pause/End prominent, alert/quick controls, live evidence panel below; summary with explainable score | Brief + existing `SessionWorkspace` logic |
| **Analytics / Coach** | Segmented period filter, stat row, charts, events, history table + report (`#history`); coach cards + local assistant with “local, rules-based” badge + evidence links + honest refusals | Existing services + Linear density + Sukha honesty |
| **Settings** | Sectioned: Account & Profile, Appearance (Light/Dark/System), Camera & Privacy, Alerts, Focus Preferences (+Advanced thresholds disclosed), Security, Logout, Account deletion | Brief + existing settings rules/data card |
| **Motion** | 150–250 ms transitions; no perpetual loops except a subtle live indicator (reduced-motion safe); no popups/promos/autoplay video | Linear restraint; anti-pattern from Opal |

---

## 5. Reference-quality lessons to enforce in FocusMind QA

- No horizontal overflow at 1440×900, 1280×800, 1024×768, 768×1024, 390×844 (Freedom violated at 768).
- Visible H1 + logical heading order (avoid Opal H1→H3 jump and Sukha hidden H1).
- Semantic landmarks + skip link in every layout (missing on Freedom/Sukha; present on Linear).
- Real `<button>` controls with visible focus-visible rings (avoid DIV menu triggers without focus).
- Mobile menus/overlays close with Escape, backdrop, route change; focus trapped and restored (Freedom & Linear probes failed Escape).
- ≥44 px touch targets on mobile (Linear header pills ~32 px).
- Honest content: no fabricated ratings, awards, logos, testimonials, counters, or AI capability claims.
- Neither auto-play video nor tracking scripts on FocusMind’s public pages; fonts self-hosted; strict CSP preserved with only the Supabase auth allowlist.
