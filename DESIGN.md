# BharatYatra Design System (`DESIGN.md`)

> Design Read: Multi-role travel marketplace (Tourist) and operations portal (Agency & Admin) across India, in a warm-stone editorial & operational style, `Dial: ENERGY 1 / RHYTHM 2 / MOTION 1`.

## 1. Visual Identity & Dials

- **ENERGY 1 (Calm Utility):** Clean 1px structural borders, restrained contrast, zero glowing halos, zero promotional banners or decorative badges.
- **RHYTHM 2 (Structured Breaks):** Storefront views pair editorial destination imagery with structured comparison lists and a sticky linear price calculator; Agency and Admin views pair compact KPI metric strips with filterable operational tables (and stacked mobile cards).
- **MOTION 1 (State-Only Feedback):** Explicit 150ms `color`, `background-color`, and `border-color` transitions on hover/focus/active states. Zero `transition-all`, zero `hover:scale-*`, zero `hover:-translate-y-*`, and zero looping pulses. Respects `prefers-reduced-motion: reduce`.

## 2. Color Tokens (WCAG AA Verified)

Every text pairing meets `>= 4.5:1` for normal text and `>= 3.0:1` for large text (`18px+`) and interactive control boundaries.

### Surfaces & Borders

| Token | Tailwind Utility | Light Mode | Dark Mode | Purpose |
|---|---|---|---|---|
| `--surface-canvas` | `bg-canvas` | `#FAF8F5` | `#11100E` | Page background canvas |
| `--surface-card` | `bg-card` | `#FFFFFF` | `#191815` | Primary cards, tables, modals, sticky header |
| `--surface-subtle` | `bg-subtle` | `#F3F0EA` | `#211F1B` | Nested panels, table headers, secondary callouts |
| `--surface-well` | `bg-well` | `#EBE6DD` | `#141311` | Segmented tab tracks (`AuthPage`, `ThemeToggle`, admin tabs) |
| `--surface-input` | `bg-input` | `#FFFFFF` | `#141311` | Form inputs, selects, and textareas (distinct from disabled wells) |
| `--surface-elevated` | `bg-elevated` | `#FFFFFF` | `#262420` | Active segmented tab, hover states, popovers |
| `--border-subtle` | `border-line` | `#E4DFD5` | `#2E2B26` | Card outlines, hairline row dividers, header border |
| `--border-control` | `border-control` | `#8C8478` | `#6E685E` | Inputs, selects, secondary button outlines (`>= 3.0:1` non-text contrast) |

### Ink Hierarchy

| Token | Tailwind Utility | Light Mode | Dark Mode | Contrast Verified |
|---|---|---|---|---|
| `--ink-primary` | `text-ink` | `#171614` | `#F4F1EA` | `17.06:1` / `16.86:1` on canvas; `18.08:1` / `15.74:1` on card |
| `--ink-secondary` | `text-ink-secondary` | `#57534E` | `#C9C3B8` | `7.63:1` / `10.13:1` on card; `6.71:1` / `9.39:1` on subtle |
| `--ink-muted` | `text-ink-muted` | `#6B655E` | `#A09A8E` | `5.76:1` / `6.34:1` on card; `5.06:1` / `5.88:1` on subtle |

### Brand Accent (Terracotta)

| Token | Tailwind Utility | Light Mode | Dark Mode | Usage & Contrast |
|---|---|---|---|---|
| `--brand-accent` | `bg-accent` / `border-accent` | `#C24724` | `#E8724F` | Primary action fill, active focus ring, brand icon badge |
| `--brand-accent-hover` | `hover:bg-accent-hover` | `#A83B1C` | `#F08565` | Hover state for primary terracotta controls |
| `--brand-accent-ink` | `text-accent-ink` | `#FFFFFF` | `#141311` | Label text inside `--brand-accent` buttons (`4.98:1` Light / `6.15:1` Dark) |
| `--brand-link` | `text-accent-link` | `#B8401E` | `#E8724F` | Text links & inline price highlights (`5.54:1` on card / `4.87:1` on subtle in Light; `5.88:1` in Dark) |

*Note: Tokens are registered via `@theme inline` in `src/index.css`. Never render white `#FFFFFF` text on `#D95D39` or `#E8724F` (fails 4.5:1 AA). Always pair Light buttons with `#C24724` + `#FFFFFF`, and Dark buttons with `#E8724F` + `#141311`.*

### Semantic Status Palette

| Status | Light Mode (Ink / Bg / Border) | Dark Mode (Ink / Bg / Border) | Used For |
|---|---|---|---|
| Success / Live | `#047857` / `#ECFDF5` / `#A7F3D0` | `#6EE7B7` / `#182922` / `#265441` | `CONFIRMED`, `Online Now`, `Pure Veg`, `LISTED` |
| Info / Agency | `#0369A1` / `#F0F9FF` / `#BAE6FD` | `#7DD3FC` / `#172530` / `#264964` | `COMPLETED`, `AGENCY` role |
| Warning | `#92400E` / `#FFFBEB` / `#FDE68A` | `#FCD34D` / `#2A2316` / `#594520` | `Veg & Non-Veg`, `ADMIN` role, cold-start alert |
| Danger / Revoked | `#B91C1C` / `#FEF2F2` / `#FECACA` | `#FCA5A5` / `#2B1A19` / `#5F2B28` | `Non-Veg`, `Revoked`, destructive actions, form errors |
| Neutral / Offline | `#57534E` / `#F3F0EA` / `#D6CFC4` | `#C9C3B8` / `#25231E` / `#3E3A33` | `Offline`, `CANCELLED`, `TOURIST` role, `PAUSED` |

## 3. Typography & Numeric Alignment

- **Font Stacks:** System geometric/humanist sans (`system-ui, -apple-system, sans-serif`) for UI prose; monospace (`ui-monospace, SFMono-Regular, Menlo, monospace`) for structured identifiers.
- **Scale & Weights:**
  - Page `h1`: `text-2xl sm:text-3xl font-semibold tracking-tight` (`24px` to `30px`, weight `600`).
  - Section `h2`: `text-lg sm:text-xl font-semibold` (`18px` to `20px`, weight `600`).
  - Card title `h3`: `text-base font-semibold` (`16px`, weight `600`).
  - Body / Table cell: `text-sm` (`14px`, weight `400`–`500`).
  - Metadata / Labels: `text-xs font-medium` (`12px`, sentence case, zero wide-tracked decorative uppercase eyebrows above headings).
- **Tabular Monospace (`font-mono tabular-nums`):** Required on all INR amounts (`₹45,000`), booking references (`TRP-...`), calendar dates, traveler counts, durations (`5D / 4N`), ratings, and KPI counters.

## 4. Geometry, Spacing & Elevation

- **Border Radii:**
  - Controls (buttons, inputs, selects, tabs, dropdowns, filter chips): `rounded-lg` (`8px`).
  - Containers (cards, KPI strips, table shells, modals, slide-over drawers, photo frames): `rounded-xl` (`12px`).
  - Status badges and presence dots: `rounded-full` (`9999px`) strictly for compact functional indicators (`Online Now`, `Pure Veg`, `CONFIRMED`).
- **Spacing Scale:** Multiples of `4px` (`8px` tight control gaps, `12px` form row gaps, `16px–20px` card internal padding, `24px` section spacing). Internal group spacing is always tighter than outer section gaps.
- **Elevation:** Crisp `1px` `--border-subtle` boundaries on flat cards. Reserve subtle neutral shadow (`shadow-sm` / `shadow-lg`) exclusively for modals, slide-over drawers, and the mobile navigation drawer. Zero `backdrop-blur` glass stacking.

## 5. Responsive Breakpoints & Interaction States

- **Screen Coverage (`360px` to `1536px+`):** Zero horizontal page overflow (`overflow-x: clip` on `body`, `min-w-0` on flex/grid children).
- **Data Views:** Stacked summary cards on `< lg` (`< 1024px`) and aligned semantic `<table>` layouts on `>= lg`.
- **Tap Targets:** Minimum `40px` height (`min-h-10`) on desktop/tablet controls and `44px` (`min-h-11`) on mobile actions, drawer links, and steppers.
- **Modals & Drawers:** Bottom-sheet (`rounded-t-xl`) on `< sm` with `max-h-[90dvh] overflow-y-auto`, centered dialog (`rounded-xl`) on `>= sm`. Must support `role="dialog"`, `aria-modal="true"`, `Escape` to close, and explicit close button `aria-label`.
- **Keyboard, Focus & Cursor:** Base CSS sets `cursor: pointer` on enabled interactive elements (`button`, `a[href]`, `select`, `label[for]`) and `cursor: not-allowed` on `:disabled`. Visible `2px` `--brand-accent` outline (`outline-offset: 2px`) on `:focus-visible`.

## 6. Copy & Domain Integrity Rules

- **Banned:** Exclamation marks (`!`), em dashes (`—`), marketing buzzwords (`Curated`, `Seamless`, `Effortless`, `Transparent pricing`), `Sparkles` icons, decorative emoji, and redundant uppercase eyebrow labels above page titles.
- **Preserved:** `Online Now / Offline / Revoked` presence indicators with status dots, `Pure Veg / Non-Veg / Veg & Non-Veg` badges, `TRP-...` reference codes, `ThemeContext` 3-way switcher (`light`, `dark`, `system`), and existing API/auth/React Query boundaries.
