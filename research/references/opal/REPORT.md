# Reference Report — Opal (`https://opalapp.com/`)

| Field | Value |
| --- | --- |
| Captured | 2026-12-25 (UTC capture window ~20:16–20:3x) |
| Tooling | Playwright 1.59.1 / Chromium 147 headless; REA `inspect_web_page` passive capture |
| Entry URL | `https://opalapp.com/` (HTTP 200, no redirect) |
| Language / title | `lang="en"` — “Opal: Screen Time App and App Blocker” |
| Meta description | “Opal is a free screen time app for iPhone, Android and Mac. Block distracting apps on a schedule or time limit and get a focus score every day.” |
| Raw evidence | `observations-summary.json`, `observations-<viewport>.json`, `aria-1440x900.txt`, `screenshots/`, REA IDs in `research/evidence/rea/rea-inspections.json` |
| REA evidence | summary `ev_e1369305df5faeefab47d56f5fdcfa8a9983fb472f4bdbd534aca5ff4a97b2a4` / parent `ev_a0ca697d45b7a5ca70465db7db9e6bdedf94636701b3ae7f896fca95de718cc2` (3,035 DOM nodes, 2,414 accessibility nodes) |

> This report records what the public site showed at capture time. Ratings, awards, user counts and press logos on Opal are Opal's own claims and are **not** reused or verified as FocusMind facts. No proprietary code, assets or copy were copied.

---

## 1. Page inventory (public)

| Page | URL | Status | Purpose / what was observed |
| --- | --- | --- | --- |
| Home / landing | `https://opalapp.com/` | 200 | Long-form marketing narrative (12 sections, ~16.8k px at 1440) |
| Features | `https://opalapp.com/features` | 200 (canonical URL reported as home; same landing content) | Feature narrative mirrors landing (`Attention on autopilot.`, `Your day in one score`, …) |
| Pricing | `https://opalapp.com/pricing` | 200 | Free vs PRO plans, plan comparison (`Make focus easier.`, `Free, forever. PRO when you want more.`) |
| Mac download | linked `/mac/download` from CTA/badges | Navigation triggered a file download (`page.goto: Download is starting`) — **not captured further** | Download entry, no page inspected |
| Blog article | `/blog/how-to-block-instagram-on-iphone` | 200 | SEO how-to article with waitlist email form and subscribe footer |
| Blog article | `/blog/how-to-block-tiktok-on-an-iphone` | 200 | Same article template |
| Top navigation links | `/about` (Our Story), `/use-cases`, `/pricing`, `/for-schools`, `/help` (Support), logo → `/` | Listed from DOM | Public info pages linked from the pill navigation; not all captured as secondary pages |
| Auth / app entry | No visible login link in the captured header; primary CTA “Try for free” → `/pricing` | Observed | Login/account entry is not part of the public header (app-first mobile product); no auth page was inspected |

---

## 2. Above-the-fold and narrative flow (1440×900)

**Hero.** Full-viewport dark cinematic background video (`/media/home/cave-desktop.mp4`, autoplay, loop, muted) showing a cave opening; a floating, dark translucent **pill navigation** (brand “Opal” left, 5 text links centered, white pill CTA “Try for free” right). Centered huge display headline: **“Attention on autopilot.”** (~83.7 px, weight 700, line-height ~92 px, tight tracking −0.84 px) followed by a two-line centered supporting sentence (~17–19 px, white/80%), three store/badge buttons (App Store, Google Play, macOS), an “Apple Design Awards 2025 Social Impact” mark, a 4.8 / 200K+ ratings line, and a “Watch our new launch video” affordance. Hero height 900 px.

**Section flow** (top offset / height at 1440, from `sections` in `observations-1440x900.json`):

| # | Top | Height | Observed heading / role |
| --- | --- | --- | --- |
| 1 | 0 | 900 | Hero: “Attention on autopilot.” + background video + badges + ratings |
| 2 | 576 | 1350 | Launch video teaser / device-in-hand media block (“Watch our new launch video”) |
| 3 | 1926 | 2700 | Problem framing: “5 to 6 hours. That’s the average time you’ll spend on your phone today — often without realizing. It’s time to fight back.” followed by feature blocks: “Your day in one score”, “Set your Rules”, “Tap into focus” with phone mockups |
| 4 | 4626 | 1745 | Opal Score®: “Your day in one score” — score combines signals into a daily focus metric (Opal's claim) |
| 5 | 6371 | 1043 | “Unlock precious Milestones” — Focus Gems / collectible reward icons |
| 6 | 7414 | 1324 | “Available on iPhone, Mac and Android” — platform availability + device screenshots |
| 7 | 8737 | 3810 | Outcomes: “Average time saved thanks to Opal” with animated counter (observed “1h 23m” in extracted text), 94% / 93% / 90% stat blocks and video media |
| 8 | 12548 | 1161 | Social proof: “This app has changed my life” — testimonial wall (surfaced embedded tweets/posts) |
| 9 | 13708 | 870 | Press: “Opal in the press” — publication logos/text |
| 10 | 14578 | 1031 | Community/newsletter: “Stay in the Loop” with social/community tiles and an email/monthly badge |
| 11 | 15609 | 689 | Final CTA: “Improve your focus, find your flow.” + “Try Opal for free” pill button |
| 12 | 16298 | 524 | Footer: © 2026 Opal OS Corporation, multi-column links (Product, Free Trial, Pricing, Features, …) |

**Transient overlay observed.** On load/scroll a promotional survey modal appeared: “Want a mystery discount?” — “Answer one quick question to unlock up to 40% off Opal Pro.”, question “How often does your phone distract you?”, pill answer buttons (All the time / Often / Sometimes / Rarely), “Maybe later”, close (×) in the top-right, plus awards/ratings trust footer. Buttons: Close 44×44, answers 200×50, rgba(255,255,255,0.06) fill, radius 999 px, 15 px/600; “Maybe later” 14 px/500 at 50% white. It appeared inside the mobile viewport screenshot and the full-page screenshot; it is a timed/promotional overlay, not the page content. It is recorded here as an observation, not something FocusMind should copy (FocusMind will avoid interrupting promos).

---

## 3. UX observations

- **Positioning:** wellbeing/agency framing (“make technology work for you, not against you”), not feature-list-first. The problem (5–6 hours on phone) precedes the product mechanism (Rules, Score, Gems).
- **Emotional pacing:** near-black cinematic hero → narrative/product blocks with generous vertical spacing (sections 1,000–3,800 px tall) → social proof → final CTA. Each idea gets a full viewport or more.
- **Single dominant action:** “Try for free” (pill) repeated in nav and final CTA; store badges act as platform CTAs in hero.
- **Gamified progress cues:** Opal Score®, Focus Gems®, milestones — progress is presented as a personal score/rewards rather than raw statistics.
- **Trust signals:** awards, rating count, press logos, named testimonials (not evaluated by this study).
- **Navigation:** desktop nav lives inside a floating translucent pill over the hero; it collapses to a “menu” control at tablet/mobile (`768`, `390`); clicking it expands additional links (observed visible-link count 88 → 94; `aria-expanded` changed `false` → `true`) and Escape closes it.
- **Interaction feedback:** nav text links transition opacity 0.5 → 1 on hover (computed style change observed for “Use Cases”). The “Try for free” CTA showed **no computed style change** on hover in the headless capture (possible subtle/pseudo-element transition not captured; reported as not observed).
- **Focus:** keyboard Tab focuses links/buttons; computed outline is the browser default `auto 1px` (rgb(16,16,16)) with 1 px offset; the second Tab at 390 px landed on a `DIV` with no visible outline (possible custom menu trigger) — noted as an accessibility observation, not a verified failure.
- **Forms:** no forms on the landing page (0 inputs). Blog pages include an email waitlist form (placeholder “Enter your email”, unlabeled input via labels array=false) and subscribe forms — inputs rely on placeholders.
- **Loading/error states:** not publicly observable as designed states. Headless capture recorded one `401` resource console error per viewport and aborted non-active demo videos (`ios-block-screen-demo.mp4`, `mac-block-screen-demo.mp4`, `net::ERR_ABORTED`) — likely lazy/conditional media, not an error UI. No dedicated error page was captured.
- **Overlay/promo:** mystery-discount survey popup interrupts the first visit; in product terms this maximises conversion but conflicts with FocusMind's "calm and distraction-free" principle.

---

## 4. Component inventory

| Component | Observed detail |
| --- | --- |
| Floating pill navigation | Dark translucent rounded bar (~64 px container height / ~52 px nav row), logo wordmark, 5 links, white pill CTA “Try for free”. At ≤768 px collapses to “menu” control (56×50 at tablet/390) |
| Hero | Full-bleed autoplay looping video, centered 83.7 px/700 H1, centered body copy, 3 store badge buttons (~pill/rounded), awards/ratings row, video CTA |
| Primary CTA | White pill button, black text, ~18 px label, radius 999 px, generous horizontal padding; repeated in nav/final section |
| Dark answer-pill buttons | rgba(255,255,255,0.06) surface, white 15 px/600 label, radius 999 px, 200×50 (survey answers) |
| Feature blocks | Alternating text + device mockups (iPhone/Mac UI) on dark canvas; H3 section statements; very large vertical spacing |
| Score / data visuals | Phone mockups showing Opal Score rings/graphs, big numeric outcome counters (“1h 23m”), percentage stat columns (94% / 93% / 90%) |
| Milestone/reward grid | Rows of glowing collectible icons (Gems) on dark background |
| Platform section | Device screenshots (Mac window, iPhone screens), store badges |
| Testimonial wall | Dense masonry/columns of embedded social posts (avatars, names, locations) |
| Press row | Publication names/logos in a text/logo strip |
| Newsletter/community block | Community tiles + badge + CTA |
| Footer | Dark footer, copyright + multi-column link lists |
| Promo modal | Centered rounded dark card over blurred backdrop, illustration, pill answers, close circle, trust footer |

---

## 5. Visual system (computed observations)

| Aspect | Observed |
| --- | --- |
| Canvas | Body background `rgb(4, 4, 4)` near-black; body text `rgb(255,255,255)`; dark theme only |
| Text palette | white (703 sampled elements), black on white pills (444), white/80 (98), white/50 (39), muted lavender-grey `rgba(173,168,188,0.71)` (29) |
| Surfaces | Translucent whites at 1 %, 2 %, 4 %, 6 %, 12 % opacity for glass/pills/cards; solid white pills for CTAs |
| Gradients | Mostly white→translucent-white overlays and a soft radial/linear ambient gradient; restrained use |
| Typography | System UI stack (`system-ui, -apple-system, Segoe UI, Roboto…`); body 14 px/20 px, common sizes 14/15.2/17.1/19/53.3 px, H1 83.7 px 700; weights mostly 400/500/600, only 9 elements at 700 |
| Radii | Very rounded: 42 px (47 elements), 32 px (39), 50 px (39), 24 px (13), 999 px pills (11), 16 px (9), 18/12/28/7 px |
| Shadows | Soft white glow `rgba(255,255,255,0.1) 0 0 50px` (9) and subtle inset hairline highlight on glass cards |
| Layout | Full-width dark sections with centered 1280–1440 px max-width content columns; generous vertical rhythm (gaps 12/8/16/48/24 px) |
| Design tokens | 49 CSS custom properties found, including `--color--surface--background:#040404`, `--color--text--paragraph:#fffc`, `--color--text--footer:#ada8bc99`, `--royal-blue:#0075ff`, plus Untitled-UI palette variables from embedded components |
| Media | 3 `<video>` elements (hero background autoplay loop muted; two demo videos not autoplaying) |
| Iconography | Minimal inline SVG/logo marks; store badges as official artwork |

---

## 6. Responsive observations

| Viewport | Page height | Horizontal overflow | H1 size | Key observations |
| --- | --- | --- | --- | --- |
| 1440×900 | 16,822 px | None (`scrollWidth 1440`) | 83.7 px | 64 px pill nav; 12 sections; 3 videos; hero fills viewport |
| 1280×800 | 16,154 px | None | 81.3 px | Same nav; content re-centers; hero still ~full viewport |
| 1024×768 | 15,398 px | None | 77.5 px | Nav still full pill row; sections compress vertically |
| 768×1024 | 18,951 px | None | 56 px | Nav collapses to “menu” button; page grows taller as columns stack (18.9k px); survey answers reflow to 2×2 (223×50 each) |
| 390×844 | 15,516 px | None | 57.66 px | Single-column; mobile “menu” button; 2 videos present; promo survey card fills almost the entire first viewport (close 40×40, answer pills 158×50 in 2 columns); headline remains ~57 px |

Keyboard/mobile interaction at 390: menu button exposes `aria-expanded="false"` → `true`, links appear, Escape closes (`escapeWorked: true`). Focus steps: logo link (A), menu DIV (no outline), App Store link, Google Play link. At 1440: four focused links all with browser-default outline.

Accessibility heuristics at 1440: `html lang="en"`, exactly one H1, heading sequence H1 → H3 (no H2 until near the end: two H2s), no skip link detected, 0 unnamed links, 0 unnamed buttons, 0 unlabeled inputs on landing, 1 focusable element inside `aria-hidden="true"`, 114 focusable elements. Landmarks detected: 13 header/nav/main/footer/aside/section elements.

---

## 7. What FocusMind should learn (principles only)

1. **Lead with a feeling and a point of view.** A single cinematic hero statement + one clear promise works better than a feature list. For FocusMind: “Understand your focus. Improve your flow.” with a calm product preview, not a stock admin screenshot.
2. **Product-as-story:** show the Focus session/Score interface inside the hero or immediately below it, the way Opal shows its score and phone UI inside the narrative.
3. **One dominant CTA** repeated at nav/hero/final; secondary CTA (Opal uses video) can carry the “how it works” story for FocusMind.
4. **Generous vertical rhythm and bold display type** create premium feel; use a restrained near-black/violet palette rather than pure black everywhere.
5. **Restraint over interruption:** Opal's promo survey shows the conversion trade-off; FocusMind's principle is calm and distraction-free, so **no promotional popups**, no fake urgency, no fabricated counters/testimonials.
6. **Honest proof:** Opal leans on ratings/awards/press; FocusMind has no such proof yet — use product truth (local processing, explainable score, privacy architecture) rather than fabricated social proof.
7. **Clear focus-state language** (score, streaks/milestones) can be borrowed as a concept for FocusMind's dashboard/session, expressed through its own behavioural-estimate vocabulary rather than Opal® style scoring.
8. **Mobile:** full-width stacked sections, a compact menu trigger, and touch-sized pill buttons (≥50 px height) are observed and align with FocusMind's mobile requirements.
