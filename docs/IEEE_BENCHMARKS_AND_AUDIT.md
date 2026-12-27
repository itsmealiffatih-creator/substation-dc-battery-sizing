# IEEE Calculation Benchmarks, OEM Catalog Audit & Robustness Summary (`v2.0.0`)

This document records the machine-verified benchmark accuracy, OEM discharge catalog integrity audit, and calculation robustness guarantees enforced on branch `feat/v2-ieee-engine`.

---

## 1. Automated Verification Suite Summary

| Suite File | Tests | Scope Verified |
|---|---:|---|
| `tests/engine.test.ts` | 14 | `TC-01`–`TC-07` golden cases, Python parity hook, audit guards (`C1`, `C2`, `M1`–`M4`), formal report & Section V completeness |
| `tests/ieee-golden.test.ts` | 11 | Official IEEE Std 485-2020 Annex A & IEEE Std 1115-2014 Annex A benchmarks, random-load placement proof, Table 1 / Ni-Cd `T_t` clamping, cell window, dropper diodes, dual-mode charger, analytical SC / H₂ / Arc Flash |
| `tests/catalog-integrity.test.ts` | 23 | Exhaustive audit of all 19 OEM series, 1,293 curves, 17,702 points (monotonicity, cross-EODV physical consistency, linear & log-log bracketing, end-to-end finite sweep) |
| `tests/robustness.test.ts` | 8 | 49 Zod schema rejection cases, extreme boundary & stress sweeps, 20 seeded randomized property-based invariant trials, determinism & `deepFreeze` immutability, 6-variant Excel live-formula & OOXML round-trip audit |
| `tests/ups.test.ts` | 6 | IEEE Std 1184 AC UPS & inverter sizing math, boundary inputs, v1 backward compatibility, strict KaTeX render validation, 9-tab Excel export |
| `tests/excel.test.ts` | 2 | `TC-08` 8-tab live-formula workbook verification (IEEE 1115 Ni-Cd & IEEE 485 Lead-Acid with random load) |
| **Vitest Total (`npm test`)** | **64** | **All 6 test files passing (`0` failures)** |
| `tests/e2e/ups-smoke.mjs` (`npm run test:e2e`) | 1 | Live Next.js + Playwright Chromium end-to-end workflow (sample load, UPS entry, 5 KaTeX checks, `1360 px` & `390 px` zero-overflow, `.xlsx` formula check, `.pdf` PyMuPDF verification) |

---

## 2. Official IEEE Golden Benchmarks & Observed Error Margins

| Benchmark | Governing Standard | Published / Reference Value | Engine Output | Tolerance / Error |
|---|---|---:|---:|---|
| **Annex A Ex. 1 Case 1 (Fig. A.1)** — Controlling Section `S4` | IEEE Std 485-2020 | `573.8 Ah` (`S4`) | `573.80 Ah` (`S4`) | `0.00 Ah` |
| **Annex A Ex. 1 Case 1** — Random Load (`100 A`, `1 min`) | IEEE Std 485-2020 | `77.0 Ah` | `77.00 Ah` | `0.00 Ah` |
| **Annex A Ex. 1 Case 1** — Required Capacity (`18.3 °C`, `T_f=1.08`, `K_d=1.15`, `K_a=1.25`) | IEEE Std 485-2020 | `1010.4 Ah` (`1040 Ah` sel., `60` cells) | `1010.37 Ah` (`1040 Ah` sel., `60` cells) | `0.03 Ah` (`0.003%`, within `±0.05 Ah`) |
| **Annex A Ex. 1 Dual-Method (`R_T` Positive Plate)** | IEEE Std 485-2020 | `10.104` plates (`11` selected) | `10.10` req / `11` selected (`1100 Ah`) | `< 0.01` plates |
| **Annex A Table A.3 (KM438P)** — All 11 `K_t` Lookups (`0.083 m`–`180 m`) | IEEE Std 1115-2014 | Table A.3 exact 3-decimal `K_t` | All 11 match within `< 0.001` | `< 0.001` |
| **Annex A Duty-Cycle Charge & Float Cell Ceiling** | IEEE Std 1115-2014 | `432.74 Ah` raw / `95` cells max @ `1.47 Vpc` | `432.74 Ah` / `95` cells | `≤ 0.02 Ah` / exact |
| **150 kV GIS Golden Case (`TC-01`, SBM300 @ `1.14 Vpc`)** | IEEE Std 1115-2014 & 946 | `272.10 Ah` (`S3`), `92` series (`+5` sp), `100 A` OEM / `80 A` IEEE 946 | Exact match (`90.7%` util, `194` cells total) | Exact / `≤ 0.01 Ah` |
| **UPS Dedicated Constant-Power Sizing (`18 kW`, `+20%`, `PF 0.8`, `η 0.9`, `96 V`, `45 m`)** | IEEE Std 1184 | `21.60 kW` / `27.00 kVA` / `24.00 kW DC` / `250.00 A` / `18.00 kWh` | Exact match | `< 1e-6` |

---

## 3. OEM Discharge Catalog Integrity Audit (`src/lib/engine/oemCatalog.ts`)

- **Coverage:** **19** verified series (7 SAFT Ni-Cd + 12 FIAMM Lead-Acid), **1,293** individual cell/block discharge curves, **17,702** duration–current data points.
- **Monotonicity:** 100% of curves are strictly non-increasing with discharge duration (`I(t_k) <= I(t_{k-1})`), with **23** verbatim OEM PDF equal-current plateaus explicitly pinned by `(series, eodv, model, interval, amps)`.
- **Cross-EODV Consistency:** Across > 5,000 same-model cross-EODV pairs, lower EODV strictly provides `>=` current except for **8** verbatim 10 h (`600 min`) published PDF rounding entries (`0.27%`–`2.44%`, pinned in `recordedCrossEodvRounding`).
- **Interpolation & Finite Sweep:** Every curve brackets cleanly in both `linear_ieee1115` and `loglog` modes, clamps out-of-range durations without extrapolation drift, and produces **zero `NaN` / `Infinity`** across a full 19-series × 4-temperature × 2-mode end-to-end calculation sweep.

---

## 4. Hardened Guardrails & Live-Formula Excel Audit

- **Schema Hardening:** Every numeric parameter in `BatteryProjectSchema` and `UpsSchema` enforces `.finite()` plus domain bounds (`vMinPct < vMaxPct`, positive numeric curve duration keys, non-negative quantities), blocking `NaN`, `Infinity`, `-Infinity`, and invalid imports cleanly.
- **Six Automated Legacy-Defect Guards (`D1–D6`):** Strict chronological sections, `T_f >= 1.000` above `25 °C` with thermal warning, uniform bay multiplication (`I = P / V`), EOD-only cable drop with automatic silicon dropper diode sizing (`0.70 V/stage`), unified `PASS/WARN/FAIL` compliance gates, and live `D6-MONO` non-monotonic curve rejection.
- **Determinism & Immutability:** Verified bit-identical across repeated runs (excluding `generatedAt`) and safe under recursive `Object.freeze` across calculation, KaTeX formula generation, formal report synthesis, and ExcelJS workbook construction.
- **Excel Live Formulas:** Audited across 6 distinct workbook configurations (7-tab minimal, 8-tab Ni-Cd / Lead-Acid / zero-load, 9-tab with IEEE 1184 UPS): zero Excel error tokens (`#REF!`, `#DIV/0!`, `#VALUE!`, `#NAME?`, `#N/A`, `#NUM!`), zero circular references, and full OOXML write/reload integrity.
