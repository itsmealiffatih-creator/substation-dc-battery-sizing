import { upsBasis, upsInputs, upsOutputs } from "@/lib/engine/ups";
import ExcelJS from "exceljs";
import { buildFormalReportContent } from "@/lib/engine/reportText";
import type { BatteryProject, CalculationResult } from "@/lib/engine/types";

// Brand palette (exact DESIGN.md Section 6.2 Excel Non-Negotiables)
const CLR_BRAND = "FF015EEA";
const CLR_BRAND_LIGHT = "FFE6F0FD";
const CLR_HEADER_SUB = "FFF9FAFB";
const CLR_TOTAL_BG = "FFF3F4F6";
const CLR_INK = "FF111827";
const CLR_INPUT_INK = "FF003399";
const CLR_INPUT_BG = "FFEEF5FF";
const CLR_MUTED = "FF4B5563";
const CLR_BORDER = "FFD1D5DB";
const CLR_PASS_BG = "FFDCFCE7";
const CLR_PASS_FG = "FF166534";
const CLR_WARN_BG = "FFFEF3C7";
const CLR_WARN_FG = "FF92400E";
const CLR_FAIL_BG = "FFFEE2E2";
const CLR_FAIL_FG = "FF991B1B";

const FONT_NAME = "Segoe UI";

// Sharp LaTeX booktabs-inspired horizontal-only border system (no noisy vertical cell cages)
const thinBorder: Partial<ExcelJS.Borders> = {
  bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
};

const headerBorder: Partial<ExcelJS.Borders> = {
  top: { style: "medium", color: { argb: CLR_INK } },
  bottom: { style: "thin", color: { argb: CLR_INK } },
};

const totalBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: CLR_INK } },
  bottom: { style: "medium", color: { argb: CLR_INK } },
};

function colLetter(colIdx1: number): string {
  let n = colIdx1;
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function setupPage(ws: ExcelJS.Worksheet, landscape = true, showGridLines = true): void {
  ws.views = [{ showGridLines, state: "normal" }];
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: landscape ? "landscape" : "portrait",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.25, footer: 0.25 },
  };
}

function styleBanner(ws: ExcelJS.Worksheet, title: string, subtitle: string, maxCol: number): void {
  ws.mergeCells(1, 1, 1, maxCol);
  const c1 = ws.getCell(1, 1);
  c1.value = title;
  c1.font = { name: FONT_NAME, size: 13, bold: true, color: { argb: "FFFFFFFF" } };
  c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_BRAND } };
  c1.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  ws.getRow(1).height = 26;

  ws.mergeCells(2, 1, 2, maxCol);
  const c2 = ws.getCell(2, 1);
  c2.value = subtitle;
  c2.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: CLR_INK } };
  c2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_BRAND_LIGHT } };
  c2.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  ws.getRow(2).height = 19;
}

function styleTableHeader(ws: ExcelJS.Worksheet, rowIdx: number, headers: string[]): void {
  const row = ws.getRow(rowIdx);
  row.height = 23;
  headers.forEach((h, i) => {
    const c = row.getCell(i + 1);
    c.value = h;
    c.font = { name: FONT_NAME, size: 9, bold: true, color: { argb: CLR_INK } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_HEADER_SUB } };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    c.border = headerBorder;
  });
}

function styleStatusCell(cell: ExcelJS.Cell, status: string): void {
  cell.alignment = { horizontal: "center", vertical: "middle" };
  cell.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: CLR_INK } };
  if (status.startsWith("PASS")) {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_PASS_BG } };
    cell.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: CLR_PASS_FG } };
  } else if (status.startsWith("FAIL")) {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_FAIL_BG } };
    cell.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: CLR_FAIL_FG } };
  } else if (status.startsWith("WARN")) {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_WARN_BG } };
    cell.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: CLR_WARN_FG } };
  }
}

function applyColumnWidths(ws: ExcelJS.Worksheet, widths: number[]): void {
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });
}

/**
 * Generates an 8-tab, 100% live-formula corporate ExcelJS workbook matching the 8-stage substation flow.
 * Uses strictly universal Excel 2007+ formulas (SUM, MAX, IF, ROUNDUP, SQRT, EXP, LN, arithmetic).
 */
export async function buildBatteryWorkbook(
  project: BatteryProject,
  result: CalculationResult
): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  wb.creator = project.meta.preparedBy || "Muhammad Alif Fatih Rahman";
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const isNicd = result.standard === "ieee1115";
  const periods = result.periods;
  const nPer = periods.length;
  const subTitle = `${project.meta.projectName}  |  ${project.meta.documentNo} ${project.meta.revision}  |  ${result.standardLabel}`;

  // Pre-allocate tabs in exact 8-tab order (Tab 01 populated after downstream cell coords are locked)
  const wsCover = wb.addWorksheet("01_Cover_&_Basis");
  const wsLoads = wb.addWorksheet("02_DC_Load_List");
  const wsDuty = wb.addWorksheet("03_Duty_Cycle");
  const wsBatt = wb.addWorksheet("04_Battery_Data");
  const wsKt = wb.addWorksheet("05_Kt_Calculation");
  const wsIeee = wb.addWorksheet("06_IEEE_Worksheet");
  const wsCell = wb.addWorksheet("07_Cell_&_Charger");
  const hasSafetyTab =
    project.optionalModules.dcShortCircuit.enabled ||
    project.optionalModules.h2Ventilation.enabled ||
    project.optionalModules.dcArcFlash.enabled;
  const wsSafe = hasSafetyTab ? wb.addWorksheet("08_DC_SC_&_Safety") : null;

  // =========================================================================
  // TAB 02: 02_DC_Load_List (Single flat filterable table, ZERO merged rows inside data!)
  // =========================================================================
  const loadCols = 9 + nPer * 2;
  styleBanner(wsLoads, "02 — Bay-by-Bay DC Load List (I = P / V, Uniform Bay Multiplication)", subTitle, loadCols);
  const loadHeaders = [
    "Section",
    "Bay Code",
    "Bay Name",
    "Bay Qty",
    "Equipment Description",
    "Unit P (W)",
    "Voltage (V)",
    "Unit I (A)",
    "Mode",
  ];
  for (const p of periods) {
    loadHeaders.push(`Qty ${p.code}`);
    loadHeaders.push(`I_${p.code} (A)`);
  }
  styleTableHeader(wsLoads, 4, loadHeaders);
  wsLoads.views = [{ state: "frozen", ySplit: 4, showGridLines: true }];

  let lr = 5;
  const loadTotalFormulaCols: number[] = [];
  for (let i = 0; i < nPer; i++) loadTotalFormulaCols.push(11 + i * 2);

  for (const bay of result.bayGroups) {
    for (const item of bay.items) {
      const row = wsLoads.getRow(lr);
      const isWatts = item.inputMode === "watts";
      row.getCell(1).value = bay.section.toUpperCase();
      row.getCell(2).value = bay.code;
      row.getCell(3).value = bay.name;
      row.getCell(4).value = bay.bayQty;
      row.getCell(5).value = item.description;
      row.getCell(6).value = isWatts ? item.unitWatts : item.unitAmps;
      row.getCell(7).value = item.voltageV;
      row.getCell(8).value = isWatts
        ? { formula: `=IF(G${lr}>0,F${lr}/G${lr},0)`, result: item.unitAmps }
        : { formula: `=F${lr}`, result: item.unitAmps };
      row.getCell(9).value = isWatts ? "W" : "A";

      row.getCell(4).numFmt = "0";
      row.getCell(6).numFmt = isWatts ? "0.0" : "0.00";
      row.getCell(7).numFmt = "0";
      row.getCell(8).numFmt = "0.000";

      for (let col = 1; col <= 9; col++) {
        const c = row.getCell(col);
        c.border = thinBorder;
        c.font = {
          name: FONT_NAME,
          size: 9,
          color: { argb: col === 4 || col === 6 || col === 7 ? CLR_INPUT_INK : CLR_INK },
        };
      }

      periods.forEach((p, idx) => {
        const qCol = 10 + idx * 2;
        const iCol = 11 + idx * 2;
        const qty = item.qtyPerBayByPeriod[p.id] ?? 0;
        const qCell = row.getCell(qCol);
        qCell.value = qty;
        qCell.numFmt = "0";
        qCell.alignment = { horizontal: "center" };
        qCell.font = { name: FONT_NAME, size: 9, color: { argb: CLR_INPUT_INK } };
        qCell.border = thinBorder;

        const iCell = row.getCell(iCol);
        const multRef = bay.applyBayQtyToAllPeriods ? `*D${lr}` : "";
        iCell.value = {
          formula: `=H${lr}*${colLetter(qCol)}${lr}${multRef}`,
          result: item.periodAmpsTotal[p.id] ?? 0,
        };
        iCell.numFmt = "0.000";
        iCell.font = { name: FONT_NAME, size: 9, color: { argb: CLR_INK } };
        iCell.border = thinBorder;
      });
      lr++;
    }
  }

  if (lr === 5) {
    const emptyRow = wsLoads.getRow(lr);
    emptyRow.getCell(1).value = "NONE";
    emptyRow.getCell(5).value = "No DC load items configured";
    emptyRow.getCell(8).value = 0;
    emptyRow.getCell(8).numFmt = "0.000";
    periods.forEach((_p, idx) => {
      const qCol = 10 + idx * 2;
      const iCol = 11 + idx * 2;
      emptyRow.getCell(qCol).value = 0;
      emptyRow.getCell(iCol).value = 0;
      emptyRow.getCell(iCol).numFmt = "0.000";
    });
    for (let col = 1; col <= loadCols; col++) {
      emptyRow.getCell(col).border = thinBorder;
      emptyRow.getCell(col).font = { name: FONT_NAME, size: 9, italic: true, color: { argb: CLR_MUTED } };
    }
    lr++;
  }

  const loadLastDataRow = lr - 1;
  const loadTotRow = lr;
  const totRowObj = wsLoads.getRow(loadTotRow);
  totRowObj.getCell(1).value = "TOTAL";
  totRowObj.getCell(5).value = "Grand Total Period Currents (A)";
  for (let col = 1; col <= loadCols; col++) {
    const c = totRowObj.getCell(col);
    c.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: CLR_INK } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_TOTAL_BG } };
    c.border = totalBorder;
  }
  loadTotalFormulaCols.forEach((iCol, idx) => {
    const L = colLetter(iCol);
    const p = periods[idx];
    const c = totRowObj.getCell(iCol);
    c.value = { formula: `=SUM(${L}5:${L}${loadLastDataRow})`, result: p.amps };
    c.numFmt = "0.00";
  });

  const loadWidths = [11, 9, 30, 8, 36, 11, 10, 10, 6];
  for (let i = 0; i < nPer; i++) loadWidths.push(8, 11);
  applyColumnWidths(wsLoads, loadWidths);
  wsLoads.autoFilter = { from: { row: 4, column: 1 }, to: { row: loadLastDataRow, column: loadCols } };
  setupPage(wsLoads, true, true);

  // =========================================================================
  // TAB 03: 03_Duty_Cycle
  // =========================================================================
  styleBanner(wsDuty, "03 — Chronological DC Duty-Cycle Profile", subTitle, 7);
  styleTableHeader(wsDuty, 4, [
    "Period #",
    "Code",
    "Description",
    "Category",
    "Raw Dur. (min)",
    "Eff. Dur. (min)",
    "Load Current (A)",
  ]);
  wsDuty.views = [{ state: "frozen", ySplit: 4, showGridLines: true }];

  let dr = 5;
  periods.forEach((p, idx) => {
    const row = wsDuty.getRow(dr);
    const loadCol = colLetter(loadTotalFormulaCols[idx]);
    row.getCell(1).value = p.index;
    row.getCell(2).value = p.code;
    row.getCell(3).value = p.label;
    row.getCell(4).value = p.category;
    row.getCell(5).value = p.durationRawMin;
    row.getCell(6).value = { formula: `=MAX(1,E${dr})`, result: p.durationEffMin };
    row.getCell(7).value = {
      formula: `='02_DC_Load_List'!${loadCol}${loadTotRow}`,
      result: p.amps,
    };
    row.getCell(1).alignment = { horizontal: "center" };
    row.getCell(2).alignment = { horizontal: "center" };
    row.getCell(5).numFmt = "0.00";
    row.getCell(6).numFmt = "0.00";
    row.getCell(7).numFmt = "0.00";
    for (let c = 1; c <= 7; c++) {
      const cell = row.getCell(c);
      cell.border = thinBorder;
      cell.font = {
        name: FONT_NAME,
        size: 9.5,
        color: { argb: c === 5 ? CLR_INPUT_INK : CLR_INK },
      };
      if (c === 5) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_INPUT_BG } };
    }
    dr++;
  });
  const dutyLastRow = dr - 1;
  const dutyTotRow = dr;
  wsDuty.getRow(dutyTotRow).getCell(3).value = "Total Autonomy / Peak Current";
  wsDuty.getRow(dutyTotRow).getCell(5).value = {
    formula: `=SUM(E5:E${dutyLastRow})`,
    result: result.totalDurationMin,
  };
  wsDuty.getRow(dutyTotRow).getCell(6).value = {
    formula: `=SUM(F5:F${dutyLastRow})`,
    result: result.totalDurationMin,
  };
  const dutyRandRowPeek = result.randomLoadCalc ? dutyTotRow + 2 : null;
  wsDuty.getRow(dutyTotRow).getCell(7).value = {
    formula: dutyRandRowPeek ? `=MAX(G5:G${dutyLastRow})+G${dutyRandRowPeek}` : `=MAX(G5:G${dutyLastRow})`,
    result: result.peakAmps,
  };
  for (let c = 1; c <= 7; c++) {
    const cell = wsDuty.getRow(dutyTotRow).getCell(c);
    cell.border = totalBorder;
    cell.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: CLR_INK } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_TOTAL_BG } };
    if (c >= 5) cell.numFmt = "0.00";
  }

  let dutyRandRow: number | null = null;
  if (result.randomLoadCalc) {
    dutyRandRow = dutyTotRow + 2;
    const rl = result.randomLoadCalc;
    const rObj = wsDuty.getRow(dutyRandRow);
    rObj.getCell(1).value = "R";
    rObj.getCell(2).value = "RAND";
    rObj.getCell(3).value = rl.label;
    rObj.getCell(4).value = "random (IEEE 485 Cl. 6.2.2)";
    rObj.getCell(5).value = rl.durationRawMin;
    rObj.getCell(6).value = { formula: `=MAX(1,E${dutyRandRow})`, result: rl.durationEffMin };
    rObj.getCell(7).value = rl.amps;
    for (let c = 1; c <= 7; c++) {
      rObj.getCell(c).border = thinBorder;
      rObj.getCell(c).font = {
        name: FONT_NAME,
        size: 9.5,
        color: { argb: c === 5 || c === 7 ? CLR_INPUT_INK : CLR_INK },
      };
      if (c >= 5) rObj.getCell(c).numFmt = "0.00";
    }
  }
  applyColumnWidths(wsDuty, [10, 9, 40, 22, 15, 15, 17]);
  setupPage(wsDuty, true, true);

  // =========================================================================
  // TAB 04: 04_Battery_Data
  // =========================================================================
  styleBanner(
    wsBatt,
    "04 — OEM Battery Cell Discharge Data & Characteristics",
    `${project.batteryData.sourceLabel}  |  EODV: ${project.batteryData.eodvVpc} Vpc`,
    6
  );
  if (project.batteryData.isTemplateData) {
    wsBatt.mergeCells(3, 1, 3, 6);
    const warn = wsBatt.getCell(3, 1);
    warn.value = "TEMPLATE NOTICE: Starter OEM data loaded — verify every point against certified vendor datasheet prior to IFA/IFC.";
    styleStatusCell(warn, "WARN");
    wsBatt.getRow(3).height = 20;
  }

  let br = 5;
  if (project.batteryData.curveMode === "cell_amps" && project.batteryData.models) {
    styleTableHeader(wsBatt, br, ["Model", "Rated Ah", "R_int (mΩ)", "Duration (min)", "Discharge Current (A)", "Kt = Ah / I"]);
    br++;
    for (const m of project.batteryData.models) {
      const pts = Object.entries(m.pointsMinToAmps)
        .map(([k, v]) => [Number(k), Number(v)] as [number, number])
        .sort((a, b) => a[0] - b[0]);
      for (const [t, amps] of pts) {
        const row = wsBatt.getRow(br);
        row.getCell(1).value = m.model;
        row.getCell(2).value = m.ratedAh;
        row.getCell(3).value = m.rIntMohm;
        row.getCell(4).value = t;
        row.getCell(5).value = amps;
        row.getCell(6).value = { formula: `=IF(E${br}>0,B${br}/E${br},0)`, result: m.ratedAh / amps };
        row.getCell(2).numFmt = "0";
        row.getCell(3).numFmt = "0.00";
        row.getCell(4).numFmt = "0.00";
        row.getCell(5).numFmt = "0.00";
        row.getCell(6).numFmt = "0.000";
        for (let c = 1; c <= 6; c++) {
          row.getCell(c).border = thinBorder;
          row.getCell(c).font = {
            name: FONT_NAME,
            size: 9.5,
            color: { argb: c >= 2 && c <= 5 ? CLR_INPUT_INK : CLR_INK },
          };
        }
        br++;
      }
    }
  } else {
    const labelCol = project.batteryData.curveMode === "rt_amps_per_plate" ? "R_T (A / pos plate)" : "K_T (Ah / A)";
    styleTableHeader(wsBatt, br, ["Curve Mode", "EODV (V/cell)", "Duration (min)", labelCol, "Source", "Status"]);
    br++;
    const pts = Object.entries(project.batteryData.factorPoints ?? {})
      .map(([k, v]) => [Number(k), Number(v)] as [number, number])
      .sort((a, b) => a[0] - b[0]);
    for (const [t, v] of pts) {
      const row = wsBatt.getRow(br);
      row.getCell(1).value = project.batteryData.curveMode;
      row.getCell(2).value = project.batteryData.eodvVpc;
      row.getCell(3).value = t;
      row.getCell(4).value = v;
      row.getCell(5).value = project.batteryData.sourceLabel;
      row.getCell(6).value = project.batteryData.isTemplateData ? "TEMPLATE" : "OEM";
      row.getCell(2).numFmt = "0.00";
      row.getCell(3).numFmt = "0.00";
      row.getCell(4).numFmt = "0.0000";
      for (let c = 1; c <= 6; c++) {
        row.getCell(c).border = thinBorder;
        row.getCell(c).font = {
          name: FONT_NAME,
          size: 9.5,
          color: { argb: c === 3 || c === 4 ? CLR_INPUT_INK : CLR_INK },
        };
      }
      br++;
    }
  }
  wsBatt.views = [{ state: "frozen", ySplit: 5, showGridLines: true }];
  applyColumnWidths(wsBatt, [18, 13, 14, 15, 22, 16]);
  setupPage(wsBatt, true, true);

  // =========================================================================
  // TAB 05: 05_Kt_Calculation (IEEE 1115 Annex A Linear / Log-Log Live Formulas)
  // =========================================================================
  styleBanner(
    wsKt,
    `05 — Capacity Rating Factor Interpolation (${project.criteria.interpolationMode === "linear_ieee1115" ? "IEEE 1115 Annex A Linear" : "Log-Log"})`,
    `Active Model: ${result.selectedModelName}  |  Rated Basis: ${result.selectedAhPerString} Ah`,
    9
  );
  styleTableHeader(wsKt, 4, [
    "Target t (min)",
    "t1 (min)",
    "t2 (min)",
    "I1 (A)",
    "I2 (A)",
    "Factor 1",
    "Factor 2",
    "Interpolated Factor",
    "Notes",
  ]);
  wsKt.views = [{ state: "frozen", ySplit: 4, showGridLines: true }];

  const ktRowByDuration = new Map<number, number>();
  let kr = 5;
  for (const rowD of result.ktTable) {
    const r = wsKt.getRow(kr);
    r.getCell(1).value = rowD.durationMin;
    r.getCell(2).value = rowD.t1Min;
    r.getCell(3).value = rowD.t2Min ?? "";
    r.getCell(4).value = rowD.i1Amps ?? "";
    r.getCell(5).value = rowD.i2Amps ?? "";
    r.getCell(6).value =
      rowD.kind === "cell_amps" && rowD.i1Amps !== null
        ? { formula: `=IF(D${kr}>0,${result.selectedAhPerString}/D${kr},"")`, result: rowD.kt1 ?? 0 }
        : (rowD.kt1 ?? "");
    r.getCell(7).value =
      rowD.kind === "cell_amps" && rowD.i2Amps !== null
        ? { formula: `=IF(E${kr}>0,${result.selectedAhPerString}/E${kr},"")`, result: rowD.kt2 ?? 0 }
        : (rowD.kt2 ?? "");

    // Live Excel formula matching exact interpolation rule (zero XLOOKUP/LET!)
    let formulaStr: string;
    if (rowD.t2Min === null) {
      formulaStr = `=F${kr}`;
    } else if (rowD.mode === "linear_ieee1115") {
      formulaStr = `=IF(C${kr}="",F${kr},G${kr}-((G${kr}-F${kr})*(C${kr}-A${kr})/(C${kr}-B${kr})))`;
    } else if (rowD.kind === "cell_amps") {
      formulaStr = `=${result.selectedAhPerString}/EXP(LN(D${kr})+((LN(A${kr})-LN(B${kr}))/(LN(C${kr})-LN(B${kr})))*(LN(E${kr})-LN(D${kr})))`;
    } else {
      formulaStr = `=EXP(LN(F${kr})+((LN(A${kr})-LN(B${kr}))/(LN(C${kr})-LN(B${kr})))*(LN(G${kr})-LN(F${kr})))`;
    }
    r.getCell(8).value = { formula: formulaStr, result: rowD.factor };
    r.getCell(9).value = rowD.wasClamped ? "CLAMPED" : rowD.t2Min === null ? "EXACT" : "INTERP";

    r.getCell(1).numFmt = "0.00";
    r.getCell(2).numFmt = "0.00";
    if (rowD.t2Min !== null) r.getCell(3).numFmt = "0.00";
    if (rowD.i1Amps !== null) r.getCell(4).numFmt = "0.00";
    if (rowD.i2Amps !== null) r.getCell(5).numFmt = "0.00";
    r.getCell(6).numFmt = "0.000";
    if (rowD.kt2 !== null) r.getCell(7).numFmt = "0.000";
    r.getCell(8).numFmt = rowD.kind === "cell_amps" ? "0.000" : "0.0000";
    for (let c = 1; c <= 9; c++) {
      r.getCell(c).border = thinBorder;
      r.getCell(c).font = { name: FONT_NAME, size: 9.5, color: { argb: c >= 2 && c <= 7 ? CLR_INPUT_INK : CLR_INK } };
    }
    ktRowByDuration.set(Math.round(rowD.durationMin * 10000) / 10000, kr);
    kr++;
  }
  applyColumnWidths(wsKt, [14, 12, 12, 11, 11, 12, 12, 19, 12]);
  setupPage(wsKt, true, true);

  // =========================================================================
  // TAB 06: 06_IEEE_Worksheet (Full Chronological S=1..N Matrix)
  // =========================================================================
  const factorHdr = result.curveMode === "rt_amps_per_plate" ? "R_T (A/pl)" : "K_t (Ah/A)";
  styleBanner(
    wsIeee,
    `06 — ${result.standardLabel} Multi-Section Sizing Worksheet (Chronological S = 1..${periods.length})`,
    subTitle,
    10
  );
  styleTableHeader(wsIeee, 4, [
    "Section S",
    "Period P",
    "Description",
    "A_p (A)",
    "A_{p-1} (A)",
    "Delta A (A)",
    "T_{P,S} (min)",
    factorHdr,
    "T_t Divisor",
    `Contrib (${result.unitLabel})`,
  ]);
  wsIeee.views = [{ state: "frozen", ySplit: 4, showGridLines: true }];

  let mr = 5;
  const subtotalRefs: string[] = [];
  for (const sec of result.sections) {
    const startR = mr;
    for (const rowD of sec.rows) {
      const r = wsIeee.getRow(mr);
      const dutyRowP = 4 + rowD.period;
      const dutyRowPrev = 4 + rowD.period - 1;
      const dutyEndSec = 4 + sec.section;
      const ktTargetRow = ktRowByDuration.get(Math.round(rowD.tPSMin * 10000) / 10000) ?? 5;

      r.getCell(1).value = rowD.section;
      r.getCell(2).value = rowD.periodCode;
      r.getCell(3).value = { formula: `='03_Duty_Cycle'!C${dutyRowP}`, result: rowD.label };
      r.getCell(4).value = { formula: `='03_Duty_Cycle'!G${dutyRowP}`, result: rowD.aP };
      r.getCell(5).value =
        rowD.period === 1 ? 0 : { formula: `='03_Duty_Cycle'!G${dutyRowPrev}`, result: rowD.aPrev };
      r.getCell(6).value = { formula: `=D${mr}-E${mr}`, result: rowD.deltaA };
      r.getCell(7).value = {
        formula: `=SUM('03_Duty_Cycle'!F${dutyRowP}:F${dutyEndSec})`,
        result: rowD.tPSMin,
      };
      r.getCell(8).value = {
        formula: `='05_Kt_Calculation'!H${ktTargetRow}`,
        result: rowD.ratingFactor,
      };
      r.getCell(9).value = rowD.ttDivisor;
      r.getCell(10).value =
        result.curveMode === "rt_amps_per_plate"
          ? { formula: `=(F${mr}/H${mr})/I${mr}`, result: rowD.contribution }
          : { formula: `=(F${mr}*H${mr})/I${mr}`, result: rowD.contribution };

      r.getCell(1).alignment = { horizontal: "center" };
      r.getCell(2).alignment = { horizontal: "center" };
      r.getCell(4).numFmt = "0.00";
      r.getCell(5).numFmt = "0.00";
      r.getCell(6).numFmt = "+0.00;-0.00;0.00";
      r.getCell(7).numFmt = "0.00";
      r.getCell(8).numFmt = result.curveMode === "cell_amps" ? "0.000" : "0.0000";
      r.getCell(9).numFmt = "0.000";
      r.getCell(10).numFmt = "0.000";
      for (let c = 1; c <= 10; c++) {
        r.getCell(c).border = thinBorder;
        r.getCell(c).font = {
          name: FONT_NAME,
          size: 9.5,
          color: { argb: c === 9 && isNicd ? CLR_INPUT_INK : CLR_INK },
        };
      }
      mr++;
    }
    const endR = mr - 1;
    wsIeee.mergeCells(mr, 1, mr, 9);
    const lblCell = wsIeee.getCell(mr, 1);
    lblCell.value = `Section ${sec.section} Subtotal (End = ${sec.endTimeMin.toFixed(1)} min)${sec.isControlling ? " — CONTROLLING" : ""}`;
    lblCell.alignment = { horizontal: "right", vertical: "middle" };
    const subCell = wsIeee.getCell(mr, 10);
    subCell.value = { formula: `=SUM(J${startR}:J${endR})`, result: sec.subtotal };
    subCell.numFmt = "0.000";
    for (let c = 1; c <= 10; c++) {
      const cc = wsIeee.getCell(mr, c);
      cc.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: CLR_INK } };
      cc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: sec.isControlling ? CLR_BRAND_LIGHT : CLR_TOTAL_BG } };
      cc.border = totalBorder;
    }
    subtotalRefs.push(`J${mr}`);
    mr++;
  }

  // Final Capacity Synthesis Block
  mr++;
  const maxSecRow = mr;
  wsIeee.mergeCells(maxSecRow, 1, maxSecRow, 9);
  wsIeee.getCell(maxSecRow, 1).value = "Maximum Controlling Section Size (F_max)";
  wsIeee.getCell(maxSecRow, 1).alignment = { horizontal: "right" };
  wsIeee.getCell(maxSecRow, 10).value = {
    formula: `=MAX(${subtotalRefs.join(",")})`,
    result: result.maxSectionSubtotal,
  };
  wsIeee.getCell(maxSecRow, 10).numFmt = "0.000";
  for (let c = 1; c <= 10; c++) {
    wsIeee.getCell(maxSecRow, c).border = thinBorder;
    wsIeee.getCell(maxSecRow, c).font = { name: FONT_NAME, size: 9.5, bold: true };
  }

  mr++;
  const randRow = mr;
  wsIeee.mergeCells(randRow, 1, randRow, 6);
  wsIeee.getCell(randRow, 1).value = "Random Load Addition (IEEE 485 Cl. 6.2.2)";
  wsIeee.getCell(randRow, 1).alignment = { horizontal: "right" };
  if (result.randomLoadCalc && dutyRandRow) {
    const ktR = ktRowByDuration.get(Math.round(result.randomLoadCalc.durationEffMin * 10000) / 10000) ?? 5;
    wsIeee.getCell(randRow, 7).value = { formula: `='03_Duty_Cycle'!F${dutyRandRow}`, result: result.randomLoadCalc.durationEffMin };
    wsIeee.getCell(randRow, 8).value = { formula: `='05_Kt_Calculation'!H${ktR}`, result: result.randomLoadCalc.ratingFactor };
    wsIeee.getCell(randRow, 9).value = result.randomLoadCalc.ttDivisor;
    wsIeee.getCell(randRow, 10).value =
      result.curveMode === "rt_amps_per_plate"
        ? { formula: `=('03_Duty_Cycle'!G${dutyRandRow}/H${randRow})/I${randRow}`, result: result.randomLoadCalc.contribution }
        : { formula: `=('03_Duty_Cycle'!G${dutyRandRow}*H${randRow})/I${randRow}`, result: result.randomLoadCalc.contribution };
  } else {
    wsIeee.getCell(randRow, 7).value = 0;
    wsIeee.getCell(randRow, 8).value = 1;
    wsIeee.getCell(randRow, 9).value = 1;
    wsIeee.getCell(randRow, 10).value = 0;
  }
  wsIeee.getCell(randRow, 10).numFmt = "0.000";
  for (let c = 1; c <= 10; c++) {
    wsIeee.getCell(randRow, c).border = thinBorder;
    wsIeee.getCell(randRow, c).font = { name: FONT_NAME, size: 9.5, color: { argb: CLR_INK } };
  }

  mr++;
  const uncorrRow = mr;
  wsIeee.mergeCells(uncorrRow, 1, uncorrRow, 9);
  wsIeee.getCell(uncorrRow, 1).value = "Uncorrected Battery Size (F_max + F_rand)";
  wsIeee.getCell(uncorrRow, 1).alignment = { horizontal: "right" };
  wsIeee.getCell(uncorrRow, 10).value = { formula: `=J${maxSecRow}+J${randRow}`, result: result.uncorrectedSize };
  wsIeee.getCell(uncorrRow, 10).numFmt = "0.000";
  for (let c = 1; c <= 10; c++) {
    wsIeee.getCell(uncorrRow, c).border = thinBorder;
    wsIeee.getCell(uncorrRow, c).font = { name: FONT_NAME, size: 9.5, bold: true };
  }

  const tfRow = ++mr;
  wsIeee.mergeCells(tfRow, 1, tfRow, 9);
  wsIeee.getCell(tfRow, 1).value = "Temperature Factor T_f (IEEE 485 Table 1 >= 1.00; 1.00 for IEEE 1115 as T_t is per period)";
  wsIeee.getCell(tfRow, 1).alignment = { horizontal: "right" };
  wsIeee.getCell(tfRow, 10).value = isNicd ? 1.0 : result.tempFactorIeee485;
  wsIeee.getCell(tfRow, 10).numFmt = "0.000";
  wsIeee.getCell(tfRow, 10).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_INPUT_BG } };
  for (let c = 1; c <= 10; c++) {
    wsIeee.getCell(tfRow, c).border = thinBorder;
    wsIeee.getCell(tfRow, c).font = { name: FONT_NAME, size: 9.5, color: { argb: c === 10 ? CLR_INPUT_INK : CLR_INK } };
  }

  const dmRow = ++mr;
  wsIeee.mergeCells(dmRow, 1, dmRow, 9);
  wsIeee.getCell(dmRow, 1).value = "Design Margin Factor (K_d)";
  wsIeee.getCell(dmRow, 1).alignment = { horizontal: "right" };
  wsIeee.getCell(dmRow, 10).value = result.designMargin;
  wsIeee.getCell(dmRow, 10).numFmt = "0.00";
  wsIeee.getCell(dmRow, 10).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_INPUT_BG } };
  for (let c = 1; c <= 10; c++) {
    wsIeee.getCell(dmRow, c).border = thinBorder;
    wsIeee.getCell(dmRow, c).font = { name: FONT_NAME, size: 9.5, color: { argb: c === 10 ? CLR_INPUT_INK : CLR_INK } };
  }

  const ageRow = ++mr;
  wsIeee.mergeCells(ageRow, 1, ageRow, 9);
  wsIeee.getCell(ageRow, 1).value = "Aging Factor (K_a — 80% EOL = 1.25)";
  wsIeee.getCell(ageRow, 1).alignment = { horizontal: "right" };
  wsIeee.getCell(ageRow, 10).value = result.agingFactor;
  wsIeee.getCell(ageRow, 10).numFmt = "0.00";
  wsIeee.getCell(ageRow, 10).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_INPUT_BG } };
  for (let c = 1; c <= 10; c++) {
    wsIeee.getCell(ageRow, c).border = thinBorder;
    wsIeee.getCell(ageRow, c).font = { name: FONT_NAME, size: 9.5, color: { argb: c === 10 ? CLR_INPUT_INK : CLR_INK } };
  }

  const qReqRow = ++mr;
  wsIeee.mergeCells(qReqRow, 1, qReqRow, 9);
  wsIeee.getCell(qReqRow, 1).value = `REQUIRED BATTERY SIZE (${result.unitLabel})`;
  wsIeee.getCell(qReqRow, 1).alignment = { horizontal: "right" };
  wsIeee.getCell(qReqRow, 10).value = {
    formula: `=J${uncorrRow}*J${tfRow}*J${dmRow}*J${ageRow}`,
    result: result.correctedRequiredSize,
  };
  wsIeee.getCell(qReqRow, 10).numFmt = "0.00";
  for (let c = 1; c <= 10; c++) {
    wsIeee.getCell(qReqRow, c).border = totalBorder;
    wsIeee.getCell(qReqRow, c).font = { name: FONT_NAME, size: 10, bold: true };
    wsIeee.getCell(qReqRow, c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_BRAND_LIGHT } };
  }

  const selRow = ++mr;
  const selVal = result.curveMode === "rt_amps_per_plate" ? result.selectedPosPlates ?? 0 : result.selectedAhTotal;
  wsIeee.mergeCells(selRow, 1, selRow, 9);
  wsIeee.getCell(selRow, 1).value = `SELECTED BATTERY (${result.selectedModelName})`;
  wsIeee.getCell(selRow, 1).alignment = { horizontal: "right" };
  wsIeee.getCell(selRow, 10).value = selVal;
  wsIeee.getCell(selRow, 10).numFmt = "0.00";
  for (let c = 1; c <= 10; c++) {
    wsIeee.getCell(selRow, c).border = thinBorder;
    wsIeee.getCell(selRow, c).font = {
      name: FONT_NAME,
      size: 10,
      bold: true,
      color: { argb: c === 10 ? CLR_INPUT_INK : CLR_INK },
    };
  }

  const chkRow = ++mr;
  wsIeee.mergeCells(chkRow, 1, chkRow, 9);
  wsIeee.getCell(chkRow, 1).value = "COMPLIANCE CHECK (Selected >= Required)";
  wsIeee.getCell(chkRow, 1).alignment = { horizontal: "right" };
  const chkCell = wsIeee.getCell(chkRow, 10);
  chkCell.value = { formula: `=IF(J${selRow}>=J${qReqRow},"PASS","FAIL")`, result: result.sizingStatus };
  styleStatusCell(chkCell, result.sizingStatus);
  chkCell.border = totalBorder;
  for (let c = 1; c <= 9; c++) {
    wsIeee.getCell(chkRow, c).border = totalBorder;
    wsIeee.getCell(chkRow, c).font = { name: FONT_NAME, size: 9.5, bold: true };
  }

  applyColumnWidths(wsIeee, [10, 9, 34, 11, 11, 12, 12, 12, 11, 15]);
  setupPage(wsIeee, true, true);

  // =========================================================================
  // TAB 07: 07_Cell_&_Charger
  // =========================================================================
  styleBanner(wsCell, "07 — Cell Count, Voltage Window, Dropper Diodes & Dual-Mode Charger Sizing", subTitle, 5);
  const cw = result.cellWindow;
  const chg = result.charger;

  styleTableHeader(wsCell, 4, ["A. Cell Count & Voltage Window (IEEE 946)", "Symbol", "Value / Formula", "Unit", "Basis / Status"]);
  const cellRows: Array<[string, string, ExcelJS.CellValue, string, string, boolean, string?]> = [
    ["Nominal DC Bus Voltage", "V_n", project.criteria.nominalVoltageV, "V DC", "Input", true, "0.00"],
    ["Minimum Bus Voltage Limit", "V_min,bus", { formula: `=C5*${project.criteria.vMinPct / 100}`, result: cw.vMinBus }, "V DC", `${project.criteria.vMinPct}% V_n`, false, "0.00"],
    ["Maximum Bus Voltage Limit", "V_max,bus", { formula: `=C5*${project.criteria.vMaxPct / 100}`, result: cw.vMaxBus }, "V DC", `${project.criteria.vMaxPct}% V_n`, false, "0.00"],
    ["Discharge Cable Voltage Drop", "d_cable", cw.cableDropPct / 100, "%", cw.cableDropSource, true, "0.0%"],
    ["End-of-Discharge Voltage / Cell", "V_EOD", project.batteryData.eodvVpc, "V/cell", "OEM datasheet", true, "0.00"],
    ["Float Voltage / Cell", "V_float", project.batteryData.floatVpc, "V/cell", "OEM datasheet", true, "0.00"],
    ["Boost Voltage / Cell", "V_boost", project.batteryData.boostVpc, "V/cell", "OEM datasheet", true, "0.00"],
    [
      "Installed Series Cells (Electrical)",
      "N_series",
      project.batteryData.seriesCellsOverride ?? {
        formula:
          cw.cableDropSource === "percent"
            ? `=ROUNDUP((C6/(1-C8))/C9,0)`
            : `=ROUNDUP((C6+${cw.cableDropV})/C9,0)`,
        result: cw.nSeries,
      },
      "cells",
      "Strictly excludes spares",
      Boolean(project.batteryData.seriesCellsOverride),
      "0",
    ],
    ["Loose Warehouse Spare Cells / Bank", "N_spare", cw.nSparePerBank, "cells", "Procurement only", true, "0"],
    ["Order Qty per Bank", "N_order,bank", { formula: "=C12+C13", result: cw.nOrderPerBank }, "cells", `${cw.nBanks} bank(s)`, false, "0"],
    ["Total Procurement Order Qty", "N_order,total", { formula: `=C14*${project.criteria.parallelStrings}*${cw.nBanks}`, result: cw.nOrderTotal }, "cells", project.criteria.arrangement, false, "0"],
    ["Bank EOD Voltage (at terminals)", "V_EOD,bank", { formula: "=C12*C9", result: cw.vEodBank }, "V DC", "Live", false, "0.00"],
    [
      "Load Bus EOD Voltage (after cable drop)",
      "V_load,EOD",
      cw.cableDropSource === "percent"
        ? { formula: "=C16*(1-C8)", result: cw.vLoadEod }
        : { formula: `=C16-${cw.cableDropV}`, result: cw.vLoadEod },
      "V DC",
      cw.eodFail ? "FAIL: < V_min" : "PASS: >= V_min",
      false,
      "0.00",
    ],
    ["Bank Float Voltage", "V_float,bank", { formula: "=C12*C10", result: cw.vFloatBank }, "V DC", cw.floatExceedsMax ? "WARN: > V_max" : "PASS", false, "0.00"],
    ["Bank Boost Voltage", "V_boost,bank", { formula: "=C12*C11", result: cw.vBoostBank }, "V DC", cw.boostExceedsMax ? "WARN: Dropper diodes" : "PASS", false, "0.00"],
    ["Silicon Dropper Diode Estimate", "N_diode", { formula: "=ROUNDUP(MAX(0,C19-C7,C18-C7)/0.70,0)", result: cw.dropperDiodesEst }, "diodes", cw.statusMessage, false, "0"],
  ];

  cellRows.forEach(([name, sym, val, unit, note, isInp, fmt], idx) => {
    const rr = 5 + idx;
    const row = wsCell.getRow(rr);
    row.getCell(1).value = name;
    row.getCell(2).value = sym;
    row.getCell(3).value = val;
    row.getCell(4).value = unit;
    row.getCell(5).value = note;
    row.getCell(2).alignment = { horizontal: "center" };
    row.getCell(4).alignment = { horizontal: "center" };
    if (fmt) row.getCell(3).numFmt = fmt;
    for (let c = 1; c <= 5; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).font = {
        name: FONT_NAME,
        size: 9.5,
        bold: name.includes("Installed") || name.includes("Total Procurement"),
        color: { argb: c === 3 && isInp ? CLR_INPUT_INK : CLR_INK },
      };
      if (c === 3 && isInp) row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_INPUT_BG } };
    }
    if (note.startsWith("PASS") || note.startsWith("WARN") || note.startsWith("FAIL")) {
      styleStatusCell(row.getCell(5), note);
    }
  });

  // Section B: Dual-Mode Charger Sizing
  const chgHdrRow = 22;
  styleTableHeader(wsCell, chgHdrRow, ["B. Dual-Mode Battery Charger Sizing", "Symbol", "Value / Formula", "Unit", "Notes"]);
  const chgStart = chgHdrRow + 1;
  const contPool = periods.filter((p) => p.category === "continuous");
  const contSourcePeriod = [...(contPool.length > 0 ? contPool : periods)].sort(
    (a, b) => b.durationEffMin - a.durationEffMin
  )[0];
  const contDutyRow = 4 + (contSourcePeriod?.index ?? 1);
  const chgRows: Array<[string, string, ExcelJS.CellValue, string, string, boolean, string]> = [
    [
      "Continuous DC Load Current",
      "I_cont",
      { formula: `='03_Duty_Cycle'!G${contDutyRow}`, result: chg.iContA },
      "A",
      `From Tab 03 (${contSourcePeriod?.code ?? "P1"})`,
      false,
      "0.00",
    ],
    ["Selected Bank Capacity (Total)", "C_bank", result.curveMode === "rt_amps_per_plate" ? { formula: `='06_IEEE_Worksheet'!J${selRow}*${(project.batteryData.ahPerPosPlate ?? 0) * Math.max(1, Math.round(project.criteria.parallelStrings))}`, result: chg.cBankAh } : { formula: `='06_IEEE_Worksheet'!J${selRow}`, result: chg.cBankAh }, "Ah", result.curveMode === "rt_amps_per_plate" ? "Plates × Ah/plate × strings" : "From Tab 06", false, "0.00"],
    ["Charger Margin Multiplier", "1+m_chg", 1 + project.chargerAndCable.chargerMarginPct / 100, "-", `${project.chargerAndCable.chargerMarginPct}% margin`, true, "0.00"],
    ["OEM Ni-Cd Rule (0.20 × C5)", "I_batt,OEM", { formula: `=0.2*C${chgStart + 1}`, result: chg.oem02C5.iBattA }, "A", "Workbook Chg110 basis", false, "0.00"],
    ["OEM Total Design Charger Current", "I_des,OEM", { formula: `=(C${chgStart}+C${chgStart + 3})*C${chgStart + 2}`, result: chg.oem02C5.iDesignA }, "A", `Select >= ${chg.oem02C5.selectedFrameA} A`, false, "0.00"],
    ["IEEE 946 Recharge Efficiency", "K_eff", chg.ieee946.kEff, "-", "1.20 Ni-Cd / 1.10 LA", true, "0.00"],
    ["IEEE 946 Recharge Time", "t_chg", chg.ieee946.rechargeHours, "h", chg.ieee946.basis, true, "0.0"],
    [
      "IEEE 946 Recharge Current",
      "I_batt,946",
      {
        formula:
          chg.ieee946.basis === "full_capacity"
            ? `=(C${chgStart + 5}*C${chgStart + 1})/C${chgStart + 6}`
            : `=(C${chgStart + 5}*${chg.ahDischarged})/C${chgStart + 6}`,
        result: chg.ieee946.iBattA,
      },
      "A",
      "IEEE Std 946",
      false,
      "0.00",
    ],
    ["IEEE 946 Total Design Charger Current", "I_des,946", { formula: `=(C${chgStart}+C${chgStart + 7})*C${chgStart + 2}`, result: chg.ieee946.iDesignA }, "A", `Select >= ${chg.ieee946.selectedFrameA} A`, false, "0.00"],
    [
      "GOVERNING DESIGN CHARGER CURRENT",
      "I_chg,gov",
      {
        formula:
          chg.mode === "oem_02c5"
            ? `=C${chgStart + 4}`
            : chg.mode === "ieee946"
              ? `=C${chgStart + 8}`
              : `=MAX(C${chgStart + 4},C${chgStart + 8})`,
        result: chg.governingDesignA,
      },
      "A",
      `Selected Frame: ${chg.selectedFrameA} A (${chg.redundancy})`,
      false,
      "0.00",
    ],
  ];
  chgRows.forEach(([name, sym, val, unit, note, isInp, fmt], idx) => {
    const rr = chgStart + idx;
    const row = wsCell.getRow(rr);
    row.getCell(1).value = name;
    row.getCell(2).value = sym;
    row.getCell(3).value = val;
    row.getCell(4).value = unit;
    row.getCell(5).value = note;
    row.getCell(2).alignment = { horizontal: "center" };
    row.getCell(4).alignment = { horizontal: "center" };
    row.getCell(3).numFmt = fmt;
    for (let c = 1; c <= 5; c++) {
      row.getCell(c).border = name.includes("GOVERNING") ? totalBorder : thinBorder;
      row.getCell(c).font = {
        name: FONT_NAME,
        size: 9.5,
        bold: name.includes("GOVERNING"),
        color: { argb: c === 3 && isInp ? CLR_INPUT_INK : CLR_INK },
      };
      if (c === 3 && isInp) row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_INPUT_BG } };
      if (name.includes("GOVERNING")) row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_BRAND_LIGHT } };
    }
  });
  const chgGovRow = chgStart + 9;
  applyColumnWidths(wsCell, [38, 14, 18, 11, 36]);
  setupPage(wsCell, false, true);

  // =========================================================================
  // TAB 08: 08_DC_SC_&_Safety (When Any Optional Module Is Active)
  // =========================================================================
  let ventGovRef = "";
  let afBoxRef = "";
  let scTotRef = "";

  if (wsSafe) {
    styleBanner(wsSafe, "08 — DC Short-Circuit (IEEE 946), H₂ Ventilation & DC Arc Flash", subTitle, 5);
    let sr = 4;

    if (result.dcShortCircuit) {
      const sc = result.dcShortCircuit;
      styleTableHeader(wsSafe, sr++, ["A. IEEE Std 946 DC Short-Circuit Current", "Symbol", "Value / Formula", "Unit", "Notes"]);
      const st = sr;
      const scItems: Array<[string, string, ExcelJS.CellValue, string, string, boolean, string]> = [
        ["Battery Open-Circuit Voltage", "V_oc", { formula: `='07_Cell_&_Charger'!C12*${project.batteryData.ocvVpc}`, result: sc.vOcBankV }, "V DC", "Excludes spares", false, "0.00"],
        ["Battery Internal Resistance", "R_b", sc.rBattOhm, "Ω", `${sc.rCellMohm} mΩ/cell`, true, "0.00000"],
        ["Cable 2-Way Loop Resistance", "R_2", sc.rCableOhm, "Ω", "Feeder geometry", true, "0.00000"],
        ["Battery Apparent Inductance", "L_b", { formula: `=${sc.tBattMs / 1000}*C${st + 1}*1000000`, result: sc.lBattUh }, "µH", `T = ${sc.tBattMs} ms`, false, "0.00"],
        ["Cable Inductance", "L_cable", sc.lCableUh, "µH", "Input", true, "0.00"],
        ["Combined Time Constant", "T_1", { formula: `=((C${st + 3}+C${st + 4})*0.000001)/(C${st + 1}+C${st + 2})*1000`, result: sc.t1Ms }, "ms", "Peak at 5 × T_1", false, "0.00"],
        ["Time to Peak Fault Current", "t_peak", { formula: `=5*C${st + 5}`, result: sc.tPeakMs }, "ms", "IEEE 946", false, "0.00"],
        [
          "Battery Fault Current",
          "I_b",
          {
            formula:
              sc.method === "screening_10x_i1min"
                ? `=C${st}/C${st + 1}`
                : `=C${st}/(C${st + 1}+C${st + 2})`,
            result: sc.iBattScA,
          },
          "A",
          sc.method === "screening_10x_i1min" ? "IEEE 946 terminal 10 × I_1min screening" : "Analytical V_oc / (R_b + R_2)",
          false,
          "0.0",
        ],
        ["Charger Current-Limited Fault", "I_c", sc.iChargerScA, "A", `${project.optionalModules.dcShortCircuit.chargerLimitPct}% limit`, true, "0.0"],
        ["TOTAL BOLTED DC FAULT CURRENT", "I_bf,total", { formula: `=C${st + 7}+C${st + 8}`, result: sc.iBfTotalA }, "A", sc.statusMessage, false, "0.0"],
      ];
      scItems.forEach(([name, sym, val, unit, note, isInp, fmt], idx) => {
        const rr = st + idx;
        const row = wsSafe.getRow(rr);
        row.getCell(1).value = name;
        row.getCell(2).value = sym;
        row.getCell(3).value = val;
        row.getCell(4).value = unit;
        row.getCell(5).value = note;
        row.getCell(3).numFmt = fmt;
        row.getCell(2).alignment = { horizontal: "center" };
        row.getCell(4).alignment = { horizontal: "center" };
        for (let c = 1; c <= 5; c++) {
          row.getCell(c).border = name.includes("TOTAL") ? totalBorder : thinBorder;
          row.getCell(c).font = { name: FONT_NAME, size: 9.5, bold: name.includes("TOTAL"), color: { argb: c === 3 && isInp ? CLR_INPUT_INK : CLR_INK } };
          if (name.includes("TOTAL")) row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_BRAND_LIGHT } };
        }
      });
      scTotRef = `'08_DC_SC_&_Safety'!C${st + 9}`;
      sr = st + scItems.length + 1;
    }

    if (result.ventilation) {
      const v = result.ventilation;
      styleTableHeader(wsSafe, sr++, ["B. Battery Room H₂ Ventilation (IEC 62485-2 & IEEE 1635)", "Symbol", "Value / Formula", "Unit", "Notes"]);
      const vt = sr;
      const vItems: Array<[string, string, ExcelJS.CellValue, string, string, boolean, string]> = [
        [
          "Total Cells in Battery Room",
          "n_tot",
          {
            formula: `='07_Cell_&_Charger'!C12*${project.criteria.parallelStrings}*${v.nBanksInRoom}`,
            result: v.nTotalCells,
          },
          "cells",
          `${v.nBanksInRoom} bank(s) in room`,
          false,
          "0",
        ],
        ["IEC 62485-2 Float Gassing Current", "I_gas,flt", v.iGasFloatMaAh, "mA/Ah", "Normative table", true, "0.0"],
        ["IEC 62485-2 Boost Gassing Current", "I_gas,bst", v.iGasBoostMaAh, "mA/Ah", "Worst-case boost", true, "0.0"],
        ["IEC 62485-2 Airflow (Float)", "Q_IEC,flt", { formula: `=0.05*C${vt}*C${vt + 1}*${result.selectedAhPerString}*0.001`, result: v.qIecFloatM3h }, "m³/h", "H₂ ≤ 0.8%", false, "0.00"],
        ["IEC 62485-2 Airflow (Boost)", "Q_IEC,bst", { formula: `=0.05*C${vt}*C${vt + 2}*${result.selectedAhPerString}*0.001`, result: v.qIecBoostM3h }, "m³/h", "20% LEL", false, "0.00"],
        ["Natural Louver Min Free Area", "A_min", { formula: `=28*C${vt + 4}`, result: v.iecLouverFreeAreaCm2 }, "cm²", "Each inlet/outlet", false, "0.0"],
        ["IEEE 1635 Boost H₂ Rate", "H2_CFM", { formula: `=0.000269*C${vt}*(C${vt + 2}*${result.selectedAhPerString}*0.001)`, result: v.ieeeH2RateCfm }, "CFM", "At 25 °C", false, "0.0000"],
        ["IEEE 1635 Airflow", "Q_IEEE", { formula: `=(C${vt + 6}/(${v.h2LimitPct}/100))*1.69901`, result: v.qIeeeM3h }, "m³/h", `≤ ${v.h2LimitPct}% H₂`, false, "0.00"],
        ["GOVERNING EXHAUST AIRFLOW", "Q_gov", { formula: `=MAX(C${vt + 4},C${vt + 7})`, result: v.qGoverningM3h }, "m³/h", v.governingStd, false, "0.00"],
      ];
      vItems.forEach(([name, sym, val, unit, note, isInp, fmt], idx) => {
        const rr = vt + idx;
        const row = wsSafe.getRow(rr);
        row.getCell(1).value = name;
        row.getCell(2).value = sym;
        row.getCell(3).value = val;
        row.getCell(4).value = unit;
        row.getCell(5).value = note;
        row.getCell(3).numFmt = fmt;
        row.getCell(2).alignment = { horizontal: "center" };
        row.getCell(4).alignment = { horizontal: "center" };
        for (let c = 1; c <= 5; c++) {
          row.getCell(c).border = name.includes("GOVERNING") ? totalBorder : thinBorder;
          row.getCell(c).font = { name: FONT_NAME, size: 9.5, bold: name.includes("GOVERNING"), color: { argb: c === 3 && isInp ? CLR_INPUT_INK : CLR_INK } };
          if (name.includes("GOVERNING")) row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_BRAND_LIGHT } };
        }
      });
      ventGovRef = `'08_DC_SC_&_Safety'!C${vt + 8}`;
      sr = vt + vItems.length + 1;
    }

    if (result.arcFlash) {
      const af = result.arcFlash;
      styleTableHeader(wsSafe, sr++, ["C. DC Arc-Flash Screening (NFPA 70E Annex D.5 — Doan)", "Symbol", "Value / Formula", "Unit", "Notes"]);
      const at = sr;
      const afItems: Array<[string, string, ExcelJS.CellValue, string, string, boolean, string]> = [
        [
          "Open-Circuit Voltage",
          "V_oc",
          { formula: `='07_Cell_&_Charger'!C12*${project.batteryData.ocvVpc}`, result: af.vOcBankV },
          "V DC",
          "System ≤ 1000 V DC",
          false,
          "0.00",
        ],
        [
          "Bolted Fault Current",
          "I_bf",
          scTotRef ? { formula: `=${scTotRef}`, result: af.iBfTotalA } : af.iBfTotalA,
          "A",
          "Battery + charger",
          !scTotRef,
          "0.0",
        ],
        ["DC Arcing Current (0.5 × I_bf)", "I_arc", { formula: `=0.5*C${at + 1}`, result: af.iArcA }, "A", "Max-power point", false, "0.0"],
        ["Clearing Time", "t_clear", af.clearingTimeS, "s", `D = ${af.workingDistanceCm} cm`, true, "0.00"],
        ["Open-Air Incident Energy", "IE_open", { formula: `=0.01*C${at}*C${at + 2}*C${at + 3}/(${af.workingDistanceCm}^2)`, result: af.ieOpenCalCm2 }, "cal/cm²", "Doan formula", false, "0.000"],
        ["ENCLOSED / BOX INCIDENT ENERGY (3×)", "IE_box", { formula: `=3*C${at + 4}`, result: af.ieBoxCalCm2 }, "cal/cm²", af.ppeCategoryNote, false, "0.000"],
        ["Arc-Flash Boundary (Box @ 1.2)", "AFB_box", { formula: `=SQRT((0.03*C${at}*C${at + 2}*C${at + 3})/1.2)`, result: af.afbBoxCm }, "cm", "Verify TCC in ETAP/SKM", false, "0.0"],
      ];
      afItems.forEach(([name, sym, val, unit, note, isInp, fmt], idx) => {
        const rr = at + idx;
        const row = wsSafe.getRow(rr);
        row.getCell(1).value = name;
        row.getCell(2).value = sym;
        row.getCell(3).value = val;
        row.getCell(4).value = unit;
        row.getCell(5).value = note;
        row.getCell(3).numFmt = fmt;
        row.getCell(2).alignment = { horizontal: "center" };
        row.getCell(4).alignment = { horizontal: "center" };
        for (let c = 1; c <= 5; c++) {
          row.getCell(c).border = name.includes("ENCLOSED") ? totalBorder : thinBorder;
          row.getCell(c).font = { name: FONT_NAME, size: 9.5, bold: name.includes("ENCLOSED"), color: { argb: c === 3 && isInp ? CLR_INPUT_INK : CLR_INK } };
          if (name.includes("ENCLOSED")) row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_BRAND_LIGHT } };
        }
      });
      afBoxRef = `'08_DC_SC_&_Safety'!C${at + 5}`;
    }

    applyColumnWidths(wsSafe, [38, 13, 18, 11, 42]);
    setupPage(wsSafe, false, true);
  }

  // =========================================================================
  // TAB 01: 01_Cover_&_Basis (Formal EPC Introduction + Technical Data A-G + Live Executive Summary!)
  // =========================================================================
  const formal = buildFormalReportContent(project, result);
  styleBanner(wsCover, "SUBSTATION STATIONARY DC BATTERY & CHARGER SIZING CALCULATION", subTitle, 5);
  wsCover.mergeCells(3, 1, 3, 5);
  const metaLine = wsCover.getCell(3, 1);
  metaLine.value = `Consultant: ${project.meta.companyName}   |   Owner: ${project.meta.clientName || "—"}   |   Purpose: Issued for ${project.meta.purpose}   |   Date: ${project.meta.date}`;
  metaLine.font = { name: FONT_NAME, size: 9.5, italic: true, color: { argb: CLR_MUTED } };
  metaLine.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  wsCover.getRow(3).height = 18;

  // Live Executive Summary (kept at fixed rows 5..16 for clean formula traceability!)
  styleTableHeader(wsCover, 5, ["Executive Summary Parameter", "Calculated / Selected", "Unit", "Design Basis / Limit", "Status"]);
  const sumRows: Array<[string, ExcelJS.CellValue, string, string, string, string?]> = [
    ["Total Duty-Cycle Autonomy", { formula: `='03_Duty_Cycle'!F${dutyTotRow}/60`, result: result.totalDurationMin / 60 }, "h", `${periods.length} chronological periods`, "INFO", "0.00"],
    ["Peak Duty-Cycle Current", { formula: `='03_Duty_Cycle'!G${dutyTotRow}`, result: result.peakAmps }, "A", `Continuous I_cont = ${result.continuousAmps.toFixed(2)} A`, "INFO", "0.00"],
    [`Controlling Section (S${result.controllingSection})`, { formula: `='06_IEEE_Worksheet'!J${maxSecRow}`, result: result.maxSectionSubtotal }, result.unitLabel, "Max over all S = 1..N", "INFO", "0.00"],
    [`Required Battery Capacity`, { formula: `='06_IEEE_Worksheet'!J${qReqRow}`, result: result.correctedRequiredSize }, result.unitLabel, `${result.standardLabel} corrected`, "INFO", "0.00"],
    [`Selected Battery (${result.selectedModelName})`, { formula: `='06_IEEE_Worksheet'!J${selRow}`, result: selVal }, result.unitLabel, `Util: ${result.utilizationPct.toFixed(1)}%`, result.sizingStatus, "0.00"],
    ["Installed Series Cells (Electrical)", { formula: "='07_Cell_&_Charger'!C12", result: cw.nSeries }, "cells", `V_load,EOD = ${cw.vLoadEod.toFixed(2)} V`, cw.status, "0"],
    ["Total Order Qty (incl. Spares)", { formula: "='07_Cell_&_Charger'!C15", result: cw.nOrderTotal }, "cells", `${cw.nSparePerBank} loose spares/bank`, "INFO", "0"],
    ["Governing Charger Current", { formula: `='07_Cell_&_Charger'!C${chgGovRow}`, result: chg.governingDesignA }, "A", `Select >= ${chg.selectedFrameA} A frame`, "INFO", "0.00"],
  ];
  if (scTotRef && result.dcShortCircuit) {
    sumRows.push(["Total DC Bolted Fault Current", { formula: `=${scTotRef}`, result: result.dcShortCircuit.iBfTotalA }, "A", "IEEE Std 946", result.dcShortCircuit.status, "0.0"]);
  }
  if (ventGovRef && result.ventilation) {
    sumRows.push(["Governing H₂ Exhaust Airflow", { formula: `=${ventGovRef}`, result: result.ventilation.qGoverningM3h }, "m³/h", result.ventilation.governingStd, "INFO", "0.00"]);
  }
  if (afBoxRef && result.arcFlash) {
    sumRows.push(["DC Arc Flash (Box, Screening)", { formula: `=${afBoxRef}`, result: result.arcFlash.ieBoxCalCm2 }, "cal/cm²", "NFPA 70E Annex D.5", result.arcFlash.status, "0.000"]);
  }
  if (result.ups) {
    sumRows.push(["UPS Minimum Inverter Rating", { formula: "='09_UPS_Inverter'!B12", result: result.ups.inverterKva }, "kVA", `IEEE 1184 (${result.ups.eodAmps.toFixed(1)} A EOD)`, "INFO", "0.00"]);
  }

  let cr = 6;
  sumRows.forEach(([label, val, unit, basis, st, fmt]) => {
    const row = wsCover.getRow(cr);
    row.getCell(1).value = label;
    row.getCell(2).value = val;
    row.getCell(3).value = unit;
    row.getCell(4).value = basis;
    row.getCell(5).value = st;
    if (fmt) row.getCell(2).numFmt = fmt;
    row.getCell(3).alignment = { horizontal: "center" };
    for (let c = 1; c <= 5; c++) {
      row.getCell(c).border = thinBorder;
      row.getCell(c).font = { name: FONT_NAME, size: 9.5, bold: label.includes("Selected") || label.includes("Required") };
    }
    styleStatusCell(row.getCell(5), st);
    cr++;
  });

  // Section I: Introduction, Methodology & Scenario Assumption (Mirrors Uploaded Excel Introduction Sheet)
  cr += 1;
  wsCover.mergeCells(cr, 1, cr, 5);
  const introHdr = wsCover.getCell(cr, 1);
  introHdr.value = "I. INTRODUCTION, METHODOLOGY & SCENARIO ASSUMPTION";
  introHdr.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: "FFFFFFFF" } };
  introHdr.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_BRAND } };
  introHdr.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  wsCover.getRow(cr).height = 20;
  cr++;

  const introBlocks: Array<[string, string, number]> = [
    ["1.1 Purpose & Scope", `${formal.purposeParagraph} ${formal.verificationClause}`, 46],
    ["1.2 Methodology", formal.methodologySteps.map((s, idx) => `${idx + 1}) ${s}`).join("  "), 42],
    ["1.3 Scenario Assumption", formal.scenarioAssumption, 42],
  ];
  for (const [lbl, txt, h] of introBlocks) {
    wsCover.getCell(cr, 1).value = lbl;
    wsCover.getCell(cr, 1).font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: CLR_INK } };
    wsCover.getCell(cr, 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_HEADER_SUB } };
    wsCover.getCell(cr, 1).alignment = { vertical: "top", wrapText: true };
    wsCover.mergeCells(cr, 2, cr, 5);
    wsCover.getCell(cr, 2).value = txt;
    wsCover.getCell(cr, 2).font = { name: FONT_NAME, size: 9, color: { argb: CLR_INK } };
    wsCover.getCell(cr, 2).alignment = { vertical: "top", wrapText: true };
    for (let c = 1; c <= 5; c++) wsCover.getCell(cr, c).border = thinBorder;
    wsCover.getRow(cr).height = h;
    cr++;
  }

  // Section IV: Technical Data & Design Criteria (Mirrors Excel Specification 230 Sections A-E)
  cr += 1;
  wsCover.mergeCells(cr, 1, cr, 5);
  const specHdr = wsCover.getCell(cr, 1);
  specHdr.value = "IV. TECHNICAL DATA & DESIGN CRITERIA (SPECIFICATION BASIS)";
  specHdr.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: "FFFFFFFF" } };
  specHdr.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_BRAND } };
  specHdr.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  wsCover.getRow(cr).height = 20;
  cr++;

  const basisRows: Array<[string, string]> = [
    ["A. Standard", `${result.standardLabel}; IEEE Std 946; IEC 62485-2; NFPA 70E Annex D.5`],
    ["B. Network System Configuration", `${project.meta.substationVoltageKv}: ${formal.networkConfigItems.join("; ")}`],
    ["C. Design Criteria — Battery & Window", `${result.chemistryLabel} (${project.batteryData.sourceLabel}) | ${project.criteria.nominalVoltageV} V DC (${project.criteria.vMinPct}% = ${cw.vMinBus.toFixed(2)} V to ${project.criteria.vMaxPct}% = ${cw.vMaxBus.toFixed(2)} V)`],
    ["C. Design Criteria — Arrangement & Margins", `${project.criteria.arrangement.replaceAll("_", " ")} (${project.criteria.parallelStrings} str/bank) | K_d=${result.designMargin.toFixed(2)}, K_a=${result.agingFactor.toFixed(2)}, T_min=${project.criteria.minTempC} °C | V_EOD=${project.batteryData.eodvVpc.toFixed(2)} / Float=${project.batteryData.floatVpc.toFixed(2)} / Boost=${project.batteryData.boostVpc.toFixed(2)} Vpc`],
    ["D. Load Specification", formal.loadSpecNote],
    ["E. References", project.meta.references.join("; ")],
    ["F. Capacity (Calculated Required)", `${result.correctedRequiredSize.toFixed(2)} ${result.unitLabel} (Controlling Section S${result.controllingSection} = ${result.maxSectionSubtotal.toFixed(2)} ${result.unitLabel}, ${result.totalDurationMin / 60} h autonomy)`],
    ["G. Supplied Battery & Charger", `${result.selectedModelName} (${result.selectedAhTotal.toFixed(0)} Ah, Util ${result.utilizationPct.toFixed(1)}%, ${cw.nSeries} series + ${cw.nSparePerBank} spares/bank = ${cw.nOrderTotal} total) | Charger: ${chg.selectedFrameA} A (${chg.redundancy})`],
  ];
  for (const [k, v] of basisRows) {
    wsCover.getCell(cr, 1).value = k;
    wsCover.getCell(cr, 1).font = { name: FONT_NAME, size: 9, bold: true, color: { argb: CLR_INK } };
    wsCover.getCell(cr, 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_HEADER_SUB } };
    wsCover.mergeCells(cr, 2, cr, 5);
    wsCover.getCell(cr, 2).value = v;
    wsCover.getCell(cr, 2).font = { name: FONT_NAME, size: 9, color: { argb: CLR_INK } };
    wsCover.getCell(cr, 2).alignment = { vertical: "middle", wrapText: true };
    for (let c = 1; c <= 5; c++) wsCover.getCell(cr, c).border = thinBorder;
    wsCover.getRow(cr).height = v.length > 95 ? 28 : 19;
    cr++;
  }

  // Document Control Revision & Sign-Off Block
  cr += 1;
  styleTableHeader(wsCover, cr++, ["Revision", "Date", "Description", "Prepared / Checked / Approved", "Status"]);
  const revRow = wsCover.getRow(cr);
  revRow.getCell(1).value = project.meta.revision;
  revRow.getCell(2).value = project.meta.date;
  revRow.getCell(3).value = `Issued for ${project.meta.purpose} — ${project.meta.substationVoltageKv}`;
  revRow.getCell(4).value = `${project.meta.preparedBy || "—"} / ${project.meta.checkedBy || "—"} / ${project.meta.approvedBy || "—"}`;
  revRow.getCell(5).value = result.overallStatus;
  for (let c = 1; c <= 5; c++) {
    revRow.getCell(c).border = thinBorder;
    revRow.getCell(c).font = { name: FONT_NAME, size: 9.5, color: { argb: CLR_INK } };
  }
  styleStatusCell(revRow.getCell(5), result.overallStatus);

  cr += 2;
  wsCover.mergeCells(cr, 1, cr, 5);
  const disc = wsCover.getCell(cr, 1);
  disc.value =
    "DISCLAIMER: Calculation aid only. Verify all inputs against certified OEM datasheets (SAFT / FIAMM). Final design requires licensed PE / LEW sign-off and formal commercial study verification (ETAP / PowerFactory / SKM) for DC protective coordination and arc-flash PPE labeling.";
  disc.font = { name: FONT_NAME, size: 8.5, italic: true, color: { argb: CLR_MUTED } };
  disc.alignment = { wrapText: true, vertical: "middle" };
  wsCover.getRow(cr).height = 30;

  applyColumnWidths(wsCover, [38, 18, 12, 34, 14]);
  setupPage(wsCover, false, false);

  if (project.optionalModules.ups?.enabled && result.ups) {
    const input = project.optionalModules.ups;
    const upsRes = result.ups;
    const sheet = wb.addWorksheet("09_UPS_Inverter");
    setupPage(sheet, false, true);
    styleBanner(sheet, "09 — IEEE 1184 UPS & Inverter Sizing", subTitle, 3);
    applyColumnWidths(sheet, [44, 24, 14]);
    styleTableHeader(sheet, 3, ["Input Parameter", "Value", "Unit"]);
    const upsUnits: Record<(typeof upsInputs)[number][0], string> = {
      loadKw: "kW",
      powerFactor: "p.u.",
      efficiency: "p.u.",
      minDcV: "V DC",
      runtimeMin: "min",
      growthPct: "%",
    };
    upsInputs.forEach(([key, label], index) => {
      const rr = 4 + index;
      const row = sheet.getRow(rr);
      row.getCell(1).value = label;
      row.getCell(2).value = input[key];
      row.getCell(3).value = upsUnits[key];
      row.getCell(2).numFmt = key === "powerFactor" || key === "efficiency" ? "0.000" : "0.00";
      row.getCell(3).alignment = { horizontal: "center" };
      for (let c = 1; c <= 3; c++) {
        row.getCell(c).border = thinBorder;
        row.getCell(c).font = {
          name: FONT_NAME,
          size: 9.5,
          color: { argb: c === 2 ? CLR_INPUT_INK : CLR_INK },
        };
      }
      row.getCell(2).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_INPUT_BG } };
    });
    styleTableHeader(sheet, 10, ["Calculated Parameter", "Value", "Unit"]);
    const formulas = {
      designKw: "B4*(1+B9/100)",
      inverterKva: "B11/B5",
      dcKw: "B11/B6",
      eodAmps: "1000*B13/B7",
      dcKwh: "B13*B8/60",
    };
    upsOutputs.forEach(([key, label, unit], index) => {
      const rr = 11 + index;
      const row = sheet.getRow(rr);
      row.getCell(1).value = label;
      row.getCell(2).value = { formula: formulas[key], result: upsRes[key] };
      row.getCell(3).value = unit;
      row.getCell(2).numFmt = "0.00";
      row.getCell(3).alignment = { horizontal: "center" };
      const isHighlight = key === "inverterKva" || key === "eodAmps";
      for (let c = 1; c <= 3; c++) {
        row.getCell(c).border = index === upsOutputs.length - 1 ? totalBorder : thinBorder;
        row.getCell(c).font = { name: FONT_NAME, size: 9.5, bold: isHighlight, color: { argb: CLR_INK } };
        if (isHighlight) {
          row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: CLR_BRAND_LIGHT } };
        }
      }
    });
    sheet.mergeCells("A17:C17");
    const noteCell = sheet.getCell("A17");
    noteCell.value = upsBasis;
    noteCell.font = { name: FONT_NAME, size: 8.5, italic: true, color: { argb: CLR_MUTED } };
    noteCell.alignment = { wrapText: true, vertical: "middle" };
    sheet.getRow(17).height = 42;
  }
  return wb;
}

export async function downloadExcelWorkbook(project: BatteryProject, result: CalculationResult): Promise<void> {
  const wb = await buildBatteryWorkbook(project, result);
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const safeName = (project.meta.documentNo || project.meta.projectCode || "DC_Battery_Calc").replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName}_${project.meta.revision.replace(/\s+/g, "")}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
