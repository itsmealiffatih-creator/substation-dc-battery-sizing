# DESIGN.md — Substation DC Battery Sizing Platform

**Single Source of Truth — Visual Identity, Tokens, Wireframes & Anti-AI-Slop Contract**

| Attribute | Value |
|---|---|
| **Platform Brand** | Aligned to **Muhammad Alif Fatih Rahman \| Electrical Engineer** ([engineer-portofolio-v2.vercel.app](https://engineer-portofolio-v2.vercel.app/)) |
| **Document Status** | Approved Baseline (`Rev 1.0`) |
| **Date** | `2026-12-19` |
| **Companion Spec** | [`PRD_IEEE_Battery_Platform.md`](./PRD_IEEE_Battery_Platform.md) |
| **Design Direction** | Precision Engineering Calculation Instrument (Pure White Canvas, Single Primary Blue `#015EEA`, Hairline Technical Rules, Zero Decorative Slop) |

---

## 1. Brand Alignment & Origin

The visual system is extracted directly from the live production stylesheets and assets of [engineer-portofolio-v2.vercel.app](https://engineer-portofolio-v2.vercel.app/) (`assets/css/styles.css`, `assets/css/tailwind.css`, `assets/img/logo.svg`, and `calculator.html`).

### 1.1 Color Source-of-Truth Note (`#015EEA` vs. `#275CE1`)
- The live CSS source of truth on [engineer-portofolio-v2.vercel.app](https://engineer-portofolio-v2.vercel.app/) defines `brand` as **`#015EEA`** (`rgb(1, 94, 234)`), `brandHover` as **`#014BC0`** (`rgb(1, 75, 192)`), and `brandLight` as **`#E6F0FD`** (`rgb(230, 240, 253)`).
- The uploaded reference screenshot sampled `#275CE1` because of Display P3 → sRGB color-profile capture compression. Per confirmed owner direction, **`#015EEA` is the canonical brand token** across Web UI, Excel `.xlsx`, and PDF `.pdf` outputs.

### 1.2 Brand Mark (`logo.svg` & `logo-white.svg`)
Use the exact geometric lightning-monogram mark from `https://engineer-portofolio-v2.vercel.app/assets/img/logo.svg` — never replace with a generic Lucide lightning icon.

- **ViewBox:** `0 0 640 640` (`fill="none"`).
- **Header (`40 × 40 px`, light surface):** `fill="#015EEA" stroke="#015EEA"`.
- **Footer (`24 × 24 px`, `#111827` surface):** `fill="#FFFFFF" stroke="#FFFFFF"`.
- **PDF EPC Header (optional fallback when client logo is absent):** `#015EEA` fill on `#FFFFFF`.
- **Exact Canonical SVG Geometry:**

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" fill="none">
  <path d="M127.5 206.5L18 471H370L402 408H147.5L163.5 367.5L115 351H308L368.5 288.5H196L211.5 247L165 231H420.5C424.1 231 426.333 229.333 427 228.5C427.667 227.667 488 167.5 488 167.5H76C91 170.5 119.283 184.337 121.5 186C131.5 193.5 128.5 202 127.5 206.5Z" fill="#015EEA" stroke="#015EEA"/>
  <path d="M618 64L339.5 351H459.5L341 575L621 286H503L618 64Z" fill="#015EEA" stroke="#015EEA"/>
</svg>
```

### 1.3 Header & Footer Parity
- **Sticky Top Header (`h-20`, `bg-white`, `border-b border-[#E5E7EB]`):**
  - `2 px` scroll progress hairline (`#energy-bar`) anchored at `bottom: -1px` in `#015EEA`.
  - Left: `logo.svg` (`40 × 40 px`) + **Muhammad Alif Fatih Rahman** (`Archivo` Bold `18 px`, `#111827`) / **Substation DC Battery Sizing** (`IBM Plex Mono` Bold `11 px`, `#015EEA`, tracking `0.08em`).
  - Right (`4` primary navigation items only, matching the 4-page architecture): `Projects` (`/`), `Input & Config` (`/calculator/[id]`), `Output` (`/output/[id]`), `Information` (`/info`), plus a compact right-aligned `#015EEA` button `New Calculation`.
- **Dark Grounded Footer (`bg-[#111827]`, `py-8`, `mt-auto`):**
  - Left: `logo-white.svg` (`24 × 24 px`) + `Muhammad Alif Fatih Rahman` (`#FFFFFF`, `14 px` Bold).
  - Center: `© 2026 Muhammad Alif Fatih Rahman. All rights reserved.` (`#9CA3AF`, `13 px`).
  - Right: LinkedIn icon link (`linkedin.com/in/muhammadaliffatih/`) + compact standards note (`IEEE 1115 / 485 / 946 · IEC 62485-2`).

---

## 2. Color Token System & Verified WCAG 2.2 Contrast Ratios

Every foreground/background pairing below has been mathematically verified against WCAG 2.2 AA (`≥ 4.5:1` normal text, `≥ 3.0:1` large text / UI components).

| Token Name | CSS Variable | Hex | RGB | Role & Strict Usage Limit |
|---|---|---|---|---|
| **Brand Primary** | `--color-brand` | `#015EEA` | `1, 94, 234` | Primary CTA buttons, active nav pill text, `#energy-bar`, `.sec-num` indices, focus rings, SVG primary step trace, Excel header band |
| **Brand Hover** | `--color-brand-hover` | `#014BC0` | `1, 75, 192` | Hover/pressed state for `#015EEA` controls, scrollbar thumb hover, high-contrast link on `#E6F0FD` |
| **Brand Light** | `--color-brand-light` | `#E6F0FD` | `230, 240, 253` | Active navigation background, controlling IEEE section row highlight, Excel editable-input tint (subtle), active stepper pill |
| **Canvas** | `--color-canvas` | `#FFFFFF` | `255, 255, 255` | Primary page background, data table cells, PDF paper surface |
| **Surface Subtle** | `--color-surface-subtle` | `#F9FAFB` | `249, 250, 251` | Table header tint, inactive rail backgrounds, hover rows, alternating zebra stripe (optional) |
| **Footer Dark** | `--color-footer-dark` | `#111827` | `17, 24, 39` | Footer surface only (never dark-mode panels in main body or PDF print) |
| **Ink Primary** | `--color-ink-primary` | `#111827` | `17, 24, 39` | Headings, table computed values, primary labels, Excel formula text (or pure `#000000` in print/Excel) |
| **Ink Secondary** | `--color-ink-secondary` | `#374151` | `55, 65, 81` | Body prose, table descriptions, abstract lead copy |
| **Ink Muted Strong** | `--color-ink-muted-strong` | `#4B5563` | `75, 85, 99` | `.spec` strip keys, table column headers, units |
| **Ink Muted** | `--color-ink-muted` | `#6B7280` | `107, 114, 128` | Disclaimers, timestamps, footer metadata, helper hints |
| **Border Hairline** | `--color-border-hairline` | `#E5E7EB` | `229, 231, 235` | Card/panel outlines, table gridlines, section dividers |
| **Border Input** | `--color-border-input` | `#D1D5DB` | `209, 213, 219` | Text/number/select inputs, inactive button outlines |
| **Excel Input Ink** | `--color-excel-input` | `#003399` | `0, 51, 153` | Editable numeric inputs in Excel `.xlsx` & optional input indicator inside Page 2 cells |
| **Status PASS** | `--color-pass-fg` / `--color-pass-bg` | `#166534` / `#DCFCE7` | `22, 101, 52` / `220, 252, 231` | Compliant checks (`C_selected ≥ Q_req`, `V_load_EOD ≥ V_min`, `I_bf ≤ rating`) |
| **Status WARN** | `--color-warn-fg` / `--color-warn-bg` | `#92400E` / `#FEF3C7` | `146, 64, 14` / `254, 243, 199` | Actionable notices (`Dropper diodes required`, `Temp > 25 °C life warning`, `TEMPLATE` badge) |
| **Status FAIL** | `--color-fail-fg` / `--color-fail-bg` | `#991B1B` / `#FEE2E2` | `153, 27, 27` / `254, 226, 226` | Non-compliant sizing (`C_selected < Q_req`, voltage-window conflict, missing required input) |

### 2.1 Verified Contrast Matrix

| Foreground on Background | Hex Pair | Ratio | WCAG 2.2 Level |
|---|---|---|---|
| White on Brand Primary | `#FFFFFF` on `#015EEA` | `5.54:1` | **AA** |
| Brand Primary on White | `#015EEA` on `#FFFFFF` | `5.54:1` | **AA** |
| White on Brand Hover | `#FFFFFF` on `#014BC0` | `7.58:1` | **AAA** |
| Brand Primary on Brand Light | `#015EEA` on `#E6F0FD` | `4.81:1` | **AA** |
| Brand Hover on Brand Light | `#014BC0` on `#E6F0FD` | `6.59:1` | **AA** |
| Ink Primary on White | `#111827` on `#FFFFFF` | `17.74:1` | **AAA** |
| Ink Secondary on White | `#374151` on `#FFFFFF` | `10.31:1` | **AAA** |
| Ink Muted Strong on White | `#4B5563` on `#FFFFFF` | `7.56:1` | **AAA** |
| Ink Muted on White | `#6B7280` on `#FFFFFF` | `4.83:1` | **AA** |
| PASS text on PASS tint | `#166534` on `#DCFCE7` | `6.49:1` | **AA** |
| WARN text on WARN tint | `#92400E` on `#FEF3C7` | `6.37:1` | **AA** |
| FAIL text on FAIL tint | `#991B1B` on `#FEE2E2` | `6.80:1` | **AA** |

### 2.2 Restraint Rules
- **Single saturated UI accent:** `#015EEA` only. Do not introduce secondary purple, cyan, teal, orange, or neon accents anywhere in chrome, charts, or exports.
- **No gradients anywhere:** Flat fills and crisp `1 px` hairlines exclusively.
- **Status colors earn their place:** Green/Amber/Red appear strictly inside semantic compliance badges, validation error banners, and Excel/PDF `PASS / WARN / FAIL` status cells — never as decorative highlights.

---

## 3. Typography & Mathematical Typesetting Scale

Self-hosted webfonts (matching the portfolio so offline builds and PDF exports never fall back to system Arial/Times):

| Family | Weights Bundled | Role | Key Rules |
|---|---|---|---|
| **`Archivo`** | Variable `100–900` (`archivo-var-latin.woff2`) | Display headings (`h1–h3`), UI labels, prose, buttons, Excel workbook (`Calibri` fallback only if Archivo unavailable inside desktop Excel — see Section 6.2) | `text-wrap: balance` on `h1–h3`; sentence case (no random ALL-CAPS eyebrows); prose line length `≤ 76 ch` |
| **`IBM Plex Mono`** | `400`, `500`, `600` (`ibm-plex-mono-*-latin.woff2`) | Numerical measurements, currents (`A`), capacities (`Ah`), voltages (`V`), `.spec` strips, `.sec-num` indices (`01`, `02`), table numerical cells, doc numbers | Always set `font-variant-numeric: tabular-nums`; right-align numerical columns |
| **`KaTeX` (`KaTeX_Main`, `KaTeX_Math`, `KaTeX_Size*`)** | Bundled CSS + WOFF2 | **Output Section 01 pure mathematical formulas** (Web & PDF) and formula reference blocks on Page 4 | Display-mode centered/left-aligned equations on clean white blocks (`border-l-2 border-[#015EEA]` or hairline rule box), crisp `1.05–1.15 rem` sizing, zero clipping (`overflow-x: auto` on narrow screens) |

### 3.1 Type Scale

| Level | Font / Weight | Size (`rem` / `px`) | Line Height | Tracking | Example |
|---|---|---|---|---|---|
| Page Title (`h1`) | `Archivo` `800–900` | `2.0–2.25 rem` (`32–36 px`) | `1.15` | `-0.02em` | `Substation DC battery sizing` |
| Section Heading (`h2`) | `Archivo` `700` | `1.25–1.5 rem` (`20–24 px`) | `1.25` | `-0.01em` | `01 Mathematical formulation` |
| Subsection (`h3`) | `Archivo` `700` | `1.0 rem` (`16 px`) | `1.35` | `0` | `Primary HV switchgear loads` |
| Body Copy | `Archivo` `400` | `0.9375 rem` (`15 px`) | `1.65` | `0` | Guidance, descriptions |
| Table / Input Text | `Archivo` `400–500` | `0.8125–0.875 rem` (`13–14 px`) | `1.4` | `0` | Load item labels, bay names |
| Numeric / Value | `IBM Plex Mono` `500–600` | `0.8125–0.875 rem` (`13–14 px`) | `1.35` | `0` | `114.77 A`, `272.12 Ah`, `8.357` |
| KPI Value (Rail/Summary) | `IBM Plex Mono` `600` | `1.25–1.5 rem` (`20–24 px`) | `1.2` | `-0.01em` | `272.12 Ah` |
| Spec Strip Label | `IBM Plex Mono` `500` | `0.6875 rem` (`11 px`) | `1.3` | `0.06em` | `Nominal DC` / `Standard` |

---

## 4. Signature Engineering Components

Carried over from [engineer-portofolio-v2.vercel.app](https://engineer-portofolio-v2.vercel.app/) to ensure instant brand continuity:

1. **`#energy-bar` Scroll Progress Hairline:** `2 px` solid `#015EEA` bar beneath the sticky header reflecting page scroll position (`0–100%`). Disabled on `@media print`.
2. **`.spec` Technical Strip:** Bordered horizontal metadata bar (`border-y border-[#E5E7EB]`, internal `1 px` vertical dividers) showing key project parameters (`Project Code`, `Voltage`, `Standard`, `Chemistry`, `V_dc`, `Revision`, `Overall Status`) in `IBM Plex Mono`. Used on Page 1 project previews and Page 3 Output header.
3. **`.abstract` Lead Block:** `border-t-2 border-[#111827]`, `border-b border-[#E5E7EB]`, crisp concise engineering scope summary. Used on Page 3 cover / executive strip (never inside Section 01 pure LaTeX formulas!).
4. **`.sec-num` Section Index:** `IBM Plex Mono` `600`, `#015EEA`, prefixing sequential document sections (`01`, `02`, `03` … `09`). Because the output *is* a genuine numbered engineering calculation sequence, numbering carries structural meaning.
5. **Engineering Data Table:** Flat `#FFFFFF` body, `#F9FAFB` header with `1 px solid #E5E7EB` bottom border (`2 px solid #111827` for final total rows), **no rounded card wrappers around rows**, explicit unit in column header (`Power (W)`, `Current (A)`, `Time (min)`), right-aligned `tabular-nums`, sticky `<thead>` for long load lists.
6. **Sticky Live Calculation Rail (Page 2):** `280–300 px` right rail on desktop (`lg:sticky lg:top-24`), flat `1 px solid #E5E7EB` border (`rounded-[6px]`), displaying live `IA1`, `IA2`, `IA3`, `Controlling Section`, `Q_req (Ah)`, `Selected Bank (Ah)`, `N_series / N_order`, `I_chg (A)`, and a single live `PASS / WARN / FAIL` badge + `View Output` button. Collapses to a compact bottom summary bar on `< 1024 px`.
7. **Border Radius Hierarchy:** Sharp, disciplined radii — inputs/buttons `rounded-[6px]`, panels/tables `rounded-[6px]`, status badges `rounded-[4px]`, inner table cells `0 px`. No pill-shaped (`9999 px`) cards or `24 px` bubbly containers.
8. **Shadows:** Flat by default (`shadow-none`). Single subtle shadow reserved strictly for modal dialogs, dropdown menus, and sticky mobile drawer (`0 4px 12px rgba(17,24,39,0.08)`).

---

## 5. Four-Page Layout & ASCII Wireframes

All pages sit inside `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8` (with Page 3 printable dossier centered cleanly at `max-w-5xl` so screen preview closely mirrors A4 reading proportions).

### Page 1 — Main / Projects Hub (`/`)

```text
+-----------------------------------------------------------------------------+
| [logo] Muhammad Alif Fatih Rahman      Projects  Input  Output  Info [New]  |
|        Substation DC Battery Sizing                                         |
|==== #energy-bar (2px #015EEA) ==============================================|
|                                                                             |
|  Substation DC battery sizing,                                              |
|  verified to IEEE 1115, 485 & 946.                                          |
|  Step-by-step calculation platform for HV/EHV stationary battery banks,     |
|  dual-mode chargers, DC short-circuit, ventilation, and live Excel/PDF.     |
|                                                                             |
|  [ New Calculation (#015EEA) ]   [ Load 150 kV GIS Sample (SUB150) ]         |
|  [ Import Project JSON ]                                                    |
|                                                                             |
|-----------------------------------------------------------------------------|
|  Standards: IEEE 1115-2014 | IEEE 485-2020 | IEEE 946 | IEC 62485-2         |
|-----------------------------------------------------------------------------|
|                                                                             |
|  Saved projects (search input + filter by Standard / Status)                |
|  +--------------------+--------+-----------+--------+-----------+--------+  |
|  | Project / Doc No.  | kV     | Standard  | V_dc   | Qreq/Sel  | Status |  |
|  +--------------------+--------+-----------+--------+-----------+--------+  |
|  | SUB150 150kV GIS    | 150 kV | IEEE 1115 | 110 V  | 272 / 300 | PASS   |  |
|  |   Open  |  Output  |  Dup   |  JSON     |  Del   |           |        |  |
|  +--------------------+--------+-----------+--------+-----------+--------+  |
|                                                                             |
+-----------------------------------------------------------------------------+
| [logo-white] Muhammad Alif Fatih Rahman    © 2026 ...            [LinkedIn] |
+-----------------------------------------------------------------------------+
```

- **Alignment:** Left-aligned hero and table — restrained vertical whitespace (`py-12 md:py-16`), zero decorative background blobs or stock illustrations. Optional crisp monochrome inline SVG single-line DC bus schematic (`<= 12%` opacity) beside the hero on `lg+` screens only.

### Page 2 — Data Input & Configuration (`/calculator/[id]`)

```text
+-----------------------------------------------------------------------------+
| [Header]   Breadcrumb: Projects / SUB150 150kV GIS   [Save JSON] [Output ->] |
|-----------------------------------------------------------------------------|
| Stepper: (1) Project  (2) Criteria  (3) Load List  (4) OEM & Kt  (5) Chg    |
|          (6) Optional Modules                         [Toggle: Expand All]  |
|-----------------------------------------------------------------------------+
|                                                      |  Live Summary Rail   |
|  Active Step Panel (e.g., Step 3: DC Load List)      |  ------------------  |
|                                                      |  IA1 (1 m)  114.77 A |
|  [+ Add Bay Preset]  [+ Custom Bay]  [Paste TSV]     |  IA2 (478m)  22.25 A |
|                                                      |  IA3 (1 m)   37.80 A |
|  Bay Group: 1.1.1 150kV Incomer Bay (Qty: 4 bays)    |  ------------------  |
|  +----------------------+-----+----+------+--------+ |  Ctrl Sec:   S3      |
|  | Equipment            |  W  | V  | I(A) | A1/2/3 | |  F_max:    197.90 Ah |
|  +----------------------+-----+----+------+--------+ |  Q_req:    272.12 Ah |
|  | CB Trip Coil 1       | 312 |110 | 2.84 | 1/0/0  | |  Selected:  300.0 Ah |
|  | CB Trip Coil 2       | 312 |110 | 2.84 | 1/0/0  | |  Cells:    92 + 5 sp |
|  | CB Close Coil        | 312 |110 | 2.84 | 0/0/1  | |  Charger:   100 A    |
|  +----------------------+-----+----+------+--------+ |  ------------------  |
|  Subtotal (x4 bays):     A1 23.38 | A2 0.69 | A3 ... |  Status:  [WARN *]   |
|                                                      |  2 issues -> jump    |
|  [<- Previous Step]                  [Next Step ->]  |  [Open Output Page]  |
+-----------------------------------------------------------------------------+
```

- **Input Visual Discipline:** User-editable cells carry crisp `#D1D5DB` borders and subtle `#003399` ink when modified; calculated fields (`I = P/V`, bay subtotals, `Kt`) render read-only in `#111827` `IBM Plex Mono`.

### Page 3 — Calculation Output & Exports (`/output/[id]`)

```text
+-----------------------------------------------------------------------------+
| [Header]   Document: SUB150-E-CAL-DC-001 Rev A                               |
|            [Edit Inputs]  [Export Excel (.xlsx)]  [Export PDF (.pdf)]       |
|-----------------------------------------------------------------------------|
| EPC DOCUMENT CONTROL TITLE BLOCK (Client Logo | Project | Doc No. | Rev)    |
| .spec strip: 150kV | 110 VDC | Ni-Cd SBM300 | IEEE 1115-2014 | PASS/WARN    |
|-----------------------------------------------------------------------------|
|                                                                             |
|  01  Mathematical formulation                         (PURE LATEX ONLY)     |
|  +-----------------------------------------------------------------------+  |
|  |  1.1 Equipment load current & period totals                           |  |
|  |      $$ I_i = \frac{P_i}{V_n} \qquad I_{A_k} = \sum \dots $$          |  |
|  |  1.2 IEEE 1115 Annex A linear Kt interpolation                        |  |
|  |      $$ K_t = K_{t2} - (K_{t2} - K_{t1})\frac{t_2 - t}{t_2 - t_1} $$  |  |
|  |  1.3 Multi-section sizing matrix (IEEE 1115 / IEEE 485)               |  |
|  |  1.4 Cell count, voltage window & dropper diode check                 |  |
|  |  1.5 Dual-mode charger sizing                                         |  |
|  |  1.6 IEEE 946 DC short-circuit (+ active optional H2 / Arc Flash)     |  |
|  +-----------------------------------------------------------------------+  |
|                                                                             |
|  02  Design basis & technical criteria                                      |
|  03  Bay-by-bay DC load summary (Primary / Secondary / Others)              |
|  04  Duty-cycle step diagram (crisp vector SVG — #015EEA trace, labeled)    |
|  05  OEM discharge data & Kt interpolation table                            |
|  06  Multi-section IEEE 1115 / 485 worksheet (S1..SN, S* highlighted)       |
|  07  Cell window, dropper diodes & charger sizing                           |
|  08  DC short-circuit (IEEE 946) [+ H2 Vent & DC Arc Flash if enabled]      |
|  09  Audit log, legacy defect guards, assumptions & PE sign-off block       |
+-----------------------------------------------------------------------------+
```

- **Hard Rule on Section 01:** Contains **only** numbered formula sub-labels (e.g., `1.1`, `1.2`, …) and pure KaTeX display math equations — zero explanatory prose paragraphs. Explanations and worked numbers live strictly in Sections `02–09` and Page 4.
- **Sticky Section Anchor Jump-List (Desktop `xl+`):** Optional compact left/top hairline jump bar (`01 Formulas | 02 Basis | 03 Loads | ... | 09 Sign-off`) hidden on print.

### Page 4 — Information & Standards Reference (`/info`)

```text
+-----------------------------------------------------------------------------+
| [Header]                                                                    |
|  Information & calculation methodology                                      |
|  8-stage IEEE substation battery calculation pipeline, standard tables,     |
|  workbook defect audit notes, and verification scope.                       |
|                                                                             |
|  01  8-stage calculation workflow (clean horizontal SVG flowchart)          |
|      [1 Basis] -> [2 Ref] -> [3 Load List] -> [4 Duty Cycle] ->             |
|      [5 OEM Data] -> [6 Kt] -> [7 IEEE Worksheet] -> [8 Cell/Chg/SC]        |
|                                                                             |
|  02  IEEE 1115-2014 vs. IEEE 485-2020 comparison table                      |
|  03  Reference tables (IEEE 485 Table 1 Tf | Ni-Cd Tt | IEC 62485-2 I_gas)  |
|  04  Legacy workbook defects caught & fixed (6-row traceability table)      |
|  05  Verification scope, software limits & PE sign-off disclaimer           |
|  06  Brand, author & standards attribution                                  |
+-----------------------------------------------------------------------------+
```

---

## 6. Anti-AI-Slop Enforcement Checklist (3 Deliverable Surfaces)

### 6.1 Web UI (Pages 1–4)
- **No** hero gradients, glowing orbs, mesh backgrounds, glassmorphism, or dark-mode neon cards.
- **No** identical rounded-box SaaS card grids for every piece of content; use hairline rules, open tables, and crisp whitespace.
- **No** single-word colored/italicized accents inside display headlines.
- **No** tracked-out ALL-CAPS eyebrow labels above every heading (use uppercase only in compact monospace table/spec keys where established by the portfolio).
- **No** decorative `→` appended to every link/button label; write plain active-voice CTAs (`New Calculation`, `Load 150 kV Sample`, `Export Excel`, `Export PDF`, `Edit Inputs`).
- **No** hover bounce/scale-up card animations; motion is limited to `#energy-bar` scroll hairline, stepper transitions, and subtle opacity/border responses (`prefers-reduced-motion: reduce` respected).
- **No** fabricated statistics, user counts, or marketing testimonials.

### 6.2 Excel (`.xlsx`) Deliverable — Zero AI Slop
Governed by the `Excel Workbooks` skill non-negotiables:
- **Live formulas only:** Zero hardcoded totals, subtotals, `I = P/V`, `Kt`, section sums, cell counts, or charger currents.
- **Color & font discipline:** Single font family (`Calibri` for universal Windows/macOS/LibreOffice metric fidelity — avoiding font-substitution clipping in Excel PDF print), primary header fill `#015EEA` with `#FFFFFF` bold text, secondary subheader `#E6F0FD` with `#111827` text, total row `#F3F4F6` with top thin border + bottom medium `#111827` border.
- **Input vs. Formula coding:** Editable inputs styled with **`#003399` blue font** (+ subtle `#EEF5FF` input fill on assumptions cells); formula cells styled in **`#111827` black font**.
- **Clean table hygiene:** No merged cells inside sortable/filterable data regions (e.g., `02_DC_Load_List`), zero blank separator rows inside a table, frozen header panes on every data sheet, explicit number formats (`0.00`, `0.000`, `0`, `0.0%`).
- **No rainbow cells:** Retire the legacy workbook's `#FFFF00`, `#00FF99`, `#FF6600`, and `#00FFFF` highlights completely; use only muted `#DCFCE7` / `#FEF3C7` / `#FEE2E2` status cells.
- **Print-ready:** A4 landscape (`02_DC_Load_List`, `04_Battery_Data`, `06_IEEE_Worksheet`) / portrait (`01_Cover_&_Basis`, `07_Cell_&_Charger`), `fitToWidth = 1`, `fitToHeight = 0`, repeating title rows, gridlines disabled on cover sheet and enabled lightly on worksheet sheets.

### 6.3 PDF (`.pdf`) Deliverable — Zero AI Slop
- **Vector-only A4 engineering dossier:** Built via dedicated `@page` print CSS + bundled KaTeX + inline vector SVG duty-cycle step diagram (never `html2canvas` blurry screenshots).
- **Margins & pagination:** `@page { size: A4 portrait; margin: 18mm 14mm 18mm 14mm; }` (with wide landscape `@page landscape` named page allowed for the Bay-by-Bay Load List and Multi-Section Worksheet if column width warrants it).
- **Running EPC Header & Footer:** Compact repeating header (`Document No. | Project Name | Rev`) and footer (`Muhammad Alif Fatih Rahman — Substation DC Calculation | Page X of Y`).
- **Clean Page Breaks:** `break-inside: avoid` on equations, tables rows, signature blocks, and compact callout boxes; `break-after: avoid` on headings.
- **Print Ink Efficiency:** `#FFFFFF` paper background, `#111827` body ink, `#015EEA` crisp accent rules (readable even in grayscale B&W photocopies because status badges use text labels `PASS / WARN / FAIL` alongside subtle tint!).
- **Formal Sign-Off Block:** Final page ends with standard EPC Document Control block (`Rev | Date | Description | Prepared By | Checked By | Approved By` with signature lines and PE disclaimer).

---

## 7. Accessibility, Responsive Breakpoints & Motion

- **Keyboard Focus:** Visible `2 px solid #015EEA` (`outline-offset: 2px`) focus ring on all interactive controls; `Skip to content` link hidden until focused.
- **Color Independence:** Every `PASS / WARN / FAIL` indicator pairs explicit text + icon + background tint so color-blind reviewers lose zero information.
- **Touch & Mobile (`< 640 px`, `640–1023 px`, `≥ 1024 px`):** Horizontal scroll wrappers with sticky first column on dense engineering tables (`Load List`, `OEM Table`, `IEEE Worksheet`); stepper switches to compact progress label + `<select>` jump menu on mobile; Live Summary Rail docks to a collapsible bottom sheet on `< 1024 px`.
- **Reduced Motion:** Wrap all transitions (`#energy-bar`, accordion/stepper height, focus fade) in `@media (prefers-reduced-motion: no-preference)`.
