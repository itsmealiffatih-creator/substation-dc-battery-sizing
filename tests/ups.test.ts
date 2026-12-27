import katex from "katex";
import { describe, expect, it } from "vitest";
import { calculateBatteryProject } from "@/lib/engine/calculate";
import { buildActiveLatexFormulas } from "@/lib/engine/formulas";
import { createGis150SampleProject } from "@/lib/engine/presets";
import { BatteryProjectSchema } from "@/lib/engine/schema";
import { calculateUps, upsDefaults, UpsSchema } from "@/lib/engine/ups";
import { buildBatteryWorkbook } from "@/lib/export/excelExport";

const example = {
  enabled: true,
  loadKw: 18,
  growthPct: 20,
  powerFactor: 0.8,
  efficiency: 0.9,
  minDcV: 96,
  runtimeMin: 45,
};

describe("IEEE 1184 AC UPS & Inverter Sizing Module", () => {
  it("sizes the inverter on both real and apparent power and converts constant DC power at EOD", () => {
    const result = calculateUps(example)!;
    expect(result.designKw).toBeCloseTo(21.6, 6);
    expect(result.inverterKva).toBeCloseTo(27.0, 6);
    expect(result.dcKw).toBeCloseTo(24.0, 6);
    expect(result.eodAmps).toBeCloseTo(250.0, 6);
    expect(result.dcKwh).toBeCloseTo(18.0, 6);
  });

  it("handles extreme boundary inputs cleanly (0% growth, unity PF/eff, long autonomy, tiny/large load)", () => {
    const tiny = calculateUps({
      enabled: true,
      loadKw: 0.1,
      growthPct: 0,
      powerFactor: 1.0,
      efficiency: 1.0,
      minDcV: 48,
      runtimeMin: 1,
    })!;
    expect(tiny.designKw).toBeCloseTo(0.1, 6);
    expect(tiny.inverterKva).toBeCloseTo(0.1, 6);
    expect(tiny.dcKw).toBeCloseTo(0.1, 6);
    expect(tiny.eodAmps).toBeCloseTo(100 / 48, 4);
    expect(tiny.dcKwh).toBeCloseTo(0.1 / 60, 6);

    const large = calculateUps({
      enabled: true,
      loadKw: 500,
      growthPct: 25,
      powerFactor: 0.85,
      efficiency: 0.96,
      minDcV: 400,
      runtimeMin: 180,
    })!;
    expect(Object.values(large).every((v) => Number.isFinite(v) && v > 0)).toBe(true);
    expect(large.designKw).toBeCloseTo(625, 4);
    expect(large.inverterKva).toBeCloseTo(625 / 0.85, 4);
    expect(large.dcKw).toBeCloseTo(625 / 0.96, 4);
    expect(large.eodAmps).toBeCloseTo((1000 * 625) / (0.96 * 400), 4);
    expect(large.dcKwh).toBeCloseTo((625 / 0.96) * 3, 4);
  });

  it("preserves v1 projects and omits a disabled UPS study", async () => {
    const p = createGis150SampleProject();
    expect(BatteryProjectSchema.parse(p).optionalModules.ups).toBeUndefined();
    p.optionalModules.ups = upsDefaults;
    const r = calculateBatteryProject(p);
    expect(r.ups).toBeNull();
    expect((await buildBatteryWorkbook(p, r)).getWorksheet("09_UPS_Inverter")).toBeUndefined();
  });

  it("rejects invalid, negative, zero, NaN, and Infinity UPS inputs", () => {
    for (const patch of [
      { powerFactor: 0 },
      { powerFactor: 1.1 },
      { powerFactor: Number.NaN },
      { powerFactor: Number.POSITIVE_INFINITY },
      { efficiency: -0.2 },
      { efficiency: 0 },
      { efficiency: 1.01 },
      { runtimeMin: 0 },
      { runtimeMin: -5 },
      { runtimeMin: Number.POSITIVE_INFINITY },
      { loadKw: 0 },
      { loadKw: -10 },
      { loadKw: Number.POSITIVE_INFINITY },
      { loadKw: Number.NaN },
      { minDcV: 0 },
      { minDcV: -110 },
      { minDcV: Number.POSITIVE_INFINITY },
      { growthPct: -1 },
      { growthPct: 1001 },
      { growthPct: Number.POSITIVE_INFINITY },
    ]) {
      expect(UpsSchema.safeParse({ ...example, ...patch }).success).toBe(false);
    }
  });

  it("renders valid strict KaTeX across all active equations and variable legends including UPS", () => {
    const p = createGis150SampleProject();
    p.optionalModules.ups = example;
    const groups = buildActiveLatexFormulas(p);
    expect(groups.length).toBe(9);
    const upsGroup = groups[groups.length - 1];
    expect(upsGroup.title).toContain("1184");
    expect(upsGroup.variables.some((v) => v.symbol === String.raw`\eta`)).toBe(true);

    for (const grp of groups) {
      for (const eq of grp.equations) {
        expect(() => katex.renderToString(eq, { displayMode: true, throwOnError: true, strict: false })).not.toThrow();
      }
      for (const v of grp.variables) {
        expect(() =>
          katex.renderToString(v.symbol, { displayMode: false, throwOnError: true, strict: false })
        ).not.toThrow();
      }
    }
  });

  it("exports editable inputs, cached values, and live formulas for all five UPS results and Cover KPI link", async () => {
    const p = createGis150SampleProject();
    p.optionalModules.ups = example;
    const res = calculateBatteryProject(p);
    const wb = await buildBatteryWorkbook(p, res);
    const sheet = wb.getWorksheet("09_UPS_Inverter")!;
    expect(sheet.getCell("B4").value).toBe(18);
    expect([11, 12, 13, 14, 15].map((n) => sheet.getCell(n, 2).formula)).toEqual([
      "B4*(1+B9/100)",
      "B11/B5",
      "B11/B6",
      "1000*B13/B7",
      "B13*B8/60",
    ]);
    // Cached results match engine calculation
    expect((sheet.getCell("B12").value as { result?: number }).result).toBeCloseTo(27.0, 4);
    expect((sheet.getCell("B14").value as { result?: number }).result).toBeCloseTo(250.0, 4);

    // Cover sheet includes live formula link to 09_UPS_Inverter!B12 without shifting B9
    const cover = wb.getWorksheet("01_Cover_&_Basis")!;
    expect((cover.getCell("B9").value as { formula?: string }).formula).toContain("'06_IEEE_Worksheet'!");
    let foundUpsLink = false;
    cover.eachRow((row) => {
      const val = row.getCell(2).value as { formula?: string } | null;
      if (val && typeof val === "object" && val.formula?.includes("'09_UPS_Inverter'!B12")) {
        foundUpsLink = true;
      }
    });
    expect(foundUpsLink).toBe(true);
  });
});
