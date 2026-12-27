import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { calculateBatteryProject } from "@/lib/engine/calculate";
import { buildActiveLatexFormulas } from "@/lib/engine/formulas";
import { getOemSeriesById } from "@/lib/engine/oemCatalog";
import { createGis150SampleProject } from "@/lib/engine/presets";
import { buildFormalReportContent } from "@/lib/engine/reportText";
import { BatteryProjectSchema } from "@/lib/engine/schema";
import { CHEM_DB } from "@/lib/engine/tables";
import type { BatteryProject, ChemistryId, SystemArrangement } from "@/lib/engine/types";
import { buildBatteryWorkbook } from "@/lib/export/excelExport";
import { parseImportedProjectJson } from "@/lib/storage/projects";

function deepFreeze<T>(obj: T): T {
  if (obj && typeof obj === "object") {
    Object.freeze(obj);
    for (const val of Object.values(obj as Record<string, unknown>)) {
      if (val && typeof val === "object" && !Object.isFrozen(val)) {
        deepFreeze(val);
      }
    }
  }
  return obj;
}

function assertAllFinite(value: unknown, trail = "root"): void {
  if (typeof value === "number") {
    expect(Number.isFinite(value), `Non-finite number (${value}) at ${trail}`).toBe(true);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => assertAllFinite(item, `${trail}[${i}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      assertAllFinite(v, `${trail}.${k}`);
    }
  }
}

/** Seeded deterministic PRNG (Mulberry32) so property-based sweeps are 100% reproducible. */
function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EXCEL_ERROR_TOKENS = ["#REF!", "#DIV/0!", "#VALUE!", "#NAME?", "#N/A", "#NUM!"] as const;

function auditWorkbookFormulas(wb: ExcelJS.Workbook): { formulaCount: number; sheetsAudited: string[] } {
  let formulaCount = 0;
  const sheetsAudited: string[] = [];

  for (const ws of wb.worksheets) {
    sheetsAudited.push(ws.name);
    ws.eachRow((row, rIdx) => {
      row.eachCell((cell, cIdx) => {
        const val = cell.value;
        const loc = `${ws.name}!R${rIdx}C${cIdx}`;
        if (typeof val === "string") {
          for (const errTok of EXCEL_ERROR_TOKENS) {
            expect(val.includes(errTok), `Excel error token ${errTok} in ${loc}: ${val}`).toBe(false);
          }
        } else if (typeof val === "number") {
          expect(Number.isFinite(val), `Non-finite numeric cell at ${loc}`).toBe(true);
        } else if (val && typeof val === "object" && "formula" in val && typeof val.formula === "string") {
          formulaCount++;
          expect(val.formula.trim().length, `Empty formula at ${loc}`).toBeGreaterThan(0);
          for (const errTok of EXCEL_ERROR_TOKENS) {
            expect(val.formula.includes(errTok), `Formula contains ${errTok} at ${loc}: ${val.formula}`).toBe(false);
          }
          if ("result" in val && typeof val.result === "number") {
            expect(Number.isFinite(val.result), `Non-finite cached formula result at ${loc}`).toBe(true);
          }
          // Catch direct self-circular references like =SUM(K5:K5) on row 5
          const selfAddr = cell.address;
          const selfRegex = new RegExp(`(?<![A-Z0-9_!])${selfAddr}(?![0-9])`);
          expect(
            selfRegex.test(val.formula),
            `Potential circular self-reference in ${loc}: ${val.formula}`
          ).toBe(false);
        }
      });
    });
  }

  return { formulaCount, sheetsAudited };
}

describe("Robustness Suite — Zod Schema Rejection & Clean Errors", () => {
  it("rejects negative, zero, NaN, Infinity, and out-of-range fields with readable validation messages", () => {
    const mutations: Array<{ label: string; mutate: (p: BatteryProject) => void }> = [
      { label: "empty projectName", mutate: (p) => (p.meta.projectName = "") },
      { label: "nominalVoltageV = 0", mutate: (p) => (p.criteria.nominalVoltageV = 0) },
      { label: "nominalVoltageV = -110", mutate: (p) => (p.criteria.nominalVoltageV = -110) },
      { label: "nominalVoltageV = Infinity", mutate: (p) => (p.criteria.nominalVoltageV = Number.POSITIVE_INFINITY) },
      { label: "nominalVoltageV = NaN", mutate: (p) => (p.criteria.nominalVoltageV = Number.NaN) },
      { label: "vMinPct < 50", mutate: (p) => (p.criteria.vMinPct = 49) },
      { label: "vMinPct > 99", mutate: (p) => (p.criteria.vMinPct = 100) },
      { label: "vMaxPct < 101", mutate: (p) => (p.criteria.vMaxPct = 100) },
      { label: "vMaxPct > 150", mutate: (p) => (p.criteria.vMaxPct = 155) },
      { label: "parallelStrings = 0", mutate: (p) => (p.criteria.parallelStrings = 0) },
      { label: "parallelStrings non-int", mutate: (p) => (p.criteria.parallelStrings = 1.5) },
      { label: "autonomyHours = 0", mutate: (p) => (p.criteria.autonomyHours = 0) },
      { label: "autonomyHours = Infinity", mutate: (p) => (p.criteria.autonomyHours = Number.POSITIVE_INFINITY) },
      { label: "designMargin < 1.0", mutate: (p) => (p.criteria.designMargin = 0.95) },
      { label: "designMargin > 2.0", mutate: (p) => (p.criteria.designMargin = 2.5) },
      { label: "agingFactor < 1.0", mutate: (p) => (p.criteria.agingFactor = 0.8) },
      { label: "minTempC < -40", mutate: (p) => (p.criteria.minTempC = -45) },
      { label: "minTempC > 65", mutate: (p) => (p.criteria.minTempC = 70) },
      { label: "oemTempDivisorOverride > 1.0", mutate: (p) => (p.criteria.oemTempDivisorOverride = 1.2) },
      { label: "empty periods", mutate: (p) => (p.periods = []) },
      { label: "period durationMin = 0", mutate: (p) => (p.periods[0].durationMin = 0) },
      { label: "period durationMin = -1", mutate: (p) => (p.periods[0].durationMin = -1) },
      { label: "period durationMin = Infinity", mutate: (p) => (p.periods[0].durationMin = Number.POSITIVE_INFINITY) },
      { label: "bayQty = 0", mutate: (p) => (p.bayGroups[0].bayQty = 0) },
      { label: "negative unitWatts", mutate: (p) => (p.bayGroups[0].items[0].unitWatts = -5) },
      { label: "Infinity unitWatts", mutate: (p) => (p.bayGroups[0].items[0].unitWatts = Number.POSITIVE_INFINITY) },
      { label: "item voltageV = 0", mutate: (p) => (p.bayGroups[0].items[0].voltageV = 0) },
      { label: "negative qtyPerBay", mutate: (p) => (p.bayGroups[0].items[0].qtyPerBayByPeriod["A1"] = -1) },
      { label: "randomLoad negative amps", mutate: (p) => (p.randomLoad = { enabled: true, label: "R", amps: -10, durationMin: 1 }) },
      { label: "randomLoad zero duration", mutate: (p) => (p.randomLoad = { enabled: true, label: "R", amps: 10, durationMin: 0 }) },
      { label: "eodvVpc = 0", mutate: (p) => (p.batteryData.eodvVpc = 0) },
      { label: "floatVpc = Infinity", mutate: (p) => (p.batteryData.floatVpc = Number.POSITIVE_INFINITY) },
      { label: "negative spareCellsPerBank", mutate: (p) => (p.batteryData.spareCellsPerBank = -1) },
      { label: "non-int seriesCellsOverride", mutate: (p) => (p.batteryData.seriesCellsOverride = 91.5) },
      {
        label: "OEM curve non-numeric duration key",
        mutate: (p) => {
          p.batteryData.models![0].pointsMinToAmps["abc"] = 100;
        },
      },
      {
        label: "OEM curve negative current",
        mutate: (p) => {
          p.batteryData.models![0].pointsMinToAmps["1"] = -50;
        },
      },
      {
        label: "OEM curve Infinity current",
        mutate: (p) => {
          p.batteryData.models![0].pointsMinToAmps["1"] = Number.POSITIVE_INFINITY;
        },
      },
      { label: "cableDropPct < 0", mutate: (p) => (p.chargerAndCable.cableDropPct = -1) },
      { label: "cableDropPct > 25", mutate: (p) => (p.chargerAndCable.cableDropPct = 26) },
      { label: "cableAreaMm2 = 0", mutate: (p) => (p.chargerAndCable.cableAreaMm2 = 0) },
      { label: "cableLength1WayM < 0", mutate: (p) => (p.chargerAndCable.cableLength1WayM = -5) },
      { label: "kEff < 1.0", mutate: (p) => (p.chargerAndCable.kEff = 0.9) },
      { label: "rechargeHours = 0", mutate: (p) => (p.chargerAndCable.rechargeHours = 0) },
      { label: "chargerMarginPct > 100", mutate: (p) => (p.chargerAndCable.chargerMarginPct = 101) },
      { label: "chargerLimitPct < 100", mutate: (p) => (p.optionalModules.dcShortCircuit.chargerLimitPct = 90) },
      { label: "resistivity = 0", mutate: (p) => (p.optionalModules.dcShortCircuit.conductorResistivityOhmM = 0) },
      { label: "h2LimitPct > 2.0", mutate: (p) => (p.optionalModules.h2Ventilation.h2LimitPct = 3.0) },
      { label: "clearingTimeS = 0", mutate: (p) => (p.optionalModules.dcArcFlash.clearingTimeS = 0) },
      { label: "workingDistanceCm = 0", mutate: (p) => (p.optionalModules.dcArcFlash.workingDistanceCm = 0) },
    ];

    for (const { label, mutate } of mutations) {
      const bad = createGis150SampleProject();
      mutate(bad);
      const parsed = BatteryProjectSchema.safeParse(bad);
      expect(parsed.success, `Expected schema rejection for: ${label}`).toBe(false);
      if (!parsed.success) {
        expect(parsed.error.issues.length).toBeGreaterThan(0);
        expect(parsed.error.issues[0].message.trim().length).toBeGreaterThan(0);
      }
    }

    // parseImportedProjectJson handles corrupted JSON syntax and invalid payloads gracefully
    const syntaxErr = parseImportedProjectJson("{broken json");
    expect(syntaxErr.ok).toBe(false);
    if (!syntaxErr.ok) expect(syntaxErr.error).toContain("Invalid JSON syntax");

    const schemaErr = parseImportedProjectJson(JSON.stringify({ schemaVersion: "1.0.0" }));
    expect(schemaErr.ok).toBe(false);
    if (!schemaErr.ok) expect(schemaErr.error).toContain("Schema validation failed");
  });
});

describe("Robustness Suite — Boundary, Stress & Matrix Parameter Sweeps", () => {
  it("handles extreme durations (1 s to 72 h), tiny 1 W loads, massive EHV loads & 0%/100% margins with zero NaN/Infinity", () => {
    // 1) Minimum duration (1 s = 0.0167 min) + single tiny 1 W load @ 220 V DC
    const tiny = createGis150SampleProject("boundary-tiny");
    tiny.criteria.nominalVoltageV = 220;
    tiny.criteria.designMargin = 1.0; // 0% margin
    tiny.criteria.agingFactor = 1.0;
    tiny.chargerAndCable.chargerMarginPct = 0;
    tiny.periods = [{ id: "P1", code: "A1", label: "1s impulse", category: "momentary", durationMin: 1 / 60 }];
    tiny.bayGroups = [
      {
        id: "b1",
        section: "secondary",
        code: "2.1",
        name: "LED Indicator",
        bayQty: 1,
        applyBayQtyToAllPeriods: true,
        items: [
          {
            id: "i1",
            description: "1 W Pilot Lamp",
            inputMode: "watts",
            unitWatts: 1,
            directAmps: 0,
            voltageV: 220,
            qtyPerBayByPeriod: { P1: 1 },
          },
        ],
      },
    ];
    const rTiny = calculateBatteryProject(tiny);
    assertAllFinite(rTiny, "tiny");
    expect(rTiny.periods[0].durationEffMin).toBe(1.0);
    // 1 W / 220 V = 0.004545 A -> ~0.0030 Ah (4-decimal precision > 0; 2-decimal display rounds cleanly to 0.00)
    expect(rTiny.correctedRequiredSize).toBeGreaterThan(0);
    expect(rTiny.qRequiredAh).toBeGreaterThanOrEqual(0);

    // 2) Maximum duration (72 h = 4320 min) + massive 50 kW × 20 bays EHV load + 100% margins
    const massive = createGis150SampleProject("boundary-massive");
    massive.criteria.designMargin = 2.0; // 100% margin
    massive.criteria.agingFactor = 2.0;
    massive.chargerAndCable.chargerMarginPct = 100;
    massive.periods = [
      { id: "P1", code: "A1", label: "Initial Trip", category: "momentary", durationMin: 1 },
      { id: "P2", code: "A2", label: "72h Extended Autonomy", category: "continuous", durationMin: 4320 },
    ];
    massive.bayGroups = [
      {
        id: "b-ehv",
        section: "primary",
        code: "1.1",
        name: "500 kV EHV GIS Complex",
        bayQty: 20,
        applyBayQtyToAllPeriods: true,
        items: [
          {
            id: "i-ehv",
            description: "Heavy EHV Continuous + Switching Burden",
            inputMode: "watts",
            unitWatts: 50000,
            directAmps: 0,
            voltageV: 110,
            qtyPerBayByPeriod: { P1: 1, P2: 1 },
          },
        ],
      },
    ];
    const rMassive = calculateBatteryProject(massive);
    assertAllFinite(rMassive, "massive");
    expect(rMassive.auditFlags.some((f) => f.code === "CURVE")).toBe(true); // 4320 min > 600 min clamped
    expect(rMassive.sizingStatus).toBe("FAIL"); // 300 Ah cannot carry 50 kW x 20 bays
    expect(rMassive.charger.selectedFrameA).toBeGreaterThan(500);
  });

  it("handles zero loads, empty bayGroups, zero random load, and 10-period complex duty cycles across all curve modes", () => {
    for (const curveMode of ["cell_amps", "kt_factor", "rt_amps_per_plate"] as const) {
      const zeroProj = createGis150SampleProject(`zero-${curveMode}`);
      zeroProj.bayGroups = [];
      zeroProj.randomLoad = { enabled: true, label: "Zero Random", amps: 0, durationMin: 1 };
      if (curveMode === "kt_factor") {
        zeroProj.criteria.standard = "ieee485";
        zeroProj.criteria.chemistry = "lead_acid_vla";
        zeroProj.batteryData.curveMode = "kt_factor";
        zeroProj.batteryData.factorPoints = { "1": 0.66, "60": 1.98, "480": 8.38 };
        zeroProj.batteryData.standardAhCatalog = []; // Exercise empty-catalog fallback guard
      } else if (curveMode === "rt_amps_per_plate") {
        zeroProj.criteria.standard = "ieee485";
        zeroProj.criteria.chemistry = "lead_acid_vla_plante";
        zeroProj.criteria.interpolationMode = "loglog";
        zeroProj.batteryData.curveMode = "rt_amps_per_plate";
        zeroProj.batteryData.ahPerPosPlate = 100;
        zeroProj.batteryData.factorPoints = { "1": 90, "60": 45, "480": 12 };
        zeroProj.batteryData.plateCatalog = []; // Exercise empty-plateCatalog fallback guard
      }
      const rZero = calculateBatteryProject(zeroProj);
      assertAllFinite(rZero, `zero-${curveMode}`);
      expect(rZero.qRequiredAh).toBe(0);
      expect(rZero.utilizationPct).toBe(0);
      expect(rZero.randomLoadCalc).toBeNull();

      // Compare enabled(amps=0) vs disabled random load: must produce identical sizing
      const disabledRand = structuredClone(zeroProj);
      disabledRand.randomLoad = { enabled: false, label: "Off", amps: 50, durationMin: 1 };
      const rOff = calculateBatteryProject(disabledRand);
      expect(rOff.qRequiredAh).toBe(rZero.qRequiredAh);
      expect(rOff.peakAmps).toBe(rZero.peakAmps);
    }

    // 10-period complex sawtooth duty cycle + identical load rows + extreme cable geometry (500 m, 1.5 mm2)
    const complex = createGis150SampleProject("complex-10p");
    const durs = [0.5, 5, 10, 15, 30, 60, 120, 180, 58, 1];
    const amps = [160, 45, 95, 30, 75, 25, 40, 20, 35, 140];
    complex.periods = durs.map((d, i) => ({
      id: `P${i + 1}`,
      code: `A${i + 1}`,
      label: `Step ${i + 1}`,
      category: d >= 60 ? "continuous" : "momentary",
      durationMin: d,
    }));
    complex.bayGroups = [
      {
        id: "dup-1",
        section: "primary",
        code: "1.1",
        name: "Identical Load Group A",
        bayQty: 2,
        applyBayQtyToAllPeriods: true,
        items: durs.map((_, i) => ({
          id: `dup-a-${i}`,
          description: "Duplicate load",
          inputMode: "amps",
          unitWatts: 0,
          directAmps: amps[i] / 4,
          voltageV: 110,
          qtyPerBayByPeriod: { [`P${i + 1}`]: 1 },
        })),
      },
      {
        id: "dup-2",
        section: "primary",
        code: "1.2",
        name: "Identical Load Group B",
        bayQty: 2,
        applyBayQtyToAllPeriods: true,
        items: durs.map((_, i) => ({
          id: `dup-b-${i}`,
          description: "Duplicate load",
          inputMode: "amps",
          unitWatts: 0,
          directAmps: amps[i] / 4,
          voltageV: 110,
          qtyPerBayByPeriod: { [`P${i + 1}`]: 1 },
        })),
      },
    ];
    complex.chargerAndCable.cableDropMode = "geometry";
    complex.chargerAndCable.cableLength1WayM = 500;
    complex.chargerAndCable.cableAreaMm2 = 16;
    complex.chargerAndCable.cableRunsPerLeg = 1;
    complex.chargerAndCable.cableTempC = 90;

    const rComplex = calculateBatteryProject(complex);
    assertAllFinite(rComplex, "complex-10p");
    expect(rComplex.sections.length).toBe(10);
    expect(rComplex.periods.map((p) => p.amps)).toEqual(amps);
    expect(rComplex.cellWindow.cableDropV).toBeGreaterThan(100);
    expect(rComplex.cellWindow.needDropperDiodes).toBe(true);
  });

  it("sweeps all 7 chemistries × 3 arrangements × 3 charger modes × optional modules with zero NaN/Infinity", () => {
    const chemistries = Object.keys(CHEM_DB) as ChemistryId[];
    const arrangements: SystemArrangement[] = ["1x100", "2x100_same_room", "2x100_separate_rooms"];
    const chargerModes = ["oem_02c5", "ieee946", "compare_both"] as const;

    for (const chemId of chemistries) {
      const spec = CHEM_DB[chemId];
      for (const arrangement of arrangements) {
        for (const chargerMode of chargerModes) {
          const p = createGis150SampleProject(`sweep-${chemId}-${arrangement}-${chargerMode}`);
          p.criteria.standard = spec.standardId;
          p.criteria.chemistry = chemId;
          p.criteria.arrangement = arrangement;
          p.criteria.refTempC = spec.refTempC;
          p.criteria.minTempC = 10;
          p.chargerAndCable.chargerMode = chargerMode;
          p.chargerAndCable.kEff = spec.kEffCharger;
          p.batteryData.eodvVpc = spec.vEodDefault;
          p.batteryData.floatVpc = spec.vFloat;
          p.batteryData.boostVpc = spec.vBoost;
          p.batteryData.ocvVpc = spec.vOc;
          p.optionalModules.ups = {
            enabled: arrangement === "1x100",
            loadKw: 15,
            powerFactor: 0.9,
            efficiency: 0.93,
            minDcV: 95,
            runtimeMin: 30,
            growthPct: 10,
          };

          const res = calculateBatteryProject(p);
          assertAllFinite(res, `${chemId}/${arrangement}/${chargerMode}`);
          expect(res.cellWindow.nBanks).toBe(arrangement === "1x100" ? 1 : 2);
          if (arrangement === "1x100") {
            expect(res.ups).not.toBeNull();
          } else {
            expect(res.ups).toBeNull();
          }
        }
      }
    }
  });
});

describe("Robustness Suite — Mathematical Invariants, Determinism & Immutability", () => {
  it("satisfies homogeneity, load monotonicity, margin/aging/cold-temp monotonicity & parallel-string scaling across seeded trials", () => {
    const rng = mulberry32(20261227);

    for (let trial = 0; trial < 20; trial++) {
      const isNicd = trial % 2 === 0;
      const nPeriods = 2 + Math.floor(rng() * 4);
      const scale = 0.5 + rng() * 2.5;

      const base = createGis150SampleProject(`prop-${trial}`);
      base.criteria.standard = isNicd ? "ieee1115" : "ieee485";
      base.criteria.chemistry = isNicd ? "nicd_med" : "lead_acid_vla";
      base.criteria.minTempC = isNicd ? 5 + rng() * 15 : 5 + rng() * 20;
      base.criteria.refTempC = isNicd ? 20 : 25;
      base.criteria.designMargin = 1.0 + rng() * 0.25;
      base.criteria.agingFactor = 1.1 + rng() * 0.25;
      base.criteria.interpolationMode = trial % 3 === 0 ? "loglog" : "linear_ieee1115";
      base.batteryData.curveMode = "kt_factor";
      base.batteryData.factorPoints = {
        "1": 0.65,
        "10": 0.95,
        "30": 1.4,
        "60": 2.0,
        "180": 4.0,
        "300": 5.9,
        "480": 8.4,
        "600": 10.0,
      };
      base.periods = Array.from({ length: nPeriods }, (_, i) => ({
        id: `P${i + 1}`,
        code: `A${i + 1}`,
        label: `Period ${i + 1}`,
        category: i === nPeriods - 1 ? "continuous" : "non_continuous",
        durationMin: Math.max(1, Math.round(1 + rng() * 180)),
      }));
      base.bayGroups = [
        {
          id: "g1",
          section: "primary",
          code: "1.1",
          name: "Random Duty",
          bayQty: 1,
          applyBayQtyToAllPeriods: true,
          items: base.periods.map((per) => ({
            id: `it-${per.id}`,
            description: `Load ${per.code}`,
            inputMode: "amps",
            unitWatts: 0,
            directAmps: 10 + rng() * 140,
            voltageV: 110,
            qtyPerBayByPeriod: { [per.id]: 1 },
          })),
        },
      ];

      const rBase = calculateBatteryProject(base);
      assertAllFinite(rBase, `trial-${trial}`);

      // Invariant 1: Homogeneity under positive load scaling
      const scaled = structuredClone(base);
      for (const item of scaled.bayGroups[0].items) item.directAmps *= scale;
      const rScaled = calculateBatteryProject(scaled);
      expect(rScaled.maxSectionSubtotal).toBeCloseTo(rBase.maxSectionSubtotal * scale, 1);
      expect(rScaled.correctedRequiredSize).toBeCloseTo(rBase.correctedRequiredSize * scale, 1);

      // Invariant 2: Adding positive random load strictly increases uncorrectedSize and peakAmps
      const withRand = structuredClone(base);
      withRand.randomLoad = { enabled: true, label: "Rand", amps: 15, durationMin: 1 };
      const rRand = calculateBatteryProject(withRand);
      expect(rRand.uncorrectedSize).toBeGreaterThan(rBase.uncorrectedSize);
      expect(rRand.peakAmps).toBeCloseTo(rBase.peakAmps + 15, 1);

      // Invariant 3: Increasing K_d strictly increases Q_req
      const higherMargin = structuredClone(base);
      higherMargin.criteria.designMargin += 0.1;
      expect(calculateBatteryProject(higherMargin).qRequiredAh).toBeGreaterThan(rBase.qRequiredAh);

      // Invariant 4: Colder temperature never reduces Q_req
      const colder = structuredClone(base);
      colder.criteria.minTempC -= 10;
      expect(calculateBatteryProject(colder).qRequiredAh).toBeGreaterThanOrEqual(rBase.qRequiredAh - 1e-6);

      // Invariant 5: Parallel strings scale total available capacity linearly
      const twoStr = structuredClone(base);
      twoStr.criteria.parallelStrings = 2;
      twoStr.batteryData.standardAhCatalog = [rBase.selectedAhPerString];
      const rTwoStr = calculateBatteryProject(twoStr);
      expect(rTwoStr.selectedAhTotal).toBeCloseTo(rBase.selectedAhPerString * 2, 2);
      expect(rTwoStr.utilizationPct).toBeCloseTo(rBase.utilizationPct / 2, 0);
    }
  });

  it("flags non-monotonic OEM discharge curves live inside calculateBatteryProject (Defect D6 guard)", () => {
    const badCurve = createGis150SampleProject("d6-live");
    badCurve.batteryData.models = [
      {
        model: "CORRUPT-300",
        ratedAh: 300,
        rIntMohm: 0.65,
        pointsMinToAmps: { "1": 300, "5": 360, "60": 150, "480": 35 }, // Inverted: 5m > 1m!
      },
    ];
    const res = calculateBatteryProject(badCurve);
    expect(res.auditFlags.some((f) => f.code === "D6-MONO" && f.severity === "FAIL")).toBe(true);
    expect(res.overallStatus).toBe("FAIL");
  });

  it("is 100% deterministic across repeated calls and never mutates caller's frozen input object", async () => {
    const frozenInput = deepFreeze(createGis150SampleProject("immutable-test"));
    const first = calculateBatteryProject(frozenInput);
    const { generatedAt: _g0, ...baseline } = first;

    for (let run = 0; run < 5; run++) {
      const next = calculateBatteryProject(frozenInput);
      const { generatedAt, ...rest } = next;
      expect(Date.parse(generatedAt)).not.toBeNaN();
      expect(rest).toEqual(baseline);
    }

    // Formulas, formal report, and Excel export also never mutate frozen inputs
    expect(() => buildActiveLatexFormulas(frozenInput)).not.toThrow();
    expect(() => buildFormalReportContent(frozenInput, first)).not.toThrow();
    await expect(buildBatteryWorkbook(frozenInput, first)).resolves.toBeDefined();
  });
});

describe("Robustness Suite — Exhaustive Excel Live-Formula & Structural Audit", () => {
  it("verifies live formulas, zero error tokens, zero circular refs & OOXML round-trip across 6 diverse workbooks", async () => {
    // 1) 150 kV GIS Ni-Cd (8 tabs)
    const gis150 = createGis150SampleProject("audit-gis150");

    // 2) Official FIAMM LM OPzS Lead-Acid (IEEE 485, log-log, geometry cable drop, 8 tabs)
    const fiammLm = getOemSeriesById("fiamm_lm_opzs")!;
    const fiamm = createGis150SampleProject("audit-fiamm");
    fiamm.criteria.standard = "ieee485";
    fiamm.criteria.chemistry = fiammLm.chemistry;
    fiamm.criteria.minTempC = 15;
    fiamm.criteria.refTempC = fiammLm.refTempC;
    fiamm.criteria.interpolationMode = "loglog";
    fiamm.chargerAndCable.cableDropMode = "geometry";
    fiamm.chargerAndCable.chargerMode = "ieee946";
    fiamm.chargerAndCable.kEff = 1.1;
    fiamm.batteryData = {
      curveMode: "cell_amps",
      sourceLabel: fiammLm.sourceDoc,
      isTemplateData: false,
      eodvVpc: 1.8,
      floatVpc: fiammLm.floatVpc,
      boostVpc: fiammLm.boostVpc,
      ocvVpc: fiammLm.ocvVpc,
      spareCellsPerBank: 2,
      models: fiammLm.eodvTables["1.80"],
    };

    // 3) Lead-Acid rt_amps_per_plate + random load + UPS enabled (9 tabs)
    const rtUps = createGis150SampleProject("audit-rt-ups");
    rtUps.criteria.standard = "ieee485";
    rtUps.criteria.chemistry = "lead_acid_vla_plante";
    rtUps.criteria.interpolationMode = "loglog";
    rtUps.randomLoad = { enabled: true, label: "Random Breaker", amps: 30, durationMin: 1 };
    rtUps.batteryData = {
      curveMode: "rt_amps_per_plate",
      sourceLabel: "Planté RT Test",
      isTemplateData: false,
      eodvVpc: 1.75,
      floatVpc: 2.25,
      boostVpc: 2.35,
      ocvVpc: 2.06,
      spareCellsPerBank: 1,
      ahPerPosPlate: 100,
      factorPoints: { "1": 90, "60": 45, "480": 15 },
    };
    rtUps.optionalModules.ups = {
      enabled: true,
      loadKw: 20,
      powerFactor: 0.85,
      efficiency: 0.94,
      minDcV: 100,
      runtimeMin: 60,
      growthPct: 15,
    };

    // 4) Safety modules disabled (7 tabs)
    const minimal7 = createGis150SampleProject("audit-7tab");
    minimal7.optionalModules.dcShortCircuit.enabled = false;
    minimal7.optionalModules.h2Ventilation.enabled = false;
    minimal7.optionalModules.dcArcFlash.enabled = false;

    // 5) Zero-load empty bayGroups (verifies NO circular reference =SUM(K5:K5) on Tab 02!)
    const emptyLoads = createGis150SampleProject("audit-zero-loads");
    emptyLoads.bayGroups = [];

    // 6) Lead-Acid kt_factor + discharged_ah charger basis + UPS
    const ktDisch = createGis150SampleProject("audit-kt-disch");
    ktDisch.criteria.standard = "ieee485";
    ktDisch.criteria.chemistry = "lead_acid_vrla";
    ktDisch.chargerAndCable.chargerBasis = "discharged_ah";
    ktDisch.batteryData = {
      curveMode: "kt_factor",
      sourceLabel: "VRLA AGM Test",
      isTemplateData: false,
      eodvVpc: 1.8,
      floatVpc: 2.27,
      boostVpc: 2.35,
      ocvVpc: 2.12,
      spareCellsPerBank: 0,
      factorPoints: { "1": 0.5, "60": 1.92, "480": 8.4 },
    };

    const cases: Array<{ name: string; project: BatteryProject; expectedTabs: number }> = [
      { name: "GIS150 Ni-Cd", project: gis150, expectedTabs: 8 },
      { name: "FIAMM OPzS LA", project: fiamm, expectedTabs: 8 },
      { name: "Planté RT + UPS", project: rtUps, expectedTabs: 9 },
      { name: "Minimal 7-tab", project: minimal7, expectedTabs: 7 },
      { name: "Zero-load Empty Bays", project: emptyLoads, expectedTabs: 8 },
      { name: "VRLA kt + Discharged Ah", project: ktDisch, expectedTabs: 8 },
    ];

    for (const { name, project, expectedTabs } of cases) {
      const res = calculateBatteryProject(project);
      const wb = await buildBatteryWorkbook(project, res);
      expect(wb.worksheets.length, `${name} worksheet count`).toBe(expectedTabs);

      // Round-trip serialize and re-parse OOXML buffer
      const buf = await wb.xlsx.writeBuffer();
      expect(buf.byteLength).toBeGreaterThan(5000);
      const reloaded = new ExcelJS.Workbook();
      await reloaded.xlsx.load(buf);

      const { formulaCount } = auditWorkbookFormulas(reloaded);
      // Every workbook must contain substantial live formulas (zero hardcoded calculated totals)
      expect(formulaCount, `${name} live formula count`).toBeGreaterThanOrEqual(45);

      // Verify key live cross-sheet links exist in every workbook
      const cover = reloaded.getWorksheet("01_Cover_&_Basis")!;
      for (const rowNum of [6, 7, 8, 9, 10, 11, 12, 13]) {
        const cellVal = cover.getCell(rowNum, 2).value as { formula?: string };
        expect(typeof cellVal?.formula, `${name} Cover B${rowNum} must be a live formula`).toBe("string");
      }

      const cellTab = reloaded.getWorksheet("07_Cell_&_Charger")!;
      expect((cellTab.getCell("C23").value as { formula?: string }).formula).toContain("'03_Duty_Cycle'!");
      expect((cellTab.getCell("C24").value as { formula?: string }).formula).toContain("'06_IEEE_Worksheet'!");
    }
  });
});
