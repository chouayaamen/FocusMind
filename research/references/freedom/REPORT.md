# Reference Report — Freedom (`https://freedom.to/`)

| Field | Value |
| --- | --- |
| Captured | 2026-12-25 (UTC capture window ~20:16–20:3x) |
| Tooling | Playwright 1.59.1 / Chromium 147 headless; REA `inspect_web_page` passive capture |
| Entry URL | `https://freedom.to/` (HTTP 200, no redirect) |
| Language / title | `lang="en"` — “Freedom \| App, Website & Internet Blocker” |
| Meta description | “Freedom is the app and website blocker that syncs across Mac, Windows, iOS, Android, and Chrome. Schedule focus sessions, block distractions, and reclaim time.” |
| Raw evidence | `observations-summary.json`, `observations-<viewport>.json`, `aria-1440x900.txt`, `screenshots/`, REA IDs in `research/evidence/rea/rea-inspections.json` |
| REA evidence | summary `ev_db3489442ecbc3dc759ddeac07510cec7dda7c36e08528095c7206829ea2962a` / parent `ev_c163166d02040835f17166d7859df3cf6ef15358352a806b7b3eea48155a3f82` (1,384 DOM nodes, 1,506 accessibility nodes) |

> All claims, statistics, ratings and press logos on the site are Freedom's own marketing content and are recorded only as observations. They are not verified and must not be reused by FocusMind.

---

## 1. Page inventory (public)

| Page | URL | Status | Title / observed purpose |
| --- | --- | --- | --- |
| Home / landing | `https://freedom.to/` | 200 | Long-form marketing narrative (14 sections, ~14.3k px at 1440) |
| Features | `https://freedom.to/features` | 200 | “Freedom Features \| Block Distractions, Build Better Focus” — feature grid: Block Apps, Sync Across Devices, Advance Scheduling, Website Exceptions, Focus Sounds, Block Websites |
| Downloads | `https://freedom.to/downloads` | 200 | “Download Freedom – Apps & Extensions for All Devices” — Windows, browser extension, iOS “Limit” app, Pause, Limit |
| About / Why | `/about` captured; `/why` linked from nav | 200 | “About Freedom \| Our Story, Values, and Vision” — purpose, story/impact, “trusted by millions”, mission |
| Blog | `/blog` | 200 | “Freedom Matters - Focus on what matters most” — article feed + search form |
| Privacy | `https://freedom.to/privacy` | 200 | “Privacy \| Freedom” — long Privacy Policy page (has its own H1 and footer-style link groups) |
| Terms | linked `/terms` in footer | listed | Not captured as a secondary page (max 5 secondary pages) |
| Sign-up | `/sign-up` (linked from every “START FOR FREE” / “TRY FOR FREE” / “GET FREEDOM” CTA) | linked | Public registration entry; not submitted |
| Log-in | `https://freedom.to/log-in` (top-right “LOGIN”) | linked | Public login entry; not submitted |
| Premium / Forever / Teams | `/premium`, `/forever`, `/teams` | linked | Pricing/plan and business pages in footer; not captured |

---

## 2. Above-the-fold and narrative flow (1440×900)

**Hero** (794 px tall, deep green `rgb(31,74,48)`): top navigation is absolutely positioned over the hero — butterfly logo + “freedom” wordmark left, text links “Features”, “Download”, “Why Freedom” centered, “LOGIN” with a small user glyph at right (links use a pill radius 100 px even if transparent). Left side: three overlapping phone mockups showing social feeds being blocked and a green “You're Free — Social media is blocked. Go do things that matter.” screen. Right side: large cream serif headline **“Block distractions, unblock your life”** (Young Serif 80 px / 400 weight / 80 px line-height / −0.8 px tracking), followed by a cream pill button “START FOR FREE →” (100 px radius, dark green text). Below hero: a cream “As seen in” press strip (US News, Business Insider, Consumer Reports, Entrepreneur, WSJ, The Telegraph, WIRED) — 172 px tall.

**Section flow** (top / height at 1440):

| # | Top | Height | Observed heading / role | Background |
| --- | --- | --- | --- | --- |
| 1 | 0 | 794 | Hero: “Block distractions, unblock your life” + device mockups + CTA | deep green `#1f4a30` |
| 2 | 794 | 172 | “As seen in” press logo strip | cream |
| 3 | 966 | 757 | “Whether that's work, hobbies, or just a moment of calm.” — Freedom lets you focus on what truly matters (calm illustrated brand storytelling) | cream `#fbfff0` |
| 4 | 1723 | 935 | “Rated 5 stars by creators, learners, and teams. Loved by remarkable minds.” — review/quote wall | cream |
| 5 | 2658 | 574 | “Real Focus. Real Productivity. Real Results.” — stat counters (observed “4M+”, “2.5×”, “85%”, “80%” in the full-page render; site claims) | cream |
| 6 | 3233 | 680 | “increasing productivity / building new habits / improving relationships” — video-backed use-case band (“Now it's your turn.”) | media + cream |
| 7 | 3913 | 1100 | “It's a science-backed tool for high-impact work.” — research/benefit cards with external “Read More” links (9 research links observed) | cream |
| 8 | 5742 | 716 | “One session. All devices. Zero distractions.” — device sync diagram | cream |
| 9 | 6457 | 539 | “Freedom is available on” — platform icons (macOS, Windows, iOS, Android, Chromebook, Linux) + download button | lime `#dbff80` |
| 10 | 6996 | 1101 | “Reclaim your time in 3 easy steps.” — 1 Select your devices, 2 Choose what to block, 3 Set it and you're free | light grey-green `#f4f6ee` |
| 11 | 8097 | 3803 | “Features that unblock your life.” — five alternating feature rows with phone screenshots: Block Apps/Websites/Internet, Scheduling, Locked Mode, Blocklists, Ambient Sound for Focus | deep green `#386c4d` |
| 12 | 11900 | 788 | “Frequently Asked Questions” — accordion list (what makes Freedom different, Is Freedom free?, etc.) | white |
| 13 | 12688 | 568 | “Make your next hour count.” + “GET FREEDOM” CTA | cream `#fbfff0` |
| 14 | 13256 | 587 | Footer link columns + giant wordmark | cream |

**Mobile-specific conversion bar.** At `390×844` (and 768) a fixed bottom bar (74 px, white/translucent) displays a “START FOR FREE” pill; the page height grows to ~17.1k px. Mobile menu = 48×48 hamburger “menu” button (toggles menu; `aria-expanded` false → true; closing with Escape was **not** observed to work in the probe).

---

## 3. UX observations

- **Positioning:** direct benefit + relief (“Block distractions, unblock your life”) backed by calm, organic brand imagery (cream/green, butterfly logo, painted illustrations) — an anti-stress tone rather than a technical dashboard tone.
- **Trust architecture:** heavy proof stacking — press logos, star rating, testimonial wall, numeric results, research citations with external links, “science-backed” framing. Recorded as observed claims only.
- **Feature-to-outcome ladder:** problem/benefit (sections 3–4) → results (5–7) → how it works (8–10) → deep features (11) → FAQ (12) → final CTA (13). This mirrors a classic long-form SaaS landing structure and is a useful reference for FocusMind's information order (problem → outcome → how it works → features → privacy → FAQ/CTA).
- **CTA language:** action-first, all caps (“START FOR FREE”, “TRY FOR FREE”, “GET FREEDOM”, “DOWNLOAD FOR FREE”, “BE INCREDIBLY PRODUCTIVE”), pill-shaped with arrow glyph; multiple repeated CTAs down the page and a persistent bottom CTA on mobile/tablet.
- **Navigation:** minimal informational nav (3 links + login). At mobile it collapses to a hamburger plus persistent bottom CTA.
- **Privacy communication:** the landing page itself does not headline privacy; Privacy Policy lives in the footer (`/privacy`), and product/teams pages are separate. For FocusMind, privacy is a core differentiator and must be more visible than Freedom makes it.
- **Interaction feedback:** at 1440 hover on “Download” and “Features” changed the computed `borderColor` to `rgba(255,255,255,0.1)` (subtle pill hover backdrop); card/button shadows are absent (`shadows: []`).
- **Focus:** default browser outline (`auto 1px`, 1 px offset) on links; second Tab lands on a `DIV` menu control with **no outline** at 390 (same pattern as Opal) — noted as an accessibility observation.
- **Forms:** no form on the landing page (0 inputs). Blog has a search form (search input with aria-label “Search input”); sign-up happens on a separate route.
- **Third-party network attempts observed:** headless capture recorded aborted requests to `https://www.google.com/ccm/collect` and `https://www.google.com/rmkt/collect/...` (analytics/remarketing endpoints) — recorded as observed requests; no conclusion about production behavior beyond that.
- **No visible cookie consent** was detected/dismissed (0 cookie actions); a consent element may be geo/time dependent.
- **Loading/error states:** not publicly observable; no error UI captured.

---

## 4. Component inventory

| Component | Observed detail |
| --- | --- |
| Brand header | Logo (butterfly SVG + lowercase wordmark) left; 3 centered text links; “LOGIN” right with glyph; absolutely positioned over green hero; mobile: logo + 48×48 hamburger |
| Hero | Split layout: 3D phone mockups left, Young Serif headline + pill CTA right; deep-green full-bleed background |
| Press strip | “As seen in” caption + row of publication wordmarks |
| Story/illustration block | Large serif statement, soft brush/painted artwork, small decorative icons |
| Review wall | Heading + multi-column testimonial/review cards (stars, quotes, names) |
| Stat counters | Large numeric metrics with short captions (4 columns) |
| Use-case video band | Full-width video/photo background with centered heading + inline CTA |
| Research/benefit grid | 2×3 cards with pale backgrounds, small headings, body copy, external “Read More” text links |
| Device sync diagram | Layered product tiles (phone/tablet/desktop) with logos, on cream |
| Platform strip | Lime background band; platform icons with labels; pill “DOWNLOAD FOR FREE” |
| 3-step how-it-works | Numbered headings, small illustrations, connected flow, CTA |
| Feature rows | Deep green section; sticky-looking left heading, right-aligned alternating text + phone screenshots per feature |
| FAQ | White section, accordion rows with plus/caret control |
| Final CTA | Serif heading + lime pill button with arrow |
| Footer | Multi-column links grouped by Get Started / Do More / Support / Company; oversized wordmark |
| Mobile sticky CTA | Fixed bottom bar with centered pill CTA (appears ≤ tablet) |

---

## 5. Visual system (computed observations)

| Aspect | Observed |
| --- | --- |
| Primary palette | Deep-work green `rgb(31,74,48)` (#1f4a30), focus-mist cream `rgb(251,255,240)` (#fbfff0), concentration green `rgb(56,108,77)` (#386c4d), lime `rgb(219,255,128)` (#dbff80), white; accent variables for orange `#e8865c` / `#f77d4d`, blue `#5ac5fa`, amber `#f8ad17`, green `#92c181`/`#7d9f76` |
| Design tokens | 16 CSS custom properties with semantic brand names (`--freedom--brand--focus-mist`, `--deep-work`, `--concentration`, `--lime-light--300`, …) — a named design-token system is in use |
| Typography | **Gabarito** (body/UI, 16 px base, weights 400/500/600/700) + **Young Serif** (display H1, 80 px desktop → 56 px at 768 → 37 px at 390; weight 400; tight −0.8 px tracking). Common sizes 16/14/24/12/20/32/56/64 px |
| Radii | 10 px (32 elements) for cards/inputs, 100 px pills (27), 16 px (18), 8 px (9); hero imagery has large 80 px bottom rounding |
| Shadows | None detected (`boxShadow` none across sampled elements) |
| Layout | Full-width coloured bands; content max-widths 365/600/770/800/900/1064 px; gaps 24/16/8/12/48/40 px |
| Media | 4 `<video>` elements (3 autoplay looping muted productivity/lifestyle clips + 1); 129 images (0 missing `alt`, 50 empty `alt`, 18 decorative SVGs) |
| Texture | Organic illustrated backgrounds, paper-like cream fields, lime highlight bands, deep green feature section — warm and human, not dark-tech |

---

## 6. Responsive observations

| Viewport | Page height | Horizontal overflow | H1 | Key observations |
| --- | --- | --- | --- | --- |
| 1440×900 | 14,285 px | None | 80 px | Split hero + phone cluster; 3-link nav + LOGIN; 14 sections |
| 1280×800 | 14,206 px | None | 80 px | Same composition, side paddings compress |
| 1024×768 | 14,044 px | None | 80 px | Still desktop nav; hero headline wraps to 4 lines |
| 768×1024 | 13,718 px | **Yes — `scrollWidth 881` vs `innerWidth 768` (+113 px)** | 56 px | Tablet layout loosens into 2-column hero; hamburger + fixed bottom CTA appear; header/hero device cluster likely contributes to overflow (not isolated further) |
| 390×844 | 17,144 px | None (`390`) | 37 px | Hamburger 48×48; fixed bottom “START FOR FREE” bar (74 px); single-column; testimonial/stat blocks stack; page grows to 17.1k px |

Accessibility heuristics: `lang="en"`, one H1, logical H1 → H2 → H3 heading outline, 0 unnamed links/buttons, 0 inputs without labels, 0 focusable elements inside `aria-hidden`; **no `<header>`, `<main>`, `<footer>` landmarks detected** (only 1 `<nav>` at desktop, 0 visible at 390); no skip link; 129 images all carry an `alt` attribute (50 empty/decorative). Desktop focusable count 67 (61 mobile). Mobile menu opens (`aria-expanded` true, visible links 60 → 71) but Escape did not close it in the probe.

---

## 7. Secondary pages (captured at 1440×900)

| Page | Observed content highlights |
| --- | --- |
| `/features` | H1 “Your Complete Toolkit for Distraction-Free Living”; feature headings: Block Apps, Sync Across Devices, Advance Scheduling, Website Exceptions, Focus Sounds, Block Websites |
| `/downloads` | H1 “Install Freedom wherever you need it”; sections: Windows, Calming Browser Extension, Limit iOS App, Free Browser Extension Apps, Pause, Limit |
| `/about` | H1 “We help you create space to thrive, focus and grow.”; sections: Our Purpose, Our Story & Impact, From Chapel Hill to the World, Trusted by Millions Worldwide, Leading a Quiet Digital Revolution, On a Mission to Empower 50 Million Minds |
| `/blog` | Article feed (“Freedom Matters”); search form (search input aria-label “Search input”, autocomplete input); article topics include digital wellbeing and comparisons |
| `/privacy` | H1 “Privacy Policy” — long policy page; footer link groups Get Started / Do More / Support / Company |

Screenshots: `screenshots/page-<slug>-1440x900.png` and `-full.png`.

---

## 8. What FocusMind should learn (principles only)

1. **Human, warm tone can coexist with productivity.** Freedom's cream/green organic palette with serif display type is a counterpoint to Opal's cinematic black. FocusMind's approved palette (midnight/violet or light/white/violet/cyan) should keep a human, calm voice in copy and illustration rather than surgical tech aesthetics.
2. **Narrative ladder for the landing page:** hero promise → press/trust (FocusMind: honest product truths instead of invented logos) → problem empathy → outcomes/benefits → how it works in 3 steps → feature deep-dive → privacy → FAQ → final CTA.
3. **A visible 3-step "how it works"** (devices → choose → focus) is a strong pattern for FocusMind: *Open camera locally → Start a focus session → Understand your focus* — simple, honest, and reinforces privacy.
4. **Strong colour bands** separate chapters and make long pages scannable; FocusMind can use light/dark surface alternation and controlled violet/cyan gradients instead of green/lime.
5. **Persistent mobile CTA** drives action on small screens; FocusMind's public mobile pages can use a sticky bottom “Start focusing” pill, but must respect safe areas and not cover content.
6. **Avoid the dark patterns/anti-patterns observed:** trust claims without evidence, press-wall imitation, and heavy third-party trackers on a product that sells focus. FocusMind has no fabricated metrics/testimonials and keeps the public site tracker-light.
7. **Accessibility gaps to avoid:** missing `header/main/footer` landmarks, no skip link, focusable DIV menu triggers without outline, Escape not closing mobile sheet, tablet horizontal overflow (768 px). FocusMind should use semantic landmarks, skip links, focus-visible outlines on every control, Escape/backdrop closing, and zero horizontal overflow at all five viewports.
8. **Pill buttons + generous 100 px radii for CTAs** can inform FocusMind's button shape (within the brief's 8–16 px radius rule for components; pills are acceptable for badges/avatars and explicit pill CTAs where specified by the design system).
