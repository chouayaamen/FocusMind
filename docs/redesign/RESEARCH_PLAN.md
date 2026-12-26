# FocusMind AI — Redesign Research Plan (Phase 1)

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Scope | Public reverse-engineering / UX research of four reference products, followed by synthesis for the FocusMind redesign |
| Tools | **REA** (`tools.rea.inspect_web_page`, passive CDP inspection) and **Playwright 1.59.1** (Chromium 147 headless) for screenshots, measurements and responsive checks |
| Ethical / legal boundary | Public pages only. No authentication bypass, no private account access, no scraping behind login, no copying of proprietary code, assets, copy or branding. Observations are recorded as data points; FocusMind's visual identity and copy are original. |

---

## 1. Research questions

For each reference (Opal, Freedom, Centered, Linear) the research must answer:

1. **Positioning & narrative** — What promise is made above the fold? How is the product framed (wellbeing, blocker, productivity workspace, team planning)? What proof points are used (only as observed; never reused as FocusMind claims)?
2. **Page inventory & navigation** — Which public pages exist, what global navigation and footer patterns are used, and how is the primary CTA expressed?
3. **Information hierarchy** — Heading structure (`h1`–`h3`), section order, length, density, and what each section contributes to the narrative.
4. **UX observations** — Onboarding entry points, pricing/sign-up paths, login entry, cookie/consent/promo overlays, available interactions (hovers, keyboard focus, mobile menu), loading/error surfaces visible publicly.
5. **Component inventory** — Buttons (shape, size, fill), navigation bars, cards, device mockups, testimonial blocks, FAQ/pricing tables, forms, badges, accordions, media (video/imagery).
6. **Visual system** — Typography families/sizes/weights, dominant colour palette, surface treatment, radii, shadows, gradients, motion carriers (e.g. background video), density and spacing.
7. **Responsive behaviour** — Across `1440×900`, `1280×800`, `1024×768`, `768×1024`, `390×844`: overflow, header/nav transformation, heading scale, content reflow, touch target sizes, mobile menu behaviour.
8. **Accessibility signals** — Landmarks, heading order, accessible names on links/buttons, labels, skip links, focus styling observed via keyboard Tab.
9. **What to borrow as principles** (not pixels) for FocusMind's "Premium Intelligent Focus Environment".

---

## 2. References and rationale

| # | Reference | Why it is studied | URL inspected | Notes discovered during capture |
| --- | --- | --- | --- | --- |
| 1 | **Opal** | Category leader for screen-time/focus; study landing narrative, focus score/session framing, progress indicators, onboarding entry, premium dark aesthetic | `https://opalapp.com/` | Public landing plus `/pricing`, `/features`, `/blog/*` pages linked from the landing; promotional "mystery discount" survey overlay appears and is documented as an observed transient |
| 2 | **Freedom** | Classic distraction blocker; study positioning, feature presentation, privacy communication, simple onboarding entry, checkout/account entry from public site | `https://freedom.to/` | Landing plus linked public pages (`/features`, `/download`, `/why-freedom`, log-in/sign-up) |
| 3 | **Centered** | Focus workspace with timer, flow and assistant/coaching experience | `https://www.centered.app/` | `www.centered.app` responds **HTTP 308 → `https://www.thesukha.co/`**; the live successor site (Sukha) is what visitors actually see and what was inspected. Recorded explicitly in every Centered report/evidence file. |
| 4 | **Linear** | Benchmark for product-craft: navigation, sidebar, command interactions, typography, design system, component hierarchy, responsive behaviour, dark/light interfaces | `https://linear.app/` | Public landing with announcement banner, floating dark nav, product-preview mock, navigation to Product/Resources/Customers/Pricing; login/sign-up links are public entry points (not bypassed) |

No accounts were created; authentication pages are documented only as publicly reachable entry points (link labels, URLs, visible form controls) without submitting real credentials.

---

## 3. Method

### 3.1 Capture protocol (per reference)

1. Fresh browser context per viewport (`1440×900`, `1280×800`, `1024×768`, `768×1024`, `390×844`) with a desktop Chrome 147 user agent; navigate to the canonical URL with `waitUntil: domcontentloaded`, then wait for network-idle (bounded) + 2.8 s for animation/font settling.
2. Attempt to dismiss only standard cookie/consent banners via explicit matching buttons; log every action. Never interact with login/sign-up forms.
3. Scroll the page in viewport steps to trigger lazy content and entrance animations, then scroll back to top.
4. Capture:
   - viewport screenshot + full-page screenshot at each viewport (`research/references/<ref>/screenshots/home-<w>x<h>[-full].png`);
   - DOM/design observations JSON per viewport (`observations-<w>x<h>.json`): title/meta/lang, headings with computed typography, landmarks, header/text candidates, link & button inventories with rects/styles, forms & fields, palette counts, typography stats, radii/shadows/max-widths/gaps, CSS custom properties declared in stylesheets, section narrative map, video/image inventory, accessibility heuristics, content outline;
   - accessibility tree snapshot at 1440 (`aria-1440x900.txt`, Playwright `ariaSnapshot`).
5. Interaction probes (`interactions` in `observations-summary.json`):
   - hover on the identified primary CTA and a nav link, comparing computed styles;
   - four `Tab` presses recording the focused element and its outline/box-shadow;
   - at 390 px: locate a menu/`aria-expanded` control, click it, count visible links before/after, screenshot `mobile-menu-390x844.png`, then test Escape.
6. Page inventory: collect same-origin public links, rank by expected informational value, visit up to five secondary pages per reference at 1440×900 (screenshots, headings, forms, buttons, accessibility heuristics). Public `/login`, `/signup` pages may be listed in the inventory; if not reachable or not exposed they are documented as such.
7. **REA:** a separate CDP-enabled Chromium 147 window (`--remote-debugging-port=9222`, 1440×900) opened all four public URLs. `tools.rea.inspect_web_page` (passive, 2000 ms observation, accessibility text included, `detail: summary`) captured DOM/accessibility/script/resource counts for each. Evidence IDs are recorded in `research/evidence/rea/rea-inspections.json` and `research/evidence/EVIDENCE_INDEX.md`.

### 3.2 What is deliberately NOT claimed

- Own measurements of reference product performance, sales, user counts or conversion; any numbers shown on reference sites are quoted only as *what the site displays*, not verified facts.
- Behaviour behind login, real onboarding completion, or paid features not reachable publicly.
- Pixel-perfect design specs (spacing rounding, exact font files) beyond computed styles observed at capture time.
- Accessibility conformance certification: only automated heuristics + keyboard probes are recorded; no audit against WCAG was performed on references.

### 3.3 Limitations to carry into reports

- Sites localise content, A/B test, animate on scroll and change over time; captures are a snapshot on 2026-12-25.
- Background videos, scroll-triggered reveals and sticky headers can appear differently in full-page screenshots.
- Some third-party embeds/widgets may fail or be blocked in headless context; console errors/failed requests are recorded per viewport in the JSON.
- REA passive inspection starts at attach; earlier requests/console activity are unavailable and several sections are excluded by the default capture policy. Counts are therefore lower bounds of all page activity, not a complete network audit.
- Centered reference is represented by the live redirect target `thesukha.co`; historical Centered branding is not available from that domain today.

---

## 4. Deliverables & file map

```
research/references/
  _scripts/capture-references.cjs        Re-runnable Playwright harness
  _scripts/capture-log.txt               Run log
  opal/                                  REPORT.md, screenshots/, observations-*.json, observations-summary.json, aria-1440x900.txt
  freedom/                               same
  centered/                              same (notes redirect to thesukha.co)
  linear/                                same
research/comparison/
  UX_COMPARISON.md                       Cross-reference comparison & FocusMind implications
  PATTERN_LIBRARY.md                     Reusable UX/design patterns (principles, not copies)
research/evidence/
  EVIDENCE_INDEX.md                      Index of screenshots, JSON, REA evidence IDs, limitations
  rea/rea-inspections.json               REA evidence ledger
docs/redesign/
  PROJECT_AUDIT.md                       Phase 0
  RESEARCH_PLAN.md                       This file
  REFERENCE_ANALYSIS.md                  Phase 1 synthesis
```

Phase 2/3 documents (`UX_STRATEGY.md`, `USER_FLOWS.md`, `INFORMATION_ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `PAGE_SPECIFICATIONS.md`, `AUTH_ARCHITECTURE.md`, `PRIVACY_ARCHITECTURE.md`, `IMPLEMENTATION_PLAN.md`, `QA_PLAN.md`) consume these findings.

---

## 5. Execution log (summary)

| Step | Status | Evidence |
| --- | --- | --- |
| Reference reachability & title probe (Playwright, 1440) | Done | `screenshots/probe-1440x900.png` per reference; Centered redirect observed |
| REA passive inspection ×4 (Chrome 147, 1440×900) | Done | `research/evidence/rea/rea-inspections.json` |
| 5-viewport capture ×4 references | Done (see `observations-summary.json` per reference for exact status) | `research/references/<ref>/observations-summary.json` |
| Interaction probes (hover, keyboard focus, mobile menu) | Done | `interactions` blocks in `observations-summary.json` |
| Secondary public pages (≤5 per reference) | Done / documented errors (e.g. download links that start a file download are recorded as limitations) | `pages` array in `observations-summary.json` and `screenshots/page-*.png` |
| Cross-reference comparison + pattern library | Done | `research/comparison/*` |
| Synthesis + design decisions for FocusMind | Done | `docs/redesign/REFERENCE_ANALYSIS.md`, design docs |

The exact per-viewport status (HTTP status, page height, console errors, screenshots, actions) is machine-readable in each reference's `observations-summary.json`; reports cite those files instead of duplicating every number.
