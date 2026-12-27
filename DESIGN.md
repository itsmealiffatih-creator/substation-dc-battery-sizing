# Substation DC Battery Sizing UI

The web interface follows the engineer portfolio v3 design contract at `6ac1cb1`. The four workspace destinations are Overview, Calculator, Output & Report, and Standards / Info. Calculator and output links carry the active project ID.

## Color tokens

`src/app/globals.css` defines the palette. Tailwind v4 `@theme inline` aliases reference the custom properties directly, so a utility resolves its color at the element where it is used. This also lets a white dossier sheet sit inside a dark output workspace.

| Property | Light | Dark | Tailwind role |
| --- | --- | --- | --- |
| `--bg` | `#ffffff` | `#0c0f14` | `bg-canvas` |
| `--surface` | `#ffffff` | `#131821` | `bg-surface` |
| `--surface-elevated` | `#f5f7fa` | `#1a212e` | `bg-surface-elevated`, `bg-surface-subtle` |
| `--ink` | `#111317` | `#f1f5f9` | `text-ink` |
| `--ink-muted` | `#4a5565` | `#a8b3c4` | `text-ink-muted`, form field outlines |
| `--border` | `#dfe4ec` | `#252f3f` | `border-line` |
| `--border-strong` | `#c2cbd8` | `#39485e` | `border-line-strong` |
| `--accent` | `#0050c8` | `#2f7cf0` | `bg-brand` |
| `--accent-hover` | `#003e9e` | `#468ef7` | `hover:bg-brand-hover` |
| `--accent-bright` | `#0050c8` | `#60a5fa` | Links, chart labels, keyboard focus |
| `--accent-soft` | `#eaf1fc` | `rgba(96, 165, 250, 0.14)` | `bg-brand-light` |
| `--amber` | `#a15206` | `#f59e0b` | Warning text |
| `--amber-bright` | `#b45309` | `#fbbf24` | Warning emphasis |
| `--danger` | `#b91c1c` | `#f87171` | Failed checks and destructive actions |

Filled primary buttons use `text-on-brand`: white in light mode (7.04:1) and canvas-dark in dark mode (4.81:1). Muted text on elevated surfaces reaches 7.04:1 and 7.62:1 respectively. PASS, WARN and FAIL retain explicit labels and icons alongside their mode-specific colors. Chart axes, data labels and input focus indicators use the same palette.

## Mode selection

The root layout sets `html[data-mode="light" | "dark"]` before first paint. A valid `localStorage.alif_v3_mode` takes precedence. Missing, invalid or inaccessible storage falls back to `prefers-color-scheme`. System preference changes apply until the user chooses a mode. A toggle updates the current page immediately, including when storage writes fail. A saved choice synchronizes across tabs on the same origin. Clearing it restores the system preference.

## Typography and layout

IBM Plex Sans serves headings, prose and form labels. IBM Plex Mono serves technical identifiers, numeric inputs, measurements and tabular figures. Both families are self-hosted at weights 400, 500, 600 and 700. Fallbacks are Segoe UI / sans-serif and Consolas / monospace. KaTeX uses its bundled math fonts and fraction rules inherit the surrounding ink.

The sticky 64 px header links the engineer’s mark to the master portfolio. Active navigation uses ink, semibold type and an elevated surface. The mobile menu closes on navigation, Escape, outside interaction and a breakpoint change. Escape returns focus to the menu button. The footer groups engineer details, project-aware navigation and external links.

Use the 6 px `--radius-card` for panels, compact radii for controls and square corners for calculation tables. Keep units in headers, right-align numeric columns and use horizontal rules for groups and totals. The calculator keeps its six steps and live summary. Output separates the interactive engineering dashboard from the printable dossier.

## Print and PDF

Dark overrides apply only to screen media. Every `PdfPageSheet` establishes a local light palette through `.pdf-strict` (including light-mode `.pdf-warn-box` and `.pdf-fail-box` callouts for template and audit flags). Page setup and toolbars follow the workspace mode. Browser print forces light tokens (`#ffffff` paper, `#111317` ink, `#0050c8` primary blue accents, `#c2cbd8` chart gridlines, and `#111317` table/running rules) regardless of the active screen theme. The screen zoom resets for printing, site navigation disappears, and running dossier headers and footers remain available. Paper size, orientation and margin presets are supplied by `PdfDynamicPrintStyle`.

The downloaded PDF uses a separate HTML document in `src/app/api/export-pdf/route.ts`. Its embedded stylesheet declares a light-only color scheme, white paper, `#111317` ink, `#0050c8` accents for headings, table results, margin boxes and the vector duty-cycle trace, and matching light-mode warning/fail flag boxes (`#fff3de`/`#a15206` and `#fdecec`/`#b91c1c`). The template embeds its print fonts and KaTeX resources for repeatable pagination.

## Workspace layout reference

### Page 1 — Main / Projects Hub (`/`)

```text
+-----------------------------------------------------------------------------+
| [logo] Battery Sizing   Overview  Calculator  Output & Report  Standards    |
|        Alif Fatih       New Calculation  [Theme]                            |
|                                                                             |
|  Substation DC battery sizing,                                              |
|  verified to IEEE 1115, 485 & 946.                                          |
|  Step-by-step calculation platform for HV/EHV stationary battery banks,     |
|  dual-mode chargers, DC short-circuit, ventilation, and live Excel/PDF.     |
|                                                                             |
|  [ New Calculation          ]   [ Load 150 kV GIS Sample ]                 |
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
|  | SUB150 150kV GIS   | 150 kV | IEEE 1115 | 110 V  | 272 / 300 | PASS   |  |
|  |   Open  |  Output  |  Dup   |  JSON     |  Del   |           |        |  |
|  +--------------------+--------+-----------+--------+-----------+--------+  |
|                                                                             |
+-----------------------------------------------------------------------------+
| [logo] Engineer and location    Workspace links    Portfolio / GitHub        |
+-----------------------------------------------------------------------------+
```

- **Alignment:** Left-aligned hero and table — restrained vertical whitespace (`py-12 md:py-16`), zero decorative background blobs or stock illustrations. Optional crisp monochrome inline SVG single-line DC bus schematic (`<= 12%` opacity) beside the hero on `lg+` screens only.

### Page 2 — Data Input & Configuration (`/calculator/[id]`)

```text
+-----------------------------------------------------------------------------+
| [Header]   Breadcrumb: Projects / SUB150 150kV GIS  [Save JSON] [Output ->] |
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

- **Input Visual Discipline:** User-editable cells carry crisp `--ink-muted` borders and subtle `--accent-bright` ink when modified; calculated fields (`I = P/V`, bay subtotals, `Kt`) render read-only in `--ink` `IBM Plex Mono`.

### Page 3 — Calculation Output & Exports (`/output/[id]`)

```text
+-----------------------------------------------------------------------------+
| [Header]   Document: SUB150-E-CAL-DC-001 Rev A                              |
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
|  04  Duty-cycle step diagram (crisp vector SVG — --accent-bright trace, labeled)    |
|  05  OEM discharge data & Kt interpolation table                            |
|  06  Multi-section IEEE 1115 / 485 worksheet (S1..SN, S* highlighted)       |
|  07  Cell window, dropper diodes & charger sizing                           |
|  08  DC short-circuit (IEEE 946) [+ H2 Vent & DC Arc Flash if enabled]      |
|  09  Audit log, legacy defect guards, assumptions & PE sign-off block       |
+-----------------------------------------------------------------------------+
```

- **Hard Rule on Section 01:** Contains **only** numbered formula sub-labels (e.g., `1.1`, `1.2`, …) and pure KaTeX display math equations — zero explanatory prose paragraphs. Explanations and worked numbers live strictly in Sections `02–09` and Page 4.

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

## Workbook presentation

- **Live formulas only:** Zero hardcoded totals, subtotals, `I = P/V`, `Kt`, section sums, cell counts, or charger currents.
- **Color & font discipline:** Single font family (`Calibri` for universal Windows/macOS/LibreOffice metric fidelity — avoiding font-substitution clipping in Excel PDF print), primary header fill `#015EEA` with `#FFFFFF` bold text, secondary subheader `#E6F0FD` with `#111827` text, total row `#F3F4F6` with top thin border + bottom medium `#111827` border.
- **Input vs. Formula coding:** Editable inputs styled with **`#003399` blue font** (+ subtle `#EEF5FF` input fill on assumptions cells); formula cells styled in **`#111827` black font**.
- **Clean table hygiene:** No merged cells inside sortable/filterable data regions (e.g., `02_DC_Load_List`), zero blank separator rows inside a table, frozen header panes on every data sheet, explicit number formats (`0.00`, `0.000`, `0`, `0.0%`).
- **No rainbow cells:** Retire the legacy workbook's `#FFFF00`, `#00FF99`, `#FF6600`, and `#00FFFF` highlights completely; use only muted `#DCFCE7` / `#FEF3C7` / `#FEE2E2` status cells.
- **Print-ready:** A4 landscape (`02_DC_Load_List`, `04_Battery_Data`, `06_IEEE_Worksheet`) / portrait (`01_Cover_&_Basis`, `07_Cell_&_Charger`), `fitToWidth = 1`, `fitToHeight = 0`, repeating title rows, gridlines disabled on cover sheet and enabled lightly on worksheet sheets.
