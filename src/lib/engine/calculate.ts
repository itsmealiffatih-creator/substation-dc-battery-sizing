import { validateMonotonicDischargeCurve } from "./schema";
import { calculateUps } from "./ups";
import {
  CHEM_DB,
  IEEE485_TABLE1_TEMP_C,
  REP_NICD_TT,
  SCREENING_KT_1MIN_REF,
  STD_AH_SIZES,
  STD_CHARGER_A,
} from "./tables";
import type {
  ArcFlashResult,
  AuditFlag,
  BatteryProject,
  CalculationResult,
  CellWindowResult,
  ChargerResult,
  ComplianceStatus,
  ComputedBayGroup,
  ComputedPeriod,
  DcShortCircuitResult,
  InterpolationMode,
  KtLookupRow,
  LoadSection,
  OemCellModel,
  OemModelEvaluation,
  SectionResult,
  VentilationResult,
} from "./types";

function roundTo(val: number, decimals: number): number {
  const m = 10 ** decimals;
  return Math.round((val + Number.EPSILON) * m) / m;
}

function interpLinear(xs: number[], ys: number[], x: number): [number, boolean] {
  if (xs.length === 1) return [ys[0], x !== xs[0]];
  if (x <= xs[0]) return [ys[0], x < xs[0]];
  if (x >= xs[xs.length - 1]) return [ys[ys.length - 1], x > xs[xs.length - 1]];
  for (let i = 0; i < xs.length - 1; i++) {
    if (xs[i] <= x && x <= xs[i + 1]) {
      const frac = (x - xs[i]) / (xs[i + 1] - xs[i]);
      return [ys[i] + frac * (ys[i + 1] - ys[i]), false];
    }
  }
  return [ys[ys.length - 1], true];
}

function interpLogLog(xs: number[], ys: number[], x: number): [number, boolean] {
  if (xs.length === 1) return [ys[0], x !== xs[0]];
  if (x <= xs[0]) return [ys[0], x < xs[0]];
  if (x >= xs[xs.length - 1]) return [ys[ys.length - 1], x > xs[xs.length - 1]];
  for (let i = 0; i < xs.length - 1; i++) {
    if (xs[i] <= x && x <= xs[i + 1]) {
      if (xs[i] > 0 && ys[i] > 0 && ys[i + 1] > 0) {
        const lx0 = Math.log(xs[i]);
        const lx1 = Math.log(xs[i + 1]);
        const ly0 = Math.log(ys[i]);
        const ly1 = Math.log(ys[i + 1]);
        const frac = (Math.log(x) - lx0) / (lx1 - lx0);
        return [Math.exp(ly0 + frac * (ly1 - ly0)), false];
      }
      const frac = (x - xs[i]) / (xs[i + 1] - xs[i]);
      return [ys[i] + frac * (ys[i + 1] - ys[i]), false];
    }
  }
  return [ys[ys.length - 1], true];
}

/** Exact IEEE Std 485-2020 Table 1 temperature correction factor T_f >= 1.000 (Defect D2 guard). */
export function computeIeee485TempFactor(tempC: number): { tf: number; warning?: string } {
  if (tempC >= 25.0) {
    if (tempC > 25.0) {
      return {
        tf: 1.0,
        warning: `IEEE 485 Cl. 6.3.1: Min electrolyte temp ${tempC.toFixed(1)} °C > 25 °C — T_f held at 1.000 (no capacity credit). Sustained operation above 25 °C accelerates Lead-Acid grid corrosion (~50% life loss per +8–10 °C for VRLA).`,
      };
    }
    return { tf: 1.0 };
  }
  const xs = IEEE485_TABLE1_TEMP_C.map((p) => p[0]);
  const ys = IEEE485_TABLE1_TEMP_C.map((p) => p[1]);
  if (tempC < xs[0]) {
    const slope = (ys[1] - ys[0]) / (xs[1] - xs[0]);
    const val = ys[0] + slope * (tempC - xs[0]);
    return {
      tf: roundTo(val, 4),
      warning: `Electrolyte temp ${tempC.toFixed(1)} °C is below IEEE 485 Table 1 minimum (-6.7 °C); extrapolated T_f = ${roundTo(val, 3)}. Verify OEM freeze limit & battery room heating.`,
    };
  }
  const [val] = interpLinear(xs, ys, tempC);
  return { tf: roundTo(val, 4) };
}

/** IEEE Std 1115 per-period Ni-Cd temperature derating divisor T_t <= 1.000. */
export function computeIeee1115TempDivisor(
  tempC: number,
  durationMin: number,
  nicdRate: "low" | "med" | "high" = "med",
  refTempC = 20.0,
  overrideDivisor?: number
): number {
  if (overrideDivisor && overrideDivisor > 0) {
    return roundTo(Math.max(0.2, Math.min(1.0, overrideDivisor)), 4);
  }
  const effTemp = tempC - (refTempC - 20.0);
  if (effTemp >= 20.0) return 1.0;

  const grid = REP_NICD_TT[nicdRate];
  const temps = Object.keys(grid).map(Number).sort((a, b) => a - b);
  if (effTemp <= temps[0]) {
    const row = grid[temps[0]];
    const dKeys = Object.keys(row).map(Number).sort((a, b) => a - b);
    const [val] = interpLinear(dKeys, dKeys.map((k) => row[k]), durationMin);
    return roundTo(val, 4);
  }
  for (let i = 0; i < temps.length - 1; i++) {
    const t0 = temps[i];
    const t1 = temps[i + 1];
    if (t0 <= effTemp && effTemp <= t1) {
      const r0 = grid[t0];
      const r1 = grid[t1];
      const d0 = Object.keys(r0).map(Number).sort((a, b) => a - b);
      const d1 = Object.keys(r1).map(Number).sort((a, b) => a - b);
      const [v0] = interpLinear(d0, d0.map((k) => r0[k]), durationMin);
      const [v1] = interpLinear(d1, d1.map((k) => r1[k]), durationMin);
      const frac = (effTemp - t0) / (t1 - t0);
      return roundTo(v0 + frac * (v1 - v0), 4);
    }
  }
  return 1.0;
}

function sortedNumericPairs(points: Record<string, number>): Array<[number, number]> {
  return Object.entries(points)
    .map(([k, v]) => [Number(k), Number(v)] as [number, number])
    .filter(([k, v]) => Number.isFinite(k) && Number.isFinite(v) && k > 0 && v > 0)
    .sort((a, b) => a[0] - b[0]);
}

interface InternalKtLookup extends KtLookupRow {
  factorRaw: number;
}

function interpolateI1Min(points: Record<string, number> | undefined): { value: number; exact: boolean } | null {
  if (!points) return null;
  const pairs = sortedNumericPairs(points);
  if (pairs.length === 0) return null;
  const exact = pairs.find(([t]) => Math.abs(t - 1.0) < 1e-6);
  if (exact) return { value: exact[1], exact: true };
  if (1.0 < pairs[0][0] || 1.0 > pairs[pairs.length - 1][0]) return null;
  const [val] = interpLogLog(
    pairs.map((p) => p[0]),
    pairs.map((p) => p[1]),
    1.0
  );
  return Number.isFinite(val) && val > 0 ? { value: val, exact: false } : null;
}

export function lookupFactorDetailed(
  points: Record<string, number>,
  durationMin: number,
  mode: InterpolationMode,
  kind: "kt_factor" | "rt_amps_per_plate" | "cell_amps",
  ratedAh = 1.0
): InternalKtLookup {
  const pairs = sortedNumericPairs(points);
  if (pairs.length === 0) {
    throw new Error("Battery discharge curve contains no valid points.");
  }
  const xs = pairs.map((p) => p[0]);
  const ys = pairs.map((p) => p[1]);

  // Exact match
  const exactIdx = xs.findIndex((t) => Math.abs(t - durationMin) < 1e-6);
  if (exactIdx >= 0) {
    const val = ys[exactIdx];
    const outFactor = kind === "cell_amps" ? ratedAh / val : val;
    return {
      durationMin,
      t1Min: xs[exactIdx],
      t2Min: null,
      i1Amps: kind === "cell_amps" ? val : null,
      i2Amps: null,
      kt1: roundTo(outFactor, 3),
      kt2: null,
      factor: kind === "cell_amps" ? roundTo(ratedAh / val, 3) : roundTo(val, 4),
      factorRaw: outFactor,
      wasClamped: false,
      mode,
      kind,
    };
  }

  // Clamp below min or above max
  if (durationMin < xs[0]) {
    const val = ys[0];
    const outF = kind === "cell_amps" ? ratedAh / val : val;
    return {
      durationMin,
      t1Min: xs[0],
      t2Min: null,
      i1Amps: kind === "cell_amps" ? val : null,
      i2Amps: null,
      kt1: roundTo(outF, 3),
      kt2: null,
      factor: kind === "cell_amps" ? roundTo(outF, 3) : roundTo(outF, 4),
      factorRaw: outF,
      wasClamped: true,
      mode,
      kind,
    };
  }
  const last = xs.length - 1;
  if (durationMin > xs[last]) {
    const val = ys[last];
    const outF = kind === "cell_amps" ? ratedAh / val : val;
    return {
      durationMin,
      t1Min: xs[last],
      t2Min: null,
      i1Amps: kind === "cell_amps" ? val : null,
      i2Amps: null,
      kt1: roundTo(outF, 3),
      kt2: null,
      factor: kind === "cell_amps" ? roundTo(outF, 3) : roundTo(outF, 4),
      factorRaw: outF,
      wasClamped: true,
      mode,
      kind,
    };
  }

  // Bracketed interpolation
  let i = 0;
  for (let idx = 0; idx < last; idx++) {
    if (xs[idx] < durationMin && durationMin < xs[idx + 1]) {
      i = idx;
      break;
    }
  }
  const t1 = xs[i];
  const t2 = xs[i + 1];
  const y1 = ys[i];
  const y2 = ys[i + 1];

  if (kind === "cell_amps") {
    const kt1 = ratedAh / y1;
    const kt2 = ratedAh / y2;
    let kt: number;
    if (mode === "linear_ieee1115") {
      // Exact IEEE 1115 Annex A linear interpolation on Kt
      kt = kt2 - ((kt2 - kt1) * (t2 - durationMin)) / (t2 - t1);
      return {
        durationMin,
        t1Min: t1,
        t2Min: t2,
        i1Amps: y1,
        i2Amps: y2,
        kt1: roundTo(kt1, 3),
        kt2: roundTo(kt2, 3),
        factor: roundTo(kt, 3),
        factorRaw: kt,
        wasClamped: false,
        mode,
        kind,
      };
    } else {
      const [iInterp] = interpLogLog(xs, ys, durationMin);
      kt = ratedAh / iInterp;
      return {
        durationMin,
        t1Min: t1,
        t2Min: t2,
        i1Amps: y1,
        i2Amps: y2,
        kt1: roundTo(kt1, 3),
        kt2: roundTo(kt2, 3),
        factor: roundTo(kt, 4),
        factorRaw: kt,
        wasClamped: false,
        mode,
        kind,
      };
    }
  }

  // kt_factor or rt_amps_per_plate
  const [val] = mode === "linear_ieee1115" ? interpLinear(xs, ys, durationMin) : interpLogLog(xs, ys, durationMin);
  return {
    durationMin,
    t1Min: t1,
    t2Min: t2,
    i1Amps: null,
    i2Amps: null,
    kt1: roundTo(y1, 4),
    kt2: roundTo(y2, 4),
    factor: roundTo(val, 4),
    factorRaw: val,
    wasClamped: false,
    mode,
    kind,
  };
}

function copperResistivityOhmMm2PerM(tempC: number): number {
  // IEC 60228 copper resistivity @ 20 C = 0.017241 ohm*mm2/m, alpha_20 = 0.00393 / C
  return 0.017241 * (1 + 0.00393 * (tempC - 20));
}

function worstStatus(...statuses: ComplianceStatus[]): ComplianceStatus {
  if (statuses.includes("FAIL")) return "FAIL";
  if (statuses.includes("WARN")) return "WARN";
  return "PASS";
}

function evalMatrixForCurve(
  periods: ComputedPeriod[],
  randomLoad: BatteryProject["randomLoad"],
  curveMode: BatteryProject["batteryData"]["curveMode"],
  curvePoints: Record<string, number>,
  ratedAh: number,
  isNicd: boolean,
  nicdRate: "low" | "med" | "high",
  minTempC: number,
  refTempC: number,
  interpMode: InterpolationMode,
  tfLeadAcid: number,
  designMargin: number,
  agingFactor: number,
  oemTempOverride?: number
): {
  sections: SectionResult[];
  controllingSection: number;
  maxSectionSubtotal: number;
  randomLoadCalc: CalculationResult["randomLoadCalc"];
  uncorrectedSize: number;
  correctedSize: number;
  ktMap: Map<number, InternalKtLookup>;
  anyClamped: boolean;
  correctedSizeRaw: number;
} {
  const ktMap = new Map<number, InternalKtLookup>();
  let anyClamped = false;

  const getRow = (tMin: number): InternalKtLookup => {
    const key = roundTo(tMin, 4);
    const existing = ktMap.get(key);
    if (existing) return existing;
    const row = lookupFactorDetailed(curvePoints, tMin, interpMode, curveMode, ratedAh);
    if (row.wasClamped) anyClamped = true;
    ktMap.set(key, row);
    return row;
  };

  // For cell_amps mode, compute Kt = ratedAh / I(t) and size in Ah (matching IEEE 1115 Worksheet verbatim!)
  const sections: SectionResult[] = [];
  let maxVal = -Infinity;
  let ctrlSec = 1;

  for (let sIdx = 1; sIdx <= periods.length; sIdx++) {
    const rows = [];
    let secSum = 0;
    for (let pIdx = 1; pIdx <= sIdx; pIdx++) {
      const aP = periods[pIdx - 1].amps;
      const aPrev = pIdx === 1 ? 0 : periods[pIdx - 2].amps;
      const deltaA = aP - aPrev;
      let tPS = 0;
      for (let j = pIdx - 1; j < sIdx; j++) tPS += periods[j].durationEffMin;

      const lookup = getRow(tPS);
      const factorRaw = lookup.factorRaw;
      const rawUnit = curveMode === "rt_amps_per_plate" ? deltaA / factorRaw : deltaA * factorRaw;

      let ttDiv = 1.0;
      if (isNicd) {
        ttDiv = computeIeee1115TempDivisor(minTempC, tPS, nicdRate, refTempC, oemTempOverride);
      }
      const contrib = rawUnit / ttDiv;
      secSum += contrib;
      rows.push({
        section: sIdx,
        period: pIdx,
        periodCode: periods[pIdx - 1].code,
        label: periods[pIdx - 1].label,
        aP: roundTo(aP, 3),
        aPrev: roundTo(aPrev, 3),
        deltaA: roundTo(deltaA, 3),
        durationMin: periods[pIdx - 1].durationEffMin,
        tPSMin: roundTo(tPS, 2),
        ratingFactor: lookup.factor,
        ttDivisor: ttDiv,
        contribution: roundTo(contrib, 4),
      });
    }

    const endTime = periods.slice(0, sIdx).reduce((acc, p) => acc + p.durationEffMin, 0);
    sections.push({
      section: sIdx,
      endTimeMin: roundTo(endTime, 2),
      rows,
      subtotal: roundTo(secSum, 4),
      isControlling: false,
    });
    if (secSum > maxVal) {
      maxVal = secSum;
      ctrlSec = sIdx;
    }
  }
  if (sections[ctrlSec - 1]) {
    sections[ctrlSec - 1].isControlling = true;
  }

  let randomLoadCalc: CalculationResult["randomLoadCalc"] = null;
  let randContrib = 0;
  if (randomLoad && randomLoad.enabled && randomLoad.amps > 0) {
    const durEff = Math.max(1.0, randomLoad.durationMin);
    const lookup = getRow(durEff);
    const rawR = curveMode === "rt_amps_per_plate" ? randomLoad.amps / lookup.factorRaw : randomLoad.amps * lookup.factorRaw;
    const ttDiv = isNicd
      ? computeIeee1115TempDivisor(minTempC, durEff, nicdRate, refTempC, oemTempOverride)
      : 1.0;
    randContrib = rawR / ttDiv;
    randomLoadCalc = {
      label: randomLoad.label || "Random Load",
      amps: roundTo(randomLoad.amps, 3),
      durationRawMin: randomLoad.durationMin,
      durationEffMin: durEff,
      ratingFactor: lookup.factor,
      ttDivisor: ttDiv,
      contribution: roundTo(randContrib, 4),
    };
  }

  const uncorrected = maxVal + randContrib;
  const corrected = uncorrected * (isNicd ? 1.0 : tfLeadAcid) * designMargin * agingFactor;

  return {
    sections,
    controllingSection: ctrlSec,
    maxSectionSubtotal: roundTo(maxVal, 4),
    randomLoadCalc,
    uncorrectedSize: roundTo(uncorrected, 4),
    correctedSize: roundTo(corrected, 4),
    correctedSizeRaw: corrected,
    ktMap,
    anyClamped,
  };
}

/**
 * Main deterministic calculation entry point (zero DOM dependencies).
 * Implements full 8-stage substation battery calculation with all 6 defect guards (D1-D6).
 */
export function calculateBatteryProject(project: BatteryProject): CalculationResult {
  if (!project.periods || project.periods.length === 0) {
    throw new Error("At least one duty-cycle period is required.");
  }
  const chem = CHEM_DB[project.criteria.chemistry];
  const isNicd = chem.family === "nicd";
  const nicdRate = chem.nicdRate ?? "med";
  const vn = project.criteria.nominalVoltageV;
  const nStr = Math.max(1, Math.round(project.criteria.parallelStrings));
  const nBanks = project.criteria.arrangement === "1x100" ? 1 : 2;
  const nBanksInRoom = project.criteria.arrangement === "2x100_same_room" ? 2 : 1;

  const auditFlags: AuditFlag[] = [];

  // Audit M1: Prevent standard / chemistry method mixing
  if (project.criteria.standard !== chem.standardId) {
    auditFlags.push({
      id: "STD_MISMATCH",
      severity: "FAIL",
      step: 2,
      code: "STD-MIX",
      message: `Selected standard (${project.criteria.standard.toUpperCase()}) does not match ${chem.label} (${chem.standardLabel}). Engine enforced ${chem.standardLabel} — align standard selection before issue.`,
    });
  }
  if (isNicd && project.batteryData.curveMode === "rt_amps_per_plate") {
    auditFlags.push({
      id: "RT_NICD_WARN",
      severity: "WARN",
      step: 4,
      code: "CURVE-STD",
      message: "Positive-plate R_T (A/plate) method is defined in IEEE Std 485 for Lead-Acid; verify OEM Ni-Cd curve convention before using with IEEE 1115.",
    });
  }
  if (
    project.batteryData.curveMode === "rt_amps_per_plate" &&
    project.criteria.interpolationMode === "linear_ieee1115"
  ) {
    auditFlags.push({
      id: "RT_LINEAR_INTERP",
      severity: "WARN",
      step: 4,
      code: "INTERP-RT",
      message: "Linear interpolation on convex R_T (A/plate) curves can overestimate capacity across wide duration gaps. Switch to Log-Log interpolation for IEEE 485 positive-plate sizing.",
    });
  }
  if (project.batteryData.isTemplateData) {
    auditFlags.push({
      id: "TEMPLATE_OEM",
      severity: "WARN",
      step: 4,
      code: "TEMPLATE",
      message: "Battery discharge data is a starter template. Verify every current/factor point against the certified OEM datasheet prior to IFA/IFC issue.",
    });
  }
  if (nStr > 4) {
    auditFlags.push({
      id: "PARALLEL_STRINGS",
      severity: "WARN",
      step: 2,
      code: "IEEE-STR",
      message: `${nStr} parallel strings configured. Industry practice (IEEE 485/1115) limits parallel strings to <= 3–4 max to prevent circulating currents and imbalance.`,
    });
  }

  // --- Stage 3: Bay-by-Bay Load List (Defect D3 guard: I = P/V & uniform bay qty) ---
  const periodTotals: Record<string, number> = {};
  for (const p of project.periods) periodTotals[p.id] = 0;

  const sectionTotals: Record<LoadSection, Record<string, number>> = {
    primary: Object.fromEntries(project.periods.map((p) => [p.id, 0])),
    secondary: Object.fromEntries(project.periods.map((p) => [p.id, 0])),
    others: Object.fromEntries(project.periods.map((p) => [p.id, 0])),
  };

  const computedBays: ComputedBayGroup[] = project.bayGroups.map((bay) => {
    const mult = bay.applyBayQtyToAllPeriods ? bay.bayQty : 1;
    const subtotalByPeriod: Record<string, number> = {};
    for (const p of project.periods) subtotalByPeriod[p.id] = 0;

    const items = bay.items.map((item) => {
      const unitAmps = item.inputMode === "amps" ? item.directAmps : item.unitWatts / (item.voltageV || vn);
      const periodAmpsTotal: Record<string, number> = {};
      for (const p of project.periods) {
        const qty = item.qtyPerBayByPeriod[p.id] ?? 0;
        const tot = qty * unitAmps * mult;
        periodAmpsTotal[p.id] = roundTo(tot, 4);
        subtotalByPeriod[p.id] += tot;
        sectionTotals[bay.section][p.id] += tot;
        periodTotals[p.id] += tot;
      }
      return {
        id: item.id,
        description: item.description,
        inputMode: item.inputMode,
        unitWatts: item.unitWatts,
        voltageV: item.voltageV || vn,
        unitAmps: roundTo(unitAmps, 4),
        qtyPerBayByPeriod: { ...item.qtyPerBayByPeriod },
        periodAmpsTotal,
        sourceRef: item.sourceRef,
      };
    });

    for (const p of project.periods) subtotalByPeriod[p.id] = roundTo(subtotalByPeriod[p.id], 4);
    return {
      id: bay.id,
      section: bay.section,
      code: bay.code,
      name: bay.name,
      bayQty: bay.bayQty,
      applyBayQtyToAllPeriods: bay.applyBayQtyToAllPeriods,
      items,
      subtotalByPeriod,
    };
  });

  for (const sec of ["primary", "secondary", "others"] as LoadSection[]) {
    for (const p of project.periods) {
      sectionTotals[sec][p.id] = roundTo(sectionTotals[sec][p.id], 4);
    }
  }

  // --- Stage 4: Duty-Cycle Periods (IEEE 485 Cl. 5.2 1-minute momentary rule) ---
  // Keep full unrounded period totals internally so TS matches Excel Tab 06 to 0.0000 Ah!
  let anyClampedMin = false;
  const matrixPeriods: ComputedPeriod[] = project.periods.map((p, idx) => {
    const clamped = p.durationMin < 1.0;
    if (clamped) anyClampedMin = true;
    const eff = Math.max(1.0, p.durationMin);
    const ampsRaw = periodTotals[p.id] ?? 0;
    return {
      id: p.id,
      index: idx + 1,
      code: p.code,
      label: p.label,
      category: p.category,
      durationRawMin: p.durationMin,
      durationEffMin: eff,
      wasClampedToOneMin: clamped,
      amps: ampsRaw,
      rawAh: (p.durationMin / 60.0) * ampsRaw,
    };
  });
  const computedPeriods: ComputedPeriod[] = matrixPeriods.map((mp) => ({
    ...mp,
    amps: roundTo(mp.amps, 2),
    rawAh: roundTo(mp.rawAh, 3),
  }));

  if (
    anyClampedMin ||
    (project.randomLoad?.enabled && project.randomLoad.amps > 0 && project.randomLoad.durationMin < 1.0)
  ) {
    auditFlags.push({
      id: "MOMENTARY_CLAMP",
      severity: "INFO",
      step: 3,
      code: "IEEE-1M",
      message: "One or more momentary periods (< 1.0 min) were clamped up to 1.0 min per IEEE 485 Cl. 5.2.",
    });
  }

  const totalDurationMin = roundTo(matrixPeriods.reduce((acc, p) => acc + p.durationEffMin, 0), 2);
  const randAmps = project.randomLoad?.enabled && project.randomLoad.amps > 0 ? project.randomLoad.amps : 0;
  const randRawAh =
    randAmps > 0 && project.randomLoad ? (project.randomLoad.durationMin / 60.0) * randAmps : 0;
  const totalRawAh = roundTo(matrixPeriods.reduce((acc, p) => acc + p.rawAh, 0) + randRawAh, 2);
  // Audit M2: IEEE 485 Cl. 6.2.2 random load may occur simultaneously on top of peak period
  const peakAmps = roundTo(Math.max(0, ...matrixPeriods.map((p) => p.amps)) + randAmps, 2);

  if (matrixPeriods.some((p) => p.durationRawMin <= 0 || p.amps < 0)) {
    auditFlags.push({
      id: "INVALID_PERIOD_INPUT",
      severity: "FAIL",
      step: 3,
      code: "INPUT-VAL",
      message: "One or more duty-cycle periods have non-positive duration or negative current.",
    });
  }

  // Continuous load for charger sizing: longest continuous period (never end-of-autonomy trip/close peak!)
  const contPool = matrixPeriods.filter((p) => p.category === "continuous");
  const usedFallbackCont = contPool.length === 0;
  const pool = usedFallbackCont ? matrixPeriods : contPool;
  const continuousAmps = roundTo(
    [...pool].sort((a, b) => b.durationEffMin - a.durationEffMin)[0]?.amps ?? 0,
    2
  );
  if (usedFallbackCont) {
    auditFlags.push({
      id: "CHG_CONT_FALLBACK",
      severity: "INFO",
      step: 3,
      code: "CHG-CONT",
      message: "No period is categorized as 'continuous'; charger I_cont defaulted to the longest-duration period. Confirm steady-state float load.",
    });
  }

  // --- Temperature Factor Guard (Defect D2) & Audit m1 ---
  let tfLeadAcid = 1.0;
  if (!isNicd) {
    const tfInfo = computeIeee485TempFactor(project.criteria.minTempC);
    tfLeadAcid = tfInfo.tf;
    if (tfInfo.warning) {
      auditFlags.push({
        id: "TEMP_IEEE485",
        severity: "WARN",
        step: 2,
        code: "D2-TEMP",
        message: tfInfo.warning,
      });
    }
  } else {
    const effTempC = project.criteria.minTempC - (project.criteria.refTempC - 20.0);
    const ov = project.criteria.oemTempDivisorOverride;
    if (ov !== undefined) {
      if (ov <= 0 || ov > 1.0 || ov < 0.2) {
        auditFlags.push({
          id: "TT_OVERRIDE_RANGE",
          severity: "WARN",
          step: 2,
          code: "TT-OVR",
          message: `OEM T_t override (${ov}) is outside valid IEEE 1115 divisor range (0.20–1.00). Note T_t is a divisor <= 1.0 (not a multiplier > 1.0).`,
        });
      }
    } else if (project.criteria.minTempC < project.criteria.refTempC) {
      auditFlags.push({
        id: "REP_NICD_TT_INFO",
        severity: "WARN",
        step: 2,
        code: "TT-OEM",
        message: `Using generic representative IEEE 1115 / IEC 60623 Ni-Cd T_t curve (${nicdRate}-rate) at ${project.criteria.minTempC.toFixed(1)} °C. Confirm final T_t divisor against OEM datasheet.`,
      });
      if (effTempC < -20.0) {
        auditFlags.push({
          id: "TT_TEMP_CLAMP",
          severity: "WARN",
          step: 2,
          code: "TT-CLAMP",
          message: `Effective temperature (${effTempC.toFixed(1)} °C relative to 20 °C table) is below -20 °C and clamped to the -20 °C row. Verify vendor cold-temperature rating.`,
        });
      }
    }
    if (project.criteria.minTempC > chem.tempLifeWarnC) {
      auditFlags.push({
        id: "TEMP_NICD_HIGH",
        severity: "WARN",
        step: 2,
        code: "HIGH-T",
        message: `Ambient temp ${project.criteria.minTempC.toFixed(1)} °C exceeds ${chem.tempLifeWarnC} °C — verify water consumption and float voltage temperature compensation.`,
      });
    }
  }

  // --- Stage 5–7: Multi-Section IEEE Sizing Matrix (Defects D1, D5, D6) ---
  const curveMode = project.batteryData.curveMode;
  const interpMode = project.criteria.interpolationMode;
  const oemEvaluations: OemModelEvaluation[] = [];
  let activeModel: OemCellModel | null = null;
  let matrixOut: ReturnType<typeof evalMatrixForCurve>;
  let unitLabel = "Ah";
  let qRequiredAh = 0;
  let selectedAhPerString = 0;
  let selectedModelName = "";
  let posPlatesRequired: number | undefined;
  let selectedPosPlates: number | undefined;
  let utilizationPct = 0;
  let sizingStatus: ComplianceStatus = "PASS";
  let sizingStatusMessage = "Battery capacity meets or exceeds required sizing";

  if (curveMode === "cell_amps") {
    const models = [...(project.batteryData.models ?? [])].sort((a, b) => a.ratedAh - b.ratedAh);
    if (models.length === 0) {
      throw new Error("At least one OEM battery cell model is required in cell_amps mode.");
    }

    let firstPassing: OemCellModel | null = null;
    const matByModel = new Map<string, ReturnType<typeof evalMatrixForCurve>>();

    for (const m of models) {
      const mOut = evalMatrixForCurve(
        matrixPeriods,
        project.randomLoad,
        "cell_amps",
        m.pointsMinToAmps,
        m.ratedAh,
        isNicd,
        nicdRate,
        project.criteria.minTempC,
        project.criteria.refTempC,
        interpMode,
        tfLeadAcid,
        project.criteria.designMargin,
        project.criteria.agingFactor,
        project.criteria.oemTempDivisorOverride
      );
      matByModel.set(m.model, mOut);
      const totalAvailAh = m.ratedAh * nStr;
      // Audit M4: compare against unrounded correctedSizeRaw so rounding never masks under-sizing
      const passes = totalAvailAh + 1e-9 >= mOut.correctedSizeRaw;
      const reqStrings = mOut.correctedSizeRaw / m.ratedAh;
      const util = (mOut.correctedSizeRaw / totalAvailAh) * 100;
      oemEvaluations.push({
        model: m.model,
        ratedAh: m.ratedAh,
        rIntMohm: m.rIntMohm,
        catalogScAmps: m.catalogScAmps,
        requiredValue: roundTo(mOut.correctedSizeRaw, 2),
        requiredStrings: roundTo(reqStrings, 3),
        utilizationPct: roundTo(util, 1),
        status: passes ? "PASS" : "FAIL",
      });
      if (passes && !firstPassing) firstPassing = m;
    }

    if (project.batteryData.selectedModelName) {
      activeModel = models.find((m) => m.model === project.batteryData.selectedModelName) ?? null;
      if (!activeModel) {
        auditFlags.push({
          id: "MODEL_MISMATCH",
          severity: "WARN",
          step: 4,
          code: "OEM-SEL",
          message: `Configured model '${project.batteryData.selectedModelName}' was not found in the active OEM table; fell back to auto-selection.`,
        });
      }
    }
    if (!activeModel) {
      activeModel = firstPassing ?? models[models.length - 1];
    }

    matrixOut = matByModel.get(activeModel.model)!;
    const reqRaw = matrixOut.correctedSizeRaw;
    qRequiredAh = roundTo(reqRaw, 2);
    selectedAhPerString = activeModel.ratedAh;
    selectedModelName = activeModel.model;
    const totalAvail = selectedAhPerString * nStr;
    utilizationPct = roundTo((reqRaw / totalAvail) * 100, 1);

    if (totalAvail + 1e-9 >= reqRaw) {
      sizingStatus = "PASS";
      sizingStatusMessage = `${selectedModelName} (${totalAvail} Ah) >= ${qRequiredAh.toFixed(2)} Ah required (${utilizationPct.toFixed(1)}% utilization)`;
    } else {
      sizingStatus = "FAIL";
      sizingStatusMessage = `Under-sized: ${selectedModelName} (${totalAvail} Ah) < ${qRequiredAh.toFixed(2)} Ah required (${utilizationPct.toFixed(1)}% utilization)`;
      auditFlags.push({
        id: "UNDER_SIZED",
        severity: "FAIL",
        step: 4,
        code: "D5-CAP",
        message: sizingStatusMessage,
      });
    }
  } else if (curveMode === "kt_factor") {
    const pts = project.batteryData.factorPoints ?? {};
    matrixOut = evalMatrixForCurve(
      matrixPeriods,
      project.randomLoad,
      "kt_factor",
      pts,
      1.0,
      isNicd,
      nicdRate,
      project.criteria.minTempC,
      project.criteria.refTempC,
      interpMode,
      tfLeadAcid,
      project.criteria.designMargin,
      project.criteria.agingFactor,
      project.criteria.oemTempDivisorOverride
    );
    const reqRaw = matrixOut.correctedSizeRaw;
    qRequiredAh = roundTo(reqRaw, 2);
    const reqPerStrRaw = reqRaw / nStr;
    const rawCat =
      project.batteryData.standardAhCatalog && project.batteryData.standardAhCatalog.length > 0
        ? project.batteryData.standardAhCatalog
        : STD_AH_SIZES;
    const cat = [...rawCat].sort((a, b) => a - b);
    const foundAh = cat.find((c) => c + 1e-9 >= reqPerStrRaw);
    if (foundAh !== undefined) {
      selectedAhPerString = foundAh;
    } else {
      selectedAhPerString = Math.max(cat[0] ?? 100, Math.ceil(reqPerStrRaw / 100) * 100);
      auditFlags.push({
        id: "CAT_AH_OVERFLOW",
        severity: "WARN",
        step: 4,
        code: "CAT-OVR",
        message: `Required ${reqPerStrRaw.toFixed(1)} Ah/string exceeds the standard catalog max (${cat[cat.length - 1]} Ah); rounded up to ${selectedAhPerString} Ah. Consider additional parallel strings.`,
      });
    }
    selectedModelName = `Standard ${selectedAhPerString} Ah Cell`;
    utilizationPct = selectedAhPerString > 0 ? roundTo((reqRaw / (selectedAhPerString * nStr)) * 100, 1) : 0;
    sizingStatus = "PASS";
    sizingStatusMessage = `Selected ${nStr} × ${selectedAhPerString} Ah (${utilizationPct.toFixed(1)}% utilization)`;
  } else {
    // rt_amps_per_plate (IEEE 485 positive-plate method)
    unitLabel = "Pos. Plates";
    const pts = project.batteryData.factorPoints ?? {};
    matrixOut = evalMatrixForCurve(
      matrixPeriods,
      project.randomLoad,
      "rt_amps_per_plate",
      pts,
      1.0,
      isNicd,
      nicdRate,
      project.criteria.minTempC,
      project.criteria.refTempC,
      interpMode,
      tfLeadAcid,
      project.criteria.designMargin,
      project.criteria.agingFactor,
      project.criteria.oemTempDivisorOverride
    );
    // Audit M4: ceil() from unrounded plate requirement (minimum 1 plate when zero-load)
    const posPlatesReqRaw = matrixOut.correctedSizeRaw / nStr;
    posPlatesRequired = roundTo(posPlatesReqRaw, 2);
    const plateCat =
      project.batteryData.plateCatalog && project.batteryData.plateCatalog.length > 0
        ? [...project.batteryData.plateCatalog].sort((a, b) => a - b)
        : Array.from({ length: 40 }, (_, i) => i + 1);
    const ceilPlates = Math.max(1, Math.ceil(posPlatesReqRaw - 1e-9));
    const foundPlates = plateCat.find((p) => p >= ceilPlates);
    if (foundPlates !== undefined) {
      selectedPosPlates = foundPlates;
    } else {
      selectedPosPlates = ceilPlates;
      auditFlags.push({
        id: "CAT_PLATE_OVERFLOW",
        severity: "WARN",
        step: 4,
        code: "CAT-OVR",
        message: `Required ${posPlatesReqRaw.toFixed(2)} positive plates/cell exceeds catalog max (${plateCat[plateCat.length - 1]}). Confirm cell frame or add parallel strings.`,
      });
    }
    const ahPerPlate = project.batteryData.ahPerPosPlate ?? 0;
    if (ahPerPlate <= 0) {
      // Audit C2: NEVER silently substitute 0 Ah or totalRawAh into charger / SC / ventilation!
      auditFlags.push({
        id: "RT_AH_MISSING",
        severity: "FAIL",
        step: 4,
        code: "RT-AH",
        message: "Positive-plate R_T mode requires ahPerPosPlate > 0 to determine rated Ah for charger, DC short-circuit, H2 ventilation, and arc-flash modules.",
      });
    }
    qRequiredAh = ahPerPlate > 0 ? roundTo(posPlatesReqRaw * nStr * ahPerPlate, 2) : 0;
    selectedAhPerString = ahPerPlate > 0 ? roundTo(selectedPosPlates * ahPerPlate, 2) : 0;
    selectedModelName = `${selectedPosPlates} Positive Plates/Cell`;
    utilizationPct = roundTo((posPlatesReqRaw / selectedPosPlates) * 100, 1);
    sizingStatus = ahPerPlate <= 0 ? "FAIL" : "PASS";
    sizingStatusMessage =
      ahPerPlate <= 0
        ? `Selected ${selectedPosPlates} pos. plates/cell — HOLD: Ah/pos. plate missing for downstream sizing`
        : `Selected ${selectedPosPlates} pos. plates/cell (${posPlatesRequired.toFixed(2)} req, ${utilizationPct.toFixed(1)}% util)`;
  }

  // Defect D6 live guard: verify active OEM curve monotonicity
  const activeCurvePoints =
    curveMode === "cell_amps" ? activeModel?.pointsMinToAmps : project.batteryData.factorPoints;
  if (activeCurvePoints) {
    const monoErrors = validateMonotonicDischargeCurve(activeCurvePoints, curveMode);
    if (monoErrors.length > 0) {
      auditFlags.push({
        id: "CURVE_NON_MONOTONIC",
        severity: "FAIL",
        step: 4,
        code: "D6-MONO",
        message: `Non-monotonic OEM discharge curve detected (${monoErrors[0]}). Verify datasheet entries before issue.`,
      });
    }
  }

  if (isNicd && computedPeriods.some((p) => p.durationEffMin > 600) && !project.criteria.oemTempDivisorOverride) {
    auditFlags.push({
      id: "TT_DUR_CLAMP",
      severity: "INFO",
      step: 2,
      code: "TT-600",
      message: "One or more cumulative durations exceed 600 min (10 h); generic Ni-Cd T_t curve clamped to 600 min.",
    });
  }

  if (matrixOut.anyClamped) {
    auditFlags.push({
      id: "CURVE_CLAMPED",
      severity: "WARN",
      step: 4,
      code: "CURVE",
      message: "One or more cumulative durations fell outside the OEM discharge table range and were clamped to the nearest endpoint.",
    });
  }

  const ktTable: KtLookupRow[] = [...matrixOut.ktMap.values()]
    .map(({ factorRaw: _raw, ...rest }) => rest)
    .sort((a, b) => a.durationMin - b.durationMin);

  // --- Stage 8A: Cell Count, Voltage Window & Dropper Diodes (Defect D4 guard) ---
  const vMinBus = vn * (project.criteria.vMinPct / 100);
  const vMaxBus = vn * (project.criteria.vMaxPct / 100);
  const cc = project.chargerAndCable;

  let cableDropV = 0;
  let cableDropPct = cc.cableDropPct;
  let rCable2WayOhm = 0;
  const rhoAtTemp = copperResistivityOhmMm2PerM(cc.cableTempC);
  if (cc.cableAreaMm2 > 0 && cc.cableRunsPerLeg > 0 && cc.cableLength1WayM > 0) {
    rCable2WayOhm = (2 * rhoAtTemp * cc.cableLength1WayM) / (cc.cableAreaMm2 * cc.cableRunsPerLeg);
  }
  if (cc.cableDropMode === "geometry") {
    cableDropV = peakAmps * rCable2WayOhm;
    cableDropPct = (cableDropV / vn) * 100;
  } else {
    // Match workbook Batt110 formula: V_min_bus / (1 - dropPct)
    const frac = Math.min(0.25, Math.max(0, cc.cableDropPct) / 100);
    cableDropV = vMinBus / (1 - frac) - vMinBus;
  }

  if (cc.cableDropMode === "percent" && cc.cableDropPct > 25) {
    auditFlags.push({
      id: "CABLE_DROP_CAP",
      severity: "WARN",
      step: 5,
      code: "CAB-PCT",
      message: `Cable drop (${cc.cableDropPct}%) exceeded 25% cap and was clamped to 25%. Verify feeder conductor size.`,
    });
  }
  const vMinBattReq = cc.cableDropMode === "percent"
    ? vMinBus / (1 - Math.min(0.25, Math.max(0, cc.cableDropPct) / 100))
    : vMinBus + cableDropV;

  const { eodvVpc, floatVpc, boostVpc, ocvVpc } = project.batteryData;
  const nCellsMin = Math.ceil(vMinBattReq / eodvVpc - 1e-9);
  const nCellsMaxFloat = Math.floor(vMaxBus / floatVpc + 1e-9);
  const nCellsMaxBoost = Math.floor(vMaxBus / boostVpc + 1e-9);
  const nSeries = project.batteryData.seriesCellsOverride ?? nCellsMin;

  const vEodBank = nSeries * eodvVpc;
  const vLoadEod = cc.cableDropMode === "percent"
    ? vEodBank * (1 - Math.min(0.25, Math.max(0, cc.cableDropPct) / 100))
    : vEodBank - cableDropV;
  const vFloatBank = nSeries * floatVpc;
  const vBoostBank = nSeries * boostVpc;

  const eodFail = vLoadEod < vMinBus - 1e-4;
  const floatExceedsMax = vFloatBank > vMaxBus + 1e-4;
  const boostExceedsMax = vBoostBank > vMaxBus + 1e-4;
  const needDropperDiodes = floatExceedsMax || boostExceedsMax;
  const maxExceedV = Math.max(0, vBoostBank - vMaxBus, vFloatBank - vMaxBus);
  // Audit m5: conservative 0.70 V/diode silicon forward drop at light float current
  const dropperDiodesEst = needDropperDiodes ? Math.ceil(maxExceedV / 0.70 - 1e-9) : 0;

  let cellStatus: ComplianceStatus = "PASS";
  let cellStatusMsg = "All voltages within DC bus window";
  if (eodFail) {
    cellStatus = "FAIL";
    cellStatusMsg = `EOD bus voltage (${vLoadEod.toFixed(2)} V) < V_min (${vMinBus.toFixed(2)} V) — increase N_series or reduce cable drop`;
    auditFlags.push({ id: "CELL_EOD_FAIL", severity: "FAIL", step: 5, code: "D4-EOD", message: cellStatusMsg });
  } else if (floatExceedsMax) {
    cellStatus = "WARN";
    cellStatusMsg = `Float (${vFloatBank.toFixed(2)} V) & Boost (${vBoostBank.toFixed(2)} V) exceed V_max (${vMaxBus.toFixed(2)} V) — automatic silicon dropper diodes (~${dropperDiodesEst} stages @ 0.70 V) with AC-fail bypass contactor required`;
    auditFlags.push({ id: "CELL_FLOAT_DROP", severity: "WARN", step: 5, code: "D4-FLT", message: cellStatusMsg });
  } else if (boostExceedsMax) {
    cellStatus = "WARN";
    cellStatusMsg = `Boost (${vBoostBank.toFixed(2)} V) exceeds V_max (${vMaxBus.toFixed(2)} V) by ${(vBoostBank - vMaxBus).toFixed(2)} V — automatic dropper diodes (~${dropperDiodesEst} stages @ 0.70 V) required on boost`;
    auditFlags.push({ id: "CELL_BOOST_DROP", severity: "WARN", step: 5, code: "D4-BST", message: cellStatusMsg });
  }

  const nSpare = Math.max(0, Math.round(project.batteryData.spareCellsPerBank));
  const nOrderPerBank = nSeries + nSpare;
  const nOrderTotal = nOrderPerBank * nStr * nBanks;

  const cellWindow: CellWindowResult = {
    vMinBus: roundTo(vMinBus, 2),
    vMaxBus: roundTo(vMaxBus, 2),
    cableDropPct: roundTo(cableDropPct, 2),
    cableDropV: roundTo(cableDropV, 2),
    cableDropSource: cc.cableDropMode,
    vMinBattReq: roundTo(vMinBattReq, 2),
    nCellsMin,
    nCellsMaxFloat,
    nCellsMaxBoost,
    nSeries,
    nSparePerBank: nSpare,
    nOrderPerBank,
    nBanks,
    nOrderTotal,
    vEodBank: roundTo(vEodBank, 2),
    vLoadEod: roundTo(vLoadEod, 2),
    vFloatBank: roundTo(vFloatBank, 2),
    vBoostBank: roundTo(vBoostBank, 2),
    eodFail,
    floatExceedsMax,
    boostExceedsMax,
    needDropperDiodes,
    dropperVReq: roundTo(maxExceedV, 2),
    dropperDiodesEst,
    status: cellStatus,
    statusMessage: cellStatusMsg,
  };

  // --- Stage 8B: Dual-Mode Battery Charger Sizing ---
  const cBankAh = selectedAhPerString * nStr;
  const mChg = 1 + cc.chargerMarginPct / 100;
  const rechargeHoursEff = cc.rechargeHours > 0 ? cc.rechargeHours : 8.0;
  if (cc.rechargeHours <= 0) {
    auditFlags.push({
      id: "CHG_RECHARGE_INVALID",
      severity: "FAIL",
      step: 5,
      code: "CHG-T",
      message: `Recharge time (${cc.rechargeHours} h) must be > 0; defaulted to 8.0 h for calculation safety.`,
    });
  }
  if (!isNicd && cc.chargerMode === "oem_02c5") {
    auditFlags.push({
      id: "CHG_OEM_LA",
      severity: "WARN",
      step: 5,
      code: "CHG-C5",
      message: "OEM 0.20 × C5 charger rule is a Ni-Cd convention; Lead-Acid banks are typically rated at C10 and sized per IEEE 946 (Keff = 1.10).",
    });
  }
  if (cc.kEff < 1.0) {
    auditFlags.push({
      id: "CHG_KEFF_LOW",
      severity: "WARN",
      step: 5,
      code: "CHG-K",
      message: `Charger recharge efficiency factor K_eff (${cc.kEff}) < 1.00 is non-conservative (IEEE 946: ~1.10 LA / 1.20 Ni-Cd).`,
    });
  }

  const oemIBatt = 0.2 * cBankAh;
  const oemITotal = continuousAmps + oemIBatt;
  const oemIDes = oemITotal * mChg;
  const oemFrame = STD_CHARGER_A.find((c) => c >= oemIDes) ?? Math.ceil(oemIDes / 50) * 50;

  const ahBasis = cc.chargerBasis === "full_capacity" ? cBankAh : totalRawAh;
  const ieeeIBatt = (cc.kEff * ahBasis) / rechargeHoursEff;
  const ieeeITotal = continuousAmps + ieeeIBatt;
  const ieeeIDes = ieeeITotal * mChg;
  const ieeeFrame = STD_CHARGER_A.find((c) => c >= ieeeIDes) ?? Math.ceil(ieeeIDes / 50) * 50;

  let govMethod: string;
  let govReq: number;
  let govDes: number;
  let govFrame: number;
  if (cc.chargerMode === "oem_02c5") {
    govMethod = isNicd ? "OEM 0.2 × C5" : "OEM 0.2 × C10";
    govReq = oemITotal;
    govDes = oemIDes;
    govFrame = oemFrame;
  } else if (cc.chargerMode === "ieee946") {
    govMethod = `IEEE 946 (Keff=${cc.kEff.toFixed(2)}, ${rechargeHoursEff} h)`;
    govReq = ieeeITotal;
    govDes = ieeeIDes;
    govFrame = ieeeFrame;
  } else {
    if (oemIDes >= ieeeIDes) {
      govMethod = isNicd ? "Governing: OEM 0.2 × C5" : "Governing: OEM 0.2 × C10";
      govReq = oemITotal;
      govDes = oemIDes;
      govFrame = oemFrame;
    } else {
      govMethod = `Governing: IEEE 946 (${rechargeHoursEff} h)`;
      govReq = ieeeITotal;
      govDes = ieeeIDes;
      govFrame = ieeeFrame;
    }
  }

  const charger: ChargerResult = {
    iContA: continuousAmps,
    cBankAh: roundTo(cBankAh, 2),
    ahDischarged: totalRawAh,
    mode: cc.chargerMode,
    oem02C5: {
      iBattA: roundTo(oemIBatt, 2),
      iTotalA: roundTo(oemITotal, 2),
      iDesignA: roundTo(oemIDes, 2),
      selectedFrameA: oemFrame,
    },
    ieee946: {
      kEff: cc.kEff,
      rechargeHours: cc.rechargeHours,
      basis: cc.chargerBasis,
      ahBasis: roundTo(ahBasis, 2),
      iBattA: roundTo(ieeeIBatt, 2),
      iTotalA: roundTo(ieeeITotal, 2),
      iDesignA: roundTo(ieeeIDes, 2),
      selectedFrameA: ieeeFrame,
    },
    governingMethod: govMethod,
    governingReqA: roundTo(govReq, 2),
    governingDesignA: roundTo(govDes, 2),
    selectedFrameA: govFrame,
    redundancy: cc.chargerRedundancy,
    rippleLimitPct: "≤ 1–2% rms (battery disconnected)",
  };

  // --- Stage 8C & 8E Shared Fault-Current Helper (Audit C1, C2, M3) ---
  const scCfg = project.optionalModules.dcShortCircuit;
  const vOcBank = nSeries * ocvVpc;
  const rCellMohm = activeModel?.rIntMohm ?? 0;
  const rCableSc =
    cc.cableAreaMm2 > 0 && cc.cableRunsPerLeg > 0 && cc.cableLength1WayM > 0
      ? (scCfg.conductorResistivityOhmM * (2 * cc.cableLength1WayM)) / (cc.cableAreaMm2 * 1e-6 * cc.cableRunsPerLeg)
      : 0;
  const iChgSc = (scCfg.chargerLimitPct / 100) * charger.selectedFrameA;
  const lCableH = scCfg.cableInductanceUh * 1e-6;
  const tBattS = scCfg.batteryTimeConstantMs * 1e-3;
  const refEodvSc = isNicd ? 1.0 : 1.75;

  const estimateFaultCurrent = (): {
    method: DcShortCircuitResult["method"];
    iBattSc: number;
    rBattOhm: number;
    lBattH: number;
    t1S: number;
    iBfTot: number;
    usedRefKt: boolean;
    missingAhHold: boolean;
  } => {
    if (rCellMohm > 0) {
      const rBattOhm = (nSeries * rCellMohm * 1e-3) / nStr;
      const lBattH = tBattS * rBattOhm;
      const rTot = Math.max(1e-6, rBattOhm + rCableSc);
      const t1S = (lBattH + lCableH) / rTot;
      const iBattSc = vOcBank / rTot;
      return {
        method: "analytical_ieee946",
        iBattSc,
        rBattOhm,
        lBattH,
        t1S,
        iBfTot: iBattSc + iChgSc,
        usedRefKt: false,
        missingAhHold: false,
      };
    }

    const interp1m = interpolateI1Min(activeModel?.pointsMinToAmps);
    let i1Min = 0;
    let usedRefKt = false;
    if (interp1m) {
      i1Min = interp1m.value;
    } else if (selectedAhPerString > 0) {
      // Chemistry-specific IEEE 946 screening K_T(1 min) — never hardcoded 0.67!
      const kt1Ref = SCREENING_KT_1MIN_REF[project.criteria.chemistry];
      i1Min = selectedAhPerString / kt1Ref;
      usedRefKt = true;
    } else {
      return {
        method: "screening_10x_i1min",
        iBattSc: 0,
        rBattOhm: 0,
        lBattH: 0,
        t1S: 0,
        iBfTot: iChgSc,
        usedRefKt: false,
        missingAhHold: true,
      };
    }
    const iBattSc = 10 * i1Min * nStr;
    const rBattOhm = vOcBank / Math.max(1, iBattSc);
    const lBattH = tBattS * rBattOhm;
    const t1S = (lBattH + lCableH) / Math.max(1e-6, rBattOhm + rCableSc);
    return {
      method: "screening_10x_i1min",
      iBattSc,
      rBattOhm,
      lBattH,
      t1S,
      iBfTot: iBattSc + iChgSc,
      usedRefKt,
      missingAhHold: false,
    };
  };

  let dcShortCircuit: DcShortCircuitResult | null = null;
  if (scCfg.enabled) {
    const fc = estimateFaultCurrent();
    const catSc = activeModel?.catalogScAmps ? activeModel.catalogScAmps * nStr : undefined;
    let scStatus: ComplianceStatus = fc.missingAhHold ? "FAIL" : fc.method === "screening_10x_i1min" ? "WARN" : "PASS";
    let scMsg = fc.missingAhHold
      ? "HOLD — enter Ah/positive plate or OEM R_cell (mΩ) to compute DC short-circuit current."
      : fc.method === "screening_10x_i1min"
        ? fc.usedRefKt
          ? `Used chemistry-specific IEEE 946 10 × I_1min screening (K_T,1m = ${SCREENING_KT_1MIN_REF[project.criteria.chemistry].toFixed(2)}) — confirm OEM R_cell (mΩ) for final interrupting check.`
          : "Used IEEE 946 10 × I_1min screening from OEM curve — confirm OEM R_cell (mΩ) for final breaker interrupting check."
        : "Verify DC main MCCB/fuse interrupting rating >= I_bf_total (DC rated at V_boost!).";

    if (!fc.missingAhHold && fc.method === "screening_10x_i1min" && !fc.usedRefKt && project.batteryData.eodvVpc > refEodvSc + 0.005) {
      auditFlags.push({
        id: "SC_EODV_REF",
        severity: "WARN",
        step: 6,
        code: "SC-EODV",
        message: `10 × I_1min screening uses curve at ${project.batteryData.eodvVpc.toFixed(2)} Vpc (> IEEE 946 ref ${refEodvSc.toFixed(2)} Vpc). Higher EODV understates I_1min — confirm OEM R_cell (mΩ).`,
      });
    }
    if (catSc && !fc.missingAhHold && Math.abs(fc.iBattSc - catSc) / catSc > 0.25) {
      scStatus = worstStatus(scStatus, "WARN");
      auditFlags.push({
        id: "SC_CAT_DIFF",
        severity: "WARN",
        step: 6,
        code: "SC-CAT",
        message: `Calculated battery fault current (${fc.iBattSc.toFixed(0)} A) differs by >25% from catalog SC rating (${catSc.toFixed(0)} A). Verify OEM R_cell (mΩ) basis.`,
      });
    }
    if (cc.chargerRedundancy !== "1x100") {
      auditFlags.push({
        id: "SC_CHG_PARALLEL",
        severity: "INFO",
        step: 6,
        code: "SC-CHG",
        message: `Charger fault contribution I_c counts 1 active frame (${fc.iBfTot - fc.iBattSc >= 0 ? iChgSc.toFixed(0) : 0} A). If multiple chargers float in parallel on a common DC bus, add each parallel charger's current-limit contribution.`,
      });
    }

    dcShortCircuit = {
      method: fc.method,
      vOcBankV: roundTo(vOcBank, 2),
      rCellMohm: roundTo(rCellMohm, 3),
      rBattOhm: roundTo(fc.rBattOhm, 5),
      rCableOhm: roundTo(rCableSc, 5),
      lBattUh: roundTo(fc.lBattH * 1e6, 2),
      lCableUh: roundTo(scCfg.cableInductanceUh, 2),
      tBattMs: roundTo(scCfg.batteryTimeConstantMs, 2),
      t1Ms: roundTo(fc.t1S * 1e3, 2),
      tPeakMs: roundTo(5 * fc.t1S * 1e3, 2),
      iBattScA: roundTo(fc.iBattSc, 1),
      iChargerScA: roundTo(iChgSc, 1),
      iBfTotalA: roundTo(fc.iBfTot, 1),
      catalogScAmps: catSc,
      status: scStatus,
      statusMessage: scMsg,
    };
  }

  // --- Stage 8D: Optional H2 Ventilation (IEC 62485-2 & IEEE 1635) ---
  let ventilation: VentilationResult | null = null;
  const vCfg = project.optionalModules.h2Ventilation;
  if (vCfg.enabled) {
    const nTotalCells = nSeries * nStr * nBanksInRoom;
    const iGasFlt = vCfg.iGasFloatMaAh !== undefined && vCfg.iGasFloatMaAh > 0 ? vCfg.iGasFloatMaAh : chem.iGasFloatMaAh;
    const iGasBst = vCfg.iGasBoostMaAh !== undefined && vCfg.iGasBoostMaAh > 0 ? vCfg.iGasBoostMaAh : chem.iGasBoostMaAh;
    // Audit C2: never silently replace missing rated Ah with totalRawAh!
    const cRt = selectedAhPerString > 0 ? selectedAhPerString : 0;
    const h2LimitPct = vCfg.h2LimitPct > 0 ? vCfg.h2LimitPct : 1.0;

    if (cRt === 0) {
      auditFlags.push({
        id: "VENT_HOLD_AH",
        severity: "FAIL",
        step: 6,
        code: "H2-HOLD",
        message: "H2 ventilation airflow is HELD at 0 m³/h because rated Ah/string is unknown (enter ahPerPosPlate > 0).",
      });
    }
    if (h2LimitPct > 1.0) {
      auditFlags.push({
        id: "VENT_H2_LIMIT",
        severity: "WARN",
        step: 6,
        code: "H2-LEL",
        message: `Configured IEEE 1635 H2 limit (${h2LimitPct.toFixed(2)}%) exceeds 1.0% (25% of LEL). Confirm NFPA/AHJ approval.`,
      });
    }
    if (isNicd) {
      auditFlags.push({
        id: "VENT_NICD_COMM",
        severity: "INFO",
        step: 6,
        code: "H2-COMM",
        message: "Ni-Cd commissioning/refresh charge can reach 100 mA/Ah (20× boost gassing). Provide temporary forced exhaust or room purge interlock during commissioning.",
      });
    }
    if (project.criteria.arrangement === "2x100_separate_rooms") {
      auditFlags.push({
        id: "VENT_PER_ROOM",
        severity: "INFO",
        step: 6,
        code: "H2-ROOM",
        message: "2×100% separate rooms selected — reported H2 exhaust airflow and net louver free area apply PER battery room (2 independent systems). Louver area is required at each inlet and outlet.",
      });
    }

    const qIecFlt = 0.05 * nTotalCells * iGasFlt * cRt * 1e-3;
    const qIecBst = 0.05 * nTotalCells * iGasBst * cRt * 1e-3;
    const louver = 28 * qIecBst;

    const iGassingA = iGasBst * cRt * 1e-3;
    const h2Cfm = 0.000269 * nTotalCells * iGassingA;
    const h2M3h = h2Cfm * 1.69901;
    const qIeeeCfm = h2Cfm / (h2LimitPct / 100);
    const qIeeeM3h = qIeeeCfm * 1.69901;

    const qGov = Math.max(qIecBst, qIeeeM3h);
    const govStd =
      qIecBst >= qIeeeM3h ? "IEC 62485-2 (Boost, 0.8% H2)" : `IEEE 1635 (${h2LimitPct.toFixed(1)}% H2)`;
    const ach = vCfg.roomVolumeM3 > 0 ? roundTo(qGov / vCfg.roomVolumeM3, 2) : null;

    ventilation = {
      nBanksInRoom,
      nTotalCells,
      iGasFloatMaAh: iGasFlt,
      iGasBoostMaAh: iGasBst,
      qIecFloatM3h: roundTo(qIecFlt, 2),
      qIecBoostM3h: roundTo(qIecBst, 2),
      iecLouverFreeAreaCm2: roundTo(louver, 1),
      ieeeH2RateCfm: roundTo(h2Cfm, 5),
      ieeeH2RateM3h: roundTo(h2M3h, 4),
      qIeeeCfm: roundTo(qIeeeCfm, 2),
      qIeeeM3h: roundTo(qIeeeM3h, 2),
      h2LimitPct,
      qGoverningM3h: roundTo(qGov, 2),
      governingStd: govStd,
      roomVolumeM3: vCfg.roomVolumeM3,
      requiredAch: ach,
    };
  }

  // --- Stage 8E: Optional NFPA 70E Annex D.5 DC Arc-Flash Screening ---
  let arcFlash: ArcFlashResult | null = null;
  const afCfg = project.optionalModules.dcArcFlash;
  if (afCfg.enabled) {
    const fcRef = dcShortCircuit ? null : estimateFaultCurrent();
    const iBfRef = dcShortCircuit ? dcShortCircuit.iBfTotalA : fcRef!.iBfTot;
    const missingAhHold = dcShortCircuit ? dcShortCircuit.status === "FAIL" : Boolean(fcRef?.missingAhHold);
    const workingDistEff = afCfg.workingDistanceCm > 0 ? afCfg.workingDistanceCm : 45.7;
    const clearingTimeEff = afCfg.clearingTimeS > 0 ? afCfg.clearingTimeS : 0.1;

    if (vOcBank > 1000) {
      auditFlags.push({
        id: "ARC_FLASH_V_LIMIT",
        severity: "FAIL",
        step: 6,
        code: "NFPA-V",
        message: `Bank V_oc (${vOcBank.toFixed(1)} V DC) exceeds the 1000 V DC applicability limit of NFPA 70E Annex D.5 maximum-power formula.`,
      });
    }

    const iArc = 0.5 * iBfRef;
    const ieOpen = (0.01 * vOcBank * iArc * clearingTimeEff) / (workingDistEff ** 2);
    const ieBox = 3 * ieOpen;
    const afbOpen = iArc > 0 ? Math.sqrt((0.01 * vOcBank * iArc * clearingTimeEff) / 1.2) : 0;
    const afbBox = iArc > 0 ? Math.sqrt((0.03 * vOcBank * iArc * clearingTimeEff) / 1.2) : 0;

    let afStatus: ComplianceStatus = missingAhHold || vOcBank > 1000 ? "FAIL" : "PASS";
    let ppeNote = missingAhHold
      ? "HOLD — enter Ah/positive plate or OEM R_cell (mΩ) before relying on arc-flash screening"
      : "≤ 1.2 cal/cm² (below arc-flash threshold; standard insulated PPE still required)";
    if (!missingAhHold && ieBox > 8.0) {
      afStatus = worstStatus(afStatus, "WARN");
      ppeNote = "> 8.0 cal/cm² — HIGH ENERGY; verify fast-acting DC fuse TCC & V_boost charging case in ETAP/SKM";
      auditFlags.push({
        id: "ARC_FLASH_HIGH",
        severity: "WARN",
        step: 6,
        code: "NFPA-70E",
        message: `DC Arc Flash IE_box = ${ieBox.toFixed(2)} cal/cm² exceeds 8 cal/cm² (screened at V_oc; V_boost case can be ~8–20% higher). Verify DC fuse/MCCB TCC in ETAP/SKM.`,
      });
    } else if (!missingAhHold && ieBox > 1.2) {
      afStatus = worstStatus(afStatus, "WARN");
      ppeNote = "1.2–8.0 cal/cm² — Arc-rated PPE required; confirm clearing time & V_boost charging case in ETAP/SKM";
      auditFlags.push({
        id: "ARC_FLASH_MOD",
        severity: "WARN",
        step: 6,
        code: "NFPA-70E",
        message: `DC Arc Flash IE_box = ${ieBox.toFixed(2)} cal/cm² (1.2–8.0 cal/cm² range; screened at V_oc). Arc-rated PPE required; confirm final TCC in ETAP/SKM.`,
      });
    }

    arcFlash = {
      vOcBankV: roundTo(vOcBank, 2),
      iBfTotalA: roundTo(iBfRef, 1),
      iArcA: roundTo(iArc, 1),
      clearingTimeS: clearingTimeEff,
      workingDistanceCm: workingDistEff,
      ieOpenCalCm2: roundTo(ieOpen, 3),
      ieBoxCalCm2: roundTo(ieBox, 3),
      afbOpenCm: roundTo(afbOpen, 1),
      afbBoxCm: roundTo(afbBox, 1),
      ppeCategoryNote: ppeNote,
      status: afStatus,
    };
  }

  const overallStatus = worstStatus(
    sizingStatus,
    cellStatus,
    dcShortCircuit?.status ?? "PASS",
    arcFlash?.status ?? "PASS",
    auditFlags.some((f) => f.severity === "FAIL") ? "FAIL" : "PASS"
  );

  return {
    standard: project.criteria.standard,
    standardLabel: isNicd ? "IEEE Std 1115-2014" : "IEEE Std 485-2020",
    chemistryLabel: chem.label,
    family: chem.family,
    curveMode,
    unitLabel,
    bayGroups: computedBays,
    sectionTotals,
    periods: computedPeriods,
    totalDurationMin,
    totalRawAh,
    peakAmps,
    continuousAmps,
    ktTable,
    sections: matrixOut.sections,
    controllingSection: matrixOut.controllingSection,
    maxSectionSubtotal: matrixOut.maxSectionSubtotal,
    randomLoadCalc: matrixOut.randomLoadCalc,
    uncorrectedSize: matrixOut.uncorrectedSize,
    tempFactorIeee485: tfLeadAcid,
    designMargin: project.criteria.designMargin,
    agingFactor: project.criteria.agingFactor,
    correctedRequiredSize: matrixOut.correctedSize,
    qRequiredAh,
    selectedModelName,
    selectedAhPerString,
    selectedAhTotal: roundTo(selectedAhPerString * nStr, 2),
    selectedPosPlates,
    posPlatesRequired,
    utilizationPct,
    sizingStatus,
    sizingStatusMessage,
    oemEvaluations,
    cellWindow,
    charger,
    dcShortCircuit,
    ventilation,
    arcFlash,
    auditFlags,
    overallStatus,
    ups: calculateUps(project.optionalModules.ups),
    generatedAt: new Date().toISOString(),
  };
}
