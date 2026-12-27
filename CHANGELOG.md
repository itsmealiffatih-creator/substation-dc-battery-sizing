# Changelog

All notable changes to the **Substation DC Battery & Charger Sizing Platform** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [2.0.0] - 2026-12-27

### Added
- **IEEE Std 1184 AC UPS & Inverter Sizing Module (`src/lib/engine/ups.ts`, `src/components/output/UpsReport.tsx`):**
  - Zod-validated constant-power AC UPS and inverter sizing (`designKw`, `inverterKva`, `dcKw`, `eodAmps`, `dcKwh`) integrated into Step 6 Optional Modules, Section V KaTeX Mathematical Formulation, Engineering Dashboard, Printed PDF View, server-side A4 PDF dossier, and Excel Tab `09_UPS_Inverter` (with live formulas and Cover KPI link).
- **Official IEEE Golden Benchmark Suite (`tests/ieee-golden.test.ts` — 11 tests):**
  - Encodes official **IEEE Std 485-2020 Annex A Example 1 Case 1** (`K_t` method, `Q_req = 1010.37 Ah` vs `1010.4 Ah` within `±0.05 Ah`), dual-method positive-plate (`R_T`) consistency, end-of-autonomy surge controlling section, **IEEE Std 1115-2014 Annex A Table A.3** (all 11 KM438P `K_t` lookups within `±0.001`, full multi-section sizing, `432.74 Ah` raw charge, `95`-cell max float bound), random load worst-case placement proof, full IEEE 485 Table 1 temperature & Ni-Cd `T_t` checks, EOD-only cable drop (`percent` & IEC 60228 `geometry`), silicon dropper diode stages, dual-mode charger sizing, and analytical IEEE 946 SC / IEC 62485-2 H₂ / NFPA 70E D.5 hand checks.
- **Exhaustive OEM Catalog Integrity Suite (`tests/catalog-integrity.test.ts` — 23 tests):**
  - Audits all **19 OEM series / 1,293 curves / 17,702 discharge points** (SAFT Ni-Cd & FIAMM Lead-Acid) for unique IDs/models, standard-chemistry alignment, physical voltage ordering, strict monotonic discharge curves (pinning 23 verbatim OEM flat intervals), cross-EODV physical monotonicity (pinning 8 verbatim 10 h table-rounding quirks across > 5,000 pairs), `linear_ieee1115` and `loglog` bracketing/clamping, and full end-to-end parameter sweeps asserting zero `NaN`/`Infinity`.
- **Calculation Robustness, Property-Based & Live-Formula Excel Suite (`tests/robustness.test.ts` — 8 tests):**
  - Exhaustive Zod rejection matrix (49 invalid/negative/zero/`NaN`/`Infinity`/out-of-range cases), extreme boundary sweeps (`1 s` to `72 h`, `1 W` to `50 kW × 20 bays`, zero-load empty bays, 10-period sawtooth profiles, 7 chemistries × 3 arrangements × 3 charger modes), 20 seeded randomized property-based invariant trials (homogeneity, monotonicity, cold derating, parallel strings), determinism and `deepFreeze` immutability verification, and structural OOXML live-formula audit across 6 workbook variants.
- **Playwright End-to-End Smoke Test (`tests/e2e/ups-smoke.mjs`, `tests/e2e/check_pdf.py`):**
  - Exercises live Next.js server, 150 kV GIS sample hydration, UPS input validation, responsive desktop (`1360 px`) and mobile (`390 px`) zero-overflow checks, KaTeX verification, live-formula `.xlsx` download, and vector `.pdf` text-layer verification via PyMuPDF.
- **Benchmark & Audit Documentation (`docs/IEEE_BENCHMARKS_AND_AUDIT.md`).**

### Fixed & Hardened
- **Strict Finite Validation (`src/lib/engine/schema.ts`, `src/lib/engine/ups.ts`):** Added `.finite()` across every numeric field plus `vMinPct < vMaxPct` and positive numeric duration-key refinements so `Infinity`, `-Infinity`, and `NaN` are strictly rejected on import or input.
- **Engine Edge-Case Guards (`src/lib/engine/calculate.ts`):**
  - Enforced live **Defect D6** non-monotonic OEM curve detection (`D6-MONO` `FAIL` flag) inside `calculateBatteryProject`.
  - Emitted `IEEE-1M` clamping audit flag when sub-1-minute random loads are clamped to `1.0 min`.
  - Guarded empty custom `standardAhCatalog` / `plateCatalog` and zero-load `rt_amps_per_plate` division against `0/0` `NaN`.
  - Clamped negative `cableDropPct` consistently in both `cableDropV` and `vMinBattReq`.
- **KaTeX Nomenclature Fix (`src/lib/engine/formulas.ts`):** Corrected escaped `\\\\eta` to `String.raw`\eta`` and completed all 11 IEEE 1184 UPS variable legend entries (verified with strict `katex.renderToString({ throwOnError: true })`).
- **Excel Live-Formula Hardening (`src/lib/export/excelExport.ts`):**
  - Prevented circular `=SUM(K5:K5)` reference on `02_DC_Load_List` when `bayGroups` is empty.
  - Replaced static links in `07_Cell_&_Charger` (`I_cont`) and `08_DC_SC_&_Safety` (`n_tot`, `V_oc`, `I_bf`) with live cross-sheet formulas.
  - Added cached values, consistent typography/borders, and Cover KPI cross-link for `09_UPS_Inverter`.
- **PDF Dossier Table Parity (`src/app/api/export-pdf/route.ts`):** Styled the IEEE 1184 UPS output section with booktabs `step-block` / `step-table` classes matching Sections 9.1–9.5.

## [1.0.0] - 2026-12-19

### Added
- Initial release of the 4-page Substation DC Battery & Charger Sizing Platform (`IEEE 1115-2014`, `IEEE 485-2020`, `IEEE 946`, `IEC 62485-2 / IEEE 1635`, `NFPA 70E Annex D.5`), 19-series OEM catalog (SAFT & FIAMM), 8-tab live-formula ExcelJS exporter, and vector A4 PDF dossier generator.
