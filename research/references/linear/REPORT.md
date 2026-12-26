# Reference Report — Linear (`https://linear.app/`)

| Field | Value |
| --- | --- |
| Captured | 2026-12-25 (UTC capture window ~20:4x–21:0x) |
| Tooling | Playwright 1.59.1 / Chromium 147 headless; REA `inspect_web_page` passive capture |
| Entry URL | `https://linear.app/` (HTTP 200, no redirect) |
| Language / title | `lang="en"` — “Linear – Plan, build, and review software” |
| Meta description | “Linear is the product development system for teams and agents. Bring customers, plans, code, and reviews together in one purpose-built system.” |
| Raw evidence | `observations-summary.json`, `observations-<viewport>.json`, `aria-1440x900.txt`, `screenshots/`, REA IDs in `research/evidence/rea/rea-inspections.json` |
| REA evidence | summary `ev_e7b766962f631c925f07145034a964441833da4ddb7496df3d394c42874b15dd` / parent `ev_1c497096f18ede1c2873cea03b314ae677cd00c11311a9d89b2815caf9eec19d` (4,516 DOM nodes, 1,024 accessibility nodes) |

> This report documents publicly observable design-system and navigation choices as a craft benchmark. Linear's brand, copy, illustrations, product screenshots and logos are proprietary and are not copied into FocusMind.

---

## 1. Page inventory (public)

| Page | URL | Status | Title / observed purpose |
| --- | --- | --- | --- |
| Home | `https://linear.app/` | 200 | Marketing landing: announcement bar, floating dark header, hero with product preview, feature chapters, customer quotes, CTA, mega-footer (9 sections, ~8.8k px at 1440) |
| Pricing | `/pricing` | 200 | “Pricing – Linear” — Free / Basic / Business / Enterprise plans + FAQ + CTA |
| Download | `/download` | 200 | “Download Linear” — macOS, Windows, Web app, Mobile, iOS, Android |
| About | `/about` | 200 | “About – Linear” — company story, team, backers, CTA |
| Integrations | `/integrations` | 200 | “Integrations – Linear” — categories: Essentials, Agents, AI clients, Engineering, Linear crafted, Bug Reporting |
| Security | `/security` | 200 | “Security – Linear” — SOC 2, HIPAA, ISO 27001, enterprise-grade security, GDPR, app approvals |
| Log in | `/login` | linked (not submitted) | Public login entry |
| Sign up | `/signup` | linked (not submitted) | Public sign-up entry |
| Other linked routes | `/customers`, `/now`, `/contact`, `/contact/sales`, `/releases/2026`, `/workbench`, `/signals`, `/documents`, `/code`, `/reviews`, `/docs/*`, `/developers` | linked | Not captured as secondary pages (max 5) |

---

## 2. Above-the-fold and narrative flow (1440×900)

**Announcement bar:** full-width white strip at the very top (40 px) with dark text: “Introducing the new Linear — The place where your team builds.” left and “See announcement →” right.

**Header (73 px, `<header>`):** inside a large rounded dark app-like frame with a soft edge; translucent dark surface with `backdrop-filter: blur(20px)`, 1 px bottom border `rgba(255,255,255,0.08)`. Logo mark (rounded square with slashes + “Linear” wordmark) left; center-right text nav “Product”, “Resources”, “Customers”, “Pricing”, “Now”, “Contact” at 13 px in muted grey `rgb(138,143,152)` within 32 px-high pill hit areas; right “Log in” (muted) and “Sign up” white pill (13 px, radius 9999 px, dark text `rgb(8,9,10)`).

**Hero** (dark `rgb(8,9,10)`): left-aligned H1 **“Where your teams plan, build, and review software”** at 44 px / weight 590 / line-height 44 px / letter-spacing −0.44 px, Inter Variable. Two pill CTAs below: **“Get started”** (white pill, dark text, 15 px) and **“Contact sales”** (dark translucent pill with white text). Below the CTAs, a “New Workbench →” link. Right side of the CTA row has a small pill “New | Workbench →”. Below the hero text is a **large, realistic product preview**: a full Linear workspace screenshot rendered inside the dark frame — sidebar (Home, Issues, Documents, Pulse…), top breadcrumbs/tabs (Overview, Activity, Signals, Issues), “Trip summary” content, an overlaid “Workbench” panel with code/agent prompt — no visible browser chrome, it reads as the product itself.

**Section flow** (top / height at 1440):

| # | Top | Height | Observed heading / role |
| --- | --- | --- | --- |
| 0 | 0 | ~40 | Announcement bar (“Introducing the new Linear”) |
| 1 | 561 | 704 | Hero H1 + CTAs + “New Workbench →” + product preview |
| — | ~1,350 | — | Customer logo strip (observed in full-page render: OpenAI, Vercel, Rillet/Retool-like wordmarks, Framer, Cursor…) |
| 2 | 1,560 | 1,098 | “Build on a shared foundation. Structured context for your software factory.” — 4 mini feature cards: Intake, Plan, Build, Review; product mockups; links to Signals / Documents |
| 3 | 2,658 | 1,058 | “The best place to build with AI. Start, steer, and review agent work.” — Workbench & Linear Code cards, dark product screenshots |
| 4 | 3,812 | 492 | Customer quote cards (two white/lavender cards): “With Linear's context and coordination layer, we see our productivity materially improving.” — Coinbase; “You have a choice between moving fast and moving slow… Linear helps us have both.” — Sierra |
| 5 | 4,400 | 978 | “Review more than just code. Understand what's changed and why.” — Review Agent / Guided Reviews & Diffs cards |
| 6 | 5,378 | 1,058 | “Self-driving product operations. Automate recurring workstreams.” — Automations product cards |
| 7 | 6,436 | 581 | “A platform you can build on” — Integrations, Linear MCP, Developer platform columns with “Learn more →” links |
| 8 | 7,101 | 564 | Customer quote cards: “Every month that we've used Linear, we've been able to find and report more bugs and fix them faster.” — Scale; “Our speed in internal Linear helps us be action biased.” — Hello Patient (lime-yellow card) |
| 9 | 7,929 | 224 | Final CTA: “Built for the future. Available today.” + “Get started” / “Talk to sales” pills |
| 10 | ~8,200 | ~600 | Mega-footer: columns Core product, Features, Company, Resources, Connect; social icons; copyright/status line |

---

## 3. UX observations

- **Restraint as premium signal.** Almost everything is near-black/white/grey; colour appears only in product mockups, the white quote cards, and one lime-yellow quote card. No gradients on buttons; no shadows except subtle inset rings and 1 px borders.
- **Product preview is the hero visual.** Instead of device mockups/stock photography, a crisp, dense product UI shows real screens and micro-details (sidebar icons, status icons, docs), which builds credibility for a software tool.
- **Navigation quality:** real `<header>` with backdrop blur; announcement bar above; primitive links at 13 px with 32 px-high pill hover targets; hover changes text from grey `rgb(138,143,152)` → near-white `rgb(247,248,248)` and background to `rgba(255,255,255,0.08)` (observed on both “Product” and “Log in”).
- **Responsive collapse:** desktop full nav at ≥1280 px; at 1024/768/390 the center links disappear and header shows logo + “Log in” + “Sign up” + hamburger (64–72 px square hit area). The hamburger opens a **full-screen dark menu** (`mobile-menu-390x844.png`) with grouped categories (Build, Review, Plan, Other, Company) and large bold links — not a cramped dropdown. Menu opened (`aria-expanded` false → true; visible links 63 → 85); Escape did not close it in the automated probe.
- **Keyboard & focus:** the **first Tab reveals a real “Skip to content →” link** (solid 1 px white outline, −2 px offset, indigo background `rgb(94,106,210)`). Buttons/links show visible custom focus indicator (e.g., 2 px rgba(0,0,0,0.4) outline on light announcement link; 1 px indigo `rgb(94,105,209)` ring on dark nav links). This is the strongest keyboard/focus baseline of the four references.
- **Layout rhythm:** sections ~1,000 px tall with generous gaps (64–120 px), content max-widths 672–1,250 px, 44 px H1 kept consistent 1440→768 and scaled to 24 px only at 390 (with 31.9 px line-height and tighter tracking −0.29 px).
- **Hero CTAs:** clearly primary (white pill) vs secondary (dark glass pill), 15 px labels, pill geometry throughout (51 elements with 9999 px radius).
- **Quote cards:** high-contrast white cards within dark sections break the rhythm and humanise the page with named customers (real logos/companies on Linear; FocusMind must not fabricate equivalents).
- **Footer:** dense, well-organised, 5 columns with category headings; low-contrast small text; huge brand wordmark in full page render.
- **Forms:** no forms on captured pages; 2 inputs exist on landing (likely search/newsletter elements not visibly labelled in our heuristic: `inputsWithoutLabel: 0` reported because placeholders/aria exist).
- **Loading/error states:** none observable publicly; no console errors or failed requests recorded on Linear (clean capture).
- **Accessibility heuristics (1440):** `lang="en"`, one H1, heading levels H1 → H3 → H2 … (first H3 belongs to product preview mock, so page-level hierarchy is H1 then H2 sections), skip link present, 0 unnamed buttons, 2 unnamed links flagged (icon/logo links with names not detected by text/aria-label heuristic), 101 focusable elements, real landmarks: header 1, nav 1, main 1, footer 1, aside 1, 9 sections; 34 images (0 missing alt, 24 empty alt = decorative), 336 inline SVGs, no videos.

---

## 4. Component inventory

| Component | Observed detail |
| --- | --- |
| Announcement bar | Full-width white strip, 40–44 px, 16 px text, left title + right link with arrow |
| Floating app-style header | Dark translucent rounded container, backdrop blur, 73 px height, logo + pill nav links (13 px, 32 px hit area) + Log in link + white Sign up pill |
| Mobile header | Logo + Log in + white Sign up pill + 64–72 px hamburger; announcements bar stays above |
| Full-screen mobile menu | Dark sheet with grouped category labels in muted grey and large white bold link rows |
| Hero | Left-aligned 44 px H1 (24 px mobile), primary/secondary pill CTAs, inline “New …” product link, large embedded product screenshot |
| Logo strip | “Powering more than 50,000 companies” + monochrome customer logos |
| Feature chapters | Alternating two-column text + product UI cards, with H2 statements and inline “Beta” badges |
| Product UI cards | Dark bordered rounded frames (20 px radius), embedded realistic interface screenshots |
| Quote cards | White/lavender and lime-yellow cards with 20–24 px quotes, company logo + attribution |
| CTA bands | Centered heading + two pill CTAs |
| Mega-footer | Multi-column link groups (Core product, Features, Company, Resources, Connect), status/social icons |
| Skip link | Visible-on-focus “Skip to content →” pill in indigo |

---

## 5. Visual system (computed observations)

| Aspect | Observed |
| --- | --- |
| Theme | Dark-first marketing: dark sections `rgb(8,9,10)`, elevated surfaces `rgb(35,37,42)`, translucent white overlays `rgba(255,255,255,0.05–0.08)`, app frame `#0b0b0bcc`; white announcement bar and white/lime quote cards create contrast. `meta theme-color` = `rgb(255,255,255)` |
| Text palette | Primary `rgb(247,248,248)`, secondary `rgb(138,143,152)`, tertiary `rgb(98,102,109)`, light surfaces `rgb(8,9,10)`, plus LCH greys and indigo `rgb(94,106,210)` focus ring; product preview accents include blue/teal/amber icons |
| Typography | **Inter Variable** (887 elements) + **Berkeley Mono** (1 element, code/metrics); body 16 px/24 px; common sizes 16, 13, 12, 15, 14, 18, 32, 44 px; weights 400 (720), 510 (122), 500, 590 (headlines), 450 |
| H1 | 44 px / 590 / 44 px line-height / −0.44 px tracking at 1440–768 px; 24 px / 590 / 31.92 px / −0.288 px at 390; Inter Variable |
| Radii | Pills `9999px` (51), cards/inputs `6px` (23), `8px` (19), `20px` (9) product frames, `4px` (8), `12px/16px` |
| Shadows | Subtle inset rings: `lch(100 0 0 / 0.137) 0 0 0 1px` (9), `rgba(255,255,255,0.08) 0 0 0 1px inset` (5), tiny stacked drop shadows, focus ring `rgb(8,9,10) 0 0 0 2px` |
| Layout | Max-widths 1250 px (4), 1436 px outer frame, 672/480/448 content columns; gaps 6, 4, 8, 32, 12, 20 px |
| Design tokens | **820 CSS custom properties** collected: semantic tokens `--header-border:#ffffff14`, `--header-bg:#0b0b0bcc`, `--header-height:72px`, `--scrollbar-size:6px`, typography scale `--font-size-micro:.6875rem`, `--font-size-mini:.75rem`, `--font-size-small:.8125rem`, `--px:1px`, etc. A mature token pipeline |
| Media | No `<video>`; 34 images (0 missing alt, 24 decorative), 336 inline SVG icons/logos; product screenshots dominate |

---

## 6. Responsive observations

| Viewport | Page height | Horizontal overflow | H1 | Key observations |
| --- | --- | --- | --- | --- |
| 1440×900 | 8,819 px | None | 44 px / 590 | Full center nav (6 links) + Log in + Sign up pill; product preview wide; 9 sections; header 73 px |
| 1280×800 | 8,731 px | None | 44 px / 590 | Same nav; product mock scales down (~29 px icon buttons) |
| 1024×768 | 9,373 px | None | 44 px / 590 | Center nav hidden → logo + Log in + Sign up + hamburger (72 px); content stacks; 7 sections |
| 768×1024 | 11,199 px | None | 44 px / 590 | Same collapsed header; product cards stack vertically; page grows to 11.2k px |
| 390×844 | 9,495 px | None (`390`) | 24 px / 590 | Announcement bar remains; dark frame has logo + Log in + Sign up pill + hamburger (64 px); H1 wraps to 3 lines; CTAs remain side-by-side; product preview fills width (cropped right) |

Mobile menu (390): opens full-screen, grouped headings + large white links; focusable count 87, visible links 63 → 85; Escape did not close in our probe (recommend FocusMind drawer to support Escape). Touch targets: header pills ~32 px tall (below 44 px recommendation; FocusMind should enlarge on mobile).

---

## 7. Secondary pages (captured at 1440×900)

| Page | Observed content highlights |
| --- | --- |
| `/pricing` | H1 “Pricing”; plan columns Free, Basic, Business, Enterprise; final CTA band; mega-footer |
| `/download` | H1 “Download Linear”; macOS, Windows, Web app, Mobile, iOS, Android sections |
| `/about` | H1 “Building tools for the next era of product development”; sections “A new species of product tool”, “Meet the team behind Linear”, “Backed by the best” |
| `/integrations` | H1 “Integrations”; category groups Essentials, Agents, AI clients, Engineering, Linear crafted, Bug Reporting |
| `/security` | H1 “Safe, secure, and private”; SOC 2, HIPAA, ISO 27001, enterprise-grade security, GDPR, app approvals |

Screenshots: `screenshots/page-<slug>-1440x900.png` and `-full.png`.

---

## 8. What FocusMind should learn (principles only)

1. **Tokenize everything.** Linear's 820 custom properties and consistent scales are why its dark surfaces feel coherent. FocusMind's `DESIGN_SYSTEM.md` defines semantic tokens for surfaces, text, borders, states, typography, spacing, radii and motion — one source for light/dark.
2. **Typography discipline.** Inter (variable) for UI, a mono face (JetBrains Mono) for timers/metrics, a compact scale (12/13/14/16/18/24/32/44) and weight restraint (400–600). Headlines use slight negative tracking; body 16/24.
3. **Neutral canvas, sparse accent.** Reserve colour for meaning: violet primary/active/progress, cyan for supportive insight/live data, green/amber/red only for semantic status. Keep surfaces grayscale.
4. **Compact pill navigation + grouped mobile menu.** 32–36 px desktop pills with hover fill; full-screen mobile menu with grouped labels and large touch targets (increase mobile targets to ≥44 px).
5. **Product preview as hero.** Show FocusMind's real interface language (timer, score, session, coach) inside a clean device/browser-free frame rather than stock art; label it honestly as a preview.
6. **Keyboard-first quality:** visible skip link first in tab order, custom focus rings, logical landmarks (`header/nav/main/footer/aside`), real buttons vs links, focus trap/return in overlays (and Escape to close — Linear's probe failed here; FocusMind should pass).
7. **Section composition:** big H2 statement + supporting text + realistic product cards; alternate wide/narrow; use restrained contrast cards for testimonials (FocusMind has none yet — use factual product-principle cards or omit).
8. **Density with breathing room:** cards can be information-rich (like Linear's product UI) while the page still feels calm because of consistent padding, hairline borders and limited colour. This directly applies to FocusMind's dashboard/analytics redesign.
9. **Avoid copying:** Linear's announcement bar, copy, logo, customer names, product screenshots, lime quote card and Integrations/Security compliance badges are specific to Linear. FocusMind should adapt the craft, not the content; FocusMind's light/dark palette (violet/cyan) replaces Linear's monochrome + indigo.
