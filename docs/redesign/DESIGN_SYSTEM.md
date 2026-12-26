# FocusMind AI — Design System (Redesign Phase 3)

| Field | Value |
| --- | --- |
| Date | 2026-12-25 |
| Status | Design proposal — pending STOP GATE approval before implementation |
| Direction name | **Premium Intelligent Focus Environment** |
| Inputs | Approved palette/typography from the brief; `PROJECT_AUDIT.md`; `research/comparison/PATTERN_LIBRARY.md`; `REFERENCE_ANALYSIS.md` |
| Scope | Centralized tokens + component recipes for public site, auth, onboarding and authenticated app; Light/Dark/System themes; accessibility and motion rules |

> **Originality.** The system is an original FocusMind identity. It borrows design *principles* from the reference study (Linear's token discipline and keyboard craft, Opal's narrative confidence, Freedom's clarity, Sukha's honesty) and none of their brand assets, colors, copy or layouts.

---

## 1. Brand foundations

- **Name & lockup:** “FocusMind” wordmark (Inter 600, tight tracking) + small “AI” accent chip in violet→cyan; optional standalone mark.
- **Original logo concept:** a rounded-square focus aperture (concentric ring) with a four-point focus spark at its center, rendered in a violet→cyan gradient on dark (`#8B78FF → #54D6DF`) or violet on light (`#6D5CE8`). No reference brand shapes reused. (Existing star icon/favicon may be replaced by this mark during implementation.)
- **Tagline:** “Understand your focus. Improve your flow.”
- **Personality:** calm, intelligent, precise, trustworthy, quietly motivating. Never judgmental, clinical, or hype-driven.
- **Iconography:** Lucide icons only; stroke 1.75 (default) or 2 (emphasis); sizes 16 / 18 / 20 / 24; icon-only controls always have accessible labels and ≥ 28 px hit area on desktop / ≥ 44 px on mobile.

---

## 2. Color system

### 2.1 Brand palette (approved direction)

| Role | Light | Dark | Usage notes |
| --- | --- | --- | --- |
| Canvas / background | `#F7F8FC` | `#111827` (Midnight) | Page background |
| Elevated surface | `#FFFFFF` | `#17152B` (Deep violet) | Cards, panels, inputs, popovers |
| Primary violet | `#6D5CE8` | `#8B78FF` | Primary actions, active nav, focus rings, progress, links |
| Accent cyan | `#16A6B2` | `#54D6DF` | Supportive highlights, live/local indicators, chart secondary, gradients |

### 2.2 Primitive scales

**Violet** (primary): 50 `#F3F1FF`, 100 `#E7E3FF`, 200 `#CEC7FF`, 300 `#B0A4FF`, 400 `#927FFF`, 500 `#6D5CE8` (light primary), 600 `#5B4AD6` (primary hover/text-safe light), 700 `#4A3BB3`, 800 `#3B2F8F`, 900 `#2A2166`; dark primary 400 `#8B78FF` (hover 300 `#B0A4FF`, pressed 500 `#6D5CE8`).

**Cyan** (accent): 50 `#EFFBFD`, 100 `#D6F4F8`, 200 `#A8E8F0`, 300 `#7EDBE6`, 400 `#54D6DF` (dark accent), 500 `#16A6B2` (light accent fill), 600 `#0E7C86` (light accent text — AA), 700 `#0B6169`, 800 `#0A4C52`, 900 `#06363A`.

**Neutrals (slate-ish, derived from Tailwind slate for continuity):** 50 `#F8FAFC`, 100 `#F1F5F9`, 200 `#E2E8F0`, 300 `#CBD5E1`, 400 `#94A3B8`, 500 `#64748B`, 600 `#475569`, 700 `#334155`, 800 `#1E293B`, 900 `#0F172A`, 950 `#020617`.

**Semantic primitives:**
- Success: 400 `#34D399` (dark), 500 `#16A34A`, 600 `#15803D` (light text), 700 `#166534`; soft bg light `#ECFDF5`, dark `rgba(52,211,153,0.12)`.
- Warning: 400 `#FBBF24` (dark), 500 `#F59E0B`, 600 `#B45309` (light text), 700 `#92400E`; soft bg light `#FFFBEB`, dark `rgba(251,191,36,0.12)`.
- Danger: 400 `#F87171` (dark), 500 `#EF4444`, 600 `#DC2626`, 700 `#B91C1C` (light text); soft bg light `#FEF2F2`, dark `rgba(248,113,113,0.12)`.
- Info: same as primary violet soft/violet text.

### 2.3 Semantic tokens (the only colours components may reference)

| Token | Light | Dark | Contrast check on its intended pair |
| --- | --- | --- | --- |
| `--bg` | `#F7F8FC` | `#111827` | — |
| `--bg-subtle` | `#EEF0F7` | `#0D1320` | Slightly deeper section band |
| `--surface` | `#FFFFFF` | `#17152B` | Text 17.74 / 17.03 |
| `--surface-raised` | `#FFFFFF` | `#1E1B3A` | Modals/popovers on dark |
| `--surface-hover` | `#F1F5F9` | `rgba(255,255,255,0.06)` | Nav/row hover |
| `--surface-active` | `#E7E3FF` | `rgba(139,120,255,0.16)` | Selected nav, pressed |
| `--surface-glass` | `rgba(255,255,255,0.78)` | `rgba(17,24,39,0.72)` | Sticky headers + `backdrop-filter: blur(16px)` |
| `--border` | `#E2E8F0` | `rgba(255,255,255,0.08)` | Decorative hairlines |
| `--border-strong` | `#CBD5E1` | `rgba(255,255,255,0.14)` | Hover borders, dividers |
| `--border-control` | `#76839A` | `#64748B` | Form/control boundary (≈3.8:1 / 3.7:1 against surface) |
| `--text` | `#111827` | `#F8FAFC` | 16.72 / 16.96 on `--bg` |
| `--text-muted` | `#475569` | `#CBD5E1` | 7.14 / 11.95 on `--bg` |
| `--text-subtle` | `#5B667A` | `#94A3B8` | 4.5+ on light surfaces; 6.9 on dark |
| `--primary` | `#6D5CE8` | `#8B78FF` | Primary fill; 4.83 white / 5.26 on dark bg |
| `--primary-hover` | `#5B4AD6` | `#A193FF` | Hover |
| `--primary-active` | `#4A3BB3` | `#6D5CE8` | Pressed |
| `--primary-foreground` | `#FFFFFF` | `#0B1020` | Text/icon on primary (4.83 / 5.62) |
| `--primary-text` | `#5B4AD6` | `#A79BFF` | Primary-coloured text/links on surface (6.18 / ~7+) |
| `--primary-soft` | `#F3F1FF` | `rgba(139,120,255,0.14)` | Soft badges, selected nav bg |
| `--accent` | `#16A6B2` | `#54D6DF` | Accent fill/graphic (do **not** use as normal text on light) |
| `--accent-text` | `#0E7C86` | `#54D6DF` | Text-safe accent (4.95 / 10.19) |
| `--accent-soft` | `#EFFBFD` | `rgba(84,214,223,0.12)` | Soft cyan backgrounds |
| `--accent-foreground` | `#FFFFFF` | `#062A2E` | Text/icon on accent fill (light fill needs bold/large text; prefer dark text `#062A2E` on light cyan-300 for buttons if used) |
| `--ring` | `#6D5CE8` | `#8B78FF` | Focus ring (3:1+ against both bg/surface) |
| `--success` / `--success-soft` / `--success-text` | `#15803D` / `#ECFDF5` / `#15803D` | `#34D399` / `rgba(52,211,153,.12)` / `#34D399` | Status |
| `--warning` / `--warning-soft` / `--warning-text` | `#B45309` / `#FFFBEB` / `#B45309` | `#FBBF24` / `rgba(251,191,36,.12)` / `#FBBF24` | Possible distraction, alerts |
| `--danger` / `--danger-soft` / `--danger-text` | `#DC2626` / `#FEF2F2` / `#B91C1C` | `#F87171` / `rgba(248,113,113,.12)` / `#F87171` | Destructive actions only |
| `--chart-1 … --chart-4` | `#6D5CE8`, `#0E7C86`, `#B45309`, `#64748B` | `#8B78FF`, `#54D6DF`, `#FBBF24`, `#94A3B8` | Charts (always paired with legend/labels) |
| `--gradient-hero` | `linear-gradient(135deg, rgba(109,92,232,.14), rgba(22,166,178,.10) 55%, transparent 85%)` | `linear-gradient(135deg, rgba(139,120,255,.22), rgba(84,214,223,.10) 55%, transparent 85%)` | Landing/auth ambient only |
| `--shadow-sm` | `0 1px 2px rgba(17,24,39,.06), 0 1px 3px rgba(17,24,39,.08)` | `0 1px 2px rgba(0,0,0,.35)` | Cards (subtle) |
| `--shadow-md` | `0 8px 24px rgba(17,24,39,.08)` | `0 8px 24px rgba(0,0,0,.35)` | Popovers, dropdowns |
| `--shadow-lg` | `0 24px 64px rgba(17,24,39,.16)` | `0 24px 64px rgba(0,0,0,.5)` | Modals, mobile sheets |

**Rules**
- Light primary `#6D5CE8` is AA for white text (4.83). For body-size violet *text* on `--bg`, use `--primary-text` (`#5B4AD6`, 5.83–6.18). Accent cyan `#16A6B2` is **not** text-safe on light (2.94) — use `--accent-text` (`#0E7C86`) for text/links or keep cyan to graphics/fills (large decorative elements only).
- Dark primary `#8B78FF` uses **dark** foreground `#0B1020` (5.62); white on dark primary fails (3.37) and is forbidden.
- Never convey state by colour alone: pair with icon, label, or shape.
- Gradients only as ambient hero/auth backgrounds and logo mark, kept low-opacity and non-essential.

### 2.4 Theme mechanics

- `<html data-theme="light|dark">` + `color-scheme` property; CSS variables on `:root` (light), `:root[data-theme="dark"]`, and `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { … } }` (system default without JS).
- **CSP constraint:** production CSP forbids inline scripts (`script-src 'self' 'wasm-unsafe-eval'`). To avoid a theme flash, load a tiny external `/theme-init.js` (in `public/`, same-origin) in `<head>` that reads the cached preference (`localStorage` key `focusmind:theme` = `system|light|dark`, non-sensitive) and sets `data-theme` before first paint; once signed in, the account preference (settings) is authoritative and updates the cached mirror. Default = `system`.
- `AppearanceSettings` (Settings → Appearance) offers 3-way segmented control (System / Light / Dark) with an inline preview swatch; public/auth headers expose a cycle icon button labelled “Switch theme (current: System)”.
- Charts (Recharts) receive colours from tokens via `getComputedStyle` or CSS vars (`stroke="var(--chart-1)"`, tooltip bg `--surface-raised`, border `--border`).
- Theme changes never animate the whole page (optional 120 ms colour transition on interactive elements only).

---

## 3. Typography

### 3.1 Families
- **Inter** (variable, self-hosted via `@fontsource-variable/inter` or local woff2 in `public/fonts/`; `font-display: swap`): all UI copy, headings, buttons, forms, paragraphs.
- **JetBrains Mono** (variable/weights 400–600, self-hosted): timers, numeric metrics/KPIs, durations, scores, code-like values. Tabular figures (`font-variant-numeric: tabular-nums`) wherever numbers change live.
- Fallbacks: `Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`; `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`.
- No external font CDN requests (privacy/CSP); add fonts as pinned packages or self-hosted files, include licenses in third-party notices.

### 3.2 Scale

| Token | Size / line-height | Weight | Tracking | Usage |
| --- | --- | --- | --- | --- |
| `display-xl` | 60 / 64 px (clamp 40→60) | 650 | −0.03em | Landing hero H1 only |
| `display-lg` | 44 / 48 px | 650 | −0.025em | Page heroes (`/features` etc.) |
| `h1` | 36 / 42 px | 620 | −0.02em | App page titles |
| `h2` | 28 / 34 px | 600 | −0.015em | Section headings |
| `h3` | 20 / 28 px | 600 | −0.01em | Card titles |
| `h4` | 17 / 24 px | 600 | 0 | Subsections, labels |
| `body-lg` | 18 / 28 px | 400 | 0 | Hero description, lead paragraphs |
| `body` | 16 / 24 px | 400 | 0 | Default |
| `body-sm` | 14 / 20 px | 400/500 | 0 | Secondary text, table cells, nav |
| `caption` | 12 / 16 px | 500 | 0.01em | Metadata, badges, overlines |
| `metric-xl` | 44–56 / 1.05 | 600 (JetBrains Mono) | −0.02em | Timer in Focus HUD |
| `metric-lg` | 30 / 36 px | 600 (mono) | −0.01em | Stat cards |
| `metric-md` | 20 / 28 px | 500 (mono) | 0 | Inline metrics, score breakdown |

Responsive: hero H1 `clamp(2.25rem, 6vw, 3.75rem)`; app `h1` 28 px mobile → 36 px desktop; body remains 16 px mobile. Overlines/eyebrows: 12 px uppercase 0.08em tracking muted or accent-text.

---

## 4. Spacing, layout, radius, elevation

### 4.1 Spacing (4 px base)
`0, 1(4), 2(8), 3(12), 4(16), 5(20), 6(24), 8(32), 10(40), 12(48), 16(64), 20(80), 24(96)`. Component padding: compact controls 8–12 px horizontal, 8–10 px vertical; cards 20–24 px; sections 64–96 px desktop, 48–56 px mobile; grid gutters 16–24 px.

### 4.2 Breakpoints & containers
`sm 640`, `md 768`, `lg 1024`, `xl 1280`, `2xl 1536`. Public container max-width 1200 px + 24 px gutters (16 px mobile); app content max-width 1280 px. Auth card max-width 440 px; onboarding card max-width 720 px (wide steps 880 px); modal max-width 440–520 px.

### 4.3 Radius (8–16 px rule)
`--radius-sm: 8px` (inputs, badges in rectangular form, small buttons), `--radius-md: 10px` (buttons, nav items), `--radius-lg: 12px` (cards), `--radius-xl: 16px` (modals, large panels, product preview frames); `9999px` only for pills/avatars/icon circles (explicit pill CTAs, status chips, switches).

### 4.4 Elevation
- Level 0: flat hairline border `--border` on `--surface`.
- Level 1: `--shadow-sm` for interactive cards on hover only (subtle).
- Level 2: `--shadow-md` for dropdowns/popovers/tooltips.
- Level 3: `--shadow-lg` for modals/drawers.
- Avoid heavy shadows; dark theme relies on surface tone + borders instead of shadow.

### 4.5 Motion
- Durations: 120 ms (micro), 180 ms (standard), 280 ms (overlays); easing `cubic-bezier(0.2, 0, 0, 1)`.
- Allowed: hover/press colour/border transitions, dropdown/popover fade+4 px translate, drawer slide, modal scale 0.98→1, progress bar width, chart entry once, skeleton shimmer, live-status pulse (slow, soft).
- Forbidden: perpetual bouncing/pulsing CTAs, parallax, autoplay video, long entrance delays, colour-only feedback.
- `prefers-reduced-motion: reduce`: durations → 0.01 ms; disable transforms/shimmer/pulse; charts render without animation.

---

## 5. Component library

All components live under `src/components/ui/` and consume **tokens only** (no hard-coded hex/slate/blue classes in new code). Each supports `className` passthrough and forwards refs where relevant. Co-located tests recommended.

### 5.1 Button (`Button`, `buttonClasses`)

| Variant | Surface | Text/Icon | Border | Hover | Active |
| --- | --- | --- | --- | --- | --- |
| `primary` | `--primary` | `--primary-foreground` | none | `--primary-hover` | `--primary-active` |
| `secondary` | `--surface` | `--text` | 1 px `--border-strong` | `--surface-hover` | `--surface-active` |
| `ghost` | transparent | `--text-muted` | none | `--surface-hover` + `--text` | `--surface-active` |
| `destructive` | `--danger` | white (light) / `#1F0A0A` (dark) | none | darker/lighter shade token `--danger-hover` | `--danger-active` |
| `outline-accent` (optional) | transparent | `--accent-text` | 1 px `--accent-text` | `--accent-soft` | — |

- Sizes: `sm` 32 px height / 12–14 px text / 8–12 px padding / radius 8; `md` 40 px / 14 px / 16 px padding / radius 10; `lg` 48 px / 16 px / 24 px padding / radius 10. Touch targets ≥ 44 px achieved with min-height on mobile (`md` → 44 px, `sm` → 36 px + hit area).
- States: **hover**, **focus-visible** (2 px `--ring` outline, 2 px offset), **active** (slight translateY(0.5px) or darker token), **disabled** (opacity 0.5, `cursor:not-allowed`, `aria-disabled` where non-button), **loading** (spinner + label “Creating account…”, `aria-busy`, disabled, fixed width to avoid shift).
- Icon support: leading/trailing Lucide 16–18 px; icon-only `IconButton` 36/40 px square with `aria-label` + optional tooltip.

### 5.2 Inputs & form controls

- **TextInput / PasswordInput / EmailInput:** height 44 px (mobile 48), radius 10, background `--surface`, border 1 px `--border-control`, text 16 px (14 on desktop compact variants; inputs in auth remain 16 px on mobile to avoid zoom), placeholder `--text-subtle` (never the only label). Label above (14 px/500 `--text`), optional hint 12–13 px `--text-muted`, error 13 px `--danger-text` with AlertCircle icon.
- States: default; hover (`--border-strong`); **focus** (`border-color: --primary` + 3 px soft ring `color-mix(in srgb, var(--ring) 25%, transparent)` + outline none but visible ring); **error** (`border-color: --danger`, icon, `aria-invalid="true"`, `aria-describedby` pointing to hint/error ids); **disabled** (`--surface-hover` bg, `--text-subtle`, `cursor:not-allowed`, opacity .7); **read-only**.
- PasswordInput has trailing ghost icon button Eye/EyeOff with `aria-label="Show password"/"Hide password"`, `aria-pressed`; does not submit form.
- **Textarea** same styling, min-height 96 px; **Select** uses custom chevron with native `<select>` for reliability (44 px, same borders); **Checkbox** 18 px rounded 4 px, label 14 px, checked `--primary` with white check; **RadioCard** for onboarding preferences (bordered surface, selected `--primary-soft` + `--primary` border + check icon); **Switch** 40×24 px with `role="switch"`, checked `--primary`; **SegmentedControl** for theme/period (container `--surface-hover`/`--bg-subtle`, active `--surface` + shadow-sm + `--text`, inactive `--text-muted`; `role="radiogroup"` or tablist semantics).
- Validation message: `<p id="…-error" className="… text-[13px] text-[var(--danger-text)]">` with icon; form-level banner uses Alert component. Field group wrapper `FormField` handles label/hint/error ids.

### 5.3 Card
- `Card` = `--surface`, 1 px `--border`, radius 16 px (feature cards 16, compact stat cards 12–16), padding 24 (20 mobile), `--shadow-sm` optional; header (title h3 17–20 px + description 14 px `--text-muted`), content, footer with top hairline or action row. Interactive card hover: `--border-strong` + `--shadow-sm` + translateY(-1px) (reduced-motion safe).
- `StatCard`: label (12–13 px uppercase muted), value (JetBrains Mono 30–36 px, tabular), hint 12–13 px, optional icon chip (32 px rounded-lg `--primary-soft`/`--accent-soft`), optional trend/delta with semantic colour + arrow + accessible label. No fake deltas.

### 5.4 Badge / Chip / Pill
- Variants: `neutral` (`--surface-hover`, `--text-muted`, border `--border`), `primary` (`--primary-soft`, `--primary-text`), `accent` (`--accent-soft`, `--accent-text`), `success`, `warning`, `danger`, `outline`. Sizes sm (20 px, 11–12 px) / md (24 px, 12 px); radius 9999; optional dot or Lucide 12 px icon. Never colour-only meaning.

### 5.5 Alert (inline banner)
- Variants info/warning/danger/success with soft background, strong border (1 px semantic 30% mix), icon, title, body, optional actions (Retry/Close). `role="alert"` for danger/error, `role="status"` for info. Radius 12 px, padding 12–16 px.

### 5.6 Toast (`ToastProvider` / `useToast` + `ToastHost`)
- Types success/info/warning/error. Placement bottom-right desktop; bottom-center above safe area mobile (stack ≤3). `role="status"` polite; error with action `role="alert"`. Auto-dismiss 5 s (success/info), 8 s warning, persistent errors with manual dismiss; pause on hover/focus. Close button `aria-label="Dismiss notification"`. Motion: slide+fade 180 ms; reduced motion instant.
- Replaces ad-hoc session alert region while keeping the dedicated **visual alert toast** for Focus Engine events (persistent until dismissed, distinct warning styling, `role="alert"`).

### 5.7 Modal / Dialog (`Modal`, `ConfirmDialog`)
- Overlay `rgba(2,6,23,0.55)` + `backdrop-filter: blur(4px)`; panel `--surface-raised` radius 16 px, max-width 480 px (confirm 420), padding 24; title h2 20 px, description 14 px muted, footer actions right-aligned (Cancel secondary + confirm primary/destructive).
- Behaviours: focus trap, initial focus on least-destructive control/title, Escape closes (unless processing), backdrop click closes only for non-destructive info; focus returns to trigger; `aria-modal="true"`, `role="dialog"`, `aria-labelledby`/`aria-describedby`; body scroll locked. Danger confirmation requires explicit button press (for delete-all also a checkbox “I understand my local history will be permanently deleted”).
- Used for: end-session confirm, delete local data, delete account, sign-out-with-active-session, image-free camera help.

### 5.8 Dropdown / Menu (`Dropdown`, `AccountMenu`)
- Trigger button with `aria-haspopup="menu"`, `aria-expanded`; menu panel `--surface-raised`, radius 12, `--shadow-md`, 1 px `--border`, padding 6 px, min-width 200 px; items 36–40 px rows radius 8, hover `--surface-hover`, destructive items `--danger-text`; separators `--border`; keyboard: ArrowUp/Down, Home/End, Enter/Space, Escape closes + returns focus, typeahead optional; click outside closes. Sub-menus not needed (flat structure).
- Account menu: signed-in email (non-interactive header), Settings, Appearance theme sub-options or link, Sign out.

### 5.9 Tooltip
- Dark `#0F172A` on light / `--surface-raised` on dark with border, white/near-white text 12 px, radius 8, padding 6–8 px, max-width 240 px, 200 ms delay open, hide on Escape/blur; appears on hover **and** focus; never wraps interactive content; `role="tooltip"` + `aria-describedby`. Icon-only buttons keep `aria-label` regardless of tooltip.

### 5.10 Tabs & navigation
- **Tabs:** underline style in app (2 px accent border, active `--text`, inactive `--text-muted` hover `--text`), pill segmented style for filters; `role="tablist"`, arrow-key navigation, `aria-selected`.
- **Sidebar nav item:** 40 px height, radius 10, icon 18 px, label 14 px/500, gap 12; default `--text-muted`, hover `--surface-hover` + `--text`, active `--surface-active` + `--primary-text` + 3 px left accent bar or icon tint; `aria-current="page"`. Section label 11–12 px uppercase tracking 0.08em `--text-subtle`.
- **Public header:** height 68 px, sticky, glass bg + hairline border after scroll; desktop links 36 px pill hover; mobile drawer (full-height sheet from right or full-screen overlay) with grouped links 48 px tall, theme toggle row, Sign in secondary + Start focusing primary at bottom; focus trap/Escape/backdrop/route-change close; body scroll lock.
- **Breadcrumb:** “Settings / Appearance” 13 px muted with `/` separators, last crumb `--text`.
- **Pagination:** ghost icon buttons Prev/Next 36 px + “Page 2 of 5” mono/caption; disabled states.
- **Skip link:** first focusable element; visually hidden until focus; `--primary` bg + `--primary-foreground` text, radius 8, top-left 12 px.

### 5.11 Skeleton & Progress
- Skeleton: `--surface-hover`/`--border` base, radius inherit, shimmer 1.6 s linear infinite (disabled under reduced motion; pulse opacity fallback); mirrors final layout (text lines, card, chart block, table rows); `aria-hidden="true"` while container has `role="status" aria-label="Loading…"`.
- Progress bar: 6–8 px track `--surface-hover`, fill `--primary` (or state colour), radius 9999, `role="progressbar"` with aria values.
- Score ring: SVG circle 120–140 px, 8–10 px stroke, track `--border`, progress gradient `--primary → --accent` (or state), center number mono 32–40 px + “/ 100” caption; `role="img"` + `aria-label="Focus score 82 out of 100"`; insufficient data shows dashed ring + “—”.

### 5.12 Privacy chip / live status
- `PrivacyChip`: pill, `--success-soft` bg + `--success-text` text + ShieldCheck 14 px, label “Processed on this device”; when camera off: neutral `--surface-hover` + `--text-muted` + CameraOff. During active camera also amber global banner (`--warning-soft`, `--warning-text`) with Stop button (preserves existing safety pattern, restyled with tokens).
- Live dot: 8 px `--accent`/`--success` dot with soft 2 s pulse (disabled reduced motion) + text label.

### 5.13 Theme toggle, Stepper, EmptyState, Table, Accordion, ChartCard
- **ThemeToggle:** icon button cycling System→Light→Dark or segmented control; accessible name announces next/current state; toast optional.
- **Stepper (onboarding):** top progress bar + “Step 3 of 8” caption, step title h2, optional step dots (completed = `--primary`, current = outline, upcoming = `--border`); Back ghost left, Continue primary right in sticky bottom bar (safe-area padding).
- **EmptyState:** centered max-width 420 px; 48 px icon in 64 px soft circle (`--primary-soft` or `--accent-soft`), title 18 px/600, description 14 px muted, primary action.
- **Table:** header 12 px uppercase muted on `--bg-subtle`/transparent, rows 48–56 px with hairline dividers, hover `--surface-hover`, selected row `--surface-active` + left 2–3 px accent; numeric columns mono + right aligned; sticky header on scroll; horizontal scroll wrapper with `role="region" aria-label` + tabindex on mobile; actions via ghost icon buttons with labels.
- **Accordion (FAQ):** rows separated by hairline; trigger button full-width 48–56 px with h3 16–17 px and Plus/Minus/Chevron rotate 180°; panel padding-bottom 16 px; `aria-expanded` + `aria-controls`; one or multiple open allowed (FAQ: multiple allowed, first closed by default).
- **ChartCard:** title + subtitle + inline legend + optional menu; responsive height 220–280 px; gridlines `--border`; axis text 12 px `--text-subtle`; tooltip `--surface-raised` + `--border` + shadow-md; includes accessible description/table toggle.

---

## 6. Accessibility specification

- Target **WCAG 2.2 AA**; contrast checked in §2.3 (body ≥ 4.5:1, large ≥ 3:1, control boundaries/rings ≥ 3:1).
- **Focus:** `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; border-radius: inherit; }` — never `outline: none` without replacement ring. Focus ring visible on dark/light.
- **Keyboard:** every action reachable; logical DOM order; skip link; modal/drawer focus trap + restore; menu arrow-key support; Escape closes top overlay; `Enter` submits forms; no keyboard traps.
- **Semantics:** landmarks (`header`, `nav`, `main`, `footer`, `aside`); one `h1`; labelled sections; buttons vs links correct; `aria-current`, `aria-expanded`, `aria-controls`, `aria-invalid`, `aria-describedby`, `aria-live`.
- **Forms:** persistent labels, autocomplete attributes, no placeholder-only labels, errors announced and linked, password managers/paste allowed, clear success states.
- **Motion:** `prefers-reduced-motion`; no autoplay video; no flashing.
- **Zoom & reflow:** 200% zoom usable; no horizontal scroll at 320 CSS px width; responsive breakpoints tested at 390/768/1024/1280/1440.
- **Targets:** ≥ 44×44 px touch on mobile (icon buttons in dense desktop tables 32–36 px with spacing).
- **Colour independence:** state icons + labels; charts have textual summaries/table alternatives.

---

## 7. Implementation blueprint (to execute after approval)

1. **Tokens & fonts:** replace `src/index.css` base with token definitions (light/dark/system), typography, focus ring, reduced motion; add self-hosted Inter + JetBrains Mono; add `/public/theme-init.js`; `index.html` `<html lang>` per language decision, no inline scripts.
2. **Theme provider:** `src/app/providers/ThemeProvider.tsx` (`theme`, `resolvedTheme`, `setTheme`), persists to user settings (per account) + localStorage mirror; listens to `matchMedia('(prefers-color-scheme: dark)')` in system mode; tests.
3. **UI primitives:** add `Input`, `PasswordInput`, `FormField`, `Textarea`, `Select`, `Checkbox`, `RadioCard`, `Switch`, `SegmentedControl`, `Modal`, `ConfirmDialog`, `Dropdown`, `Tooltip`, `ToastProvider/Host`, `Tabs`, `Accordion`, `Stepper`, `Progress`, `ScoreRing`, `ThemeToggle`, `PrivacyChip`, `MobileDrawer`, `SkipLink`, `AppSidebar/Topbar`, `PublicHeader/Footer`, `EmptyState` refresh; refactor existing `Button`, `Badge`, `Alert`, `Card`, `Skeleton` to tokens.
4. **Token migration:** replace hard-coded `text-slate-*`/`bg-blue-*`/`bg-white` etc. in existing pages/components with semantic token classes (`bg-[var(--surface)]`, `text-[var(--text)]`, etc. or Tailwind `@theme` aliases) — incremental per page while tests stay green.
5. **Charts:** Recharts theme wrapper reading CSS variables; responsive containers; legend/table a11y.
6. **Docs:** keep `DESIGN_SYSTEM.md` updated with any new component token/recipe; track deviations in implementation PR notes.

**Acceptance for the design system:** every screen in `PAGE_SPECIFICATIONS.md` built only from documented tokens/components; visual + a11y + responsive QA passes in both themes at all five viewports; zero raw palette classes in new/redesigned code (allow-list via lint rule or review).
