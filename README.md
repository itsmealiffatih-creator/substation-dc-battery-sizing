# Substation DC Battery & Charger Sizing Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-015EEA.svg)](./LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6)](https://www.typescriptlang.org/)

An open-source, auditable electrical engineering calculation platform for **HV/EHV stationary substation DC battery and charger sizing**, built to eliminate silent spreadsheet defects while producing peer-reviewable engineering deliverables.

**Live Demo:** [substation-dc-battery-sizing.vercel.app](https://substation-dc-battery-sizing.vercel.app)

---

## Why This Project Exists

Stationary substation DC battery calculations are routinely maintained in copy-pasted, closed Excel workbooks that accumulate silent errors across projects — such as swapped duty-cycle chronology, omitted bay-count multipliers, improper Lead-Acid capacity credits above 25 °C, cable voltage drops applied to float instead of end-of-discharge (EOD) voltage, and broken hidden-sheet links.

This project replaces brittle spreadsheets with a single deterministic, schema-validated calculation engine that outputs:
1. **Interactive Web Engineering Report** with pure KaTeX LaTeX mathematical derivations, vector SVG duty-cycle profiles, and an audit/compliance dashboard.
2. **Live-Formula 8-Tab Excel Workbook (`.xlsx`)** generated via ExcelJS with zero hardcoded totals and full cross-sheet formula traceability.
3. **Vector A4 Engineering PDF Dossier (`.pdf`)** with EPC document control headers, crisp KaTeX equations, and formal sign-off blocks.

---

## Engineering Standards Covered

| Standard | Scope Implemented |
|---|---|
| **IEEE Std 1115-2014** | Stationary Nickel-Cadmium (Ni-Cd L/M/H) battery sizing, Annex A $K_t$ linear interpolation, per-period temperature derating $T_t \le 1.000$ |
| **IEEE Std 485-2020** | Stationary Lead-Acid (VLA / VRLA / Planté) battery sizing, $K_t$ & positive-plate $R_t$ methods, log-log interpolation, clamped $T_f \ge 1.000$ above 25 °C, random load & `< 1 min` momentary clamping |
| **IEEE Std 946** | Cell-count voltage window, EOD cable drop, voltage-dropping diode checks, dual-mode charger sizing (IEEE 946 & OEM $0.2 C_5$), and analytical DC short-circuit calculation |
| **IEC 62485-2 / IEEE 1635** | Optional battery room $\text{H}_2$ gassing ventilation calculation (`1x100%` and `2x100%` same-room / separate-room arrangements) |
| **NFPA 70E Annex D.5** | Optional DC arc-flash incident energy screening |

---

## Key Features

- **8-Stage Substation Calculation Pipeline:** EPC document title block, design criteria, bay-by-bay DC load list (Primary / Secondary / Others across duty periods), chronological duty-cycle diagram, OEM cell discharge curves, $K_t$ interpolation, multi-section IEEE worksheet ($S_1 \dots S_N$), and cell/charger/safety checks.
- **Built-In OEM Catalog:** 19 battery series with 1,290+ monotonicity-verified discharge curves (SAFT Ni-Cd and FIAMM Lead-Acid), plus custom curve entry and `TEMPLATE` warnings when starter data is used.
- **Six Automated Legacy-Defect Guards (`D1–D6`):** Strict chronological section evaluation, `T_f >= 1.000` enforcement, uniform bay-count multiplication across all periods, EOD-only cable drop validation, unified PASS/WARN/FAIL compliance gate, and monotonic OEM curve validation.
- **Local-First Workspace:** Multi-project browser storage (IndexedDB with `localStorage` fallback) and Zod-validated JSON project import/export — zero mandatory account or backend database.
- **Automated Verification Suite:** Vitest golden benchmark suite (`TC-01` through `TC-08`) verifying IEEE 1115/485/946 math, OEM catalog monotonicity, formal report generation, and live-formula Excel workbook integrity.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript 5.8
- **Styling & Math:** Tailwind CSS 4, KaTeX (self-hosted fonts & vector typography)
- **Validation & Storage:** Zod, IndexedDB (`idb`)
- **Exports:** ExcelJS (8-tab `.xlsx` with live Excel formulas), Playwright / `@sparticuz/chromium` (vector A4 `.pdf`)
- **Testing:** Vitest

---

## Getting Started

### Prerequisites

- Node.js `>= 20`
- npm `>= 10`

### Local Development

```bash
git clone https://github.com/itsmealiffatih-creator/substation-dc-battery-sizing.git
cd substation-dc-battery-sizing
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser and click **Load 150 kV GIS Sample** to explore a complete worked calculation.

### Scripts

```bash
npm run dev        # Start local development server
npm run typecheck  # Run TypeScript type checking (tsc --noEmit)
npm test           # Run Vitest unit, benchmark, and Excel export tests
npm run build      # Create production build
```

---

## Repository Structure

```text
├── src/
│   ├── app/
│   │   ├── page.tsx                  # Page 1: Saved Projects Hub & JSON Import
│   │   ├── calculator/[id]/page.tsx  # Page 2: 6-Step Guided Input & Live Rail
│   │   ├── output/[id]/page.tsx      # Page 3: Engineering Report, Dashboard & Exports
│   │   ├── info/page.tsx             # Page 4: Methodology, Tables & Defect Guards
│   │   └── api/export-pdf/route.ts   # Vector A4 PDF Generation Route
│   ├── components/                   # UI, Calculator Steps, Charts, PDF Sheet
│   └── lib/
│       ├── engine/                   # Deterministic IEEE 1115/485/946 Calculation Core
│       ├── export/                   # ExcelJS 8-Tab Live-Formula Exporter
│       └── storage/                  # IndexedDB + LocalStorage Persistence
├── tests/
│   ├── engine.test.ts                # Golden Benchmarks (TC-01..TC-07) & Catalog Tests
│   └── excel.test.ts                 # 8-Tab Live-Formula Workbook Tests (TC-08)
├── DESIGN.md                         # Visual & UX Design Specification
├── PRD_IEEE_Battery_Platform.md      # Product Requirements & Defect Audit Log
└── LICENSE                           # MIT License
```

---

## Engineering Disclaimer

This software is provided as an open-source engineering calculation aid. Users are responsible for verifying all OEM battery datasheets, site conditions, protective device ratings, and compliance with applicable utility/project specifications. Final issued-for-construction (IFC) deliverables must be reviewed and approved by a qualified, licensed Professional Engineer (PE / Chartered / LEW) as required by local regulations.

---

## Contributing

Contributions, bug reports, additional IEEE/IEC calculation modules, and verified OEM curve additions are welcome. Please open an issue or submit a pull request with accompanying Vitest test cases.

---

## License

Released under the [MIT License](./LICENSE).
