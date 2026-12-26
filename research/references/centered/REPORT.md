# Reference Report — Centered (`https://www.centered.app/` → live successor **Sukha** `https://www.thesukha.co/`)

| Field | Value |
| --- | --- |
| Captured | 2026-12-25 (UTC capture window ~20:16–20:4x) |
| Tooling | Playwright 1.59.1 / Chromium 147 headless; REA `inspect_web_page` passive capture |
| Requested URL | `https://www.centered.app/` |
| **Actual URL observed** | `https://www.centered.app/` responds **HTTP 308** → `https://www.thesukha.co/` (redirect chain recorded by Playwright: `centered.app/` → `thesukha.co//` → `thesukha.co/`) |
| Language / title | `lang="en"` — “Sukha \| your flow state app for focus” |
| Meta description | “An all-in-one focus app and distraction blocker for Mac, Windows and Chromebook: AI tasks, binaural music, website and phone blocking, Pomodoro timers.” |
| Raw evidence | `observations-summary.json`, `observations-<viewport>.json`, `aria-1440x900.txt`, `screenshots/`, REA IDs in `research/evidence/rea/rea-inspections.json` |
| REA evidence | summary `ev_c7849d924bf3e5a11a9b3eac7ef17635e1132b133e7314a9edf37eaea3080bcd` / parent `ev_e441970bd60186a27ac20881dc08b9cd68612ae27a54f32f2b4a0e9f1021cff4` (7,847 DOM nodes, 5,070 accessibility nodes; target URL `https://www.thesukha.co/`) |

> **Branding note.** The Centered product/domain now redirects visitors to **Sukha** (`www.thesukha.co`). Historical Centered pages were not available at the requested URL on the capture date. Everything below describes what a visitor actually sees today: Sukha's public focus/flow landing experience. Claims, reviews and links are Sukha's own content and are not verified or reused by FocusMind.

---

## 1. Page inventory (public)

| Page | URL | Status | Title / observed purpose |
| --- | --- | --- | --- |
| Landing (redirect target) | `https://www.thesukha.co/` | 200 | “Sukha \| your flow state app for focus” — founder-story long-form landing (12 sections, ~15.6k px at 1440) |
| Pricing | `/pricing` | 200 | “Pricing \| Sukha” — “Sukha Membership Pricing”, Monthly, Lifetime, “Pricing questions” accordion (free trial, monthly vs lifetime, procrastination objection) |
| Our Story | `/ourstory` | 200 | “About Us: Our Story \| Sukha” |
| Blog | `/blog` | 200 | “Happier productivity: a blog \| Sukha” — articles on flow states, binaural beats, memory palace, nature/productivity |
| Privacy | `/privacy` | 200 | “Privacy Policy \| Sukha” — policy sections incl. Google API Limited Use, data collection, apps data, usage |
| Terms | `/terms` | 200 | “Terms of Use \| Sukha” — intellectual property, user representations, registration, fees/cancellation, software |
| Login | header link “Login” → `https://app.thesukha.co/landing?sukha_page=%2F&…` | linked | Public app login entry; not submitted |
| Start free trial | header/hero CTA → `https://app.thesukha.co/landing?sukha_page=%2F&sukha_cta=header…` | linked | Public trial/sign-up entry; not submitted |
| “Nah, distract me” link | → `https://www.tiktok.com/` | linked | Humorous rejection choice in hero — recorded as observed |

No forms exist on the landing or captured pages (0 inputs at all viewports); account creation happens on the separate `app.thesukha.co` application.

---

## 2. Above-the-fold and narrative flow (1440×900)

**Header (28 px nav row, transparent over hero):** Sukha wordmark with an S-in-circle mark at left, “Start free trial” yellow pill CTA at right on mobile; at desktop the visible content is “Login” and yellow pill “Start free trial” (nav candidate text). Unlike Opal/Freedom, the landing has **no informational top-level nav** — just brand, login and trial CTA (other links live in the footer).

**Hero / “A Confession”** (first section ~900 px): full-viewport split-screen image of the founder in a home office, overlaid with a dark translucent rounded card containing a small yellow uppercase eyebrow “A CONFESSION”, a large centred confession paragraph (“I once opened my laptop to send an email and somehow ended up researching whether medieval monks had better attention spans than we do.”), attribution “Steven P. / Founder, Sukha”, and two response buttons laid over the split: **“I've already heard about your focus app. Lemme try it!”** (dark translucent pill, white text, radius 12 px) and **“Nah, distract me”** (transparent text link). At 390 px the same confession card and split image are stacked into a tall mobile hero.

**Section flow** (top / height at 1440; headings from the DOM outline):

| # | Top | Height | Observed heading / role |
| --- | --- | --- | --- |
| 1 | ~0 | 900 | “A CONFESSION” split-screen hero + try/distract choices |
| 2 | 886 | 1,307 | “One wasted afternoon later, I set out to never say these phrases again” — problem agitation with three columns (“So I tried a bunch of productivity apps.” / “And I read a mountain of research.” / “And then…”) |
| 3 | 2,193 | 935 | “I get a day's worth of work done by noon. Now I lecture on how to find your flow state” — social/video proof thumbnails + “watch some of them here” link (`/media`) |
| 4 | 3,129 | 996 | “I know, I know — what's a Flow State?” — science explanation with inline external links to PubMed, Nature, Springer and a blog post |
| 5 | 4,124 | 1,431 | “I experimented on myself. The 3 things that reliably get me into flow” — three pillars: **Music to block out the world**, **A to-do list and a timer to stay on track**, **A friendly voice to keep me off my phone and social media** |
| 6 | 5,555 | 1,583 | “Based on this, Tony & I designed a simple website that runs in the background…” — starfield/ambient product reveal |
| 7 | 7,138 | 1,144 | “It works for us…and apparently a lot of others :)” — review wall of cards linking to original X / Trustpilot / G2 / Medium posts |
| 8 | 8,282 | 736 | “Here's what we stuck in it” — feature comparison table |
| 9 | 9,018 | 944 | “My favorite thing any Sukha member has ever said to me…” — member quote |
| 10 | 9,962 | 999 | “Would you like a free trial?” — steps: “Get a task in mind”, start a 3-day free trial, etc. |
| 11 | 10,961 | 2,416 | “Frequently asked questions” — long accordion (e.g. “I already have Spotify for music, Todoist for tasks…”, objections, “Who is Sukha designed for?”, “Be honest — are there surprises?”) |
| 12 | 13,377 | 1,145 | Closing founder note (“Tony & I have both done laundry to avoid sending an email… C'mon, the water's warm.”) + yellow CTA + brand footer |

The full-page screenshot is dominated by a dark warm canvas with cream text and a single **yellow accent** (`rgb(242,195,0)`, used for eyebrow, links, FAQ labels, CTA, highlights).

---

## 3. UX observations

- **Storytelling as conversion:** the page reads like a personal founder letter — confession → failed alternatives → self-experimentation → product → evidence → invitation. It builds empathy and trust through narrative, not feature grids. Recorded as an observed approach.
- **Persuasion-by-objection:** hero offers a “Nah, distract me” opt-out; FAQ lists real objections in the visitor's voice (Spotify/Todoist comparisons, fear of change, pricing); pricing page includes “Shouldn't I just put off this decision and procrastinate?”.
- **Reviews as social proof:** a wall of cards with links out to original X, Trustpilot, G2 and Medium posts (“5-star review, read the original”, “Read on X”), positioned mid-page after the product story.
- **Low-friction CTA:** “Start free trial” yellow pill repeated in header, trial section and closing; links carry UTM/CTA tracking parameters (`sukha_cta`, `sukha_page`) to the app subdomain.
- **Interaction feedback:** header “Login” underlines on hover; yellow CTA at mobile lifts −1 px, adds a yellow glow shadow and underline on hover (computed `transform: matrix(1,0,0,1,0,-1)`, `boxShadow: rgba(242,195,0,0.28) 0 8px 32px`). FAQ rows are `<button>`s (612 px wide desktop; 68–143 px tall) with yellow text.
- **No mobile hamburger:** at 390 px the header shows only the wordmark and yellow CTA; navigation lives in the footer. Recorded as an observation, not necessarily a pattern to copy (FocusMind's mobile nav will be a proper accessible drawer).
- **Focus:** default browser outline on links; 330 focusable elements at 1440 (many review links and FAQ entries); the hidden H1 is the long meta title at 16 px/100 weight (visually hidden heading pattern), while visible hero text is not an H1 — accessibility heading nuance recorded.
- **Forms:** none on public pages (0 inputs); FAQ uses accordion buttons with `aria-expanded` toggles (as exposed by native buttons).
- **Loading/errors:** no public loading/error states observed; one lazy image request (`sukha-homepage-640.webp`) was aborted at 1440/1280/1024 but the page rendered; no console errors.

---

## 4. Component inventory

| Component | Observed detail |
| --- | --- |
| Minimal header | Wordmark + Login text link + yellow pill CTA; transparent over hero; no desktop nav menu |
| Confession hero | Full-bleed lifestyle/portrait split-screen, glass dark card, yellow eyebrow, serif-like heading scale (17 px base, large 23–44 px statements), attribution, two choice buttons |
| Narrative text sections | Alternating dark warm cards/banners with display statements, embedded YouTube-style thumbnails, link-rich science copy |
| Feature pillars | Three dark cards with circular icons: music, timer/task list, accountability voice |
| Product reveal | Ambient starfield background with centred laptop/product framing |
| Review wall | Grid of review cards (stars, quote, source link “Read on X / Trustpilot / G2 / Medium”) |
| Feature comparison table | Multi-column comparison of Sukha vs alternatives, check/cross marks |
| Trial opt-in card | Dark rounded panel with yellow pill CTA and three mini-steps |
| FAQ accordion | Long list of full-width buttons with yellow labels and expand/collapse chevrons |
| Closing letter + CTA | Founder note + yellow pill + footer |
| Footer | Multi-column nav: “SUKHA IS FOR…” personas, COMPARE pages, COMPANY (Pricing, Blog, Industry News, Contact), social links, legal |
| Reviews/trust links | External links to Trustpilot, G2, X, Medium |

---

## 5. Visual system (computed observations)

| Aspect | Observed |
| --- | --- |
| Palette | Warm near-black/brown text `rgb(20,17,10)` / `rgb(22,19,13)`; white sections `rgb(255,255,255)`; warm cream `rgb(243,238,227)`; **yellow accent** `rgb(242,195,0)`; dark translucent surfaces `rgba(11,10,7,0.42/0.5/0.34)`; deep blue-black `rgb(4,18,43)`; white text on dark |
| Typography | Primary family **Roundo** (3,103 sampled elements) + **Gill Sans** (396) + Inter fallback; body 16–17 px; display statements 20.3 / 23.3 / 44 px; weights 400 dominant, 500/700 accents; the only `<h1>` is visually hidden at 16 px/100 |
| Radii | Mostly circular icons/avatars (`50%`: 402), `20.3 px` cards/buttons (198), `6 px` (11), `12 px` (2), `999 px` (1) |
| Shadows | Soft glow/depth: `rgba(0,0,0,0.35) 0 24px 64px` (6), `rgba(0,0,0,0.45) 0 2px 8px` (6), larger `0 32px 90px rgba(0,0,0,0.5)`; yellow CTA glow on hover |
| Layout | Centred narrative column ~832–960 px max-width inside 1440 canvas; dark full-bleed chapter backgrounds; gaps 12/24 px; section heights 700–2,400 px |
| Tokens | 206 CSS custom properties collected, dominated by Tailwind v4 defaults (`--tw-*`); accent colours applied directly rather than a large brand token set |
| Media | No `<video>` elements detected; 1,005 `<img>` elements (712 empty alt, 0 missing alt; many sprite/frame/avatar images), 109 decorative SVGs; 12 sections |
| Icons | Circular icon badges (music, timer, voice), flow/marketing illustrations, gradients (`conic-gradient` rainbow ring elements) |

---

## 6. Responsive observations

| Viewport | Page height | Horizontal overflow | Key observations |
| --- | --- | --- | --- |
| 1440×900 | 15,606 px | None (`scrollWidth 1440`) | Split-screen confession hero; 4 `<nav>` landmarks (footer link groups + header); 12 sections |
| 1280×800 | 15,288 px | None | Same composition; footer nav wraps |
| 1024×768 | 14,558 px | None | Layout compresses; hero card still centred |
| 768×1024 | 14,507 px | None | Sections stack; review cards wrap; hero image spans width |
| 390×844 | 16,775 px | None (`390`) | Header = wordmark + yellow pill only (no burger; 0 mobile menu controls found); hero becomes stacked split-frame; FAQ buttons remain full-width; page grows to 16.8k px |

Accessibility heuristics at 1440: `lang="en"`, one H1 (visually hidden meta title), heading order H1 → H2/H3 logical for visible sections, 0 unnamed links/buttons, 0 unlabeled inputs (none), 0 focusable elements in `aria-hidden`, focusable count 330, no skip link, landmarks: header 0, nav 4, main 0, footer 1, aside 1, section 12.

---

## 7. Secondary pages (captured at 1440×900)

| Page | Observed content highlights |
| --- | --- |
| `/pricing` | H1 “Sukha Membership Pricing”; Monthly / Lifetime plans; FAQ “Is the free trial really free?”, “What is the difference between Monthly and Lifetime?”; no forms |
| `/ourstory` | H1 “Our Story” about page |
| `/blog` | H1 “How to achieve happier productivity: a blog from…”; article cards on flow, binaural beats, memory palace |
| `/privacy` | H1 “The Sukha Company Privacy Policy”; sections on Google API Limited Use, collected info, app data, usage |
| `/terms` | H1 “The Sukha Company Terms of Use”; sections on IP, user representations, registration, fees/payment, cancellation, software |

Screenshots: `screenshots/page-<slug>-1440x900.png` and `-full.png`.

---

## 8. What FocusMind should learn (principles only)

1. **Human voice builds trust.** FocusMind's privacy-first promise is inherently trust-based; a plain, honest, first-person explanation of *why* the product exists and *how* local processing works will resonate more than corporate superlatives. Keep it concise and scannable rather than a long confession.
2. **One warm accent against a dark canvas** creates memorability. FocusMind's approved palette already provides an equivalent: violet surfaces plus cyan accent; use the accent sparingly (progress, focus, primary CTA highlights).
3. **Address objections in the visitor's words** — FAQ and pricing sections that answer “Is my camera data uploaded?”, “Does it block apps?”, “Is this medical?”, “What happens to my data if I sign out?” This is a strong pattern for FocusMind's `/privacy` and landing FAQ.
4. **Reviews/social proof** are only credible when real. FocusMind has no testimonials yet: use verifiable product truths (local inference, explainable score, open architecture) instead of borrowing social proof patterns.
5. **Persistent trial/start CTA** in the header at all sizes; FocusMind should use its primary “Start focusing” CTA visible in the mobile header rather than burying it.
6. **Patterns worth adopting:** the trial opt-in card with 3 mini steps, an objection-handling FAQ accordion, and a comparison-friendly feature table (FocusMind can compare “FocusMind vs. generic blockers” honestly without naming competitors).
7. **Patterns to adapt, not copy:** playful “Nah, distract me” links to distraction websites conflict with a calm focus product; a hidden H1 is weaker semantics than a visible H1; no mobile navigation menu is a usability gap. FocusMind should provide a visible H1, proper mobile drawer navigation, and a straight-forward secondary CTA.
