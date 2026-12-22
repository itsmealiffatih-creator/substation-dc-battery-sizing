import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { calculateBatteryProject } from "@/lib/engine/calculate";
import { buildActiveLatexFormulas } from "@/lib/engine/formulas";
import { getOemSeriesById, OEM_SERIES_CATALOG } from "@/lib/engine/oemCatalog";
import { createGis150SampleProject, OEM_BATTERY_PRESETS } from "@/lib/engine/presets";
import { buildFormalReportContent } from "@/lib/engine/reportText";
import { BatteryProjectSchema, validateMonotonicDischargeCurve } from "@/lib/engine/schema";
import type { BatteryProject } from "@/lib/engine/types";

const PYTHON_ENGINE = process.env.IEEE_BATTERY_PY_PATH ?? "";

function runPythonEngine(specObj: Record<string, unknown>): Record<string, any> | null {
  if (!PYTHON_ENGINE || !fs.existsSync(PYTHON_ENGINE)) return null;
  const tmpFile = path.join(os.tmpdir(), `ee_parity_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  fs.writeFileSync(tmpFile, JSON.stringify(specObj), "utf-8");
  try {
    const out = execFileSync("py", ["-3.12", PYTHON_ENGINE, "--json", "dc", "--spec", tmpFile], {
      encoding: "utf-8",
    });
    return JSON.parse(out);
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
}

function makeDirectAmpsProject(
  base: BatteryProject,
  periodsAmps: Array<{ code: string; durationMin: number; amps: number; category?: "momentary" | "non_continuous" | "continuous" }>
): BatteryProject {
  const clone: BatteryProject = structuredClone(base);
  clone.periods = periodsAmps.map((p, idx) => ({
    id: p.code,
    code: p.code,
    label: `Period ${idx + 1}`,
    category: p.category ?? (p.durationMin <= 1 ? "momentary" : "continuous"),
    durationMin: p.durationMin,
  }));
  clone.bayGroups = [
    {
      id: "direct-group",
      section: "primary",
      code: "1.1",
      name: "Direct Duty Cycle",
      bayQty: 1,
      applyBayQtyToAllPeriods: true,
      items: periodsAmps.map((p, idx) => ({
        id: `item-${idx}`,
        description: `Load ${p.code}`,
        inputMode: "amps",
        unitWatts: 0,
        directAmps: p.amps,
        voltageV: clone.criteria.nominalVoltageV,
        qtyPerBayByPeriod: Object.fromEntries(periodsAmps.map((x) => [x.code, x.code === p.code ? 1 : 0])),
      })),
    },
  ];
  return clone;
}

describe("IEEE Stationary Battery Calculation Engine — Golden Benchmark & Parity Suite", () => {
  it("TC-01: Matches verified 150 kV GIS IEEE 1115 Ni-Cd golden benchmark", () => {
    const proj = makeDirectAmpsProject(createGis150SampleProject(), [
      { code: "A1", durationMin: 1, amps: 114.77, category: "momentary" },
      { code: "A2", durationMin: 478, amps: 22.25, category: "continuous" },
      { code: "A3", durationMin: 1, amps: 37.80, category: "momentary" },
    ]);
    // First check 0% cable drop -> 87 series cells
    proj.chargerAndCable.cableDropPct = 0;
    const res0 = calculateBatteryProject(proj);
    expect(res0.cellWindow.nSeries).toBe(87);
    expect(res0.cellWindow.vEodBank).toBeCloseTo(99.18, 2);
    expect(res0.cellWindow.vFloatBank).toBeCloseTo(121.80, 2);
    expect(res0.cellWindow.status).toBe("WARN");

    // Check 5% discharge cable drop -> 92 series cells, +5 spares -> 97/bank, 194 total (2x100%)
    proj.chargerAndCable.cableDropPct = 5;
    proj.criteria.arrangement = "2x100_same_room";
    proj.batteryData.spareCellsPerBank = 5;
    const res = calculateBatteryProject(proj);

    // Kt IEEE 1115 Annex A linear interpolation checkpoints (chronological P1=1m, P2=478m, P3=1m -> unique T_P,S = {1, 478, 479, 480})
    const ktMap = Object.fromEntries(res.ktTable.map((r) => [r.durationMin, r.factor]));
    expect(ktMap[1]).toBeCloseTo(0.668, 3);
    expect(ktMap[478]).toBeCloseTo(8.323, 3);
    expect(ktMap[479]).toBeCloseTo(8.340, 3);
    expect(ktMap[480]).toBeCloseTo(8.357, 3);

    // Chronological section totals (Defect D1 fix, full unrounded Kt precision per Audit m3)
    expect(res.sections[0].subtotal).toBeCloseTo(76.6837, 3);
    expect(res.sections[1].subtotal).toBeCloseTo(187.1226, 3);
    expect(res.sections[2].subtotal).toBeCloseTo(197.8890, 3);
    expect(res.controllingSection).toBe(3);
    expect(res.qRequiredAh).toBeCloseTo(272.10, 2);
    expect(res.sizingStatus).toBe("PASS");
    expect(res.utilizationPct).toBeCloseTo(90.7, 1);

    // Cell window & spare separation (Defect D4 + Q10)
    expect(res.cellWindow.nSeries).toBe(92);
    expect(res.cellWindow.vEodBank).toBeCloseTo(104.88, 2);
    expect(res.cellWindow.vLoadEod).toBeCloseTo(99.64, 2);
    expect(res.cellWindow.vFloatBank).toBeCloseTo(128.80, 2);
    expect(res.cellWindow.vBoostBank).toBeCloseTo(138.00, 2);
    expect(res.cellWindow.nOrderPerBank).toBe(97);
    expect(res.cellWindow.nOrderTotal).toBe(194);
    expect(res.cellWindow.needDropperDiodes).toBe(true);

    // Dual-mode charger checks (continuous load = 22.25 A, NOT 37.80 A close spike!)
    expect(res.charger.iContA).toBeCloseTo(22.25, 2);
    expect(res.charger.oem02C5.iTotalA).toBeCloseTo(82.25, 2);
    expect(res.charger.oem02C5.iDesignA).toBeCloseTo(90.48, 2);
    expect(res.charger.oem02C5.selectedFrameA).toBe(100);
    expect(res.charger.ieee946.iTotalA).toBeCloseTo(67.25, 2);
    expect(res.charger.ieee946.iDesignA).toBeCloseTo(73.98, 2);
    expect(res.charger.ieee946.selectedFrameA).toBe(80);
  });

  it("TC-01b: 150 kV GIS sample project passes Zod schema and calculates cleanly with defect D3 fixed", () => {
    const sample = createGis150SampleProject();
    expect(() => BatteryProjectSchema.parse(sample)).not.toThrow();
    const res = calculateBatteryProject(sample);
    // Every bay applies bayQty uniformly across A1, A2, A3
    expect(res.bayGroups.every((b) => b.applyBayQtyToAllPeriods)).toBe(true);
    expect(res.periods[0].amps).toBeCloseTo(114.79, 1);
    expect(res.periods[1].amps).toBeCloseTo(22.26, 1);
    expect(res.periods[2].amps).toBeCloseTo(39.03, 1);
    expect(res.sizingStatus).toBe("PASS");
    expect(res.auditFlags.some((f) => f.code === "TEMPLATE")).toBe(true);
  });

  it("TC-02: IEEE 485-2020 Tubular OPzS (15 C, 4 periods, random load) matches Python engine parity <= 0.05%", () => {
    const ktPoints = {
      "1": 0.66, "5": 0.79, "15": 1.04, "30": 1.38, "60": 1.98, "180": 3.98, "300": 5.85, "480": 8.38, "600": 10.0,
    };
    const proj = makeDirectAmpsProject(createGis150SampleProject(), [
      { code: "P1", durationMin: 1, amps: 95, category: "momentary" },
      { code: "P2", durationMin: 59, amps: 38, category: "non_continuous" },
      { code: "P3", durationMin: 419, amps: 22, category: "continuous" },
      { code: "P4", durationMin: 1, amps: 110, category: "momentary" },
    ]);
    proj.criteria.standard = "ieee485";
    proj.criteria.chemistry = "lead_acid_vla";
    proj.criteria.minTempC = 15.0;
    proj.criteria.designMargin = 1.15;
    proj.criteria.agingFactor = 1.25;
    proj.criteria.interpolationMode = "loglog";
    proj.criteria.vMinPct = 85;
    proj.criteria.vMaxPct = 110;
    proj.criteria.arrangement = "2x100_same_room";
    proj.randomLoad = { enabled: true, label: "Random Close", amps: 25, durationMin: 1 };
    proj.batteryData = {
      curveMode: "kt_factor",
      sourceLabel: "OPzS C10 @ 1.80 Vpc",
      isTemplateData: false,
      eodvVpc: 1.80,
      floatVpc: 2.23,
      boostVpc: 2.35,
      ocvVpc: 2.06,
      spareCellsPerBank: 0,
      factorPoints: ktPoints,
    };
    proj.chargerAndCable.cableDropMode = "geometry";
    proj.chargerAndCable.cableDropPct = 0;

    const tsRes = calculateBatteryProject(proj);
    const pyRes = runPythonEngine({
      chem: "lead_acid_vla",
      vn: 110.0,
      v_eod: 1.80,
      temp_c: 15.0,
      design_margin: 1.15,
      aging: 1.25,
      n_strings: 1,
      n_banks_in_room: 2,
      recharge_h: 8.0,
      vmin_pct: 85.0,
      vmax_pct: 110.0,
      periods: [
        { duration_min: 1, amps: 95, label: "P1", category: "momentary" },
        { duration_min: 59, amps: 38, label: "P2", category: "non_continuous" },
        { duration_min: 419, amps: 22, label: "P3", category: "continuous" },
        { duration_min: 1, amps: 110, label: "P4", category: "momentary" },
      ],
      random_load_a: 25,
      random_load_min: 1,
      oem_curve: { type: "kt_factor", eodv: 1.80, points: ktPoints },
    });

    expect(tsRes.controllingSection).toBe(4);
    expect(tsRes.tempFactorIeee485).toBeCloseTo(1.119, 3);
    expect(tsRes.qRequiredAh).toBeCloseTo(438.53, 0);

    if (pyRes) {
      expect(tsRes.controllingSection).toBe(pyRes.matrix.controlling_section);
      expect(tsRes.tempFactorIeee485).toBeCloseTo(pyRes.temp_factor_ieee485, 3);
      const relErrMax = Math.abs(tsRes.maxSectionSubtotal - pyRes.matrix.max_section_subtotal) / pyRes.matrix.max_section_subtotal;
      const relErrQ = Math.abs(tsRes.qRequiredAh - pyRes.selected.ah_required_total) / pyRes.selected.ah_required_total;
      expect(relErrMax).toBeLessThan(0.0005);
      expect(relErrQ).toBeLessThan(0.0005);
    }
  });

  it("TC-03: IEEE 485-2020 enforces T_f >= 1.000 above 25 C (Defect D2) and clamps < 1 min momentary", () => {
    const proj = makeDirectAmpsProject(createGis150SampleProject(), [
      { code: "A1", durationMin: 0.5, amps: 150, category: "momentary" },
      { code: "A2", durationMin: 179, amps: 30, category: "continuous" },
    ]);
    proj.criteria.standard = "ieee485";
    proj.criteria.chemistry = "lead_acid_vla_plante";
    proj.criteria.minTempC = 35.0;
    proj.batteryData = {
      ...OEM_BATTERY_PRESETS[2],
      isTemplateData: false,
      spareCellsPerBank: 0,
    };
    const res = calculateBatteryProject(proj);
    expect(res.tempFactorIeee485).toBe(1.0);
    expect(res.periods[0].durationEffMin).toBe(1.0);
    expect(res.periods[0].wasClampedToOneMin).toBe(true);
    expect(res.auditFlags.some((f) => f.code === "D2-TEMP")).toBe(true);
    expect(res.auditFlags.some((f) => f.code === "IEEE-1M")).toBe(true);
  });

  it("TC-04: IEEE 485-2020 Positive-Plate (rt_amps_per_plate) matches Python engine", () => {
    const rtPoints = { "1": 90.0, "60": 45.0, "180": 24.0 };
    const proj = makeDirectAmpsProject(createGis150SampleProject(), [
      { code: "A1", durationMin: 0.5, amps: 150, category: "momentary" },
      { code: "A2", durationMin: 179, amps: 30, category: "continuous" },
    ]);
    proj.criteria.standard = "ieee485";
    proj.criteria.chemistry = "lead_acid_vla_plante";
    proj.criteria.nominalVoltageV = 125;
    proj.criteria.minTempC = 25;
    proj.criteria.designMargin = 1.1;
    proj.criteria.agingFactor = 1.25;
    proj.criteria.interpolationMode = "loglog";
    proj.batteryData = {
      curveMode: "rt_amps_per_plate",
      sourceLabel: "Planté RT Test",
      isTemplateData: false,
      eodvVpc: 1.75,
      floatVpc: 2.25,
      boostVpc: 2.35,
      ocvVpc: 2.06,
      spareCellsPerBank: 0,
      ahPerPosPlate: 100,
      factorPoints: rtPoints,
    };

    const tsRes = calculateBatteryProject(proj);
    const pyRes = runPythonEngine({
      chem: "lead_acid_vla_plante",
      vn: 125,
      temp_c: 25,
      design_margin: 1.1,
      aging: 1.25,
      periods: [
        { duration_min: 0.5, amps: 150, label: "P1" },
        { duration_min: 179, amps: 30, label: "P2" },
      ],
      oem_curve: { type: "rt_amps_per_plate", eodv: 1.75, ah_per_pos_plate: 100, points: rtPoints },
    });
    expect(tsRes.selectedPosPlates).toBeGreaterThanOrEqual(3);
    expect(tsRes.posPlatesRequired!).toBeGreaterThan(2.0);
    if (pyRes) {
      expect(tsRes.selectedPosPlates).toBe(pyRes.selected.pos_plates_selected);
      expect(tsRes.posPlatesRequired!).toBeCloseTo(pyRes.selected.pos_plates_required, 1);
    }
  });

  it("TC-05: IEEE 1115-2014 Cold Site (0 C) applies stricter per-period T_t for 1 min than 480 min", () => {
    const proj = makeDirectAmpsProject(createGis150SampleProject(), [
      { code: "A1", durationMin: 479, amps: 18, category: "continuous" },
      { code: "A2", durationMin: 1, amps: 98, category: "momentary" },
    ]);
    proj.criteria.minTempC = 0.0;
    proj.criteria.refTempC = 20.0;
    proj.criteria.designMargin = 1.15;
    proj.criteria.agingFactor = 1.25;
    proj.criteria.interpolationMode = "loglog";
    proj.batteryData = {
      ...OEM_BATTERY_PRESETS[1],
      isTemplateData: false,
      spareCellsPerBank: 0,
      selectedModelName: undefined,
    };
    const res = calculateBatteryProject(proj);
    const s2Rows = res.sections[1].rows;
    // Per-period IEEE 1115 proof: 1-min T_t < 480-min T_t < 1.000
    expect(s2Rows[1].ttDivisor).toBeLessThan(s2Rows[0].ttDivisor);
    expect(s2Rows[0].ttDivisor).toBeLessThan(1.0);
    // KPM-150 must fail, smallest passing model auto-selected
    expect(res.oemEvaluations[0].status).toBe("FAIL");
    expect(res.sizingStatus).toBe("PASS");
  });

  it("TC-06: Detects voltage-window conflict (FAIL) when load EOD drops below bus minimum", () => {
    const proj = createGis150SampleProject();
    proj.batteryData.seriesCellsOverride = 80; // Forced too few cells!
    const res = calculateBatteryProject(proj);
    expect(res.cellWindow.eodFail).toBe(true);
    expect(res.cellWindow.status).toBe("FAIL");
    expect(res.overallStatus).toBe("FAIL");
  });

  it("TC-07: Dual-bank 2x100% same room doubles H2 ventilation; spares excluded from R_batt & V_float", () => {
    const same = createGis150SampleProject();
    same.criteria.arrangement = "2x100_same_room";
    same.batteryData.spareCellsPerBank = 5;
    const resSame = calculateBatteryProject(same);

    const sep = createGis150SampleProject();
    sep.criteria.arrangement = "2x100_separate_rooms";
    sep.batteryData.spareCellsPerBank = 12; // Change loose spares!
    const resSep = calculateBatteryProject(sep);

    // Ventilation doubles in same room
    expect(resSame.ventilation!.qIecBoostM3h).toBeCloseTo(2 * resSep.ventilation!.qIecBoostM3h, 1);
    // Changing loose spare cells MUST NOT change electrical voltages, R_batt, or I_sc!
    expect(resSame.cellWindow.vFloatBank).toBe(resSep.cellWindow.vFloatBank);
    expect(resSame.cellWindow.vEodBank).toBe(resSep.cellWindow.vEodBank);
    expect(resSame.dcShortCircuit!.rBattOhm).toBe(resSep.dcShortCircuit!.rBattOhm);
    expect(resSame.dcShortCircuit!.iBattScA).toBe(resSep.dcShortCircuit!.iBattScA);
    // Procurement order qty changes strictly by spare count
    expect(resSep.cellWindow.nOrderPerBank - resSame.cellWindow.nOrderPerBank).toBe(7);
  });

  it("Formula registry (Section 01 pure LaTeX) dynamically filters optional modules", () => {
    const proj = createGis150SampleProject();
    const allGroups = buildActiveLatexFormulas(proj);
    expect(allGroups.length).toBe(8);
    proj.optionalModules.h2Ventilation.enabled = false;
    proj.optionalModules.dcArcFlash.enabled = false;
    const slimGroups = buildActiveLatexFormulas(proj);
    expect(slimGroups.length).toBe(6);
  });

  it("Monotonic curve guard flags corrupted OEM discharge table (Defect D6)", () => {
    const errs = validateMonotonicDischargeCurve({ "1": 300, "5": 350, "60": 150 }, "cell_amps");
    expect(errs.length).toBeGreaterThan(0);
    const ok = validateMonotonicDischargeCurve({ "1": 449, "5": 321, "60": 149 }, "cell_amps");
    expect(ok.length).toBe(0);
  });

  it("Audit C1/M3: Uses chemistry-specific K_T(1m) screening & numeric 1.0m interpolation (never hardcoded 0.67)", () => {
    const projHigh = createGis150SampleProject();
    projHigh.criteria.chemistry = "nicd_high";
    projHigh.batteryData.curveMode = "kt_factor";
    projHigh.batteryData.models = undefined;
    projHigh.batteryData.factorPoints = { "1": 0.22, "60": 1.15, "480": 5.5 };
    projHigh.optionalModules.dcShortCircuit.enabled = true;
    projHigh.optionalModules.dcArcFlash.enabled = true;
    const resHigh = calculateBatteryProject(projHigh);

    const projLow = structuredClone(projHigh);
    projLow.criteria.chemistry = "nicd_low";
    projLow.batteryData.factorPoints = { "1": 0.55, "60": 1.9, "480": 8.3 };
    const resLow = calculateBatteryProject(projLow);

    // High-rate Ni-Cd must produce significantly higher screening I_batt_sc than Low-rate Ni-Cd!
    expect(resHigh.dcShortCircuit!.iBattScA).toBeGreaterThan(resLow.dcShortCircuit!.iBattScA * 1.5);

    // Also test non-"1" string key ("1.0") interpolation path
    const projInterp = createGis150SampleProject();
    projInterp.batteryData.models = projInterp.batteryData.models!.map((m) => ({
      ...m,
      rIntMohm: 0,
      pointsMinToAmps: Object.fromEntries(
        Object.entries(m.pointsMinToAmps).map(([k, v]) => (k === "1" ? ["1.0", v] : [k, v]))
      ),
    }));
    const resInterp = calculateBatteryProject(projInterp);
    expect(resInterp.dcShortCircuit!.method).toBe("screening_10x_i1min");
    expect(resInterp.auditFlags.some((f) => f.code === "SC-EODV")).toBe(true);
  });

  it("Audit C2: rt_amps_per_plate missing ahPerPosPlate fails loudly instead of silent zero/totalRawAh", () => {
    const proj = createGis150SampleProject();
    proj.criteria.standard = "ieee485";
    proj.criteria.chemistry = "lead_acid_vla_plante";
    proj.criteria.interpolationMode = "loglog";
    proj.batteryData = {
      curveMode: "rt_amps_per_plate",
      sourceLabel: "Planté RT missing Ah/plate",
      isTemplateData: false,
      eodvVpc: 1.75,
      floatVpc: 2.25,
      boostVpc: 2.35,
      ocvVpc: 2.06,
      spareCellsPerBank: 0,
      factorPoints: { "1": 90, "60": 45, "180": 24 },
      // ahPerPosPlate intentionally omitted
    };
    const res = calculateBatteryProject(proj);
    expect(res.sizingStatus).toBe("FAIL");
    expect(res.overallStatus).toBe("FAIL");
    expect(res.auditFlags.some((f) => f.code === "RT-AH")).toBe(true);
    expect(res.ventilation!.qGoverningM3h).toBe(0);
    expect(res.auditFlags.some((f) => f.code === "H2-HOLD")).toBe(true);
    expect(res.dcShortCircuit!.status).toBe("FAIL");
  });

  it("Audit M1/M2/M4: Enforces standard-chemistry match, adds random load to peakAmps, and checks unrounded plates", () => {
    const proj = createGis150SampleProject();
    proj.criteria.standard = "ieee485"; // Mismatch with nicd_med!
    proj.randomLoad = { enabled: true, label: "Simultaneous Trip", amps: 25, durationMin: 1 };
    const res = calculateBatteryProject(proj);
    expect(res.auditFlags.some((f) => f.code === "STD-MIX")).toBe(true);
    expect(res.overallStatus).toBe("FAIL");
    // Peak amps = max period (~114.79 A) + random load (25 A)
    expect(res.peakAmps).toBeGreaterThan(139);

    // M4 unrounded boundary test: required plates > 5.000 (e.g., 5.004) must select 6, not 5
    const projM4 = makeDirectAmpsProject(createGis150SampleProject(), [
      { code: "P1", durationMin: 60, amps: 5.004 * 10 / (1.0 * 1.0) },
    ]);
    projM4.criteria.standard = "ieee485";
    projM4.criteria.chemistry = "lead_acid_vla";
    projM4.criteria.minTempC = 25;
    projM4.criteria.designMargin = 1.0;
    projM4.criteria.agingFactor = 1.0;
    projM4.criteria.interpolationMode = "loglog";
    projM4.batteryData = {
      curveMode: "rt_amps_per_plate",
      sourceLabel: "Boundary Test",
      isTemplateData: false,
      eodvVpc: 1.75,
      floatVpc: 2.23,
      boostVpc: 2.35,
      ocvVpc: 2.06,
      spareCellsPerBank: 0,
      ahPerPosPlate: 100,
      factorPoints: { "60": 10.0 },
    };
    const resM4 = calculateBatteryProject(projM4);
    expect(resM4.selectedPosPlates).toBe(6);
  });

  it("Verified OEM Catalog (SAFT Ni-Cd & FIAMM Lead-Acid): 19 series, 1,293 curves pass monotonicity & sizing", () => {
    expect(OEM_SERIES_CATALOG.length).toBeGreaterThanOrEqual(18);
    let totalCurves = 0;
    for (const series of OEM_SERIES_CATALOG) {
      for (const models of Object.values(series.eodvTables)) {
        for (const m of models) {
          totalCurves++;
          expect(m.ratedAh).toBeGreaterThan(0);
          const pts = Object.entries(m.pointsMinToAmps)
            .map(([k, v]) => [Number(k), v] as [number, number])
            .sort((a, b) => a[0] - b[0]);
          expect(pts.length).toBeGreaterThanOrEqual(5);
          for (let i = 1; i < pts.length; i++) {
            expect(pts[i][1]).toBeLessThanOrEqual(pts[i - 1][1] * 1.005 + 1e-6);
          }
        }
      }
    }
    expect(totalCurves).toBeGreaterThanOrEqual(1200);

    // End-to-end IEEE 485 auto-sizing with official FIAMM LM OPzS @ 1.80 Vpc
    const fiammLm = getOemSeriesById("fiamm_lm_opzs")!;
    const projFiamm = createGis150SampleProject();
    projFiamm.criteria.standard = "ieee485";
    projFiamm.criteria.chemistry = fiammLm.chemistry;
    projFiamm.criteria.refTempC = fiammLm.refTempC;
    projFiamm.criteria.interpolationMode = "loglog";
    projFiamm.chargerAndCable.chargerMode = "ieee946";
    projFiamm.chargerAndCable.kEff = 1.1;
    projFiamm.batteryData = {
      curveMode: "cell_amps",
      sourceLabel: fiammLm.sourceDoc,
      isTemplateData: false,
      eodvVpc: 1.8,
      floatVpc: fiammLm.floatVpc,
      boostVpc: fiammLm.boostVpc,
      ocvVpc: fiammLm.ocvVpc,
      spareCellsPerBank: 2,
      models: fiammLm.eodvTables["1.80"],
      selectedModelName: undefined,
    };
    const resFiamm = calculateBatteryProject(projFiamm);
    expect(resFiamm.sizingStatus).toBe("PASS");
    expect(resFiamm.selectedModelName).toMatch(/^LM /);
    expect(resFiamm.dcShortCircuit!.method).toBe("analytical_ieee946");

    // Formal report builder includes Introduction, Definitions, Standards, Network Config & All Section Narratives
    const formal = buildFormalReportContent(projFiamm, resFiamm);
    expect(formal.purposeParagraph.length).toBeGreaterThan(50);
    expect(formal.methodologySteps.length).toBe(4);
    expect(formal.definitions.length).toBe(4);
    expect(formal.standardsTable.some((s) => s.code.includes("IEEE Std 485"))).toBe(true);
    expect(formal.networkConfigItems.length).toBeGreaterThanOrEqual(5);
    for (const key of ["sec02", "sec03", "sec04", "sec05", "sec06", "sec06Chart", "sec07", "sec08", "sec09", "sec10"] as const) {
      expect(formal.sectionNarratives[key].length).toBeGreaterThan(40);
    }

    // Section V formulas: every subsection must have engineering explanation + variable nomenclature table
    for (const testProj of [createGis150SampleProject(), projFiamm]) {
      const fGroups = buildActiveLatexFormulas(testProj);
      expect(fGroups.length).toBe(8);
      for (const g of fGroups) {
        expect(g.explanation.length).toBeGreaterThan(80);
        expect(g.equations.length).toBeGreaterThanOrEqual(1);
        expect(g.variables.length).toBeGreaterThanOrEqual(4);
        for (const v of g.variables) {
          expect(v.symbol.trim().length).toBeGreaterThan(0);
          expect(v.description.trim().length).toBeGreaterThan(10);
          expect(v.unit.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });
});
