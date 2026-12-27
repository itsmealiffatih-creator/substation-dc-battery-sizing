import { describe, expect, it } from "vitest";
import { calculateBatteryProject, lookupFactorDetailed } from "@/lib/engine/calculate";
import { getOemSeriesById, OEM_SERIES_CATALOG } from "@/lib/engine/oemCatalog";
import { createGis150SampleProject } from "@/lib/engine/presets";
import { CHEM_DB } from "@/lib/engine/tables";

// Pin each published equal-current interval by identity and value. Every other interval must strictly decrease.
const recordedPlateaus = new Set([
  "saft_uptimax_l|1.00|UP1 L 95|1-5|87.4",
  "saft_uptimax_l|1.00|UP1 L 140|1-5|129",
  "saft_uptimax_l|1.00|UP1 L 185|1-5|170",
  "saft_uptimax_l|1.00|UP1 L 235|1-5|216",
  "saft_uptimax_l|1.00|UP1 L 325|1-5|299",
  "saft_uptimax_l|1.00|UP1 L 375|1-5|345",
  "saft_uptimax_l|1.00|UP1 L 420|1-5|386",
  "saft_uptimax_l|1.00|UP1 L 470|1-5|432",
  "saft_uptimax_l|1.00|UP1 L 515|1-5|474",
  "saft_uptimax_l|1.00|UP1 L 560|1-5|515",
  "saft_uptimax_l|1.00|UP1 L 610|1-5|561",
  "saft_uptimax_l|1.00|UP1 L 650|1-5|598",
  "saft_uptimax_l|1.00|UP1 L 700|1-5|644",
  "saft_uptimax_l|1.00|UP1 L 750|1-5|690",
  "saft_uptimax_l|1.00|UP1 L 800|1-5|736",
  "saft_uptimax_l|1.00|UP1 L 1120|1-5|1030",
  "saft_uptimax_l|1.00|UP1 L 1220|1-5|1122",
  "fiamm_fhc_agm|1.85|12FHC95|480-600|8.72",
  "fiamm_fhc_agm|1.80|12FHC95|480-600|9.6",
  "fiamm_fhc_agm|1.80|12FHC145|480-600|14.5",
  "fiamm_fhc_agm|1.80|12FHC175|480-600|17.5",
  "fiamm_fhc_agm|1.75|12FHC145|480-600|14.7",
  "fiamm_fhc_agm|1.75|12FHC175|480-600|17.7",
]);

// Pin the 8 verbatim OEM PDF 10h (600 min) table-rounding quirks where a lower EODV
// table prints 0.1–2 A below the adjacent higher EODV table; all other >5,000 cross-EODV pairs must satisfy lo >= hi.
const recordedCrossEodvRounding = new Set([
  "saft_slm_ultima|SLM 40|600|1.00:4<1.05:4.1",
  "fiamm_lm_opzs|LM 1750|600|1.70:187<1.75:188",
  "fiamm_lm_opzs|LM 1875|600|1.70:201<1.75:202",
  "fiamm_lm_opzs|LM 2000|600|1.70:214<1.75:215",
  "fiamm_lm_opzs|LM 2250|600|1.70:241<1.75:242",
  "fiamm_lm_opzs|LM 2500|600|1.70:268<1.75:269",
  "fiamm_lm_opzs|LM 3000|600|1.70:321<1.75:323",
  "fiamm_lm_opzs|LM 3500|600|1.70:375<1.75:376",
]);

function assertAllNumbersFinite(value: unknown, path = "root"): void {
  if (typeof value === "number") {
    expect(Number.isFinite(value), `Non-finite number ${value} at ${path}`).toBe(true);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, idx) => assertAllNumbersFinite(v, `${path}[${idx}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      assertAllNumbersFinite(v, `${path}.${k}`);
    }
  }
}

describe("OEM Discharge Catalog Exhaustive Integrity Audit", () => {
  it("verifies unique IDs, metadata completeness, standard-chemistry alignment & physical voltage ordering", () => {
    const seenIds = new Set<string>();
    for (const series of OEM_SERIES_CATALOG) {
      expect(seenIds.has(series.id), `Duplicate series id: ${series.id}`).toBe(false);
      seenIds.add(series.id);
      expect(getOemSeriesById(series.id)).toBe(series);

      expect(series.series.trim().length).toBeGreaterThan(3);
      expect(series.plateClass.trim().length).toBeGreaterThan(3);
      expect(series.sourceDoc.trim().length).toBeGreaterThan(10);
      expect(series.refTempC).toBeGreaterThanOrEqual(20);
      expect(series.refTempC).toBeLessThanOrEqual(25);

      const chem = CHEM_DB[series.chemistry];
      expect(chem, `Unknown chemistry ${series.chemistry} in ${series.id}`).toBeDefined();
      expect(series.standard).toBe(chem.standardId);

      // Physical voltage window coherence: EODV < OCV < Float <= Boost
      expect(series.ocvVpc).toBeGreaterThan(0);
      expect(series.floatVpc).toBeGreaterThan(series.ocvVpc);
      expect(series.boostVpc).toBeGreaterThanOrEqual(series.floatVpc);

      if (series.standard === "ieee1115") {
        expect(series.ratedBasis).toBe("C5");
        expect(series.floatVpc).toBeGreaterThanOrEqual(1.35);
        expect(series.boostVpc).toBeLessThanOrEqual(1.75);
      } else {
        expect(["C10", "C8", "C20"]).toContain(series.ratedBasis);
        expect(series.floatVpc).toBeGreaterThanOrEqual(2.15);
        expect(series.boostVpc).toBeLessThanOrEqual(2.50);
      }

      const eodvs = Object.keys(series.eodvTables);
      expect(eodvs.length).toBeGreaterThanOrEqual(1);
      for (const eodvStr of eodvs) {
        const eodv = Number(eodvStr);
        expect(Number.isFinite(eodv) && eodv > 0).toBe(true);
        expect(eodv).toBeLessThan(series.ocvVpc);
      }
    }
  });

  it("covers all 19 series / 1,293 curves / 17,702 points: strict monotonicity, unique keys & positive finite values", () => {
    const observed = new Set<string>();
    let curves = 0;
    let points = 0;

    for (const series of OEM_SERIES_CATALOG) {
      for (const [voltage, models] of Object.entries(series.eodvTables)) {
        expect(Number(voltage)).toBeGreaterThan(0);
        expect(models.length).toBeGreaterThan(0);

        const seenModels = new Set<string>();
        for (const model of models) {
          expect(seenModels.has(model.model), `Duplicate model ${model.model} in ${series.id}@${voltage}`).toBe(false);
          seenModels.add(model.model);
          curves++;

          expect(Number.isFinite(model.ratedAh) && model.ratedAh > 0).toBe(true);
          expect(Number.isFinite(model.rIntMohm) && model.rIntMohm >= 0).toBe(true);
          if (model.catalogScAmps !== undefined) {
            expect(Number.isFinite(model.catalogScAmps) && model.catalogScAmps > 0).toBe(true);
          }

          // Check no duplicate numeric duration keys (e.g. "1" and "1.0")
          const rawKeys = Object.keys(model.pointsMinToAmps);
          const numericKeys = rawKeys.map(Number);
          expect(new Set(numericKeys).size, `Duplicate numeric key in ${series.id}/${model.model}`).toBe(rawKeys.length);

          const pairs = Object.entries(model.pointsMinToAmps)
            .map(([t, a]) => [Number(t), a] as [number, number])
            .sort((a, b) => a[0] - b[0]);
          points += pairs.length;
          expect(pairs.length).toBeGreaterThan(1);

          for (const [i, [time, current]] of pairs.entries()) {
            expect([time, current, model.ratedAh].every((n) => Number.isFinite(n) && n > 0)).toBe(true);
            if (!i) continue;
            const [previousTime, previousCurrent] = pairs[i - 1];
            expect(time).toBeGreaterThan(previousTime);
            expect(current).toBeLessThanOrEqual(previousCurrent);
            if (current === previousCurrent) {
              observed.add([series.id, voltage, model.model, [previousTime, time].join("-"), current].join("|"));
            }
          }
        }
      }
    }

    expect(observed).toEqual(recordedPlateaus);
    expect([OEM_SERIES_CATALOG.length, curves, points]).toEqual([19, 1293, 17702]);
  });

  it("verifies cross-EODV physical consistency: lower EODV allows >= current at the same duration for every model", () => {
    let checkedCrossPairs = 0;
    const observedRounding = new Set<string>();
    for (const series of OEM_SERIES_CATALOG) {
      const sortedEodvs = Object.keys(series.eodvTables)
        .map((k) => ({ key: k, val: Number(k) }))
        .sort((a, b) => a.val - b.val);
      if (sortedEodvs.length < 2) continue;

      for (let i = 0; i < sortedEodvs.length - 1; i++) {
        const lowerMap = new Map(series.eodvTables[sortedEodvs[i].key].map((m) => [m.model, m]));
        const higherList = series.eodvTables[sortedEodvs[i + 1].key];
        for (const hiModel of higherList) {
          const loModel = lowerMap.get(hiModel.model);
          if (!loModel) continue;
          // Lower EODV yields equal or slightly higher effective rated capacity (e.g. FIAMM Solar C20 @ 1.80 vs 1.85 Vpc)
          expect(loModel.ratedAh).toBeGreaterThanOrEqual(hiModel.ratedAh);
          for (const [tKey, hiAmps] of Object.entries(hiModel.pointsMinToAmps)) {
            const loAmps = loModel.pointsMinToAmps[tKey];
            if (loAmps === undefined) continue;
            checkedCrossPairs++;
            if (loAmps < hiAmps) {
              observedRounding.add(
                `${series.id}|${hiModel.model}|${tKey}|${sortedEodvs[i].key}:${loAmps}<${sortedEodvs[i + 1].key}:${hiAmps}`
              );
            }
          }
        }
      }
    }
    expect(checkedCrossPairs).toBeGreaterThan(5000);
    expect(observedRounding).toEqual(recordedCrossEodvRounding);
  });

  it.each(OEM_SERIES_CATALOG.map((s) => [s.id, s] as const))(
    "%s brackets both interpolation modes cleanly with zero NaN/Infinity",
    (_, series) => {
      for (const models of Object.values(series.eodvTables)) {
        for (const model of models) {
          const points = model.pointsMinToAmps;
          const times = Object.keys(points)
            .map(Number)
            .sort((a, b) => a - b);
          for (const mode of ["loglog", "linear_ieee1115"] as const) {
            const at = (t: number) => lookupFactorDetailed(points, t, mode, "cell_amps", model.ratedAh);
            for (const [i, t] of times.entries()) {
              const exact = at(t);
              expect(exact.wasClamped).toBe(false);
              expect(exact.factorRaw).toBe(model.ratedAh / points[t]);
              expect(Number.isFinite(exact.factor) && exact.factor > 0).toBe(true);
              if (!i) continue;
              const left = times[i - 1];
              for (const fraction of [0.25, 0.5, 0.75]) {
                const row = at(left + (t - left) * fraction);
                expect(row.wasClamped).toBe(false);
                expect(Number.isFinite(row.factorRaw) && row.factorRaw > 0).toBe(true);
                expect(row.factorRaw).toBeGreaterThanOrEqual(model.ratedAh / points[left] - 1e-10);
                expect(row.factorRaw).toBeLessThanOrEqual(model.ratedAh / points[t] + 1e-10);
              }
            }
            for (const [outside, edge] of [
              [times[0] / 2, times[0]],
              [2 * times.at(-1)!, times.at(-1)!],
            ]) {
              expect(at(outside)).toMatchObject({ wasClamped: true, factorRaw: model.ratedAh / points[edge] });
            }
          }
        }
      }
    }
  );

  it("end-to-end parameter sweep across all 19 OEM series yields zero NaN/Infinity outputs", () => {
    const temps = [-10, 15, 25, 40];
    const modes = ["linear_ieee1115", "loglog"] as const;

    for (const series of OEM_SERIES_CATALOG) {
      const eodvKeys = Object.keys(series.eodvTables);
      const midEodvKey = eodvKeys[Math.floor(eodvKeys.length / 2)];
      const models = series.eodvTables[midEodvKey];

      for (const tempC of temps) {
        for (const interpMode of modes) {
          const proj = createGis150SampleProject(`sweep-${series.id}-${tempC}-${interpMode}`);
          proj.criteria.standard = series.standard;
          proj.criteria.chemistry = series.chemistry;
          proj.criteria.minTempC = tempC;
          proj.criteria.refTempC = series.refTempC;
          proj.criteria.interpolationMode = interpMode;
          proj.chargerAndCable.chargerMode = series.standard === "ieee1115" ? "compare_both" : "ieee946";
          proj.chargerAndCable.kEff = series.standard === "ieee1115" ? 1.2 : 1.1;
          proj.batteryData = {
            curveMode: "cell_amps",
            sourceLabel: series.sourceDoc,
            isTemplateData: false,
            eodvVpc: Number(midEodvKey),
            floatVpc: series.floatVpc,
            boostVpc: series.boostVpc,
            ocvVpc: series.ocvVpc,
            spareCellsPerBank: 2,
            models,
            selectedModelName: undefined,
          };

          const res = calculateBatteryProject(proj);
          assertAllNumbersFinite(res, `${series.id}@${midEodvKey}/${tempC}C/${interpMode}`);
          expect(res.qRequiredAh).toBeGreaterThan(0);
          expect(res.cellWindow.nSeries).toBeGreaterThan(0);
          expect(res.charger.selectedFrameA).toBeGreaterThan(0);
        }
      }
    }
  });
});
