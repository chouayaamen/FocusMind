# Research Evidence Index — Phase 1 (References)

| Field | Value |
| --- | --- |
| Capture date | 2026-12-25 (local); REA capture window 2026-12-25T20:16:18Z–20:16:36Z |
| Environment | Windows 11; Node 24.18.0; Playwright 1.59.1; Chromium 147.0.7727.15 headless (`C:\Users\choua\AppData\Local\ms-playwright\chromium-1217\chrome-win64\chrome.exe`); REA MCP passive CDP inspection on the same Chromium build at 1440×900 |
| User agent (Playwright) | `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36` |
| Reproduction | `$env:NODE_PATH = "$env:APPDATA\npm\node_modules"; node research/references/_scripts/capture-references.cjs` (≈35–50 min, public pages only). REA step requires a CDP-enabled browser (`--remote-debugging-port=9222`) and `tools.rea.inspect_web_page` on each target. |
| Rules | Public pages only; no auth bypass; no form submissions; no credentials; no copying of assets/branding; all numbers are observations of what was displayed at capture time |

---

## 1. Evidence types & how to read them

| Artifact | Meaning | Trust notes |
| --- | --- | --- |
| `research/references/<ref>/REPORT.md` | Synthesized report with observations, component inventory, responsive notes and FocusMind takeaways | Human-readable summary; cites the JSON/screenshots |
| `research/references/<ref>/screenshots/*.png` | Raw Playwright screenshots | `home-<w>x<h>.png` = viewport at top after scroll-back; `-full.png` = full-page capture; `page-*.png` = secondary public pages at 1440×900; `interaction-*.png` = after interaction probes; `mobile-menu-390x844.png` = menu opened at 390 (Opal, Freedom, Linear); `probe-1440x900.png` = initial reachability probe |
| `research/references/<ref>/observations-<w>x<h>.json` | Full extracted DOM/design data for that viewport (`data` key) + console errors, failed requests, status, actions, screenshots | Raw data; counts are computed from **visible** sampled elements (≤ 3,500) and are indicative, not exhaustive |
| `research/references/<ref>/observations-summary.json` | Combined per-reference record: viewports, interactions (hover/focus/mobile menu), secondary pages, redirect chain, origin | Primary machine-readable evidence |
| `research/references/<ref>/aria-1440x900.txt` | Playwright accessibility tree snapshot at 1440×900 | Raw snapshot; large |
| `research/evidence/rea/rea-inspections.json` | REA ledger: evidence IDs, observed URLs, DOM/accessibility/script/resource counts, limitations | REA output = passive observation from attach onward; default policy filtered several sections |
| `research/comparison/*.md`, `docs/redesign/*.md` | Synthesis | Derived documents |

**Heuristic warnings.** `unnamedLinks`, `unnamedButtons`, `inputsWithoutLabel`, `headingsOrder`, `ariaHiddenFocusable` are simple DOM heuristics (text/aria-label/title/img-alt). They are signals to verify, not WCAG certification. `cssVariableCount` counts custom-property declarations found in stylesheet rules, including framework internals (e.g., Tailwind `--tw-*`).

---

## 2. REA evidence ledger (passive inspection)

Source: `research/evidence/rea/rea-inspections.json`. Tool: `tools.rea.inspect_web_page({ cdp_endpoint: "http://127.0.0.1:9222", target_id, observation_ms: 2000, include_accessibility_text: true, detail: "summary" })`. `summaryEvidenceId` is the returned view; `parentEvidenceId` is the complete retained capture.

| Ref | Observed URL | Target ID | Summary evidence ID | Parent evidence ID | DOM nodes | A11y nodes | Scripts | Resources | Completeness / limits |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| Opal | `https://opalapp.com/` | `FEB10C60B21E75833302CE779B2ED9B9` | `ev_e1369305df5faeefab47d56f5fdcfa8a9983fb472f4bdbd534aca5ff4a97b2a4` | `ev_a0ca697d45b7a5ca70465db7db9e6bdedf94636701b3ae7f896fca95de718cc2` | 3,035 | 2,414 | 37 | 15 | attach_limited + policy_filtered; 1 child frame not captured; activity before attach unavailable |
| Freedom | `https://freedom.to/` | `9CA7D0430C3A17AA4E3089CFD94431CD` | `ev_db3489442ecbc3dc759ddeac07510cec7dda7c36e08528095c7206829ea2962a` | `ev_c163166d02040835f17166d7859df3cf6ef15358352a806b7b3eea48155a3f82` | 1,384 | 1,506 | 14 | 0 | attach_limited + policy_filtered; pre-attach activity unavailable |
| Centered (→ Sukha) | `https://www.thesukha.co/` | `FB3613DB4644364A6123E62D991F3197` | `ev_c7849d924bf3e5a11a9b3eac7ef17635e1132b133e7314a9edf37eaea3080bcd` | `ev_e441970bd60186a27ac20881dc08b9cd68612ae27a54f32f2b4a0e9f1021cff4` | 7,847 | 5,070 | 94 | 80 | requested `www.centered.app` redirected to `thesukha.co`; captured live successor site |
| Linear | `https://linear.app/` | `49F31614B1446DBA9B88AE72C0FD6C1A` | `ev_e7b766962f631c925f07145034a964441833da4ddb7496df3d394c42874b15dd` | `ev_1c497096f18ede1c2873cea03b314ae677cd00c11311a9d89b2815caf9eec19d` | 4,516 | 1,024 | 11 | 12 | attach_limited + policy_filtered; pre-attach activity unavailable |

REA default capture policy excluded raw network/console/script-source/storage-value sections for all four; counts of network requests and console events in the REA ledgers are therefore `0` because those sections were filtered, **not** proof that no requests occurred. Network observations in the reports come from the Playwright captures (`consoleErrors`, `failedRequests`) where noted.

---

## 3. Playwright capture inventory

### 3.1 Opal — `research/references/opal/`
- **Report:** `REPORT.md`
- **Data:** `observations-summary.json`; `observations-1440x900.json`, `observations-1280x800.json`, `observations-1024x768.json`, `observations-768x1024.json`, `observations-390x844.json`; `aria-1440x900.txt`
- **Screenshots (22):** `probe-1440x900.png`; `home-{1440x900,1280x800,1024x768,768x1024,390x844}.png` + `-full.png`; `interaction-1440x900.png`, `interaction-390x844.png`, `mobile-menu-390x844.png`; `page-pricing-1440x900[-full].png`, `page-features-1440x900[-full].png`, `page-blog_how-to-block-instagram-on-iphone-1440x900[-full].png`, `page-blog_how-to-block-tiktok-on-an-iphone-1440x900[-full].png`
- **Status notes:** `/mac/download` link triggered a file download and was not captured (recorded in `pages` as error “Download is starting”); console shows one `401` resource error per viewport; inactive demo videos aborted (`ERR_ABORTED`); promotional “Want a mystery discount?” survey modal observed on load and recorded in report.

### 3.2 Freedom — `research/references/freedom/`
- **Report:** `REPORT.md`
- **Data:** `observations-summary.json`, five `observations-<vp>.json`, `aria-1440x900.txt`
- **Screenshots (24):** `probe-1440x900.png`; `home-*` viewport+full ×5; `interaction-*` ×2; `mobile-menu-390x844.png`; `page-{features,downloads,about,blog,privacy}-1440x900[-full].png`
- **Status notes:** 5 secondary pages captured (200); failed requests to `google.com/ccm/collect` and `google.com/rmkt/collect` observed in headless (aborted); **horizontal overflow at 768×1024** (`scrollWidth 881` vs `innerWidth 768`); mobile menu Escape did not close (`escapeWorked:false`); 390/768 have a fixed bottom CTA bar.

### 3.3 Centered → Sukha — `research/references/centered/`
- **Report:** `REPORT.md`
- **Data:** `observations-summary.json`, five `observations-<vp>.json`, `aria-1440x900.txt`
- **Screenshots (22):** `probe-1440x900.png`; `home-*` ×5 (viewport+full); `interaction-*` ×2 (no mobile-menu screenshot — no menu control found); `page-{pricing,ourstory,blog,privacy,terms}-1440x900[-full].png`
- **Status notes:** redirect chain `https://www.centered.app/` → `https://www.thesukha.co//` → `https://www.thesukha.co/`; 5 secondary pages captured (200); one lazy image `sukha-homepage-640.webp` aborted at desktop viewports; no console errors; no mobile hamburger (observed limitation).

### 3.4 Linear — `research/references/linear/`
- **Report:** `REPORT.md`
- **Data:** `observations-summary.json`, five `observations-<vp>.json`, `aria-1440x900.txt`
- **Screenshots (24):** `probe-1440x900.png`; `home-*` ×5 (viewport+full); `interaction-*` ×2; `mobile-menu-390x844.png`; `page-{pricing,download,about,integrations,security}-1440x900[-full].png`
- **Status notes:** 5 secondary pages captured (200); no console errors or failed requests; mobile menu opened (`aria-expanded` true; visible links 63→85) but Escape did not close in probe; hover on nav/link changed style to `rgb(247,248,248)` + `rgba(255,255,255,0.08)`; skip link focus observed with indigo background.

### 3.5 Harness and helper files
- `research/references/_scripts/capture-references.cjs` — main Playwright harness (viewports, screenshots, extraction, interactions, secondary pages)
- `research/references/_scripts/capture-log.txt` — complete run log (status, counts, page captures)
- `research/evidence/rea/rea-inspections.json` — REA ledger

---

## 4. Claim → evidence map (examples)

| Claim in reports | Evidence |
| --- | --- |
| Opal H1 83.7 px / weight 700 / −0.84 px tracking at 1440; 56 px at 768; 57.66 px at 390 | `opal/observations-{1440x900,768x1024,390x844}.json` → `data.typography.h1` |
| Opal uses background video `/media/home/cave-desktop.mp4` (autoplay/loop/muted) | `opal/observations-1440x900.json` → `data.videos` |
| Opal promo survey modal exists (“Want a mystery discount?”) | `opal/screenshots/home-390x844.png`, `home-1440x900-full.png`; `data.buttons` list with All the time/Often/Sometimes/Rarely/Maybe later/Close |
| Freedom palette tokens (`#fbfff0`, `#1f4a30`, `#386c4d`, `#dbff80`) | `freedom/observations-1440x900.json` → `data.cssVariables.root` |
| Freedom fonts Gabarito + Young Serif | `freedom/observations-1440x900.json` → `data.typography.families`, `h1.fontFamily` |
| Freedom 768 px overflow 881 > 768 | `freedom/observations-768x1024.json` → `data.document` |
| Freedom fixed bottom CTA at 390 | `freedom/observations-390x844.json` → `data.headerCandidates` (DIV 74 px, position fixed, “START FOR FREE”) + screenshot |
| Centered redirects to `thesukha.co` | `centered/observations-summary.json` → `viewports.1440x900.redirectChain`; REA ledger observedUrl; initial probe `final=https://www.thesukha.co/` |
| Sukha yellow accent `rgb(242,195,0)`, Roundo/Gill Sans, 1,005 images | `centered/observations-1440x900.json` → `data.palette`, `data.typography.families`, `data.images` |
| Linear Inter Variable + Berkeley Mono; 820 CSS custom properties; 44 px/590 H1 | `linear/observations-1440x900.json` → `data.typography`, `data.cssVariableCount`, `data.cssVariables.root` |
| Linear skip link + focus ring styles | `linear/observations-summary.json` → `interactions.1440x900.focus.steps[0]` |
| Linear mobile menu opens but Escape fails | `linear/observations-summary.json` → `interactions.390x844.mobileMenu` |
| Linear hover changes nav pill to `rgba(255,255,255,0.08)` bg + near-white text | `linear/observations-summary.json` → `interactions.1440x900.hover` |

---

## 5. Known limitations of this evidence set

1. **Snapshot:** all sites can change copy, pricing, visuals, A/B tests at any time; captures are dated 2026-12-25.
2. **Centered rebrand:** requested Centered domain serves Sukha; no historical Centered interface was available from the requested URL. The brief's Centered reference is therefore covered through the current live successor (Sukha) and this substitution is explicit everywhere.
3. **No authenticated surfaces:** onboarding, logged-in dashboards and app interactions were not accessed; observations are limited to public pages and public entry links. This was a hard research rule.
4. **Playwright heuristics are approximate:** e.g., visible link counts include hidden/lazy DOM in some SPA states; `unnamedLinks` does not inspect `aria-labelledby`/title in all cases; `ariaSnapshot` can be large and reflects the headless state only.
5. **Headless rendering differences:** autoplaying videos/animations, lazy images, transient modals, cookie/geo banners and exchange-rate of dynamic content may differ from a headed browser session; failed/aborted requests are listed per viewport in JSON.
6. **REA default policy:** passive inspection excludes raw headers/bodies, console text, script sources and storage values; network/console counts are not comprehensive; pre-attach activity is unavailable.
7. **Time budget & fonts:** font files themselves were not downloaded/analysed; type families are read from computed `fontFamily`. No pixel-color extraction from images was performed for palette; palettes come from computed styles of visible elements.
8. **Secondary page selection:** ranked by keyword priority up to five pages; not exhaustive site crawls. Opal's `/mac/download` download link and pages behind login are documented as not inspected.
