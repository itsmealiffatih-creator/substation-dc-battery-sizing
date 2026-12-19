# Product Requirements Document (PRD) — Substation DC Battery IEEE Calculation Platform

| Field | Value |
|---|---|
| **Document No.** | `MAFR-PRD-BATT-001` |
| **Revision** | `Rev 1.0 — Approved Baseline` |
| **Status** | Approved for Implementation |
| **Date** | `2026-12-19` |
| **Owner / Brand** | Muhammad Alif Fatih Rahman \| Electrical Engineer ([engineer-portofolio-v2.vercel.app](https://engineer-portofolio-v2.vercel.app/)) |
| **Companion Design Spec** | [`DESIGN.md`](./DESIGN.md) |
| **Reference Calculation Engine** | `lead-electrical-engineer/skills/ee-mv-lv-oil-gas/scripts/ieee_battery_calc.py` (v2.1.0) |
| **Reference Workbook Audited** | `150kV GIS SUBSTATION (150 kV GIS REFERENCE SUBSTATION)` (27 sheets, 15 hidden) |

---

## 1. Executive Summary

- **What:** A simple, zero-error, 4-page web engineering platform that guides substation engineers through **IEEE-based stationary DC battery calculations** (IEEE Std 1115-2014, IEEE Std 485-2020, IEEE Std 946) with optional IEC 62485-2 / IEEE 1635 H₂ ventilation and NFPA 70E Annex D.5 DC arc-flash screening, outputting a **web report featuring Section 01 pure LaTeX math formulas**, a **live-formula 8-tab Excel `.xlsx` workbook**, and a **vector-crisp A4 engineering PDF dossier**.
- **Who:** HV/EHV substation electrical engineers, Lead/Checker reviewers, and utility/data-center client reviewers preparing bid, IFR, IFA, and IFC DC auxiliary sizing packages.
- **Why Now:** Spreadsheet-based battery calculations routinely accumulate silent defects (swapped chronological periods, missing bay multipliers, misapplied temperature factors, broken hidden-sheet references, and inconsistent cell-count cable-drop logic). Replacing brittle ad-hoc spreadsheets with a parity-verified, step-guided platform eliminates calculation errors while keeping every output transparent, auditable, and styled cleanly under the owner's engineering brand.

### Hard Rules Traceability

| Hard Rule | Requirement Summary | Satisfied In |
|---|---|---|
| **HR-1** | No room for any error | Section 2.2 (6 Defect Guards), Section 6 (Exact Math), Section 9 (Golden Benchmark `TC-01` + `TC-02..TC-08` + TS-vs-Python Parity Gate) |
| **HR-2** | Zero AI-slop, professional engineering layout | [`DESIGN.md`](./DESIGN.md) Sections 4–6 |
| **HR-3** | Blue-based brand color from portfolio / reference | Exact `#015EEA` / `#014BC0` / `#E6F0FD` tokens (Section 2 of `DESIGN.md`) |
| **HR-4** | Exactly 4 pages + zero-AI-slop Excel & PDF outputs | Section 5 (Pages 1–4), Section 8 (8-tab ExcelJS + Vector A4 PDF) |
| **HR-5** | Use installed agents & skills across creation | Section 10 (Agent & Skill Orchestration Matrix) |
| **HR-6** | Calculation flow follows the user's provided Excel | Section 2.1 (8-Stage Pipeline), Section 5.2 (6-Step Input Flow), Section 8.1 (8-Tab Excel Export) |

---

## 2. Problem Statement & Forensic Audit of Source Excel Workbook

> *"Substation DC sizing spreadsheets get copied from project to project for years. One hidden tab link, dropped bay multiplier, or reversed period turns a routine check into a costly under-sizing or wrong-breaker procurement error."*

### 2.1 Source Workbook 8-Stage Calculation Flow (Preserved & Simplified)

The platform faithfully mirrors the active pipeline across the 27-sheet `SUB150 150kV GIS` workbook (retiring all 15 hidden/obsolete draft tabs):

```text
[Stage 1] Technical Basis & EPC Title Block        (Introduction, Specification 230)
   └─► [Stage 2] Equipment Reference Catalog       (150KV GIS / RCP & SAS / Transformer / Relay Refs)
         └─► [Stage 3] Bay-by-Bay DC Load List     (Battery Load - 150kV: Primary / Secondary / Others x A1, A2, A3)
               └─► [Stage 4] Duty-Cycle Profile    (Chart - NEW: chronological step diagram + durations)
                     └─► [Stage 5] OEM Cell Table  (Bttery Data (2): rated Ah & discharge A vs t)
                           └─► [Stage 6] Kt Calc   (Kt Rating Calculation: IEEE 1115 Annex A interpolation)
                                 └─► [Stage 7] IEEE Worksheet  (Multi-section S1..SN + margins -> Q_req vs Selected)
                                       └─► [Stage 8] Cell Window, Charger & DC Short-Circuit
                                                     (Batt110 (2), Chg110 (2), Attachment (3) IEEE 946)
                                                     [+ Optional: IEC 62485-2 / IEEE 1635 H2 Vent & NFPA 70E D.5]
```

### 2.2 Six Legacy Defects Caught in the Source Excel & Mandatory Software Guards

Every defect discovered during the read-only audit of the provided workbook is permanently prevented by deterministic engine logic and automated validation:

| # | Legacy Workbook Sheet / Cell | Defect Found | Platform Guardrail / Fix |
|---|---|---|---|
| **D1** | `IEEE Worksheet` rows `26–28` (`Worksheet IEEE (2)` rows `31–33`) | Swapped chronological order (`A1→A2→A3` became `A2→A1→A3`), left Sections 1 & 2 blank, and pulled `Kt(478 min)` instead of `Kt(480 min)` on row `26` | Engine strictly iterates periods in chronological order `P = 1..N`, populates **every** section `S = 1..N`, and computes exact cumulative time $T_{P,S} = \sum_{j=P}^{S} M_j$ before looking up $K_t(T_{P,S})$. |
| **D2** | `Worksheet IEEE` row `41` (`'Specification 230'!E27`) | Multiplied Lead-Acid required Ah by `Temperature Factor = 0.94` (taking an improper 6% capacity credit above 25 °C) | Enforce `IEEE 485 Cl. 6.3.1`: **clamp `T_f >= 1.000`** above 25 °C (no capacity credit) and emit a `WARN` note flagging thermal grid-corrosion / life reduction. For Ni-Cd (`IEEE 1115`), apply per-period divisor `T_t <= 1.000`. |
| **D3** | `Battery Load - 150kV` cells `M20`, `M30`, `G28:G29` | Omitted bay-count multiplier `*C20` / `*C30` on Close (`A3`) column totals and hardcoded `0.01 A` in `G28:G29` instead of `=E/F` | Every load row strictly derives $I = P / V_n$ (zero manual current override unless explicitly tagged `Direct A` mode), and bay-count multipliers apply uniformly to **all** duty periods (`A1, A2, A3, ...`) with an explicit "Simultaneous Factor (qty operating)" per period. |
| **D4** | `Batt110 (2)` row `31` | Applied `× 0.95` cable voltage drop to *float voltage* instead of *end-of-discharge voltage*, masking `87 × 1.40 V = 121.80 V > 121.0 V` (`+10%` limit) and `130.50 V` boost | Strictly apply discharge cable voltage drop to **EOD voltage** (`V_load_EOD = N_series × V_eod − dV_cable ≥ V_min_bus`), check `V_float` and `V_boost` directly against `V_max_bus` (`+10%`), and automatically flag **silicon voltage-dropping diodes** when exceeded. |
| **D5** | `Specification 230` (`E41`, `E47`) vs `Chg110 (2)` (`F12`) | `Specification 230` linked to hidden `Worksheet IEEE (2)` (`316.67 Ah` required) while showing `300 Ah` supplied (`FAIL` unflagged!), while `Chg110 (2)` linked to `IEEE Worksheet` (`277.45 Ah`) | Single source of truth JSON calculation graph: zero hidden conflicting sheets, zero stale cross-links, and hard `PASS / FAIL` capacity gate (`C_selected ≥ Q_req`) visible on Page 2 Rail, Page 3 Output, Excel Tab 01, and PDF Cover. |
| **D6** | `Kt Rating Calculation` row `14` (`F14`) | Referenced duplicate row `'Bttery Data (2)'!E24` instead of `'Bttery Data (2)'!E23`, and `Worksheet IEEE` row `30` contained `#REF!` | Single canonical OEM cell lookup array sorted by duration ascending; strict duplicate-key & monotonic-curve validation (`I(t)` strictly non-increasing with `t`), plus automated `0` Excel formula-error check. |

---

## 3. Goals, Non-Goals & Success Metrics

### Goals
1. Achieve **100% mathematical correctness** (`0.00%` drift vs. reference Python `ieee_battery_calc.py` and exact golden benchmark `TC-01`).
2. Make the 8-stage IEEE substation battery calculation **clear and fast to audit** for both junior engineers and 25-year Lead checkers.
3. Ship **three equally clean engineering deliverables** from one calculation model: Web Output (with pure LaTeX Section 01), 8-tab live-formula Excel `.xlsx`, and vector-crisp A4 PDF dossier.
4. Provide **zero-friction local persistence** (multi-project browser workspace + portable `.json` files) with no mandatory login or server database in v1.

### Non-Goals (Out of Scope for v1)
- Multi-user cloud authentication, RBAC, or online team approval workflows (deferred to Phase 2).
- Real-time SCADA/EMS telemetry ingestion or digital-twin battery SoH monitoring.
- Replacing licensed commercial study tools (**ETAP, DIgSILENT PowerFactory, SKM, EasyPower, CDEGS**) or licensed PE / LEW sign-off.
- AC UPS constant-power (`IEEE 1184`) multi-rack cabinet 3D CAD layout (note: constant-power `IEEE 1184` engine already exists in Python; v1 web UI focuses strictly on **stationary substation DC battery systems** — `IEEE 1184` web tab may be considered in v2).

### Success Metrics

| Metric | Target | Verification Method |
|---|---|---|
| Numerical parity vs. Python `ieee_battery_calc.py` | `≤ 0.01%` relative error across `TC-01`–`TC-08` | Automated Vitest ↔ Python JSON fixture suite |
| Formula errors in exported `.xlsx` | **`0`** (`#REF!`, `#DIV/0!`, `#VALUE!`, `#NAME?`, `#N/A`, `#NUM!`) | LibreOffice / Excel COM forced full-recalculate audit |
| Live recalculation latency on Page 2 edit | `< 150 ms` (typical substation load list ≤ 150 rows) | Browser Performance timing check |
| Excel & PDF export generation time | `< 5 s` end-to-end | Automated Playwright verification test |
| Accessibility contrast compliance | `100%` WCAG 2.2 AA (`≥ 4.5:1` text, visible focus) | Automated axe-core / contrast matrix check |
| Keyboard & responsive usability | Zero horizontal overflow on `1280×800`, `1440×900`, `390×844` | Playwright viewport screenshots |

---

## 4. Target Users & Core User Stories

1. **Substation Electrical Engineer (Primary User)**
   - *As a substation engineer*, I want to create a project from an editable 150 kV GIS bay preset, adjust bay quantities and loads across `A1 / A2 / A3`, paste an OEM discharge table, and see `Q_req`, cell count, charger size, and `PASS/FAIL` immediately in a live rail so I stop wrestling with fragile formulas.
2. **Lead / Checker Engineer (Reviewer)**
   - *As a Lead reviewer*, I want **Section 01** to show every exact governing LaTeX formula and subsequent sections to expose intermediate `Kt`, negative-step `ΔA`, controlling section `S*`, cable voltage drop at EOD, and legacy-defect guards so I can verify the calculation line-by-line in under 5 minutes.
3. **Client / Utility / EPC Document Control**
   - *As a utility reviewer*, I want a clean, branded **8-tab live-formula Excel workbook** and a **vector A4 PDF calculation dossier** bearing our project title block, document number, revision, and Prepared / Checked / Approved sign-off block — ready for IFR/IFA/IFC submission without reformatting.

---

## 5. Information Architecture & 4-Page Functional Requirements

### Route Map (Next.js App Router — Strictly 4 Primary Pages)

| Page # | Route | Nav Label | Primary Job |
|---|---|---|---|
| **1** | `/` | `Projects` | Launch new calculations, load `SUB150 150 kV GIS` sample, manage saved projects |
| **2** | `/calculator/[id]` | `Input & Config` | 6-step guided data entry & live sticky calculation readout |
| **3** | `/output/[id]` | `Output` | Section 01 pure LaTeX formulas + Sections 02–09 + Excel & PDF export |
| **4** | `/info` | `Information` | 8-stage methodology visual guide, IEEE/IEC tables, defect log & disclaimers |

---

### 5.1 Page 1 — Main & Projects Hub (`/`)
- **FR-1.1 Hero & Quick Actions:** Restrained portfolio-aligned hero headline, concise 2-line scope description, primary `#015EEA` CTA `New Calculation`, secondary button `Load 150 kV GIS Sample (SUB150)`, and `Import Project JSON` file picker.
- **FR-1.2 Sample Project Hydration:** Clicking `Load 150 kV GIS Sample (SUB150)` creates a fresh editable copy preloaded with the corrected `SUB150` substation bays, `SAFT SBM300` starter discharge curve (badged `TEMPLATE — VERIFY OEM DATASHEET`), and `TC-01` verified parameters so users can test Page 2 & Page 3 in one click.
- **FR-1.3 Saved Projects Table:** Client-side IndexedDB persistence (with `localStorage` fallback) rendering columns: `Project Name / Doc No.`, `Substation kV`, `Standard`, `V_dc`, `Q_req / Selected (Ah)`, `Status (PASS / WARN / FAIL)`, `Updated`, and compact row actions (`Open`, `Output`, `Duplicate`, `Export JSON`, `Delete` with inline confirm).
- **FR-1.4 Search & Filter:** Text search (project name/doc no.) and filter chips (`All`, `IEEE 1115 Ni-Cd`, `IEEE 485 Lead-Acid`, `Needs Review / FAIL`).
- **FR-1.5 Schema-Safe JSON Import:** Validates imported `.json` against the `zod` schema; rejects malformed files with explicit field-level error messages and never silently overwrites existing projects (auto-appends `(Imported)` or assigns new UUID).

---

### 5.2 Page 2 — Data Input & Configuration (`/calculator/[id]`)
Organized as a **6-step horizontal interactive stepper** matching the source Excel tab flow, with 1-click jumping between steps, an `Expand All Steps` toggle for power users, autosave to IndexedDB, and a **sticky right-hand Live Calculation Rail**.

- **Step 1 — Project & EPC Title Block** *(Excel `Introduction`)*:
  - Platform/Owner default attribution plus editable EPC fields: Company/Client Name, optional Company Logo upload (PNG/SVG ≤ 500 KB stored as data URL, max aspect preview), Project Name, Project Code, Substation Voltage Level (e.g., `150 kV GIS`), Document No., Revision (`Rev A / B / 0`), Purpose (`IFR / IFA / IFC / Bid`), Prepared By, Checked By, Approved By, Date, and Design Scenario Notes.
- **Step 2 — Technical & Design Criteria** *(Excel `Specification 230`)*:
  - **Governing Standard & Chemistry:** `IEEE 1115-2014 (Ni-Cd L / M / H)` vs. `IEEE 485-2020 (Lead-Acid VLA Tubular / Planté, VRLA AGM / Gel)`.
  - **Nominal DC Voltage (`V_n`):** `48 / 110 / 125 / 220 V DC` (or custom) + Bus Voltage Window (`V_min%` default `-10%` or `-15%`, `V_max%` default `+10%`).
  - **System Arrangement:** `1 × 100%` vs `2 × 100% (Same Room)` vs `2 × 100% (Separate Rooms)` — governs procurement cell totals and IEC 62485-2 H₂ ventilation cell counts!
  - **Factors:** Design Margin (`K_d`, default `1.10`), Aging Factor (`K_a`, default `1.25` for 80% EOL), Minimum Electrolyte Temperature (`°C`), OEM Reference Temperature (`20 °C IEC 60623` or `25 °C IEEE`), Backup Autonomy (`hours`, default `8 h`).
  - **Validation Guard:** Automatically blocks `T_f < 1.000` for Lead-Acid above `25 °C` and displays the live `IEEE 485 Table 1` / `Ni-Cd T_t` factor readout.
- **Step 3 — Bay-by-Bay DC Load List** *(Excel `Battery Load - 150kV` & Reference Catalogs)*:
  - Three collapsible discipline sections matching the workbook: **1. Primary / HV Switchgear Equipment**, **2. Secondary / P&C & SAS Panels**, **3. Others / Common Auxiliaries**.
  - **Editable Bay Presets Drawer:** One-click insert for `150 kV Incomer Bay`, `Transformer Feeder Bay`, `Line Feeder Bay`, `Bus Coupler Bay`, `Bus Section Bay`, `Bus VT Bay`, `Busbar Protection Panel`, `Common Auxiliary / DFR / Energy Meter / PD / DGA / Fire Panel` — every preset explicitly badged `TEMPLATE — VERIFY OEM DATASHEET`.
  - **Duty-Cycle Period Manager:** Default 3 periods (`A1: Initial Fault Trip — 1 min`, `A2: Continuous Autonomy — 478 min`, `A3: End-of-Autonomy Simultaneous Close — 1 min`), expandable up to `10` chronological periods (`P1..P10`, enforcing `< 1 min → 1.0 min` IEEE 485 momentary rule) plus an optional **Random Load** row (`IEEE 485 Cl. 6.2.2`).
  - **Load Item Row Columns:** Description, Unit Power `P (W)` (or direct `I (A)` toggle), Voltage `V (V)` (defaults to `V_n`), derived read-only `I (A) = P / V`, Bay Qty `N_bay`, and per-period simultaneous active count `Qty_k` → live `I_k = Qty_k × I × (N_bay if bay-multiplied)`.
  - **Fast Bulk Import:** Paste TSV/CSV rows directly from Excel with preview & validation before commit.
- **Step 4 — OEM Battery Data & `K_t` Setup** *(Excel `Bttery Data (2)` & `Kt Rating Calculation`)*:
  - Choose starter OEM template (`SAFT SBM300 @ 1.14 Vpc`, `SAFT SBL/SBH generic`, `OPzS Tubular generic`, `VRLA AGM generic` — all clearly badged `TEMPLATE — VERIFY OEM DATASHEET`) OR create/paste a custom OEM model table.
  - Supports three datasheet entry modes matching `ieee_battery_calc.py`:
    1. **Discharge Current Table (`cell_amps` — Excel default):** Row(s) of `Model, C_rated (Ah), R_int (mΩ), Currents (A)` across `10h, 8h, 5h, 3h, 2h, 1.5h, 1h, 30m, 20m, 15m, 10m, 5m, 1m, 30s, 5s, 1s` + auto-evaluate all candidate models and recommend the smallest `PASS` model!
    2. **Capacity Rating Factor (`kt_factor`):** Direct `t (min) → K_t` pairs.
    3. **Positive-Plate Current (`rt_amps_per_plate`, IEEE 485):** Direct `t (min) → R_T (A/pos plate)` pairs + `Ah / pos plate`.
  - **Interpolation Mode Selector:** `IEEE 1115 Annex A Linear` (default — matches user Excel verbatim) vs. `Log-Log (Peukert)` (optional check).
  - **Cell Voltage Parameters:** `V_eod` (V/cell), `V_float` (V/cell), `V_boost` (V/cell), `V_oc` (V/cell), optional manual **Series Cells Override (`N_series`)**, and separate **Loose Spare Cells (`N_spare`, default `5`)** — strictly excluded from electrical voltage/fault math!
- **Step 5 — Charger & DC Cable Parameters** *(Excel `Batt110 (2)` & `Chg110 (2)`)*:
  - **DC Feeder Cable Voltage Drop:** Input as `%` (e.g., `5%` matching `Batt110 (2)`) **or** computed automatically from `Conductor Area (mm²), 1-Way Length (m), Runs per Leg, Conductor Temp (°C)` (`ρ_Cu` @ 20–75 °C).
  - **Charger Sizing Mode:**
    - `OEM Ni-Cd Rule (0.2 × C5)` (matches `Chg110 (2)` verbatim), OR
    - `IEEE 946 Formula (K_eff × C / t_recharge)` (`K_eff` default `1.20` Ni-Cd / `1.10` Lead-Acid; `t_recharge` default `8 h`; choice of full-bank `C_selected` vs discharged `Ah` basis), OR
    - **Side-by-Side Comparison** (recommended default — displays both and picks governing or user-selected frame).
  - Charger safety margin (`%`, default `10%`), standard charger frame catalog (`10..500 A`), ripple limit (`≤ 1–2% rms`), and redundancy (`2 × 100%` / `N+1`).
- **Step 6 — Optional Safety & Fault Modules** *(Excel `Attachment (3)` + IEC/NFPA)*:
  - **IEEE 946 DC Short-Circuit (Default: ON):** Battery internal resistance `R_cell (mΩ)` (with fallback flag for `10 × I_1min` screening if OEM `R_cell` blank), battery time constant `T` (default `2.2 ms`, i.e., `11 ms / 5`), feeder cable geometry (`2×1C / 70 mm²`, `30 m`, resistivity `ρ`, inductance `L_cable µH`), charger current limit (`%`, default `120%`).
  - **IEC 62485-2 & IEEE 1635 H₂ Ventilation (Toggleable, Default: ON):** Room Volume (`m³`), target H₂ concentration (`1.0%` IEEE / `0.8%` IEC fixed), float/boost `I_gas (mA/Ah)` with standard defaults.
  - **NFPA 70E Annex D.5 DC Arc Flash Screening (Toggleable, Default: ON):** Clearing time `t_clear (s)` (default `0.10 s`), working distance `D (cm)` (default `45.5 cm`), disclaimer pointing to ETAP/SKM TCC verification.
- **Sticky Live Calculation Rail (Always Visible on Desktop):** Displays `IA1`, `IA2`, `IA3`, `Controlling Section (S*)`, `F_max`, `Q_req`, `Selected Bank`, `N_series (+ N_spare)`, `Charger Frame`, overall `PASS / WARN / FAIL` badge, clickable issue count jumping straight to offending field, and `Open Output` CTA.

---

### 5.3 Page 3 — Calculation Output & Export (`/output/[id]`)
Top action bar: `Edit Inputs`, `Print / Save PDF (.pdf)`, `Export Excel (.xlsx)`, `Export Project JSON`. Followed by EPC Document Control Title Block + `.spec` summary bar, then **9 strictly numbered engineering sections**:

- **Section `01` — Mathematical Formulation (PURE LATEX ONLY):**
  - Renders **only** compact numbered sub-headers (`1.1`, `1.2`, …) and crisp **KaTeX display equations** for every active calculation module (exact equations listed in Section 6 below).
  - **Zero narrative prose paragraphs inside Section 01.** Conditional modules (e.g., H₂ Ventilation, DC Arc Flash) appear in Section 01 if and only if enabled in Step 6.
- **Section `02` — Design Basis & Technical Criteria:** Clean key-value summary table of standards, `V_n`, window, arrangement (`1×100%` / `2×100%`), `K_d`, `K_a`, `T_min`, `T_ref`, autonomy, and EPC references.
- **Section `03` — Bay-by-Bay DC Load Summary:** Grouped table (`Primary / Secondary / Others`) showing Bay Qty, unit `I`, period currents `A1..AN`, and grand totals `I_A1, I_A2, I_A3`. Expand/collapse detail toggle (expanded by default in PDF/print).
- **Section `04` — Duty-Cycle Step Diagram:** Crisp **inline vector SVG** step chart (`#015EEA` trace, horizontal gridlines `#E5E7EB`, labeled axes `Current (A)` and `Time (min)` with non-linear compressed-break axis option so 1-min peaks beside a 478-min continuous load remain clearly legible — matching the visual clarity of `Chart - NEW`), plus summary table of `(Period, Current A, Duration min)`.
- **Section `05` — OEM Battery Data & `K_t` Interpolation Table:** Displays active OEM discharge curve row (highlighting bracketed durations `t_1, t_2`) and the computed `K_t` lookup table for every unique cumulative duration $T_{P,S}$ in the worksheet.
- **Section `06` — Multi-Section IEEE 1115 / IEEE 485 Sizing Worksheet:** Full chronological `S = 1..N` matrix (`Period | A_p | ΔA | Duration | T_{P,S} | K_t or R_T | T_t | Contribution`), controlling section `S*` highlighted in `#E6F0FD`, random load row, uncorrected total, applied `T_f`, `K_d`, `K_a`, final `Q_req`, selected `C_selected`, utilization `%`, and **`PASS / FAIL`** badge.
- **Section `07` — Cell Count, Voltage Window & Charger Sizing:** Side-by-side tables showing: (a) `N_series` vs `N_spare` vs `N_order` (per bank & total across `2×100%`), `V_EOD_bank`, `V_load_EOD`, `V_float_bank`, `V_boost_bank`, required silicon dropper diode drop & stage estimate; (b) Charger sizing (`OEM 0.2×C5` vs `IEEE 946`, `+10%` margin, selected standard frame).
- **Section `08` — DC Short-Circuit, H₂ Ventilation & DC Arc Flash** *(each card rendered when enabled)*:
  - IEEE 946 DC SC (`R_b, R_2, L_b, L, T_1, t_peak = 5 T_1, I_b, I_c, I_total` + comparison vs OEM catalog SC rating if entered).
  - IEC 62485-2 Float/Boost airflow + natural louver free area + IEEE 1635 CFM/m³/h/ACH + governing requirement.
  - NFPA 70E Annex D.5 `I_arc`, `IE_open`, `IE_box`, `AFB_box` + PPE warning banner.
- **Section `09` — Audit Log, Assumptions, Warnings & Sign-Off Block:** Lists all active assumptions (`A-xx`), template-data warnings, any defect-guard triggers (e.g., `T_f clamped to 1.000`, `Momentary < 1 min clamped to 1.0 min`), software limitation / PE disclaimer, and formal EPC revision/signature table.

---

### 5.4 Page 4 — Information & Standards Reference (`/info`)
- **Section `01` — 8-Stage Calculation Flow:** Clean horizontal inline SVG flowchart mapping Stage 1 through Stage 8 directly to the user's Excel tabs and platform steps.
- **Section `02` — IEEE 1115-2014 vs. IEEE 485-2020 Comparison:** Concise table contrasting chemistry, temperature placement (`T_t` per period vs `T_f` at end), rated basis (`C5 @ 20 °C` vs `C10/C8 @ 25 °C`), plate types (`L / M / H` vs `Tubular / Planté / VRLA`), and voltage profiles.
- **Section `03` — Normative Reference Tables:** Exact `IEEE Std 485-2020 Table 1` (`-6.7 °C` to `25 °C`), representative `IEEE 1115 Ni-Cd T_t` curves, and `IEC 62485-2` standard `I_gas` table (Float & Boost for VLA, VRLA, Ni-Cd).
- **Section `04` — Source Workbook Defect Audit Log:** Read-only educational table showing the 6 legacy defects (`D1–D6`) caught and automatically prevented.
- **Section `05` — Verification Methodology & Disclaimer:** Explicit statement that results support Lead Engineer checking and do **not** replace licensed PE/LEW sign-off, certified OEM datasheets, or formal ETAP/PowerFactory/SKM/CDEGS studies.
- **Section `06` — Author & Standards Attribution:** Branded footer attribution (`Muhammad Alif Fatih Rahman | Electrical Engineer`) and full standards list.

---

## 6. Complete Mathematical Specification (Output Section 01 — Pure LaTeX)

These are the exact canonical KaTeX equations displayed in **Page 3 Section 01** (and PDF Section 01), with **zero prose paragraphs** inside the Section 01 formula block:

### 1.1 Equipment Load Current & Period Totals

$$I_i = \frac{P_i}{V_n}$$

$$I_{A_k} = \sum_{b} N_{\text{bay}, b} \sum_{i \in b} q_{i, k} \cdot I_i \qquad (k = 1, 2, \dots, N)$$

$$M_i^{\text{eff}} = \max\!\left(1,\; M_i\right), \qquad T_{P, S} = \sum_{j=P}^{S} M_j^{\text{eff}} \qquad (1 \le P \le S \le N)$$

### 1.2 Capacity Rating Factor ($K_t$) & Interpolation (IEEE 1115 Annex A / Log-Log Option)

$$K_t(t_j) = \frac{C_{\text{rated}}}{I_{\text{cell}}(t_j)}$$

$$K_t(t) = K_{t2} - \left(K_{t2} - K_{t1}\right) \cdot \frac{t_2 - t}{t_2 - t_1} \qquad (t_1 < t < t_2)$$

$$K_t^{\text{log}}(t) = \exp\!\left[\ln K_{t1} + \frac{\ln t - \ln t_1}{\ln t_2 - \ln t_1}\left(\ln K_{t2} - \ln K_{t1}\right)\right]$$

### 1.3 Multi-Section Battery Sizing Matrix (Active Standard Selected)

- **IEEE Std 1115-2014 (Ni-Cd — per-period $T_t \le 1.00$):**

$$F_S = \sum_{P=1}^{S} \frac{\left(A_P - A_{P-1}\right) \cdot K_t\!\left(T_{P,S}\right)}{T_t\!\left(T_{\min},\, T_{P,S}\right)}, \qquad A_0 = 0$$

$$F_{\text{uncorr}} = \max_{S=1 \dots N}(F_S) + \frac{A_{\text{rand}} \cdot K_t(M_{\text{rand}})}{T_t(T_{\min},\, M_{\text{rand}})}$$

$$Q_{\text{req}} = F_{\text{uncorr}} \cdot K_d \cdot K_a$$

- **IEEE Std 485-2020 (Lead-Acid — $K_T$ or positive-plate $R_T$, $T_f \ge 1.00$):**

$$F_S = \sum_{P=1}^{S} \left(A_P - A_{P-1}\right) \cdot K_T\!\left(T_{P,S}\right) \quad \text{or} \quad F_S = \sum_{P=1}^{S} \frac{A_P - A_{P-1}}{R_T\!\left(T_{P,S}\right)}$$

$$Q_{\text{req}} = \left(\max_{S=1 \dots N}(F_S) + F_{\text{rand}}\right) \cdot T_f \cdot K_d \cdot K_a, \qquad T_f = \max\!\left(1.00,\, T_f^{\text{Table 1}}(T_{\min})\right)$$

- **Direct Cell Curve Check (`cell_amps`):**

$$N_{\text{str,req}} = \left[\max_{S=1 \dots N}\!\left(\sum_{P=1}^{S}\frac{A_P - A_{P-1}}{I_{\text{cell}}(T_{P,S}) \cdot T_t}\right) + F_{\text{rand}}\right] \cdot T_f \cdot K_d \cdot K_a \le N_{\text{str}}$$

### 1.4 Cell Count, Voltage Window & Spare Allocation (IEEE 946)

$$V_{\min,\text{bus}} = V_n \cdot \left(1 - \delta_{\min}\right), \qquad V_{\max,\text{bus}} = V_n \cdot \left(1 + \delta_{\max}\right)$$

$$N_{\text{series}} = \left\lceil \frac{V_{\min,\text{bus}} + \Delta V_{\text{cable}}}{V_{\text{EOD}}} \right\rceil \quad \text{or} \quad \left\lceil \frac{V_{\min,\text{bus}} / (1 - d_{\text{cable}})}{V_{\text{EOD}}} \right\rceil$$

$$N_{\text{order,bank}} = N_{\text{series}} + N_{\text{spare}}, \qquad N_{\text{order,total}} = N_{\text{banks}} \cdot N_{\text{str}} \cdot N_{\text{order,bank}}$$

$$V_{\text{load,EOD}} = N_{\text{series}} V_{\text{EOD}} - \Delta V_{\text{cable}} \ge V_{\min,\text{bus}}$$

$$V_{\text{float,bank}} = N_{\text{series}} V_{\text{float}} \le V_{\max,\text{bus}}, \qquad V_{\text{boost,bank}} = N_{\text{series}} V_{\text{boost}}$$

$$\Delta V_{\text{dropper}} = \max\!\left(0,\; V_{\text{boost,bank}} - V_{\max,\text{bus}}\right), \qquad N_{\text{diode}} = \left\lceil \frac{\Delta V_{\text{dropper}}}{0.75} \right\rceil$$

### 1.5 Dual-Mode Battery Charger Sizing

$$I_{\text{batt}}^{\text{OEM}} = 0.20 \cdot C_5 \cdot N_{\text{str}}, \qquad I_{\text{batt}}^{\text{IEEE 946}} = \frac{K_{\text{eff}} \cdot C_{\text{chg}}}{t_{\text{recharge}}}$$

$$I_{\text{chg,req}} = I_{\text{cont}} + I_{\text{batt}}, \qquad I_{\text{chg,des}} = I_{\text{chg,req}} \cdot \left(1 + m_{\text{chg}}\right)$$

### 1.6 IEEE Std 946 DC Short-Circuit Current *(Optional Module — Default ON)*

$$R_b = \frac{N_{\text{series}} \cdot R_{\text{cell}}}{N_{\text{str}}}, \qquad R_2 = \rho \cdot \frac{2 L_{\text{1-way}}}{n_{\text{runs}} \cdot A_c}$$

$$L_b = T_{\text{batt}} \cdot R_b, \qquad T_1 = \frac{L_b + L_{\text{cable}}}{R_b + R_2}, \qquad t_{\text{peak}} = 5 T_1$$

$$I_b = \frac{N_{\text{series}} \cdot V_{\text{oc}}}{R_b + R_2} \quad \left(\text{or } 10 \cdot I_{1\min} \cdot N_{\text{str}}\right), \qquad I_c = k_{\text{lim}} \cdot I_{\text{chg,sel}}, \qquad I_{\text{bf,total}} = I_b + I_c$$

### 1.7 Battery Room Hydrogen Ventilation *(Optional Module — IEC 62485-2 & IEEE 1635)*

$$Q_{\text{IEC}} = 0.05 \cdot n_{\text{total}} \cdot I_{\text{gas}} \cdot C_{\text{rt}} \cdot 10^{-3}\ [\text{m}^3/\text{h}], \qquad A_{\min} = 28 \cdot Q_{\text{IEC,boost}}\ [\text{cm}^2]$$

$$H_{2,\text{CFM}} = 0.000269 \cdot n_{\text{total}} \cdot I_{\text{gassing}}, \qquad Q_{\text{IEEE}} = \frac{H_{2,\text{CFM}}}{C_{H_2,\max}} \cdot 1.69901\ [\text{m}^3/\text{h}]$$

$$Q_{\text{gov}} = \max\!\left(Q_{\text{IEC,boost}},\; Q_{\text{IEEE}}\right), \qquad \text{ACH} = \frac{Q_{\text{gov}}}{V_{\text{room}}}$$

### 1.8 DC Arc-Flash Screening *(Optional Module — NFPA 70E Annex D.5)*

$$I_{\text{arc}} = 0.5 \cdot I_{\text{bf,total}}, \qquad \text{IE}_{\text{open}} = \frac{0.01 \cdot V_{\text{oc,bank}} \cdot I_{\text{arc}} \cdot t_{\text{clear}}}{D_{\text{cm}}^2}$$

$$\text{IE}_{\text{box}} = 3 \cdot \text{IE}_{\text{open}}, \qquad D_{\text{AFB,box}} = \sqrt{\frac{0.03 \cdot V_{\text{oc,bank}} \cdot I_{\text{arc}} \cdot t_{\text{clear}}}{1.2}}$$

---

## 7. Data Model & Technical Architecture

### 7.1 Tech Stack
- **Framework:** Next.js (App Router, TypeScript strict mode, Tailwind CSS configured directly with [`DESIGN.md`](./DESIGN.md) tokens).
- **Math Rendering:** `katex` (bundled CSS + WOFF2 fonts — zero external CDN dependency during PDF print).
- **Validation:** `zod` schemas on every form import, `.json` project file, and OEM paste block.
- **Persistence:** `IndexedDB` (via lightweight `idb` wrapper) storing versioned `BatteryProject` records (`schemaVersion: "1.0.0"`), plus portable `.json` export/import. Zero backend database required for v1.
- **Excel Export:** `exceljs` generating genuine `.xlsx` OOXML workbooks with **100% live formulas**, styles, frozen panes, number formats, and print settings client-side.
- **PDF Export:** Dedicated print route/stylesheet (`@media print` + `@page A4`) with bundled KaTeX + inline vector SVG — triggered via browser `Print → Save as PDF` (client-zero-server) **and** optional Next.js Route Handler running Playwright Chromium (`page.pdf({ format: 'A4', printBackground: true })`) for instant one-click `.pdf` file download when deployed on a Node runtime.
- **Testing:** `vitest` (unit + Golden parity suite vs. Python `ieee_battery_calc.py`) + `playwright` (E2E 4-page flow, visual screenshots, PDF verification).

### 7.2 Canonical TypeScript Schema (Abbreviated Contract)

```ts
export interface BatteryProject {
  schemaVersion: "1.0.0";
  id: string;
  updatedAt: string;
  isTemplateCopy: boolean;
  meta: {
    companyName: string;
    companyLogoDataUrl?: string;
    projectName: string;
    projectCode: string;
    substationVoltageKv: string;
    documentNo: string;
    revision: string;
    purpose: "Preliminary" | "IFR" | "IFA" | "IFC" | "Bid";
    preparedBy: string;
    checkedBy: string;
    approvedBy: string;
    date: string;
    scenarioNotes: string;
    references: string[];
  };
  criteria: {
    standard: "ieee1115" | "ieee485";
    chemistry:
      | "nicd_low" | "nicd_med" | "nicd_high"
      | "lead_acid_vla" | "lead_acid_vla_plante"
      | "lead_acid_vrla" | "lead_acid_vrla_gel";
    nominalVoltageV: number;          // 48 | 110 | 125 | 220 | custom
    vMinPct: number;                  // e.g. 90 (or 85)
    vMaxPct: number;                  // e.g. 110
    arrangement: "1x100" | "2x100_same_room" | "2x100_separate_rooms";
    parallelStrings: number;          // N_str (warn if > 4)
    autonomyHours: number;            // e.g. 8
    designMargin: number;             // K_d, e.g. 1.10
    agingFactor: number;              // K_a, e.g. 1.25
    minTempC: number;
    refTempC: number;                 // 20 (IEC 60623) | 25 (IEEE)
    interpolationMode: "linear_ieee1115" | "loglog";
    oemTempDivisorOverride?: number;
  };
  periods: Array<{
    id: string;
    code: string;                     // "A1", "A2", "A3"...
    label: string;
    category: "momentary" | "non_continuous" | "continuous";
    durationMin: number;
  }>;
  randomLoad?: {
    enabled: boolean;
    label: string;
    amps: number;
    durationMin: number;
  };
  bayGroups: Array<{
    id: string;
    section: "primary" | "secondary" | "others";
    code: string;                     // "1.1.1"
    name: string;                     // "150 kV Incomer Bay"
    bayQty: number;
    applyBayQtyToAllPeriods: boolean; // true enforced by default (fixes Defect D3)
    items: Array<{
      id: string;
      description: string;
      inputMode: "watts" | "amps";
      unitWatts: number;
      directAmps: number;
      voltageV: number;
      qtyPerBayByPeriod: Record<string, number>;
      sourceRef?: string;
    }>;
  }>;
  batteryData: {
    curveMode: "cell_amps" | "kt_factor" | "rt_amps_per_plate";
    sourceLabel: string;
    isTemplateData: boolean;
    eodvVpc: number;
    floatVpc: number;
    boostVpc: number;
    ocvVpc: number;
    spareCellsPerBank: number;        // Strictly excluded from electrical calcs!
    seriesCellsOverride?: number;
    models?: Array<{
      model: string;
      ratedAh: number;
      rIntMohm: number;
      catalogScAmps?: number;
      pointsMinToAmps: Record<string, number>;
    }>;
    selectedModelName?: string;
    factorPoints?: Record<string, number>;
    ahPerPosPlate?: number;
  };
  chargerAndCable: {
    cableDropMode: "percent" | "geometry";
    cableDropPct: number;
    cableLength1WayM: number;
    cableAreaMm2: number;
    cableRunsPerLeg: number;
    cableTempC: number;
    chargerMode: "oem_02c5" | "ieee946" | "compare_both";
    kEff: number;                     // 1.20 Ni-Cd | 1.10 LA
    rechargeHours: number;
    chargerBasis: "full_capacity" | "discharged_ah";
    chargerMarginPct: number;         // default 10
    chargerRedundancy: "1x100" | "2x100" | "n_plus_1";
  };
  optionalModules: {
    dcShortCircuit: {
      enabled: boolean;
      batteryTimeConstantMs: number;  // default 2.2 ms (11 ms / 5)
      cableInductanceUh: number;
      chargerLimitPct: number;        // default 120%
      conductorResistivityOhmM: number;
    };
    h2Ventilation: {
      enabled: boolean;
      roomVolumeM3: number;
      h2LimitPct: number;             // default 1.0% IEEE
      iGasFloatMaAh?: number;
      iGasBoostMaAh?: number;
    };
    dcArcFlash: {
      enabled: boolean;
      clearingTimeS: number;          // default 0.10 s
      workingDistanceCm: number;      // default 45.5 cm
    };
  };
}
```

---

## 8. Excel (`.xlsx`) & PDF (`.pdf`) Output Blueprints

### 8.1 Excel Workbook Blueprint — 8 Clean Live-Formula Tabs (`exceljs`)

| Tab | Sheet Name | Sheet Type | Key Contents & Live Formula Rules |
|---|---|---|---|
| `01` | `01_Cover_&_Basis` | Cover / Assumptions | EPC Title Block, Design Criteria (`#003399` inputs), Executive Summary KPI links (`=06_IEEE_Worksheet!...`), `PASS/WARN/FAIL` gates, Assumptions & Revision Block. Gridlines off. |
| `02` | `02_DC_Load_List` | Register / Schedule | Single flat filterable table (`Section, Bay Code, Bay Name, Bay Qty, Item, P (W), V (V), I (A)=P/V, Qty_A1, I_A1, ...`). No merged cells inside data rows; frozen headers; grand total row (`=SUM(...)`) feeds `03_Duty_Cycle`. |
| `03` | `03_Duty_Cycle` | Summary / Staging | Period table (`P1..PN` linked to `02_DC_Load_List`), `MAX(1, duration)` IEEE momentary guard, raw Ah `=(D/60)*F`, embedded Excel Step/Bar chart (`Chart - NEW` parity), random load row. |
| `04` | `04_Battery_Data` | Reference Table | Complete OEM discharge table (all candidate models, `10h` down to `1s`, `C_rated`, `R_int`). Template notice banner if `isTemplateData === true`. |
| `05` | `05_Kt_Calculation` | Calculation Table | Live `INDEX/MATCH` (or formula-bound `t1/t2/I1/I2`) implementing IEEE 1115 Annex A linear formula `=Kt2-(Kt2-Kt1)*(t2-t)/(t2-t1)` (or log-log formula when toggled). |
| `06` | `06_IEEE_Worksheet` | Calculation Model | Full chronological `S = 1..N` section matrix (`A_p`, `ΔA = A_p − A_{p-1}`, `T_{P,S} = SUM(...)`, `K_t` linked to `05_Kt_Calculation`, `T_t`, contribution), `=MAX(...)` controlling section, random load, `T_f`, `K_d`, `K_a`, `Q_req`, `C_selected`, and live `=IF(C_sel>=Q_req,"PASS","FAIL")`. |
| `07` | `07_Cell_&_Charger` | Calculation Model | Cell count (`=ROUNDUP((V_min/ (1-drop))/V_eod, 0)`), `N_spare`, `N_order`, `V_load_EOD`, `V_float`, `V_boost`, dropper diode estimate, AND dual-mode charger (`0.2×C5` + `IEEE 946`) with live `PASS/WARN/FAIL`. |
| `08` | `08_DC_SC_&_Safety` | Calculation Model | Included when any Step 6 module is ON: IEEE 946 DC SC (`R_b, R_2, L_b, T_1, 5×T_1, I_b, I_c, I_total`), IEC 62485-2 & IEEE 1635 H₂ ventilation, NFPA 70E D.5 `IE_open / IE_box / AFB_box`. |

**Excel Non-Negotiables:** Zero hardcoded totals, blue-font inputs vs black-font formulas, single `#015EEA` / `#111827` / `#E6F0FD` palette, explicit number formats (`0.00`, `0.000`, `0`), A4 `fitToWidth = 1`, `fitToHeight = 0`, repeating title rows, zero hidden draft tabs.

### 8.2 PDF Calculation Dossier Blueprint (A4 Vector Print)
- **Page 1:** EPC Document Control Title Block + `.spec` summary strip + Executive `PASS/WARN/FAIL` Summary + **Section `01` Pure LaTeX Mathematical Formulation** (crisp KaTeX vector glyphs).
- **Middle Pages:** Sections `02` (Basis), `03` (Bay-by-Bay Load List — optional named landscape `@page`), `04` (Vector SVG Duty-Cycle Step Diagram), `05` (`Kt` Interpolation), `06` (Multi-Section IEEE Worksheet — `S*` tinted `#E6F0FD`), `07` (Cell Window / Dropper Diodes / Charger), `08` (Optional DC SC, Ventilation, Arc Flash).
- **Final Page:** Section `09` (Audit Log, Legacy-Defect Guard Verifications, Active Assumptions, Software/PE Disclaimer) + Formal Revision & Signature Block (`Prepared By | Checked By | Approved By`).
- **Hard Print Check:** Zero rasterized HTML-to-canvas blobs; every line, equation, and chart prints at infinite vector sharpness.

---

## 9. Zero-Error QA, Golden Benchmark & Parity Test Matrix

### 9.1 Golden Benchmark `TC-01` — Corrected `SUB150 150 kV GIS` (Machine-Verified)

Source inputs: `110 V DC` (`+10% = 121.0 V`, `-10% = 99.0 V`), Ni-Cd `SAFT SBM300` (`C5 = 300 Ah`, `V_eod = 1.14 V`, `V_float = 1.40 V`, `V_boost = 1.50 V`, `T_t = 1.00`, `K_d = 1.10`, `K_a = 1.25`), chronological duty cycle `P1 = 114.77 A (1 min)` → `P2 = 22.25 A (478 min)` → `P3 = 37.80 A (1 min)`.

| Checkpoint | Expected Verified Value | Assertion Tolerance |
|---|---|---|
| `Kt(1 min)`, `Kt(2 min)` | `0.668`, `0.735` | `±0.001` |
| `Kt(478 min)`, `Kt(479 min)`, `Kt(480 min)` | `8.323`, `8.340`, `8.357` | `±0.001` |
| Section 1 Subtotal (`1 min`) | `76.666 Ah` | `±0.02 Ah` |
| Section 2 Subtotal (`479 min`) | `187.138 Ah` | `±0.02 Ah` |
| Section 3 Subtotal — **Controlling (`480 min`)** | `197.903 Ah` | `±0.02 Ah` |
| Corrected Required Capacity (`× 1.10 × 1.25`) | **`272.12 Ah`** | `±0.05 Ah` |
| `SBM300 (300 Ah)` Compliance | **`PASS`** (`90.7%` util) | exact |
| `N_series` @ `0%` cable drop | `87 cells` (`EOD = 99.18 V`, `Float = 121.80 V > 121 V` → `WARN`) | exact |
| `N_series` @ `5%` cable drop (`ceil(99/0.95/1.14)`) | `92 cells` (`Batt EOD = 104.88 V`, `Load EOD = 99.64 V`, `Float = 128.80 V`, `Boost = 138.00 V` → `WARN`) | exact |
| Procurement `N_order` (`+5` loose spares, `2×100%`) | `97 cells/bank` (`194 cells` total) | exact |
| Charger OEM `0.2×C5` (`I_cont = 22.25 A`) | `82.25 A` (`+10% = 90.48 A` → **`100 A`** frame) | `±0.05 A` |
| Charger IEEE 946 (`K_eff = 1.20`, `8 h`) | `67.25 A` (`+10% = 73.98 A` → **`80 A`** frame) | `±0.05 A` |

### 9.2 Full Verification Test Matrix (`TC-01` – `TC-08`)

| Test ID | Scenario Verified | Key Assertion |
|---|---|---|
| `TC-01` | `SUB150 150 kV GIS` Ni-Cd IEEE 1115 Golden Case | Matches table above; confirms chronological fix over legacy workbook |
| `TC-02` | IEEE 485-2020 Tubular OPzS (`15.0 °C`, 4-period + random load + end-of-autonomy peak) | Exact `T_f` interpolation (`1.119`), `S4` controlling (`256.22 Ah`), `Q_req = 438.53 Ah`, parity vs `ieee_battery_calc.py` |
| `TC-03` | IEEE 485-2020 High-Temp (`35 °C`) & `< 1 min` Momentary (`0.5 min`) | `T_f` clamped to `1.000` (no credit!) + thermal warning; `0.5 min` clamped to `1.0 min` |
| `TC-04` | IEEE 485-2020 Positive-Plate (`rt_amps_per_plate`) | Exact plate count rounded up + Ah equivalent check |
| `TC-05` | IEEE 1115-2014 Cold Site (`0 °C`, Ni-Cd KPM) | Per-period `T_t(1 min) < T_t(480 min) < 1.000`; auto-selects smallest passing OEM model |
| `TC-06` | Voltage-Window Conflict (`V_eod` low, high cable drop) | Emits `FAIL: Voltage window conflict` and dropper diode estimate |
| `TC-07` | Dual-Bank `2×100%` Same Room vs Separate Rooms | Ventilation `n_total` doubles in same room; procurement totals exact in both; spare cells excluded from `R_batt` & `V_float` |
| `TC-08` | Exported `.xlsx` Formula Recalculation & PDF Visual QA | Excel COM / LibreOffice recalculation reports **`0` formula errors**; PDF visually verified via rendered PNGs (crisp KaTeX, SVG chart, zero clipping/overlap) |

---

## 10. Installed Agent & Skill Orchestration Matrix (Hard Rule #5)

| Phase | Deliverables | Lead Agents & Installed Skills Invoked |
|---|---|---|
| **Phase 0 — Discovery & Spec** *(Done)* | Audited Excel, extracted portfolio design system, locked Q1–Q11, wrote `DESIGN.md` & `PRD_IEEE_Battery_Platform.md` | `grilling`, `pm-spec`, `substation-lead`, `ee-mv-lv-oil-gas`, `frontend-design`, `color-expert`, `design-md`, `Excel Workbooks` |
| **Phase 1 — Calculation Core (TDD)** | Pure TypeScript IEEE 1115/485/946/Vent/Arc-Flash engine + `zod` schemas + `TC-01..TC-07` parity tests vs Python `ieee_battery_calc.py` | `tdd`, `substation-lead`, `ee-mv-lv-oil-gas`, `verification` |
| **Phase 2 — 4-Page Web UI Build** | Next.js App Router, Tailwind `#015EEA` token setup, bundled `Archivo` + `IBM Plex Mono` + `KaTeX`, Pages 1–4, IndexedDB + JSON import/export, vector SVG step chart | `fullstack-web-design-engineer`, `frontend-design`, `shadcn-ui`, `web-design-guidelines` |
| **Phase 3 — Excel & PDF Export Engines** | `exceljs` 8-tab live-formula generator + vector A4 PDF print/Playwright dossier generator + COM/LibreOffice error audit | `excel-analyst`, `Excel Workbooks`, `pdf`, `webapp-testing` |
| **Phase 4 — Design Polish & QA Gate** | Full E2E Playwright screenshots across desktop/mobile, axe-core contrast audit, anti-AI-slop critique & polish, final parity + Excel recalc gate | `impeccable-design-polish`, `design-review`, `webapp-testing`, `build-test`, `verification` |
| **Phase 5 — Deployment** | Production build verification & Vercel deployment (optional custom domain matching portfolio) | `deployment-expert`, `deploy-to-vercel`, `performance-optimizer` |

### Phase Exit Criteria
- **Phase 1 Exit:** `vitest` passes `TC-01..TC-07` with `≤ 0.01%` parity against `ieee_battery_calc.py`.
- **Phase 2 Exit:** All 4 pages navigate smoothly, `SUB150` sample loads in 1 click, Section 01 renders pure KaTeX display formulas only, Lighthouse accessibility `≥ 95`.
- **Phase 3 Exit:** Exported `.xlsx` passes forced Excel/LibreOffice recalculation with `0` errors; exported `.pdf` renders crisp vector equations, SVG chart, and EPC sign-off block with zero cutoffs.
- **Phase 4 Exit:** Zero critical/high findings in visual screenshot review and `build-test` passes cleanly.
- **Phase 5 Exit:** Production deployment URL live and verified end-to-end (when user requests deploy).

---

## 11. Risks & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| User relies on starter template OEM data for IFC issue | **High** | Every preset carries an unmistakable amber `TEMPLATE — VERIFY OEM DATASHEET` badge across Page 2, Page 3, Excel Tab `04`, and PDF Section `05`. |
| ExcelJS formula incompatibility in LibreOffice vs Excel | **Medium** | Restrict formulas strictly to universal Excel 2007+ functions (`SUM`, `MAX`, `MIN`, `IF`, `ROUNDUP`, `ROUNDDOWN`, `CEILING`, `INDEX`, `MATCH`, `SQRT`, `EXP`, `LN`) — avoid `XLOOKUP`, `LET`, or dynamic arrays. Verify via forced recalculation in `TC-08`. |
| KaTeX glyph drop or font mismatch during PDF export | **Medium** | Self-host `Archivo`, `IBM Plex Mono`, and `KaTeX` WOFF2 assets inside `public/fonts/`; await `document.fonts.ready` before triggering `window.print()` or `page.pdf()`. |
| Very wide duty cycles (`> 6` periods) overflowing A4 portrait | **Low** | Use named `@page landscape` CSS rule for `03 Load List` & `06 IEEE Worksheet` when period count exceeds 4, or compact responsive tabular column widths. |
| Browser storage cleared by user | **Low** | Provide prominent 1-click `Export Project JSON` backup action on Page 1 & Page 2 + clear non-blocking local-storage notice on Page 4. |

---

## 12. Resolved Decisions Log (Grill-Me Sign-Off Summary)

| ID | Topic | Locked Decision |
|---|---|---|
| `Q1` | Workbook Flow & Fixes | Follow 8-stage `SUB150` Excel flow, simplify UX, fix all 6 legacy defects (`D1–D6`) |
| `Q2` | Standards & Scope | IEEE 1115 (Ni-Cd L/M/H) + IEEE 485 (LA VLA/VRLA) + IEEE 946 (Cell/Charger/SC) + toggleable IEC 62485-2/IEEE 1635 H₂ Vent & NFPA 70E D.5 |
| `Q3` | Architecture & Section 01 | Option A: Next.js TS client-side parity-tested core + IndexedDB/JSON + ExcelJS + vector PDF; **Section 01 pure LaTeX formulas only** |
| `Q4` | Reference Catalogs | Editable HV/EHV bay & OEM starter presets clearly badged `TEMPLATE`, plus custom CRUD & TSV/CSV paste |
| `Q5` | Brand & Title Block | Exact brand from `engineer-portofolio-v2.vercel.app` (`#015EEA`, `Archivo`, `IBM Plex Mono`, `logo.svg`) + configurable EPC Title Block |
| `Q6` | PRD Deliverables | Write `PRD_IEEE_Battery_Platform.md` and `DESIGN.md` in workspace `06. 261219` |
| `Q7` | Page 2 Input UX | 6-step horizontal stepper matching Excel order + sticky right Live Calculation Rail + Expand All toggle |
| `Q8` | Page 3 Output Structure | Section `01` pure KaTeX display formulas only; Sections `02–09` worked tables, vector SVG chart, audit & sign-off |
| `Q9` | Excel & PDF Format | 8 clean live-formula Excel tabs (zero hardcoded totals, zero rainbow cells) + vector A4 EPC PDF dossier |
| `Q10` | Spares & Dual-Bank | Strictly separate `N_series` (electrical) from `N_spare` (order qty); explicit `1×100%` / `2×100%` same vs separate room |
| `Q11` | Page 1 & Page 4 Scope | Page 1 projects hub + 1-click `SUB150` sample; Page 4 8-stage visual guide, normative tables, defect audit & disclaimer |
