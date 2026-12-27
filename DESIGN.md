# Substation DC Battery Sizing UI

The web interface is synced 1:1 with the live portfolio design system (`https://engineer-portofolio-v2.vercel.app/`, GitHub `main` @ `903aa70`, `data-world="a"`). The master portfolio header (`h-16` frosted glass, animated sliding active pill on `Calculators`, `Ctrl K` command palette, Light/Dark toggle, and `Contact` CTA) pairs with a slim `h-11` DC Battery Sizing Pro workspace bar (`Saved Projects | Input & Config | Output | Information | + New Calculation`) and the 4-column portfolio footer.

## Color tokens

`src/app/globals.css` defines the live portfolio palette and maps every semantic utility via Tailwind v4 `@theme inline`, so utilities resolve dynamically at the element where they are used. This also lets a pure-white `.pdf-strict` dossier sheet sit inside a dark output workspace.

| Property | Light (`data-mode="light"`) | Dark (`data-mode="dark"`) | Tailwind utility role |
| --- | --- | --- | --- |
| `--bg` | `#fbfcfe` | `#0a0f18` | `bg-canvas` |
| `--surface` | `#ffffff` | `#111927` | `bg-surface` |
| `--surface-elevated` | `#f3f6fb` | `#182336` | `bg-surface-elevated`, `bg-surface-subtle` |
| `--ink` | `#0f172a` | `#f1f5f9` | `text-ink`, `text-ink-primary` |
| `--ink-strong` | `#061124` | `#ffffff` | `text-ink-strong`, `text-brand-title` |
| `--ink-muted` | `#475569` | `#a6b4c8` | `text-ink-muted` |
| `--border` | `#dbe3ef` | `#223047` | `border-line` |
| `--border-strong` | `#b9c7db` | `#374c6e` | `border-line-strong`, `border-border-strong` |
| `--accent` | `#0050c8` | `#2f7cf0` | `bg-brand`, `bg-accent` |
| `--accent-hover` | `#003e9e` | `#468ef7` | `hover:bg-brand-hover` |
| `--accent-bright` | `#0050c8` | `#60a5fa` | `text-accent-bright`, `text-brand-bright`, focus rings |
| `--accent-vivid` | `#015eea` | `#3b82f6` | Cobalt brand glow accents |
| `--accent-soft` | `#e7f0fe` | `rgba(96, 165, 250, 0.16)` | `bg-accent-soft`, `bg-brand-light` |
| `--header-bg` | `rgba(251, 252, 254, 0.84)` | `rgba(10, 15, 24, 0.80)` | Frosted glass header (`--header-blur: 16px`) |
| `--amber` | `#a15206` | `#f59e0b` | `text-warn-fg`, warning text |
| `--amber-bright` | `#b45309` | `#fbbf24` | Warning emphasis |
| `--danger` | `#b91c1c` | `#f87171` | `text-fail-fg`, destructive actions |

Filled primary buttons (`bg-brand`) pair with crisp `#ffffff` (`text-on-brand` / `text-white`) and `on-brand` focus outlines, matching the live portfolio `Contact` and `Start a Scope` CTAs. PASS, WARN and FAIL retain explicit labels and icons alongside their mode-specific tokens (`--pass-ink`/`--pass-bg`, `--amber`/`--warn-bg`, `--danger`/`--fail-bg`).

## Radii & motion tokens

| Token | Value | Usage |
| --- | --- | --- |
| `--nav-radius` | `10px` | Navbar sliding pill, `Ctrl K` trigger, theme toggle, Contact CTA, workspace tabs |
| `--radius-card` | `14px` | Cards, panels, and command palette dialog |
| `--radius-control` | `9px` | Inputs, icon buttons, footer email copy button, badges |
| `--radius-pill` | `9999px` | Pill CTAs (`Start a Scope`), mobile drawer items, status pills |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Sliding nav pill, `.btn-press`, `.card-lift` |

## Mode selection & Command Palette

The root layout sets `html[data-world="a"][data-mode="light" | "dark"]` before first paint via an inline bootstrap script reading `localStorage.alif_v3_mode` (defaulting to `'light'`, matching `portfolio-ref`). `WorldProvider` manages reactive theme toggles, cross-tab `storage` synchronization, and the global `Ctrl+K` / `Cmd+K` shortcut for `CommandPalette`.

`CommandPalette` provides instant keyboard-navigable access to:
- Battery Sizing workspace views (`Saved Projects`, `Input & Config`, `Output & Engineering Report`, `Information & Standards`),
- Quick actions (`New Calculation`, Light/Dark theme toggle, `Copy email`),
- Saved local battery projects loaded from IndexedDB/localStorage,
- Live portfolio destinations (`Overview`, `Projects (17)`, `Calculators (7)`, `Research (7)`, `About`, `Contact`).

## Typography and layout chrome

- **Display / Headings / Buttons (`--font-primary` / `font-display`):** Self-hosted `Google Sans` (400–700 normal & italic, latin + latin-ext).
- **Body / Secondary (`--font-body` / `font-secondary` / `font-sans`):** Self-hosted `Open Sans` (400–700 normal & italic, latin + latin-ext), `15px` base / `1.6` line height.
- **Technical / Tabular (`--font-code` / `font-mono`):** Self-hosted `IBM Plex Mono` (400, 500, 600, 700) for numerical inputs, `.tabular-nums`, `.spec` readouts, `.sec-num`, and `kbd` caps.
- **Equations:** KaTeX bundled math fonts with casing/weight protection and `currentColor` fraction bars.

### Header & Workspace Bar
- **Master Header (`h-16`, `sticky top-0 z-50`):** Frosted glass (`backdrop-filter: blur(16px) saturate(150%)`), `border-b border-b-brand/15`, subtle cobalt drop shadow. Left: logo (`/img/logo.svg` light / `/img/logo-white.svg` dark) + two-line wordmark (`Professional Electrical Engineer` / `Alif Fatih`). Right: 5 portfolio links (`Overview`, `Projects`, `Calculators` [active], `Research`, `About`) with animated sliding `bg-accent-soft ring-1 ring-brand/20` indicator pill, vertical divider, `Ctrl K` search button (`kbd-cap`), rotating `Moon`/`Sun` theme toggle, and glowing `Contact →` button.
- **Tool Workspace Bar (`h-11`):** Directly beneath the master header (`border-b border-line bg-surface-elevated`), housing the `DC Battery Sizing Pro` badge, active-project-aware workspace tabs (`Saved Projects`, `Input & Config`, `Output`, `Information`), and `+ New Calculation` action.
- **Mobile Drawer:** Triggered below `md` (`768px`), containing both Battery Sizing Pro workspace navigation and Portfolio links; closes on route change, `Escape` (restoring focus to trigger), outside interaction, or resize to desktop.

### Footer
- Exact 4-column portfolio footer:
  1. **Identity:** Logo mark, `Alif Fatih` / `High-Voltage Electrical Engineer`, substation summary, `Depok, West Java, Indonesia · WIB / UTC+7`.
  2. **Navigation:** Portfolio links with count badges (`Projects 17`, `Calculators 7`, `Research 7`).
  3. **Tools & Standards:** Screening calculators (`Relay TCC`, `DC Battery & Charger`, `Cable Short-Circuit`, `Cable Voltage Drop`) plus active `DC Battery Sizing Pro` highlight.
  4. **Get in Touch:** One-click copyable email button (`itsme.aliffatih@gmail.com`) with `Copied` feedback, `LinkedIn` link, and `Start a Scope →` pill CTA.
- Bottom copyright bar: `© 2026 Muhammad Alif Fatih Rahman` | `500 / 275 / 150 kV GIS & AIS Substation Design · ETAP & PowerFactory`.

## Print and PDF

Dark overrides apply only inside `@media screen`. Every `PdfPageSheet` establishes a self-contained pure-white engineering paper scope via `.pdf-strict` (`#ffffff` background, `#111317` ink, `#0050c8` primary blue accents, `.pdf-warn-box` `#fff3de`/`#a15206`, `.pdf-fail-box` `#fdecec`/`#b91c1c`, zero blur and zero shadows). `@media print` hides `<header>`, `<footer>`, `.no-print` (including the workspace bar and command palette), and `.skip-link`, forces light paper tokens regardless of screen mode, strips blur/shadows, resets screen zoom, and preserves pagination guards.

The downloaded PDF uses a separate HTML document in `src/app/api/export-pdf/route.ts` with embedded print fonts, KaTeX resources, and matching light-only paper styling.

## Workspace layout reference

### Page 1 — Main / Projects Hub (`/`)

- **Alignment:** Left-aligned hero and table — restrained vertical whitespace, zero decorative background blobs or stock illustrations.

### Page 2 — Data Input & Configuration (`/calculator/[id]`)

- **Input Visual Discipline:** User-editable cells carry crisp `--ink-muted` borders (`--radius-control: 9px`) and `--accent-bright` ink for numeric entries; calculated fields (`I = P/V`, bay subtotals, `Kt`) render read-only in `--ink` `IBM Plex Mono`.

### Page 3 — Calculation Output & Exports (`/output/[id]`)

- **Hard Rule on Section 01:** Contains **only** numbered formula sub-labels (`1.1`, `1.2`, …) and pure KaTeX display math equations — zero explanatory prose paragraphs. Explanations and worked numbers live strictly in Sections `02–09` and Page 4.

### Page 4 — Information & Standards Reference (`/info`)

- 8-stage calculation workflow, IEEE 1115-2014 vs. IEEE 485-2020 comparison, standard reference tables, legacy workbook defect guards, verification scope, and attribution.

## Workbook presentation

- **Live formulas only:** Zero hardcoded totals, subtotals, `I = P/V`, `Kt`, section sums, cell counts, or charger currents.
- **Color & font discipline:** Single font family (`Calibri`), primary header fill `#015EEA` with `#FFFFFF` bold text, secondary subheader `#E6F0FD` with `#111827` text, total row `#F3F4F6` with top thin border + bottom medium `#111827` border.
- **Input vs. Formula coding:** Editable inputs styled with `#003399` blue font (+ `#EEF5FF` input fill on assumptions cells); formula cells styled in `#111827` black font.
- **Clean table hygiene:** No merged cells inside sortable/filterable data regions, zero blank separator rows inside a table, frozen header panes, explicit number formats, and A4 print fit (`fitToWidth = 1`, `fitToHeight = 0`).
