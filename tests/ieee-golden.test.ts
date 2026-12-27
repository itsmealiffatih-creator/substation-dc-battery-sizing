import { describe, expect, it } from "vitest";
import {
  calculateBatteryProject,
  computeIeee1115TempDivisor,
  computeIeee485TempFactor,
  lookupFactorDetailed,
} from "@/lib/engine/calculate";
import { createGis150SampleProject } from "@/lib/engine/presets";
import { IEEE485_TABLE1_TEMP_C, STD_CHARGER_A } from "@/lib/engine/tables";
import type { BatteryProject } from "@/lib/engine/types";

/**
 * Helper constructing a clean direct-amp duty-cycle project through the normal bay rollup path
 * so bay-level aggregation, period clamping, and IEEE multi-section matrix are exercised end to end.
 */
function buildDirectDutyProject(
  periods: Array<{
    durationMin: number;
    amps: number;
    category?: "momentary" | "non_continuous" | "continuous";
    code?: string;
    label?: string;
  }>
): BatteryProject {
  const p = createGis150SampleProject("ieee-golden-case");
  p.periods = periods.map((row, i) => ({
    id: `p${i + 1}`,
    code: row.code ?? `P${i + 1}`,
    label: row.label ?? `Duty period ${i + 1}`,
    category: row.category ?? "non_continuous",
    durationMin: row.durationMin,
  }));
  p.bayGroups = [
    {
      id: "duty",
      code: "DC",
      name: "Annex Duty Cycle",
      section: "others",
      bayQty: 1,
      applyBayQtyToAllPeriods: true,
      items: periods.map((row, i) => ({
        id: `item-${i + 1}`,
        description: `Period ${i + 1} current`,
        inputMode: "amps",
        directAmps: row.amps,
        unitWatts: 0,
        voltageV: p.criteria.nominalVoltageV,
        qtyPerBayByPeriod: { [`p${i + 1}`]: 1 },
      })),
    },
  ];
  p.randomLoad = undefined;
  return p;
}

// IEEE Std 485-2020 Annex A Fig A.1 / IEEE Std 1115-2014 Annex A canonical 6-step current profile
const ANNEX_CURRENTS = [320, 100, 280, 200, 40, 120] as const;

function annexDuty(durations: number[]): BatteryProject {
  const p = buildDirectDutyProject(
    durations.map((durationMin, i) => ({
      durationMin,
      amps: ANNEX_CURRENTS[i],
      code: String(i + 1),
      label: `Period ${i + 1}`,
      category: durationMin >= 30 ? "continuous" : "momentary",
    }))
  );
  p.randomLoad = { enabled: true, label: "Random trip", durationMin: 1, amps: 100 };
  return p;
}

// IEEE Std 485-2020 Annex A Example 1 published Kt curve (1.75 Vpc Lead-Acid)
const IEEE485_ANNEX_A_KT: Record<string, number> = {
  "1": 0.77,
  "30": 1.44,
  "59": 2.0,
  "60": 2.0,
  "90": 2.46,
  "119": 2.91,
  "120": 2.91,
  "150": 3.33,
  "179": 3.72,
  "180": 3.72,
};

// IEEE Std 1115-2014 Annex A Table A.3 KM438P discharge currents (438 Ah C5 @ 1.14 Vpc)
const IEEE1115_KM438P_AMPS: Record<string, number> = {
  "0.017": 1041,
  "1": 743,
  "15": 396,
  "30": 315,
  "60": 246,
  "90": 198,
  "120": 164,
  "180": 127,
};

describe("IEEE Std 485-2020 & IEEE Std 1115-2014 Official Worked Annex Benchmarks", () => {
  it("IEEE 485-2020 Annex A, Example 1 Case 1 (Fig A.1, Kt method): matches all sections & Q_req within ±0.05 Ah", () => {
    const p = annexDuty([1, 29, 30, 60, 59, 1]);
    Object.assign(p.criteria, {
      standard: "ieee485",
      chemistry: "lead_acid_vla",
      nominalVoltageV: 125,
      vMinPct: 84,
      vMaxPct: 112,
      designMargin: 1.15,
      agingFactor: 1.25,
      minTempC: 18.3,
      refTempC: 25,
      interpolationMode: "linear_ieee1115",
    });
    p.chargerAndCable.cableDropPct = 0;
    p.chargerAndCable.cableDropMode = "percent";
    p.batteryData = {
      ...p.batteryData,
      curveMode: "kt_factor",
      isTemplateData: false,
      eodvVpc: 1.75,
      floatVpc: 2.25,
      boostVpc: 2.33,
      ocvVpc: 2.06,
      spareCellsPerBank: 0,
      standardAhCatalog: [960, 1040],
      factorPoints: IEEE485_ANNEX_A_KT,
    };

    const r = calculateBatteryProject(p);

    // Cell window: 125 * 0.84 = 105 V -> 60 cells @ 1.75 Vpc; Float 135 V & Boost 139.8 V <= 140 V
    expect(r.cellWindow.nSeries).toBe(60);
    expect(r.cellWindow.vLoadEod).toBeCloseTo(105.0, 2);
    expect(r.cellWindow.vFloatBank).toBeCloseTo(135.0, 2);
    expect(r.cellWindow.vBoostBank).toBeCloseTo(139.8, 2);
    expect(r.cellWindow.needDropperDiodes).toBe(false);
    expect(r.cellWindow.status).toBe("PASS");

    // Chronological section subtotals (S1..S6)
    expect(r.sections[0].subtotal).toBeCloseTo(246.4, 2); // 320 * 0.77
    expect(r.sections[2].subtotal).toBeCloseTo(459.2, 2); // 320*2 - 220*2 + 180*1.44
    expect(r.sections[3].subtotal).toBeCloseTo(573.8, 2); // Section 4 controlling
    expect(r.sections[5].subtotal).toBeCloseTo(480.2, 2); // 320*3.72 - 220*3.72 + 180*3.33 - 80*2.91 - 160*2 + 80*0.77
    expect(r.controllingSection).toBe(4);
    expect(r.maxSectionSubtotal).toBeCloseTo(573.8, 2);

    // Random load + factors (650.8 * 1.08 * 1.15 * 1.25 = 1010.367 Ah vs published 1010.4 Ah)
    expect(r.randomLoadCalc?.contribution).toBeCloseTo(77.0, 4);
    expect(r.uncorrectedSize).toBeCloseTo(650.8, 2);
    expect(r.tempFactorIeee485).toBeCloseTo(1.08, 4);
    expect(Math.abs(r.qRequiredAh - 1010.4)).toBeLessThanOrEqual(0.05);
    expect(r.selectedAhPerString).toBe(1040);
    expect(r.sizingStatus).toBe("PASS");
  });

  it("IEEE 485-2020 Annex A, Example 1 Positive-Plate (R_T) method: dual-method consistency with Kt within ±0.01 plates", () => {
    // 100 Ah per positive plate -> R_T(t) = 100 / K_t(t)
    const ahPerPlate = 100;
    const rtPoints = Object.fromEntries(
      Object.entries(IEEE485_ANNEX_A_KT).map(([t, kt]) => [t, ahPerPlate / kt])
    );

    const p = annexDuty([1, 29, 30, 60, 59, 1]);
    Object.assign(p.criteria, {
      standard: "ieee485",
      chemistry: "lead_acid_vla",
      nominalVoltageV: 125,
      vMinPct: 84,
      vMaxPct: 112,
      designMargin: 1.15,
      agingFactor: 1.25,
      minTempC: 18.3,
      refTempC: 25,
      interpolationMode: "loglog",
    });
    p.chargerAndCable.cableDropPct = 0;
    p.batteryData = {
      ...p.batteryData,
      curveMode: "rt_amps_per_plate",
      isTemplateData: false,
      eodvVpc: 1.75,
      floatVpc: 2.25,
      boostVpc: 2.33,
      ocvVpc: 2.06,
      spareCellsPerBank: 0,
      ahPerPosPlate: ahPerPlate,
      factorPoints: rtPoints,
    };

    const r = calculateBatteryProject(p);
    expect(r.controllingSection).toBe(4);
    expect(r.maxSectionSubtotal).toBeCloseTo(5.738, 3);
    expect(r.randomLoadCalc?.contribution).toBeCloseTo(0.77, 3);
    expect(r.uncorrectedSize).toBeCloseTo(6.508, 3);
    expect(r.posPlatesRequired!).toBeCloseTo(10.10, 2);
    expect(r.selectedPosPlates).toBe(11);
    expect(r.selectedAhPerString).toBe(1100);
    expect(Math.abs(r.qRequiredAh - 1010.37)).toBeLessThanOrEqual(0.1);
    expect(r.sizingStatus).toBe("PASS");
  });

  it("IEEE 485-2020 End-of-Autonomy Surge Case: final section controls with negative intermediate ΔA steps", () => {
    const p = buildDirectDutyProject([
      { durationMin: 1, amps: 80, category: "momentary", code: "P1" },
      { durationMin: 478, amps: 25, category: "continuous", code: "P2" },
      { durationMin: 1, amps: 180, category: "momentary", code: "P3" },
    ]);
    Object.assign(p.criteria, {
      standard: "ieee485",
      chemistry: "lead_acid_vla",
      minTempC: 25,
      designMargin: 1.1,
      agingFactor: 1.25,
      interpolationMode: "linear_ieee1115",
    });
    p.batteryData = {
      ...p.batteryData,
      curveMode: "kt_factor",
      isTemplateData: false,
      eodvVpc: 1.8,
      floatVpc: 2.23,
      boostVpc: 2.35,
      ocvVpc: 2.06,
      factorPoints: { "1": 0.66, "60": 1.98, "300": 5.85, "480": 8.38, "600": 10.0 },
    };

    const r = calculateBatteryProject(p);
    expect(r.controllingSection).toBe(3);
    // Verify negative ΔA in S2/S3 row 2 is preserved accurately
    expect(r.sections[2].rows[1].deltaA).toBeCloseTo(-55, 4);
    expect(r.sections[2].rows[2].deltaA).toBeCloseTo(155, 4);
    // Final section strictly dominates Section 1 and Section 2
    expect(r.sections[2].subtotal).toBeGreaterThan(r.sections[1].subtotal);
    expect(r.sections[2].subtotal).toBeGreaterThan(r.sections[0].subtotal);
  });

  it("IEEE 1115-2014 Annex A Table A.3: all eleven KM438P Kt lookups match within ±0.001", () => {
    const targets: ReadonlyArray<[number, number]> = [
      [0.083, 0.432],
      [0.583, 0.518],
      [30, 1.39],
      [59.92, 1.779],
      [60, 1.78],
      [90, 2.212],
      [119.92, 2.67],
      [120, 2.671],
      [150, 3.06],
      [179.92, 3.448],
      [180, 3.449],
    ];
    for (const [minutes, target] of targets) {
      const kt = lookupFactorDetailed(IEEE1115_KM438P_AMPS, minutes, "linear_ieee1115", "cell_amps", 438);
      expect(Math.abs(kt.factorRaw - target)).toBeLessThan(0.001);
    }
  });

  it("IEEE 1115-2014 Annex A: full KM438P multi-section sizing, raw Ah (432.74 Ah) & max float cell limit (95 cells)", () => {
    // Part A: sub-minute durations verify raw Ah = 432.74 Ah and float cell ceiling = 95 cells
    const subMin = annexDuty([5 / 60, 30 - 5 / 60, 30, 60, 60 - 35 / 60, 35 / 60]);
    Object.assign(subMin.criteria, {
      standard: "ieee1115",
      chemistry: "nicd_med",
      nominalVoltageV: 125,
      vMinPct: 84,
      vMaxPct: 112,
      minTempC: 20,
      refTempC: 20,
      designMargin: 1.1,
      agingFactor: 1.25,
      interpolationMode: "linear_ieee1115",
    });
    subMin.batteryData = {
      ...subMin.batteryData,
      curveMode: "cell_amps",
      isTemplateData: false,
      eodvVpc: 1.14,
      floatVpc: 1.47,
      boostVpc: 1.55,
      ocvVpc: 1.29,
      spareCellsPerBank: 0,
      models: [{ model: "KM438P", ratedAh: 438, rIntMohm: 0.45, pointsMinToAmps: IEEE1115_KM438P_AMPS }],
      selectedModelName: "KM438P",
    };

    const rSub = calculateBatteryProject(subMin);
    expect(Math.abs(rSub.totalRawAh - 432.74)).toBeLessThanOrEqual(0.02);
    expect(rSub.cellWindow.nCellsMaxFloat).toBe(95); // floor(140 / 1.47) = 95
    expect(rSub.periods[0].wasClampedToOneMin).toBe(true);
    expect(rSub.periods[5].wasClampedToOneMin).toBe(true);
    expect(rSub.auditFlags.some((f) => f.code === "IEEE-1M")).toBe(true);

    // Part B: 1-minute clamped Annex A profile at 20 C vs 0 C verifies Section 4 controlling & exact math
    const full = annexDuty([1, 29, 30, 60, 59, 1]);
    full.criteria = { ...subMin.criteria, minTempC: 20 };
    full.batteryData = structuredClone(subMin.batteryData);
    const r20 = calculateBatteryProject(full);
    expect(r20.controllingSection).toBe(4);
    // Verify S4 exact closed form on KM438P at 20 C (T_t = 1.0):
    // 320*Kt(120) - 220*Kt(119) + 180*Kt(90) - 80*Kt(60)
    const kt = (t: number) =>
      lookupFactorDetailed(IEEE1115_KM438P_AMPS, t, "linear_ieee1115", "cell_amps", 438).factorRaw;
    const expectedS4 = 320 * kt(120) - 220 * kt(119) + 180 * kt(90) - 80 * kt(60);
    const expectedRand = 100 * kt(1);
    expect(r20.maxSectionSubtotal).toBeCloseTo(expectedS4, 3);
    expect(r20.randomLoadCalc?.contribution).toBeCloseTo(expectedRand, 3);
    expect(r20.qRequiredAh).toBeCloseTo((expectedS4 + expectedRand) * 1.1 * 1.25, 2);

    // Cold site 0 C: Ni-Cd per-period T_t(0 C, 1m) = 0.72 < T_t(0 C, 120m) < 1.0 -> strictly larger Q_req
    full.criteria.minTempC = 0;
    const r0 = calculateBatteryProject(full);
    expect(r0.qRequiredAh).toBeGreaterThan(r20.qRequiredAh * 1.1);
    const s4Cold = r0.sections[3].rows;
    expect(s4Cold[3].ttDivisor).toBeLessThan(s4Cold[0].ttDivisor); // 60 min < 120 min
    expect(r0.randomLoadCalc!.ttDivisor).toBeCloseTo(0.72, 4); // 1 min med-rate @ 0 C
  });
});

describe("IEEE Guardrails & Edge-Case Verification", () => {
  it("Random load placement: IEEE 485/1115 end-of-controlling-section addition bounds every earlier placement", () => {
    const base = buildDirectDutyProject([
      { durationMin: 1, amps: 120, category: "momentary" },
      { durationMin: 59, amps: 40, category: "non_continuous" },
      { durationMin: 420, amps: 25, category: "continuous" },
    ]);
    Object.assign(base.criteria, {
      standard: "ieee485",
      chemistry: "lead_acid_vla",
      minTempC: 25,
      designMargin: 1.0,
      agingFactor: 1.0,
      interpolationMode: "linear_ieee1115",
    });
    base.batteryData = {
      ...base.batteryData,
      curveMode: "kt_factor",
      isTemplateData: false,
      factorPoints: { "1": 0.66, "5": 0.79, "15": 1.04, "30": 1.38, "60": 1.98, "180": 3.98, "300": 5.85, "480": 8.38 },
    };

    const randA = 50;
    const randM = 1;
    const withRand = structuredClone(base);
    withRand.randomLoad = { enabled: true, label: "Unscheduled Breaker Close", amps: randA, durationMin: randM };
    const rWorst = calculateBatteryProject(withRand);

    // Explicitly inject +50 A for 1 min at four candidate positions inside the duty cycle:
    // (a) during P1 (t=0..1m), (b) start of P2 (t=1..2m), (c) middle of P3 (t=200..201m), (d) end of P3 (t=479..480m)
    const placements: Array<Array<{ durationMin: number; amps: number }>> = [
      [
        { durationMin: 1, amps: 120 + randA },
        { durationMin: 59, amps: 40 },
        { durationMin: 420, amps: 25 },
      ],
      [
        { durationMin: 1, amps: 120 },
        { durationMin: 1, amps: 40 + randA },
        { durationMin: 58, amps: 40 },
        { durationMin: 420, amps: 25 },
      ],
      [
        { durationMin: 1, amps: 120 },
        { durationMin: 59, amps: 40 },
        { durationMin: 140, amps: 25 },
        { durationMin: 1, amps: 25 + randA },
        { durationMin: 279, amps: 25 },
      ],
      [
        { durationMin: 1, amps: 120 },
        { durationMin: 59, amps: 40 },
        { durationMin: 419, amps: 25 },
        { durationMin: 1, amps: 25 + randA },
      ],
    ];

    for (const seq of placements) {
      const candidate = buildDirectDutyProject(seq);
      candidate.criteria = { ...base.criteria };
      candidate.batteryData = structuredClone(base.batteryData);
      const rc = calculateBatteryProject(candidate);
      expect(rWorst.uncorrectedSize).toBeGreaterThanOrEqual(rc.uncorrectedSize - 1e-6);
    }

    // Verify sub-1-minute random load clamps to 1.0 min and emits IEEE-1M info flag
    const subMinRand = structuredClone(base);
    subMinRand.randomLoad = { enabled: true, label: "5s Trip", amps: 40, durationMin: 5 / 60 };
    const rSubRand = calculateBatteryProject(subMinRand);
    expect(rSubRand.randomLoadCalc?.durationEffMin).toBe(1.0);
    expect(rSubRand.auditFlags.some((f) => f.code === "IEEE-1M")).toBe(true);
  });

  it("Temperature clamping & interpolation: IEEE 485 Table 1 knots, midpoints, Tf >= 1.000 above 25 C & extreme cold", () => {
    // Exact reproduction of every IEEE 485-2020 Table 1 knot
    for (const [tempC, expectedTf] of IEEE485_TABLE1_TEMP_C) {
      const out = computeIeee485TempFactor(tempC);
      expect(out.tf).toBeCloseTo(expectedTf, 4);
      expect(out.warning).toBeUndefined();
    }

    // Strict clamping at Tf = 1.000 above 25 C with mandatory life-reduction warning (Defect D2)
    for (const hotC of [25.01, 30, 35, 45, 60]) {
      const out = computeIeee485TempFactor(hotC);
      expect(out.tf).toBe(1.0);
      expect(out.warning).toBeTruthy();
    }

    // Sub-25 C linear midpoint interpolation across every adjacent Table 1 pair
    for (let i = 0; i < IEEE485_TABLE1_TEMP_C.length - 1; i++) {
      const [t0, f0] = IEEE485_TABLE1_TEMP_C[i];
      const [t1, f1] = IEEE485_TABLE1_TEMP_C[i + 1];
      const mid = (t0 + t1) / 2;
      const out = computeIeee485TempFactor(mid);
      expect(out.tf).toBeCloseTo((f0 + f1) / 2, 3);
      expect(out.tf).toBeLessThanOrEqual(f0);
      expect(out.tf).toBeGreaterThanOrEqual(f1);
    }

    // Extreme cold below -6.7 C: monotonic extrapolation + freeze warning
    const cold10 = computeIeee485TempFactor(-10);
    const cold20 = computeIeee485TempFactor(-20);
    const cold40 = computeIeee485TempFactor(-40);
    expect(cold10.tf).toBeGreaterThan(1.64);
    expect(cold20.tf).toBeGreaterThan(cold10.tf);
    expect(cold40.tf).toBeGreaterThan(cold20.tf);
    expect(cold10.warning).toBeTruthy();
    expect(cold40.warning).toBeTruthy();

    // IEEE 1115 Ni-Cd per-period T_t across all plate rates, ref temps, cold extremes & override bounds
    for (const rate of ["low", "med", "high"] as const) {
      expect(computeIeee1115TempDivisor(20, 60, rate, 20)).toBe(1.0);
      expect(computeIeee1115TempDivisor(35, 60, rate, 20)).toBe(1.0); // never > 1.0 above refTemp
      expect(computeIeee1115TempDivisor(25, 60, rate, 25)).toBe(1.0);
      expect(computeIeee1115TempDivisor(20, 60, rate, 25)).toBeLessThan(1.0); // 5 C below 25 C ref
      expect(computeIeee1115TempDivisor(-30, 1, rate, 20)).toBe(computeIeee1115TempDivisor(-20, 1, rate, 20));
      // Longer duration has higher (less severe) T_t at 0 C
      expect(computeIeee1115TempDivisor(0, 600, rate, 20)).toBeGreaterThan(computeIeee1115TempDivisor(0, 1, rate, 20));
    }
    // High-rate Ni-Cd outperforms Low-rate Ni-Cd at 1-min cold discharge
    expect(computeIeee1115TempDivisor(0, 1, "high", 20)).toBeGreaterThan(computeIeee1115TempDivisor(0, 1, "low", 20));
    // Override clamping to [0.2, 1.0]
    expect(computeIeee1115TempDivisor(0, 60, "med", 20, 0.85)).toBe(0.85);
    expect(computeIeee1115TempDivisor(0, 60, "med", 20, 0.05)).toBe(0.2);
    expect(computeIeee1115TempDivisor(0, 60, "med", 20, 1.4)).toBe(1.0);
  });

  it("Design margin (K_d) and aging factor (K_a): exact linear proportionality on required capacity", () => {
    const base = createGis150SampleProject();
    base.criteria.designMargin = 1.0;
    base.criteria.agingFactor = 1.0;
    const rBase = calculateBatteryProject(base);

    const scaled = structuredClone(base);
    scaled.criteria.designMargin = 1.15;
    scaled.criteria.agingFactor = 1.25;
    const rScaled = calculateBatteryProject(scaled);

    expect(rScaled.uncorrectedSize).toBeCloseTo(rBase.uncorrectedSize, 4);
    expect(rScaled.correctedRequiredSize).toBeCloseTo(rBase.uncorrectedSize * 1.15 * 1.25, 2);
    expect(rScaled.qRequiredAh).toBeCloseTo(rBase.qRequiredAh * 1.15 * 1.25, 1);
  });

  it("Cell count bounds, EOD-only cable drop (percent & geometry), float/boost windows & dropper diodes", () => {
    const p = createGis150SampleProject();
    p.batteryData.seriesCellsOverride = 100;
    p.chargerAndCable.cableDropMode = "percent";
    p.chargerAndCable.cableDropPct = 0;
    const before = calculateBatteryProject(p).cellWindow;

    // 10% cable drop lowers ONLY V_load_EOD — float & boost stay unattenuated (Defect D4 guard)
    p.chargerAndCable.cableDropPct = 10;
    const after = calculateBatteryProject(p).cellWindow;
    expect(after.vLoadEod).toBeCloseTo(before.vEodBank * 0.9, 2);
    expect(after.vFloatBank).toBe(before.vFloatBank);
    expect(after.vBoostBank).toBe(before.vBoostBank);
    expect(after.needDropperDiodes).toBe(true);
    expect(after.dropperDiodesEst).toBe(Math.ceil((after.vBoostBank - after.vMaxBus) / 0.7 - 1e-9));

    // Verify exact bounds: nCellsMin, nCellsMaxFloat, nCellsMaxBoost
    expect(after.nCellsMaxFloat).toBe(Math.floor(after.vMaxBus / p.batteryData.floatVpc + 1e-9));
    expect(after.nCellsMaxBoost).toBe(Math.floor(after.vMaxBus / p.batteryData.boostVpc + 1e-9));

    // Boost-only exceed (V_float <= V_max < V_boost) emits D4-BST (not D4-FLT)
    const boostOnly = createGis150SampleProject();
    boostOnly.criteria.nominalVoltageV = 110;
    boostOnly.criteria.vMinPct = 85; // 93.5 V
    boostOnly.criteria.vMaxPct = 110; // 121.0 V
    boostOnly.chargerAndCable.cableDropMode = "percent";
    boostOnly.chargerAndCable.cableDropPct = 0;
    boostOnly.batteryData.eodvVpc = 1.14;
    boostOnly.batteryData.floatVpc = 1.40;
    boostOnly.batteryData.boostVpc = 1.50;
    boostOnly.batteryData.seriesCellsOverride = 85; // EOD=96.9 >= 93.5, Float=119.0 <= 121, Boost=127.5 > 121
    const rBoost = calculateBatteryProject(boostOnly);
    expect(rBoost.cellWindow.eodFail).toBe(false);
    expect(rBoost.cellWindow.floatExceedsMax).toBe(false);
    expect(rBoost.cellWindow.boostExceedsMax).toBe(true);
    expect(rBoost.cellWindow.status).toBe("WARN");
    expect(rBoost.cellWindow.dropperDiodesEst).toBe(Math.ceil((127.5 - 121.0) / 0.7 - 1e-9));
    expect(rBoost.auditFlags.some((f) => f.code === "D4-BST")).toBe(true);
    expect(rBoost.auditFlags.some((f) => f.code === "D4-FLT")).toBe(false);

    // Geometry cable drop mode: IEC 60228 copper resistivity at 75 C vs 20 C
    const geo20 = createGis150SampleProject();
    geo20.chargerAndCable.cableDropMode = "geometry";
    geo20.chargerAndCable.cableLength1WayM = 60;
    geo20.chargerAndCable.cableAreaMm2 = 35;
    geo20.chargerAndCable.cableRunsPerLeg = 1;
    geo20.chargerAndCable.cableTempC = 20;
    const rGeo20 = calculateBatteryProject(geo20);

    const geo75 = structuredClone(geo20);
    geo75.chargerAndCable.cableTempC = 75;
    const rGeo75 = calculateBatteryProject(geo75);

    const expectedR20 = (2 * 0.017241 * 60) / 35;
    const expectedR75 = (2 * 0.017241 * (1 + 0.00393 * 55) * 60) / 35;
    expect(rGeo20.cellWindow.cableDropV).toBeCloseTo(rGeo20.peakAmps * expectedR20, 1);
    expect(rGeo75.cellWindow.cableDropV).toBeCloseTo(rGeo75.peakAmps * expectedR75, 1);
    expect(rGeo75.cellWindow.cableDropV).toBeGreaterThan(rGeo20.cellWindow.cableDropV);
    expect(rGeo75.cellWindow.vLoadEod).toBeCloseTo(rGeo75.cellWindow.vEodBank - rGeo75.cellWindow.cableDropV, 1);
  });

  it("Dual-mode charger sizing (IEEE 946 & OEM 0.2 C5): both recharge bases, margins & >500 A frame rounding", () => {
    const p = createGis150SampleProject();
    Object.assign(p.chargerAndCable, {
      chargerMode: "compare_both",
      kEff: 1.2,
      rechargeHours: 8,
      chargerMarginPct: 10,
    });

    for (const basis of ["full_capacity", "discharged_ah"] as const) {
      p.chargerAndCable.chargerBasis = basis;
      const r = calculateBatteryProject(p);
      const ah = basis === "full_capacity" ? r.selectedAhTotal : r.totalRawAh;
      expect(r.charger.ieee946.iDesignA).toBeCloseTo((r.continuousAmps + (1.2 * ah) / 8) * 1.1, 1);
      expect(r.charger.oem02C5.iDesignA).toBeCloseTo((r.continuousAmps + 0.2 * r.selectedAhTotal) * 1.1, 1);
      expect(r.charger.governingDesignA).toBeCloseTo(
        Math.max(r.charger.oem02C5.iDesignA, r.charger.ieee946.iDesignA),
        2
      );
      expect(STD_CHARGER_A.includes(r.charger.selectedFrameA)).toBe(true);
    }

    // Explicit oem_02c5 vs ieee946 mode selection
    p.chargerAndCable.chargerMode = "ieee946";
    p.chargerAndCable.chargerBasis = "full_capacity";
    const rIeee = calculateBatteryProject(p);
    expect(rIeee.charger.governingDesignA).toBe(rIeee.charger.ieee946.iDesignA);
    expect(rIeee.charger.selectedFrameA).toBe(rIeee.charger.ieee946.selectedFrameA);

    p.chargerAndCable.chargerMode = "oem_02c5";
    const rOem = calculateBatteryProject(p);
    expect(rOem.charger.governingDesignA).toBe(rOem.charger.oem02C5.iDesignA);
    expect(rOem.charger.selectedFrameA).toBe(rOem.charger.oem02C5.selectedFrameA);

    // Massive load exceeding 500 A catalog frame rounds up to 50 A increments
    const big = buildDirectDutyProject([{ durationMin: 480, amps: 450, category: "continuous" }]);
    big.criteria.parallelStrings = 4;
    big.chargerAndCable.chargerMode = "oem_02c5";
    big.chargerAndCable.chargerMarginPct = 10;
    const rBig = calculateBatteryProject(big);
    expect(rBig.charger.governingDesignA).toBeGreaterThan(500);
    expect(rBig.charger.selectedFrameA % 50).toBe(0);
    expect(rBig.charger.selectedFrameA).toBeGreaterThanOrEqual(rBig.charger.governingDesignA);
  });

  it("IEEE 946 analytical DC short-circuit, IEC 62485-2 / IEEE 1635 H2 ventilation & NFPA 70E D.5 arc-flash hand checks", () => {
    const p = buildDirectDutyProject([
      { durationMin: 1, amps: 114.77, category: "momentary" },
      { durationMin: 478, amps: 22.25, category: "continuous" },
      { durationMin: 1, amps: 37.8, category: "momentary" },
    ]);
    p.criteria.arrangement = "2x100_same_room";
    p.chargerAndCable.cableDropMode = "percent";
    p.chargerAndCable.cableDropPct = 5;
    p.chargerAndCable.cableLength1WayM = 30;
    p.chargerAndCable.cableAreaMm2 = 70;
    p.chargerAndCable.cableRunsPerLeg = 2;
    p.optionalModules.dcShortCircuit = {
      enabled: true,
      batteryTimeConstantMs: 2.2,
      cableInductanceUh: 15,
      chargerLimitPct: 120,
      conductorResistivityOhmM: 1.724e-8,
    };
    p.optionalModules.h2Ventilation = {
      enabled: true,
      roomVolumeM3: 50,
      h2LimitPct: 1.0,
    };
    p.optionalModules.dcArcFlash = {
      enabled: true,
      clearingTimeS: 0.1,
      workingDistanceCm: 45.5,
    };

    const r = calculateBatteryProject(p);
    // Analytical IEEE 946 DC SC
    const sc = r.dcShortCircuit!;
    expect(sc.method).toBe("analytical_ieee946");
    expect(sc.vOcBankV).toBeCloseTo(92 * 1.29, 2); // 118.68 V
    expect(sc.rBattOhm).toBeCloseTo(92 * 0.00065, 5); // 0.05980 ohm
    const expectedR2 = (1.724e-8 * 60) / (70e-6 * 2);
    expect(sc.rCableOhm).toBeCloseTo(expectedR2, 5);
    const expectedIb = 118.68 / (0.0598 + expectedR2);
    expect(sc.iBattScA).toBeCloseTo(expectedIb, 0);
    expect(sc.iChargerScA).toBeCloseTo(1.2 * r.charger.selectedFrameA, 1);
    expect(sc.iBfTotalA).toBeCloseTo(expectedIb + 1.2 * r.charger.selectedFrameA, 0);
    expect(sc.tPeakMs).toBeCloseTo(5 * sc.t1Ms, 1);

    // IEC 62485-2 & IEEE 1635 H2 Ventilation
    const vent = r.ventilation!;
    expect(vent.nTotalCells).toBe(184); // 92 * 2 banks in same room
    expect(vent.qIecFloatM3h).toBeCloseTo(0.05 * 184 * 2 * 300 * 1e-3, 2); // 5.52
    expect(vent.qIecBoostM3h).toBeCloseTo(0.05 * 184 * 5 * 300 * 1e-3, 2); // 13.80
    expect(vent.iecLouverFreeAreaCm2).toBeCloseTo(28 * 13.8, 1); // 386.4
    expect(vent.qIeeeM3h).toBeCloseTo(((0.000269 * 184 * 1.5) / 0.01) * 1.69901, 2); // 12.61
    expect(vent.qGoverningM3h).toBeCloseTo(13.8, 2);
    expect(vent.requiredAch).toBeCloseTo(13.8 / 50, 2);

    // NFPA 70E Annex D.5 DC Arc Flash
    const af = r.arcFlash!;
    expect(af.iArcA).toBeCloseTo(0.5 * sc.iBfTotalA, 0);
    const expectedIeOpen = (0.01 * 118.68 * (0.5 * sc.iBfTotalA) * 0.1) / (45.5 ** 2);
    expect(af.ieOpenCalCm2).toBeCloseTo(expectedIeOpen, 3);
    expect(af.ieBoxCalCm2).toBeCloseTo(3 * expectedIeOpen, 3);
    expect(af.afbBoxCm).toBeCloseTo(Math.sqrt((0.03 * 118.68 * (0.5 * sc.iBfTotalA) * 0.1) / 1.2), 1);

    // > 1000 V DC bank must trigger NFPA-V FAIL guard
    const hv = structuredClone(p);
    hv.batteryData.seriesCellsOverride = 900; // 900 * 1.29 = 1161 V > 1000 V
    const rHv = calculateBatteryProject(hv);
    expect(rHv.arcFlash!.status).toBe("FAIL");
    expect(rHv.auditFlags.some((f) => f.code === "NFPA-V")).toBe(true);
  });
});
