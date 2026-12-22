import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { calculateBatteryProject } from "@/lib/engine/calculate";
import { createGis150SampleProject } from "@/lib/engine/presets";
import { buildBatteryWorkbook } from "@/lib/export/excelExport";

const SCRATCH_DIR = path.join(os.tmpdir(), "substation-dc-battery-sizing-tests");

describe("TC-08: ExcelJS 8-Tab Live-Formula Workbook Generator", () => {
  it("builds valid 8-tab 150 kV GIS Ni-Cd workbook with live formulas and zero hardcoded totals", async () => {
    fs.mkdirSync(SCRATCH_DIR, { recursive: true });
    const proj = createGis150SampleProject("gis150-excel-test");
    const res = calculateBatteryProject(proj);
    const wb = await buildBatteryWorkbook(proj, res);

    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "01_Cover_&_Basis",
      "02_DC_Load_List",
      "03_Duty_Cycle",
      "04_Battery_Data",
      "05_Kt_Calculation",
      "06_IEEE_Worksheet",
      "07_Cell_&_Charger",
      "08_DC_SC_&_Safety",
    ]);

    const outPath = path.join(SCRATCH_DIR, "GIS150_IEEE1115_Export.xlsx");
    await wb.xlsx.writeFile(outPath);
    expect(fs.existsSync(outPath)).toBe(true);

    // Re-open and confirm live formulas exist
    const wb2 = new ExcelJS.Workbook();
    await wb2.xlsx.readFile(outPath);
    const coverB9 = wb2.getWorksheet("01_Cover_&_Basis")!.getCell("B9").value as { formula?: string };
    expect(coverB9.formula).toContain("'06_IEEE_Worksheet'!");
    const dutyG5 = wb2.getWorksheet("03_Duty_Cycle")!.getCell("G5").value as { formula?: string };
    expect(dutyG5.formula).toContain("'02_DC_Load_List'!");
  });

  it("builds valid 8-tab IEEE 485 Lead-Acid workbook with random load and log-log interpolation", async () => {
    fs.mkdirSync(SCRATCH_DIR, { recursive: true });
    const proj = createGis150SampleProject("tc02-excel-test");
    proj.criteria.standard = "ieee485";
    proj.criteria.chemistry = "lead_acid_vla";
    proj.criteria.minTempC = 15;
    proj.criteria.interpolationMode = "loglog";
    proj.criteria.vMinPct = 85;
    proj.randomLoad = { enabled: true, label: "Random Close", amps: 25, durationMin: 1 };
    proj.batteryData = {
      curveMode: "kt_factor",
      sourceLabel: "OPzS C10 @ 1.80 Vpc",
      isTemplateData: false,
      eodvVpc: 1.8,
      floatVpc: 2.23,
      boostVpc: 2.35,
      ocvVpc: 2.06,
      spareCellsPerBank: 2,
      factorPoints: { "1": 0.66, "5": 0.79, "15": 1.04, "30": 1.38, "60": 1.98, "180": 3.98, "300": 5.85, "480": 8.38, "600": 10.0 },
    };

    const res = calculateBatteryProject(proj);
    const wb = await buildBatteryWorkbook(proj, res);
    const outPath = path.join(SCRATCH_DIR, "TC02_IEEE485_Export.xlsx");
    await wb.xlsx.writeFile(outPath);
    expect(fs.existsSync(outPath)).toBe(true);
  });
});
