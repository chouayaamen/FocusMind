# Cross-Reference UX Comparison

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Inputs | `research/references/{opal,freedom,centered,linear}/REPORT.md` + `observations-summary.json` + screenshots |
| Method | Same Playwright capture protocol at 1440×900, 1280×800, 1024×768, 768×1024, 390×844; REA passive inspection at 1440×900 |
| Caveats | Snapshots change over time; Centered redirects to Sukha; all metrics quoted from the reference sites are their own claims and are not verified |

---

## 1. At-a-glance matrix

| Dimension | **Opal** (`opalapp.com`) | **Freedom** (`freedom.to`) | **Centered → Sukha** (`centered.app` → `thesukha.co`) | **Linear** (`linear.app`) |
| --- | --- | --- | --- | --- |
| Category | Screen-time / focus app (mobile + Mac) | App/website/internet blocker | Flow-state focus app + blocker | Product development platform |
| Dominant impression | Cinematic, premium, nocturnal, wellness-tech | Warm, organic, friendly, proof-heavy | Personal, confessional, story-first | Precise, restrained, engineered, dark-first |
| Hero archetype | Full-bleed autoplay video, centered huge display headline (83.7 px) + 3 store badges + ratings/awards | Split hero: overlapping phone mockups left, serif headline (80 px) + pill CTA right on deep green | Full-viewport split-screen founder video/photo with confession overlay card + two choice buttons | Left-aligned 44 px headline + 2 pill CTAs + large realistic product preview in rounded dark frame |
| Tagline / H1 | “Attention on autopilot.” | “Block distractions, unblock your life” | “A CONFESSION…” (founder story; hidden meta H1) | “Where your teams plan, build, and review software” |
| Palette | Near-black `#040404`, white, translucent white glass, bright white pills; minimal hue | Deep green `#1f4a30`, cream `#fbfff0`, concentration green `#386c4d`, lime `#dbff80`, warm accents | Warm dark brown/black `#14110a`, white, cream `#f3eee3`, **yellow `#f2c300`** | Near-black `#08090a`, elevated `#23252a`, translucent whites, grey text, white pills + indigo focus/product accents |
| Typography | System UI stack; H1 83.7 px/700; body 14 px | **Young Serif** display + **Gabarito** body; H1 80 px (37 px mobile) | **Roundo** + **Gill Sans**; display 20–44 px; body 16–17 px; H1 visually hidden | **Inter Variable** + Berkeley Mono; H1 44 px/590 (24 px mobile); body 16/24; sizes 12–16 px |
| Page length (1440) | ~16.8k px / 12 sections | ~14.3k px / 14 sections | ~15.6k px / 12 sections | ~8.8k px / 9 sections |
| Primary CTA | “Try for free” (white pill) → `/pricing` | “START FOR FREE” (cream pill) → `/sign-up` | Yellow pill “Start free trial” → `app.thesukha.co/landing?utm…` | White pill “Sign up” / “Get started” → `/signup` |
| Secondary CTA | Store badges + “Watch our launch video” | “DOWNLOAD FOR FREE”, feature links | “Login” text link; “Nah, distract me” gag link | “Contact sales” dark pill + “New Workbench →” |
| Nav (desktop) | Floating translucent pill (logo + 5 links + CTA) | Absolute header over hero: 3 links + LOGIN | Minimal: brand + Login + yellow CTA (no link menu) | White announcement bar + dark blur header: 6 links + Log in + Sign up pill |
| Nav (mobile) | “menu” trigger, expands links (Escape closes) | Hamburger 48 px + **fixed bottom CTA bar** (74 px) | No hamburger; brand + CTA only | Full-screen grouped menu with large links; 64 px hamburger; Escape did not close in probe |
| Forms on landing | 0 | 0 | 0 | 0 (2 non-form inputs) |
| Social proof | Ratings (4.8, 200K+), Apple Design Award, press, embedded testimonial tweets | Press logos, 5-star review wall, big stats (4M+, 2.5×, 85%, 80%), research citations | Review wall linking to X/Trustpilot/G2/Medium, founder credibility, FAQ objections | Customer logos + named quote cards (Coinbase, Sierra, Scale, Hello Patient) |
| Narrative strategy | Need → product mechanism (Score/Rules/Gems) → outcome → proof → community → CTA | Need → results → how it works → features → FAQ → CTA | Founder confession → failed apps/research → self-experiment → product → reviews → trial | Product capability chapters (foundation, AI, review, automation, platform) → proof quotes → CTA |
| Privacy prominence | Not in hero; category-level | Privacy Policy in footer; not a hero theme | Trust/review-driven; privacy page in footer | Security page linked in footer; enterprise compliance |
| Interaction signals observed | Nav link opacity 0.5→1 on hover; CTA no computed change; default focus outline | Hover border tint `rgba(255,255,255,0.1)`; default focus outline; DIV menu without outline | Login underline on hover; yellow CTA lift −1 px + yellow glow + underline; default focus outline | Nav pills grey→white + `rgba(255,255,255,.08)` bg on hover; **skip link** + custom focus rings; strong keyboard baseline |
| Responsive issues observed | None (`scrollWidth == innerWidth` all 5 viewports) | **768 px horizontal overflow** (881 vs 768) | None | None (but Escape doesn’t close menu; 32 px header pills below 44 px touch target) |
| Accessibility strengths | One H1, labelled controls, 0 unnamed controls | 0 missing image alts, logical headings | 0 unnamed controls, 20 px+ body, high contrast yellow | Landmarks, skip link, custom focus rings, Inter sizes, semantic structure; 2 icon links heuristic-unnamed |
| Accessibility gaps observed | H1→H3 jump, no skip link, 1 aria-hidden focusable, promo survey overlay | Missing header/main/footer landmarks, no skip link, DIV menu focus, Escape fails | Hidden H1, no header/main landmarks, 330 focusables, no mobile nav | First section has product-preview H3 before an H2; some unnamed icon links (heuristic); Escape fails on mobile menu |

---

## 2. What each reference is best at — and what to take

| Reference | Best-in-class element | Adopt as principle for FocusMind | Do **not** copy |
| --- | --- | --- | --- |
| Opal | **Emotional hero + product-as-story**: a single cinematic promise and metrics woven into a polished narrative | Hero with one bold promise + honest product preview; feature chapters that show the actual workspace; single dominant “Start focusing” CTA | Background video/imagery, rating/award claims, promo discount survey modal, App Store badge clutter |
| Freedom | **Clarity & warmth**: 3-step explanation, human palette, obvious CTA, persistent mobile conversion bar | Warm plain-language copy; landing “How it works in 3 steps”; sticky mobile CTA (non-obstructive); chaptered coloured bands | Press logo walls, unverifiable stats, green brand palette, third-party ad/analytics tags, overlapping documentation widgets |
| Centered → Sukha | **Authentic founder voice + objection handling**: answer real visitor doubts, use one accent colour, keep CTAs obvious | Human explanation of *why* FocusMind is privacy-first; FAQ written in the visitor's voice; single cyan/violet accent; low-pressure tone | Long confessional essay, playful links to distraction sites, hidden H1, no mobile menu |
| Linear | **Craft & system**: tokens, compact pill nav, grouped mobile sheet, realistic product preview, skip link/focus rings, restrained palette, dense-but-calm surfaces | Tokenised design system for both themes; Inter + mono; sidebar/rail/drawer; grouped mobile navigation; visible focus rings; realistic app preview; keyboard-first | Monochrome-only brand, announcement bar, compliance badges, customer names, copy, product UI screenshots |

---

## 3. Category conventions vs. FocusMind differentiation

| Convention observed | Who uses it | FocusMind decision |
| --- | --- | --- |
| Big benefit headline + single CTA | All four | **Adopt** with “Understand your focus. Improve your flow.” and primary “Start focusing”; secondary “Explore how it works” |
| Device/app mockups or product screenshot in hero | All four | **Adopt**: original FocusMind workspace preview built with FocusMind tokens (timer, score ring, session timeline) — illustrative, clearly labelled, no fake user counts |
| Long-form landing (9–14 sections, 8.8k–16.8k px) | All four | **Adapt**: 9 clear chapters on `/` (hero, problem/solution, features, how it works, privacy, trust, FAQ, final CTA, footer); shorter than Opal/Freedom, closer to Linear's pacing |
| Social proof (ratings, logos, testimonials, counters) | All four | **Reject fabricated proof**: no testimonials/ratings/user counts exist yet; use product truths (“Local by design”, “No webcam uploads”, “Explainable score”) and honest “Built in the open” only if verifiable |
| Popups / promos / sticky upsells | Opal (promo survey), Freedom (bottom CTA) | **Reject promos** (violates calm principle); allow only a compact sticky mobile CTA bar that hides while scrolling down or on focus pages |
| Dark-only hero vs light default | Opal/Linear dark; Freedom cream; Sukha dark warm | **Adaptive**: support Light / Dark / System; landing hero adapts tokens, with dark as a desirable first-impression theme when system prefers dark |
| Minimal top nav | Freedom (3 links), Sukha (login+CTA), Linear (6 links) | **Adopt concise public nav**: Features, How it works, Privacy + Sign in + Start focusing; no bloated nav |
| Hamburger drawer / full-screen menu | Opal/Freedom/Linear | **Adopt Linear-style grouped mobile sheet** with Escape/backdrop close, focus trap, ≥44 px rows, aria-expanded |
| FAQ accordion | Freedom, Sukha (pricing), Linear (pricing) | **Adopt** on landing (4–6 questions about privacy, camera, score, data) + `/privacy` + `/how-it-works` |
| Pricing page | Opal, Sukha, Linear | **Defer**: single-user personal accounts; no pricing requested in brief; do not invent plans. Footer/terms may come later. |
| Cookie banners | Not observed on any (0 dismissals) | **Not needed** if no analytics/tracking cookies are used; auth cookies are Supabase client session (localStorage) — add a small cookie/storage notice only if legally required, never a dark-pattern banner |
| Dark/light toggle | Not visible in captured public headers | **Differentiate**: offer theme toggle in public header, auth, and app; persisted per account and system-aware |
| Cloud auth + local data | None of the references do local-first inference | **FocusMind's unique wedge:** “Cloud identity. Local intelligence.” — no webcam uploads, per-user local history, honest local coach |

---

## 4. Reference-informed risks

1. **Over-indexing on spectacle:** Opal/Freedom/Sukha pages are extremely long and media-heavy (12–17k px; 4 videos; 129–1,005 images). FocusMind's public site should stay fast, lightweight, accessible and privacy-respecting — target concise sections with CSS/SVG visuals and a lightweight interactive preview, no autoplay video by default.
2. **Copying proof patterns without proof:** all four use ratings/press/logos/review walls. FocusMind has none; anything that looks like proof must be factual product capability.
3. **Copying dark-only palettes or serif quirks:** FocusMind's approved tokens (light `#F7F8FC` / `#FFFFFF` / `#6D5CE8` / `#16A6B2`; dark `#111827` / `#17152B` / `#8B78FF` / `#54D6DF`) are distinct; keep original identity.
4. **Accessibility regressions seen in the wild:** missing landmarks, missing skip links, missing focus outlines on menu triggers, Escape not closing mobile sheets, hidden H1s, tablet overflow. FocusMind's QA must explicitly test all of these.
5. **Auth/onboarding public-page limit:** none of the references exposed their post-login onboarding publicly; only entry links were observable. FocusMind's onboarding design therefore comes from the brief and existing app capabilities, not from reference imitation.

---

## 5. Synthesis for FocusMind

- **Story from Opal** (aspirational calm, product in the hero) **+ clarity from Freedom** (warm 3-step explanation, obvious CTAs, objection FAQ) **+ authenticity from Sukha** (honest voice about why the product exists) **+ craft from Linear** (tokens, typography, keyboard/focus excellence, grouped mobile menu, restrained surfaces) → **“Premium Intelligent Focus Environment”** in FocusMind's violet/cyan identity.
- **Trust wedge:** the only reference category addressing *privacy-first local AI* is absent; FocusMind should make “Cloud identity. Local intelligence.” the central differentiator across landing, onboarding, focus HUD, settings and privacy page.
- **Restraint is the premium signal:** fewer, well-paced sections; one accent; honest content; precise states; accessible interactions.
