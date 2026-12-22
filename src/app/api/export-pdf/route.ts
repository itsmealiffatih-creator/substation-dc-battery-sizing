import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import katex from "katex";
import { chromium } from "playwright-core";
import { calculateBatteryProject } from "@/lib/engine/calculate";
import { buildActiveLatexFormulas } from "@/lib/engine/formulas";
import { buildFormalReportContent, formatProseSubscriptsHtml } from "@/lib/engine/reportText";
import { BatteryProjectSchema } from "@/lib/engine/schema";
import type { BatteryProject, CalculationResult } from "@/lib/engine/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function esc(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function cssStr(s: string): string {
  return s.replaceAll("\\", "\\\\").replaceAll('"', '\\"').replaceAll("\r", "").replaceAll("\n", " ");
}

function findChromiumExecutable(): string | undefined {
  const envPath = process.env.CHROMIUM_EXECUTABLE_PATH;
  if (envPath && fs.existsSync(envPath)) return envPath;
  const userProfile = process.env.USERPROFILE || process.env.HOME || "";
  const candidates = [
    path.join(userProfile, "AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe"),
    path.join(userProfile, "AppData/Local/ms-playwright/chromium-1248/chrome-win/chrome.exe"),
    path.join(userProfile, "AppData/Local/ms-playwright/chromium_headless_shell-1248/chrome-win64/chrome-headless-shell.exe"),
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ];
  return candidates.find((p) => p && fs.existsSync(p));
}

function loadFontDataUri(relPath: string): string {
  const full = path.join(process.cwd(), "public", relPath);
  if (!fs.existsSync(full)) return "";
  return `data:font/woff2;base64,${fs.readFileSync(full).toString("base64")}`;
}

function loadSvgDataUri(relPath: string): string {
  const full = path.join(process.cwd(), "public", relPath);
  if (!fs.existsSync(full)) return "";
  return `data:image/svg+xml;base64,${fs.readFileSync(full).toString("base64")}`;
}

function inlineKatexCss(): string {
  const katexCssPath = path.join(process.cwd(), "node_modules", "katex", "dist", "katex.min.css");
  const fontsDir = path.join(process.cwd(), "node_modules", "katex", "dist", "fonts");
  let css = fs.readFileSync(katexCssPath, "utf-8");
  css = css.replace(/url\(fonts\/([^)]+)\)/g, (_m, fname: string) => {
    const clean = fname.replace(/['"]/g, "");
    const fpath = path.join(fontsDir, clean);
    if (!fs.existsSync(fpath)) return _m;
    const ext = path.extname(clean).slice(1);
    const mime = ext === "woff2" ? "font/woff2" : ext === "woff" ? "font/woff" : "font/ttf";
    return `url(data:${mime};base64,${fs.readFileSync(fpath).toString("base64")})`;
  });
  return css;
}

/**
 * Extracts exact 1-indexed PDF page numbers for named section anchors (#sec-01 .. #sec-10)
 * from Skia/Chromium PDF /Pages /Kids and /Dests dictionaries (zero external dependencies).
 */
function extractSectionPagesFromPdf(pdfBuf: Buffer): Record<string, number> {
  const raw = pdfBuf.toString("latin1");
  const pageObjToNum = new Map<number, number>();
  const kidsMatches = [...raw.matchAll(/\/Kids\s*\[([^\]]+)\]/g)];
  let pageCounter = 0;
  for (const km of kidsMatches) {
    const refs = [...km[1].matchAll(/(\d+)\s+0\s+R/g)];
    // Check if the first referenced object is a leaf /Type /Page
    if (refs.length > 0) {
      const firstObj = Number(refs[0][1]);
      const objHeaderRe = new RegExp(`(?:^|[\\r\\n])${firstObj}\\s+0\\s+obj[\\s\\S]{0,160}?\\/Type\\s*\\/Page(?!s)`);
      if (objHeaderRe.test(raw)) {
        for (const r of refs) {
          const id = Number(r[1]);
          if (!pageObjToNum.has(id)) {
            pageCounter += 1;
            pageObjToNum.set(id, pageCounter);
          }
        }
      }
    }
  }

  const out: Record<string, number> = {};
  for (const dm of raw.matchAll(/\/(sec-\d+)\s*\[\s*(\d+)\s+0\s+R/g)) {
    const secId = dm[1];
    const objId = Number(dm[2]);
    const pg = pageObjToNum.get(objId);
    if (pg) out[secId] = pg;
  }
  return out;
}

function renderDutySvg(result: CalculationResult): string {
  const periods = result.periods;
  if (periods.length === 0) return "";
  const w = 720, h = 215, padL = 56, padR = 22, padT = 20, padB = 44;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const maxAmp = Math.max(...periods.map((p) => p.amps), 10);
  const yStep = maxAmp <= 40 ? 10 : maxAmp <= 100 ? 20 : maxAmp <= 200 ? 25 : maxAmp <= 400 ? 50 : 100;
  const yMax = Math.ceil((maxAmp * 1.15) / yStep) * yStep;
  const rawW = periods.map((p) => Math.max(1.2, Math.log10(p.durationEffMin + 2) + 0.85));
  const totW = rawW.reduce((a, b) => a + b, 0);
  const xs = [padL];
  const ws: number[] = [];
  for (let i = 0; i < periods.length; i++) {
    const wi = (rawW[i] / totW) * plotW;
    ws.push(wi);
    xs.push(xs[i] + wi);
  }
  const yOf = (a: number) => padT + plotH - (a / yMax) * plotH;
  let stepD = `M ${xs[0]} ${yOf(0)}`;
  let areaD = `M ${xs[0]} ${yOf(0)}`;
  for (let i = 0; i < periods.length; i++) {
    const y = yOf(periods[i].amps);
    stepD += ` L ${xs[i]} ${y} L ${xs[i + 1]} ${y}`;
    areaD += ` L ${xs[i]} ${y} L ${xs[i + 1]} ${y}`;
  }
  stepD += ` L ${xs[periods.length]} ${yOf(0)}`;
  areaD += ` L ${xs[periods.length]} ${yOf(0)} Z`;

  const sans = "'Open Sans', 'Google Sans', 'Segoe UI', Arial, sans-serif";
  let grid = "";
  for (let v = 0; v <= yMax; v += yStep) {
    const y = yOf(v);
    grid += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="${v === 0 ? "#111827" : "#E5E7EB"}" stroke-width="${v === 0 ? 1.2 : 0.9}" />`;
    grid += `<text x="${padL - 7}" y="${y + 3.5}" text-anchor="end" font-size="9.5" font-family="${sans}" fill="#4B5563">${v}</text>`;
  }
  let labels = "";
  let cum = 0;
  labels += `<text x="${padL}" y="${padT + plotH + 16}" text-anchor="start" font-size="9.5" font-family="${sans}" fill="#4B5563">0</text>`;
  for (let i = 0; i < periods.length; i++) {
    const xm = xs[i] + ws[i] / 2;
    const yt = yOf(periods[i].amps);
    cum += periods[i].durationEffMin;
    if (i > 0) labels += `<line x1="${xs[i]}" y1="${padT}" x2="${xs[i]}" y2="${padT + plotH}" stroke="#CBD5E1" stroke-dasharray="3 3" />`;
    labels += `<text x="${xm}" y="${Math.max(padT + 10, yt - 6)}" text-anchor="middle" font-size="10" font-weight="700" font-family="${sans}" fill="#111827">${periods[i].amps.toFixed(2)} A</text>`;
    labels += `<text x="${xm}" y="${Math.min(padT + plotH - 5, yt + 16)}" text-anchor="middle" font-size="9.5" font-weight="700" font-family="${sans}" fill="#014BC0">${esc(periods[i].code)} (${periods[i].durationEffMin} m)</text>`;
    labels += `<text x="${xs[i + 1]}" y="${padT + plotH + 16}" text-anchor="${i === periods.length - 1 ? "end" : "middle"}" font-size="9.5" font-family="${sans}" fill="#4B5563">${cum.toFixed(0)} m</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;border-top:1.5px solid #111827;border-bottom:1.5px solid #111827;background:#fff;">${grid}<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#111827" stroke-width="1.2" /><path d="${areaD}" fill="#E6F0FD" fill-opacity="0.65" /><path d="${stepD}" fill="none" stroke="#015EEA" stroke-width="2.2" />${labels}<text x="${padL + plotW / 2}" y="${h - 8}" text-anchor="middle" font-size="9.5" font-family="${sans}" fill="#4B5563">Cumulative Time (compressed log-spaced axis for momentary spike legibility)</text></svg>`;
}

function mTex(tex: string): string {
  return `<span class="inline-math">${katex.renderToString(tex, {
    displayMode: false,
    throwOnError: false,
    strict: false,
  })}</span>`;
}

function buildDossierHtml(
  project: BatteryProject,
  result: CalculationResult,
  pageSize: "A4" | "A3" | "Letter" | "Legal" = "A4",
  orientation: "portrait" | "landscape" = "portrait",
  marginMm = 14
): string {
  const gsNormLatin = loadFontDataUri("fonts/google-sans-normal-latin.woff2");
  const gsNormExt = loadFontDataUri("fonts/google-sans-normal-latin-ext.woff2");
  const gsItalLatin = loadFontDataUri("fonts/google-sans-italic-latin.woff2");
  const gsItalExt = loadFontDataUri("fonts/google-sans-italic-latin-ext.woff2");
  const osNormLatin = loadFontDataUri("fonts/open-sans-normal-latin.woff2");
  const osNormExt = loadFontDataUri("fonts/open-sans-normal-latin-ext.woff2");
  const osItalLatin = loadFontDataUri("fonts/open-sans-italic-latin.woff2");
  const osItalExt = loadFontDataUri("fonts/open-sans-italic-latin-ext.woff2");
  const logoSrc = project.meta.companyLogoDataUrl || loadSvgDataUri("img/logo.svg");
  const katexCss = inlineKatexCss();
  const formulaGroups = buildActiveLatexFormulas(project);
  const formal = buildFormalReportContent(project, result);
  const narr = formal.sectionNarratives;

  const badgeCls = (s: string) => (s === "PASS" ? "badge-pass" : s === "WARN" ? "badge-warn" : "badge-fail");

  const arrangementLabel =
    project.criteria.arrangement === "1x100"
      ? "1 × 100% single battery bank (equipped with 1 charger)"
      : project.criteria.arrangement === "2x100_same_room"
        ? "2 × 100% dual battery system (equipped with 2 chargers — same battery room)"
        : "2 × 100% dual battery system (equipped with 2 chargers — separate battery rooms)";

  const secMathHtml = formulaGroups
    .map((g, idx) => {
      const eqs = g.equations
        .map((tex) => katex.renderToString(tex, { displayMode: true, throwOnError: false, strict: false }))
        .join("");
      const varRows = g.variables
        .map((v) => {
          const sym = katex.renderToString(v.symbol, { displayMode: false, throwOnError: false, strict: false });
          return `<tr><td class="sym-col">${sym}</td><td>${formatProseSubscriptsHtml(v.description)}</td><td class="r num unit-col">${esc(v.unit)}</td></tr>`;
        })
        .join("");
      return `<div class="eq-sec">
        <div class="eq-hdr"><span class="eq-num">5.${idx + 1}.</span> ${esc(g.title)}</div>
        <p class="eq-exp">${formatProseSubscriptsHtml(g.explanation)}</p>
        <div class="eq-strip">${eqs}</div>
        <div class="where-lbl">Where:</div>
        <table class="booktabs var-table">
          <thead><tr><th style="width:20%;">Symbol</th><th>Variable Description</th><th class="r" style="width:13%;">Unit</th></tr></thead>
          <tbody>${varRows}</tbody>
        </table>
      </div>`;
    })
    .join("");

  const bayRowsHtml = (["primary", "secondary", "others"] as const)
    .map((sec) => {
      const bays = result.bayGroups.filter((b) => b.section === sec);
      if (bays.length === 0) return "";
      const label =
        sec === "primary"
          ? "1. Primary / HV Switchgear Equipment"
          : sec === "secondary"
            ? "2. Secondary / P&C & SAS Panels"
            : "3. Others / Common Station Auxiliaries";
      return (
        `<tr class="lt-group"><td colspan="${3 + result.periods.length}">${label}</td></tr>` +
        bays
          .map(
            (b) =>
              `<tr><td class="num brand b">${esc(b.code)}</td><td>${esc(b.name)}</td><td class="c num">${b.bayQty}</td>${result.periods
                .map((p) => `<td class="r num">${(b.subtotalByPeriod[p.id] ?? 0).toFixed(2)}</td>`)
                .join("")}</tr>`
          )
          .join("") +
        `<tr class="lt-subtotal"><td colspan="3" class="r">Subtotal — ${label}</td>${result.periods
          .map((p) => `<td class="r num">${(result.sectionTotals[sec][p.id] ?? 0).toFixed(2)}</td>`)
          .join("")}</tr>`
      );
    })
    .join("");

  const ktRowsHtml = result.ktTable
    .map(
      (r) =>
        `<tr><td class="r num brand b">${r.durationMin.toFixed(1)}</td><td class="r num">${r.t1Min.toFixed(1)}</td><td class="r num">${r.t2Min !== null ? r.t2Min.toFixed(1) : "—"}</td><td class="r num">${r.i1Amps !== null ? r.i1Amps.toFixed(1) : "—"}</td><td class="r num">${r.i2Amps !== null ? r.i2Amps.toFixed(1) : "—"}</td><td class="r num">${r.kt1 !== null ? r.kt1.toFixed(3) : "—"}</td><td class="r num">${r.kt2 !== null ? r.kt2.toFixed(3) : "—"}</td><td class="r num b">${r.factor.toFixed(r.kind === "cell_amps" ? 3 : 4)}</td></tr>`
    )
    .join("");

  const matHtml = result.sections
    .map(
      (sec) =>
        sec.rows
          .map(
            (r) =>
              `<tr><td class="c num">S${r.section}</td><td class="c num brand b">${esc(r.periodCode)}</td><td>${esc(r.label)}</td><td class="r num">${r.aP.toFixed(2)}</td><td class="r num">${r.deltaA >= 0 ? "+" : ""}${r.deltaA.toFixed(2)}</td><td class="r num">${r.tPSMin.toFixed(1)}</td><td class="r num">${r.ratingFactor.toFixed(result.curveMode === "cell_amps" ? 3 : 4)}</td><td class="r num">${r.ttDivisor.toFixed(3)}</td><td class="r num">${r.contribution >= 0 ? "+" : ""}${r.contribution.toFixed(3)}</td></tr>`
          )
          .join("") +
        `<tr class="${sec.isControlling ? "lt-controlling" : "lt-subtotal"}"><td colspan="8" class="r">Section ${sec.section} Subtotal (${mTex(`t = ${sec.endTimeMin.toFixed(1)}\\,\\mathrm{m}`)})${sec.isControlling ? " — CONTROLLING" : ""}</td><td class="r num b">${sec.subtotal.toFixed(3)}</td></tr>`
    )
    .join("");

  const safetyTables = [
    result.dcShortCircuit
      ? `<div class="param-block"><h4><span>9.3A. IEEE 946 DC Short-Circuit</span><span class="badge ${badgeCls(result.dcShortCircuit.status)}">${result.dcShortCircuit.status}</span></h4>
          <table class="booktabs param-table">
            <thead><tr><th>Metric</th><th class="r">Result</th></tr></thead>
            <tbody>
              <tr><td>${mTex("V_{\\mathrm{oc}}")} bank</td><td class="r num">${result.dcShortCircuit.vOcBankV} V</td></tr>
              <tr><td>${mTex("R_b")} / ${mTex("R_2")}</td><td class="r num">${result.dcShortCircuit.rBattOhm.toFixed(4)} / ${result.dcShortCircuit.rCableOhm.toFixed(4)} Ω</td></tr>
              <tr><td>${mTex("T_1")} / ${mTex("t_{\\mathrm{peak}}")}</td><td class="r num">${result.dcShortCircuit.t1Ms} / ${result.dcShortCircuit.tPeakMs} ms</td></tr>
              <tr><td>${mTex("I_b")} / ${mTex("I_c")}</td><td class="r num">${result.dcShortCircuit.iBattScA} / ${result.dcShortCircuit.iChargerScA} A</td></tr>
              <tr class="lt-controlling"><td>${mTex("I_{\\mathrm{bf,total}}")}</td><td class="r num brand">${result.dcShortCircuit.iBfTotalA} A</td></tr>
            </tbody>
          </table></div>`
      : "",
    result.ventilation
      ? `<div class="param-block"><h4><span>9.3B. ${mTex("\\mathrm{H}_2")} Ventilation (IEC 62485-2 / IEEE 1635)</span></h4>
          <table class="booktabs param-table">
            <thead><tr><th>Metric</th><th class="r">Result</th></tr></thead>
            <tbody>
              <tr><td>Cells in room</td><td class="r num">${result.ventilation.nTotalCells}</td></tr>
              <tr><td>IEC Float / Boost</td><td class="r num">${result.ventilation.qIecFloatM3h} / ${result.ventilation.qIecBoostM3h} m³/h</td></tr>
              <tr><td>Net Louver Area</td><td class="r num">≥ ${result.ventilation.iecLouverFreeAreaCm2} cm²</td></tr>
              <tr><td>IEEE 1635</td><td class="r num">${result.ventilation.qIeeeM3h} m³/h</td></tr>
              <tr class="lt-controlling"><td>Governing</td><td class="r num brand">${result.ventilation.qGoverningM3h} m³/h</td></tr>
            </tbody>
          </table></div>`
      : "",
    result.arcFlash
      ? `<div class="param-block"><h4><span>9.3C. NFPA 70E D.5 DC Arc Flash</span><span class="badge ${badgeCls(result.arcFlash.status)}">${result.arcFlash.status}</span></h4>
          <table class="booktabs param-table">
            <thead><tr><th>Metric</th><th class="r">Result</th></tr></thead>
            <tbody>
              <tr><td>${mTex("I_{\\mathrm{arc}}")} (${mTex("0.5 \\cdot I_{\\mathrm{bf}}")})</td><td class="r num">${result.arcFlash.iArcA} A</td></tr>
              <tr><td>${mTex("t_{\\mathrm{clear}}")} / ${mTex("D")}</td><td class="r num">${result.arcFlash.clearingTimeS} s / ${result.arcFlash.workingDistanceCm} cm</td></tr>
              <tr><td>${mTex("\\mathrm{IE}_{\\mathrm{open}}")} air</td><td class="r num">${result.arcFlash.ieOpenCalCm2.toFixed(3)} cal/cm²</td></tr>
              <tr><td>AFB (open / box)</td><td class="r num">${result.arcFlash.afbOpenCm} / ${result.arcFlash.afbBoxCm} cm</td></tr>
              <tr class="lt-controlling"><td>${mTex("\\mathrm{IE}_{\\mathrm{box}}")} (3×)</td><td class="r num brand">${result.arcFlash.ieBoxCalCm2.toFixed(3)} cal/cm²</td></tr>
            </tbody>
          </table></div>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  const hdrLeft = cssStr(`Stationary DC Battery & Charger Calculation · ${project.meta.documentNo} (${project.meta.revision})`);
  const hdrRight = cssStr(`${project.meta.substationVoltageKv || "Substation DC"} · ${result.standardLabel}`);
  const ftrLeft = cssStr(`Detail Engineering Design (DED) — ${project.meta.projectName}`);

  const tocEntries: Array<[string, string, string]> = [
    ["sec-01", "I.", "INTRODUCTION & SCOPE"],
    ["sec-02", "II.", "DEFINITIONS"],
    ["sec-03", "III.", "CODES, STANDARDS, AND SPECIFICATIONS"],
    ["sec-04", "IV.", "TECHNICAL DATA & DESIGN CRITERIA"],
    ["sec-05", "V.", "MATHEMATICAL FORMULATION"],
    ["sec-06", "VI.", "BAY-BY-BAY DC LOAD LIST & DUTY CYCLE"],
    ["sec-07", "VII.", "OEM BATTERY DATA & CAPACITY RATING FACTOR (Kt)"],
    ["sec-08", "VIII.", `MULTI-SECTION ${result.standardLabel.toUpperCase()} SIZING WORKSHEET & SELECTION`],
    ["sec-09", "IX.", "CELL COUNT, VOLTAGE WINDOW, CHARGER & AUXILIARY SAFETY"],
    ["sec-10", "X.", "AUDIT LOG, VERIFICATION & ENGINEERING SIGN-OFF"],
  ];

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
${gsNormExt ? `@font-face{font-family:'Google Sans';src:url(${gsNormExt}) format('woff2');font-weight:400 700;font-style:normal;unicode-range:U+0100-02FF,U+2000-20CF;}` : ""}
${gsNormLatin ? `@font-face{font-family:'Google Sans';src:url(${gsNormLatin}) format('woff2');font-weight:400 700;font-style:normal;unicode-range:U+0000-00FF,U+2000-206F,U+2212;}` : ""}
${gsItalExt ? `@font-face{font-family:'Google Sans';src:url(${gsItalExt}) format('woff2');font-weight:400 700;font-style:italic;unicode-range:U+0100-02FF,U+2000-20CF;}` : ""}
${gsItalLatin ? `@font-face{font-family:'Google Sans';src:url(${gsItalLatin}) format('woff2');font-weight:400 700;font-style:italic;unicode-range:U+0000-00FF,U+2000-206F;}` : ""}
${osNormExt ? `@font-face{font-family:'Open Sans';src:url(${osNormExt}) format('woff2');font-weight:400 700;font-stretch:100%;font-style:normal;unicode-range:U+0100-02FF,U+2000-20CF;}` : ""}
${osNormLatin ? `@font-face{font-family:'Open Sans';src:url(${osNormLatin}) format('woff2');font-weight:400 700;font-stretch:100%;font-style:normal;unicode-range:U+0000-00FF,U+2000-206F,U+2212;}` : ""}
${osItalExt ? `@font-face{font-family:'Open Sans';src:url(${osItalExt}) format('woff2');font-weight:400 700;font-stretch:100%;font-style:italic;unicode-range:U+0100-02FF,U+2000-20CF;}` : ""}
${osItalLatin ? `@font-face{font-family:'Open Sans';src:url(${osItalLatin}) format('woff2');font-weight:400 700;font-stretch:100%;font-style:italic;unicode-range:U+0000-00FF,U+2000-206F;}` : ""}
${katexCss}

@page {
  size: ${pageSize} ${orientation};
  margin: ${Math.max(14, marginMm + 5)}mm ${marginMm}mm ${Math.max(12, marginMm + 2)}mm ${marginMm}mm;
  @top-left {
    content: "${hdrLeft}";
    font-family: 'Open Sans', 'Google Sans', 'Segoe UI', Arial, sans-serif;
    font-size: 7.6pt;
    font-weight: 700;
    color: #111827;
    border-bottom: 3px double #111827;
    vertical-align: bottom;
    padding-bottom: 4px;
    margin-bottom: 4mm;
  }
  @top-right {
    content: "${hdrRight}";
    font-family: 'Open Sans', 'Google Sans', 'Segoe UI', Arial, sans-serif;
    font-size: 7.6pt;
    font-weight: 700;
    color: #015EEA;
    border-bottom: 3px double #111827;
    vertical-align: bottom;
    padding-bottom: 4px;
    margin-bottom: 4mm;
  }
  @bottom-left {
    content: "${ftrLeft}";
    font-family: 'Open Sans', 'Google Sans', 'Segoe UI', Arial, sans-serif;
    font-size: 7.2pt;
    color: #4B5563;
    border-top: 0.75px solid #D1D5DB;
    vertical-align: top;
    padding-top: 4px;
  }
  @bottom-right {
    content: "Page " counter(page) " of " counter(pages);
    font-family: 'Open Sans', 'Google Sans', 'Segoe UI', Arial, sans-serif;
    font-size: 7.2pt;
    font-weight: 700;
    color: #111827;
    border-top: 0.75px solid #D1D5DB;
    vertical-align: top;
    padding-top: 4px;
  }
}

@page :first {
  margin: 14mm 14mm 14mm 14mm;
  @top-left { content: none; border: none; }
  @top-right { content: none; border: none; }
  @bottom-left { content: none; border: none; }
  @bottom-right { content: none; border: none; }
}

* { box-sizing: border-box; }
body {
  font-family: 'Google Sans', 'Open Sans', 'Segoe UI', Arial, sans-serif;
  font-variant-numeric: lining-nums tabular-nums;
  color: #111827;
  background: #fff;
  margin: 0;
  padding: 0;
  font-size: 8.8pt;
  line-height: 1.46;
}
table, .num { font-family: 'Open Sans', 'Google Sans', 'Segoe UI', Arial, sans-serif; font-variant-numeric: lining-nums tabular-nums; }
.brand { color: #015EEA; }
.b { font-weight: 700; }
.r { text-align: right; }
.c { text-align: center; }

/* PAGE 1: Formal Sharp-Edged EPC Cover Page */
.cover-page {
  height: 267mm;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.cover-top {
  display: grid;
  grid-template-columns: 96px 1fr 132px;
  border: 1.5px solid #111827;
}
.cover-top > div {
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}
.cover-top .ct-mid {
  border-left: 1.2px solid #111827;
  border-right: 1.2px solid #111827;
  font-weight: 700;
  font-size: 10.5pt;
  line-height: 1.38;
}
.cover-top img { height: 40px; max-width: 78px; object-fit: contain; }
.cover-top .ct-right { font-size: 7.4pt; font-weight: 700; color: #015EEA; line-height: 1.35; }

.cover-center {
  text-align: center;
  padding: 20px 16px;
}
.cover-center .doc-title {
  font-size: 18pt;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.02em;
  color: #111827;
  margin: 0 0 10px;
}
.cover-center .doc-no {
  font-size: 13.5pt;
  font-weight: 700;
  color: #015EEA;
  margin: 0 0 18px;
}
.cover-meta-strip {
  display: inline-grid;
  grid-template-columns: repeat(4, auto);
  border-top: 1.5px solid #111827;
  border-bottom: 1.5px solid #111827;
  background: #F9FAFB;
  font-size: 8pt;
}
.cover-meta-strip > div {
  padding: 6px 14px;
  border-left: 1px solid #E5E7EB;
  text-align: center;
}
.cover-meta-strip > div:first-child { border-left: 0; }
.cover-meta-strip span { display: block; font-size: 6.4pt; text-transform: uppercase; color: #4B5563; letter-spacing: .05em; }
.cover-meta-strip strong { color: #111827; }

.cover-rev {
  width: 100%;
  border-collapse: collapse;
  font-size: 8.2pt;
  text-align: center;
}
.cover-rev td {
  border: 1.2px solid #111827;
  padding: 6px 8px;
}
.cover-rev .sig-row td { height: 34px; }
.cover-rev .hdr-row td { background: #F9FAFB; font-weight: 700; }

/* Interior Formal Headings */
h2 {
  font-size: 10.6pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.01em;
  border-bottom: 1.5px solid #111827;
  padding-bottom: 2.5px;
  margin: 11px 0 5px;
  break-after: avoid;
}
.sec-num { color: #015EEA; margin-right: 7px; }
h3 {
  font-size: 9pt;
  font-weight: 700;
  margin: 7px 0 3px;
  color: #111827;
  break-after: avoid;
}
p { margin: 0 0 5px; text-align: justify; color: #1F2937; }
p.narr { font-size: 8.4pt; line-height: 1.44; margin: 0 0 6px; color: #374151; }

/* Sharp-Edged TOC */
.toc-box {
  border-top: 1.5px solid #111827;
  border-bottom: 1.5px solid #111827;
  background: #FAFAFA;
  padding: 7px 12px;
  margin-bottom: 9px;
}
.toc-title {
  text-align: center;
  font-size: 9.4pt;
  font-weight: 700;
  letter-spacing: .08em;
  margin: 0 0 5px;
  color: #111827;
}
.toc-row {
  display: flex;
  align-items: baseline;
  font-size: 7.9pt;
  line-height: 1.52;
  text-decoration: none;
  color: inherit;
}
.toc-row .t-num { width: 28px; font-weight: 700; color: #015EEA; flex-shrink: 0; }
.toc-row .t-lbl { font-weight: 600; color: #111827; }
.toc-row .t-dots { flex: 1; border-bottom: 1px dotted #9CA3AF; margin: 0 6px; }
.toc-row .t-pg { width: 18px; text-align: right; font-weight: 700; color: #111827; flex-shrink: 0; font-variant-numeric: lining-nums tabular-nums; }

/* Sharp-Edged Method Cards */
.meth-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  margin: 3px 0 6px;
}
.meth-item {
  border: 0.75px solid #E5E7EB;
  border-left: 3px solid #015EEA;
  background: #F9FAFB;
  padding: 4.5px 8px;
  font-size: 7.9pt;
  line-height: 1.38;
}

/* Sharp-Edged LaTeX booktabs Engineering Table System (ZERO vertical lines!) */
table.booktabs {
  width: 100%;
  border-collapse: collapse;
  border-top: 1.5px solid #111827;
  border-bottom: 1.5px solid #111827;
  font-size: 7.6pt;
  margin-bottom: 7px;
  background: #fff;
}
table.booktabs thead tr:last-child th {
  border-bottom: 0.9px solid #111827;
}
table.booktabs th {
  border-left: 0;
  border-right: 0;
  background: #FFFFFF;
  color: #111827;
  font-size: 6.7pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 4px 5px;
  text-align: left;
  vertical-align: bottom;
}
table.booktabs td {
  border-left: 0;
  border-right: 0;
  border-bottom: 0.5px solid #E5E7EB;
  padding: 3.2px 5px;
  vertical-align: top;
  color: #1F2937;
}
table.booktabs tbody tr:last-child td { border-bottom: 0; }
table.booktabs tr { break-inside: avoid; }
table.booktabs tr.lt-group td {
  background: #F9FAFB;
  border-top: 0.75px solid #9CA3AF;
  border-bottom: 0.75px solid #D1D5DB;
  font-weight: 700;
  color: #111827;
}
table.booktabs tr.lt-subtotal td {
  background: #F9FAFB;
  border-top: 0.75px solid #9CA3AF;
  border-bottom: 0.75px solid #9CA3AF;
  font-weight: 600;
  color: #111827;
}
table.booktabs tr.lt-controlling td,
table.booktabs tr.lt-total td {
  background: #E6F0FD;
  border-top: 1px solid #111827;
  border-bottom: 1px solid #111827;
  font-weight: 700;
  color: #111827;
}

/* Section V: Formula Subsection + Explanation + Variable Nomenclature Table */
.eq-sec {
  border-left: 2.5px solid #015EEA;
  padding-left: 9px;
  margin-bottom: 10px;
  break-inside: avoid;
}
.eq-hdr { font-size: 8.7pt; font-weight: 700; color: #111827; margin-bottom: 3px; }
.eq-num { color: #015EEA; margin-right: 4px; }
.eq-exp { font-size: 7.8pt; line-height: 1.4; color: #374151; margin: 0 0 4px; text-align: justify; }
.eq-strip {
  border-top: 0.75px solid #E5E7EB;
  border-bottom: 0.75px solid #E5E7EB;
  background: #FAFAFA;
  padding: 3px 8px;
  margin-bottom: 4px;
}
.katex-display { margin: 2px 0 !important; font-size: 0.80em; }
.where-lbl { font-size: 7pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #4B5563; margin: 2px 0 2px; }
table.var-table { font-size: 7.2pt; margin-bottom: 3px; }
table.var-table th { font-size: 6.4pt; padding: 2.5px 4px; }
table.var-table td { padding: 2px 4px; line-height: 1.32; }
table.var-table .sym-col { white-space: nowrap; font-weight: 600; color: #111827; }
table.var-table .unit-col { white-space: nowrap; color: #4B5563; font-weight: 600; }
table.var-table .katex { font-size: 0.96em; }

/* Badges, Parameter Grids & Flags (All Sharp Edges) */
.badge { display: inline-block; padding: 1px 5px; font-size: 6.6pt; font-weight: 700; text-transform: uppercase; }
.badge-pass { background: #DCFCE7; color: #166534; border: 0.75px solid #BBF7D0; }
.badge-warn { background: #FEF3C7; color: #92400E; border: 0.75px solid #FDE68A; }
.badge-fail { background: #FEE2E2; color: #991B1B; border: 0.75px solid #FECACA; }

.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; break-inside: avoid; margin-bottom: 8px; }
.grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; break-inside: avoid; margin-bottom: 8px; }
.param-block { break-inside: avoid; }
.param-block h4 { margin: 0 0 3px; font-size: 7.4pt; font-weight: 700; text-transform: uppercase; color: #111827; display: flex; justify-content: space-between; align-items: center; }
table.param-table { font-size: 7.2pt; margin-bottom: 0; }
table.param-table th { font-size: 6.3pt; padding: 2.5px 4px; }
table.param-table td { padding: 2.2px 4px; }

.summary-strip {
  border-top: 1.5px solid #111827;
  border-bottom: 1.5px solid #111827;
  background: #F9FAFB;
  padding: 5px 8px;
  font-size: 7.6pt;
  display: flex;
  justify-content: space-between;
  align-items: center;
  break-inside: avoid;
  margin-bottom: 7px;
}
.flag { padding: 3.5px 7px; font-size: 7.2pt; margin-bottom: 3px; border: 0.75px solid #D1D5DB; border-left: 3px solid #015EEA; line-height: 1.35; break-inside: avoid; }
.flag-WARN { background: #FEF3C7; border-color: #FDE68A; border-left-color: #D97706; color: #92400E; }
.flag-FAIL { background: #FEE2E2; border-color: #FECACA; border-left-color: #991B1B; color: #991B1B; }
.flag-INFO { background: #F9FAFB; color: #374151; }
.disc { font-size: 6.9pt; color: #6B7280; margin-top: 6px; line-height: 1.38; font-style: italic; }
ul.clean-list { margin: 2px 0 6px; padding-left: 18px; font-size: 8.1pt; }
ul.clean-list li { margin-bottom: 2px; color: #1F2937; }
.pb { break-before: page; }

/* Balanced front-matter density so Page 2 (TOC+I+II) and Page 3 (III+IV) never spill a 1-row orphan */
.p2-front .toc-box { padding: 5px 10px; margin-bottom: 6px; }
.p2-front .toc-title { font-size: 9pt; margin-bottom: 3px; }
.p2-front .toc-row { font-size: 7.5pt; line-height: 1.4; }
.p2-front h2 { margin: 7px 0 3px; font-size: 10pt; }
.p2-front h3 { margin: 5px 0 2px; font-size: 8.6pt; }
.p2-front p.narr { font-size: 7.9pt; line-height: 1.36; margin: 0 0 4px; }
.p2-front .meth-grid { gap: 4px; margin: 2px 0 4px; }
.p2-front .meth-item { padding: 3.5px 7px; font-size: 7.5pt; line-height: 1.32; }
.p2-front table.booktabs { font-size: 7.4pt; margin-bottom: 3px; }
.p2-front table.booktabs th { padding: 3px 5px; }
.p2-front table.booktabs td { padding: 2.5px 5px; line-height: 1.32; }

.p3-spec h2 { margin: 7px 0 3px; font-size: 9.8pt; }
.p3-spec h3 { margin: 4.5px 0 2px; font-size: 8.4pt; }
.p3-spec p.narr { font-size: 7.7pt; line-height: 1.35; margin: 0 0 3.5px; }
.p3-spec ul.clean-list { font-size: 7.6pt; margin: 1px 0 4px; }
.p3-spec ul.clean-list li { margin-bottom: 1px; }
.p3-spec table.booktabs { font-size: 7.2pt; margin-bottom: 4px; }
.p3-spec table.booktabs th { padding: 2.5px 4.5px; font-size: 6.4pt; }
.p3-spec table.booktabs td { padding: 2.1px 4.5px; line-height: 1.28; }
</style>
</head>
<body>
  <!-- PAGE 1: FORMAL EPC COVER SHEET -->
  <div class="cover-page">
    <div class="cover-top">
      <div>${logoSrc ? `<img src="${logoSrc}" alt="" />` : ""}</div>
      <div class="ct-mid">
        <div>Detail Engineering Design (DED)</div>
        <div>${esc(project.meta.projectName)}</div>
        <div style="font-size:9pt;font-weight:600;color:#374151;">${esc(project.meta.substationVoltageKv || "Substation DC Auxiliary System")}</div>
      </div>
      <div class="ct-right">
        <div>${esc(project.meta.companyName)}</div>
      </div>
    </div>

    <div class="cover-center">
      <div class="doc-title">Stationary DC Battery &amp; Charger Sizing Calculation</div>
      <div class="doc-no">${esc(project.meta.documentNo)}</div>
      <div class="cover-meta-strip">
        <div><span>Standard</span><strong>${esc(result.standardLabel)}</strong></div>
        <div><span>Nominal DC</span><strong>${project.criteria.nominalVoltageV} V DC</strong></div>
        <div><span>Selected Bank</span><strong>${esc(result.selectedModelName)}</strong></div>
        <div><span>Status</span><strong><span class="badge ${badgeCls(result.overallStatus)}">${result.overallStatus}</span></strong></div>
      </div>
      ${project.batteryData.isTemplateData ? `<div class="flag flag-WARN" style="max-width:460px;margin:18px auto 0;text-align:left;"><strong>TEMPLATE NOTICE:</strong> Starter battery/load data active. Verify against certified SAFT / FIAMM OEM datasheets prior to IFA/IFC issue.</div>` : ""}
    </div>

    <table class="cover-rev">
      <tr class="sig-row">
        <td style="width:18%;"></td><td style="width:16%;"></td><td style="width:22%;"></td><td style="width:22%;"></td><td style="width:22%;"></td>
      </tr>
      <tr>
        <td><strong>${esc(project.meta.revision)}</strong><br /><span style="font-style:italic;font-size:7.4pt;">(Issued for ${esc(project.meta.purpose)})</span></td>
        <td class="num">${esc(project.meta.date)}</td>
        <td><strong>${esc(project.meta.preparedBy || "—")}</strong></td>
        <td><strong>${esc(project.meta.checkedBy || "—")}</strong></td>
        <td><strong>${esc(project.meta.approvedBy || "—")}</strong></td>
      </tr>
      <tr class="hdr-row">
        <td rowspan="2">Revision</td>
        <td rowspan="2">Date</td>
        <td>Prepared By</td>
        <td>Checked By</td>
        <td>Approved By</td>
      </tr>
      <tr class="hdr-row">
        <td colspan="2">${esc(project.meta.companyName)}</td>
        <td>${esc(project.meta.clientName || "Owner / Company")}</td>
      </tr>
    </table>
  </div>

  <!-- PAGE 2: TABLE OF CONTENTS + SECTIONS I & II -->
  <div class="pb p2-front">
  <div class="toc-box">
    <div class="toc-title">TABLE OF CONTENTS</div>
    ${tocEntries
      .map(
        ([secId, num, lbl]) =>
          `<a href="#${secId}" class="toc-row"><span class="t-num">${num}</span><span class="t-lbl">${esc(lbl)}</span><span class="t-dots"></span><span class="t-pg" data-toc-pg="${secId}">—</span></a>`
      )
      .join("")}
  </div>

  <h2 id="sec-01"><span class="sec-num">I.</span>INTRODUCTION &amp; SCOPE</h2>
  <h3>1.1. Purpose &amp; Scope</h3>
  <p class="narr">${esc(formal.purposeParagraph)}</p>
  <p class="narr">${esc(formal.verificationClause)}</p>

  <h3>1.2. Calculation Methodology</h3>
  <p class="narr">The battery and charger sizing workflow progresses through four sequential engineering stages so load data, duty-cycle durations, and manufacturer curves remain traceable end to end:</p>
  <div class="meth-grid">
    ${formal.methodologySteps.map((s, i) => `<div class="meth-item"><strong class="brand">Step ${i + 1}.</strong> ${esc(s)}</div>`).join("")}
  </div>

  <h3>1.3. Fault &amp; Scenario Assumption</h3>
  <p class="narr">${esc(formal.scenarioAssumption)}</p>

  <h2 id="sec-02"><span class="sec-num">II.</span>DEFINITIONS</h2>
  <p class="narr">${esc(narr.sec02)}</p>
  <table class="booktabs">
    <thead><tr><th style="width:23%;">Term</th><th>Contractual &amp; Engineering Definition</th></tr></thead>
    <tbody>
      ${formal.definitions.map((d) => `<tr><td class="b">${esc(d.term)}</td><td style="text-align:justify;">${esc(d.definition)}</td></tr>`).join("")}
    </tbody>
  </table>
  </div>

  <!-- PAGE 3: SECTIONS III & IV -->
  <div class="pb p3-spec">
  <h2 id="sec-03"><span class="sec-num">III.</span>CODES, STANDARDS, AND SPECIFICATIONS</h2>
  <p class="narr">${esc(narr.sec03)}</p>
  <table class="booktabs">
    <thead><tr><th style="width:27%;">Document Number</th><th>Document Title</th></tr></thead>
    <tbody>
      ${formal.standardsTable.map((r) => `<tr><td class="b">${esc(r.code)}</td><td>${esc(r.title)}</td></tr>`).join("")}
    </tbody>
  </table>

  <h2 id="sec-04"><span class="sec-num">IV.</span>TECHNICAL DATA &amp; DESIGN CRITERIA</h2>
  <p class="narr">${esc(narr.sec04)}</p>

  <h3>4.1. Governing Standards (A. Standard)</h3>
  <ul class="clean-list">
    <li><strong>${esc(result.standardLabel)}</strong> — ${result.standard === "ieee1115" ? "Sizing Nickel-Cadmium Batteries for Stationary Applications" : "Sizing Lead-Acid Batteries for Stationary Applications"}</li>
    <li><strong>IEEE Std 946</strong> — Design of DC Power Systems for Stationary Applications (Cell Window, Dropper Diodes, Charger &amp; DC Short-Circuit)</li>
  </ul>

  <h3>4.2. Network System Configuration (B. Network System Configuration)</h3>
  <p class="narr" style="margin-bottom:2px;"><strong>Configuration &amp; Number of Feeders — ${esc(project.meta.substationVoltageKv || "Substation")}:</strong></p>
  <ul class="clean-list">
    ${formal.networkConfigItems.map((it) => `<li>${esc(it)}</li>`).join("")}
  </ul>

  <h3>4.3. Design Criteria (C. Design Criteria)</h3>
  <table class="booktabs">
    <thead><tr><th style="width:36%;">Design Parameter</th><th>Adopted Engineering Basis</th></tr></thead>
    <tbody>
      <tr><td class="b">Type of Battery</td><td>${esc(result.chemistryLabel)}</td></tr>
      <tr><td class="b">Nominal System Voltage (${mTex("V_n")})</td><td class="num">${project.criteria.nominalVoltageV} Volt DC</td></tr>
      <tr><td class="b">Maximum System Voltage (${mTex("V_{\\mathrm{max}}")})</td><td class="num">${result.cellWindow.vMaxBus.toFixed(2)} Volt (+${(project.criteria.vMaxPct - 100).toFixed(0)}%)</td></tr>
      <tr><td class="b">Minimum System Voltage (${mTex("V_{\\mathrm{min}}")})</td><td class="num">${result.cellWindow.vMinBus.toFixed(2)} Volt (-${(100 - project.criteria.vMinPct).toFixed(0)}%)</td></tr>
      <tr><td class="b">System Arrangement</td><td>${esc(arrangementLabel)} · ${project.criteria.parallelStrings} string(s)/bank</td></tr>
      <tr><td class="b">Calculation Principle</td><td class="num">${Math.round((result.designMargin - 1) * 100)}% Design Margin (${mTex(`K_d = ${result.designMargin.toFixed(2)}`)}) · ${Math.round((result.agingFactor - 1) * 100)}% Aging Factor (${mTex(`K_a = ${result.agingFactor.toFixed(2)}`)})</td></tr>
      <tr><td class="b">Temperature Correction Basis</td><td class="num">${mTex(`T_{\\mathrm{min}} = ${project.criteria.minTempC}\\,^{\\circ}\\mathrm{C}`)} (OEM Ref ${project.criteria.refTempC} °C) · ${result.standard === "ieee485" ? `IEEE 485 Table 1 ${mTex(`T_f = ${result.tempFactorIeee485.toFixed(3)}`)}` : `IEEE 1115 per-period ${mTex("T_t(T_{\\mathrm{min}}, T_{P,S})")} divisor ≤ 1.00`}</td></tr>
      <tr><td class="b">End-of-Discharge Cell Voltage (${mTex("V_{\\mathrm{EOD}}")})</td><td class="num">${project.batteryData.eodvVpc.toFixed(2)} V/cell (Float ${project.batteryData.floatVpc.toFixed(2)} V/cell · Boost ${project.batteryData.boostVpc.toFixed(2)} V/cell)</td></tr>
      <tr><td class="b">Number of Cells</td><td class="num"><strong>${result.cellWindow.nSeries} installed series cells</strong>/bank (+ ${result.cellWindow.nSparePerBank} loose spares = ${result.cellWindow.nOrderPerBank}/bank · ${result.cellWindow.nOrderTotal} total order qty)</td></tr>
      <tr><td class="b">OEM Battery Datasheet Reference</td><td>${esc(project.batteryData.sourceLabel)}</td></tr>
    </tbody>
  </table>

  <h3>4.4. Load Specification (D), Capacity Summary (F) &amp; Supplied Battery (G)</h3>
  <p class="narr">${esc(formal.loadSpecNote)}</p>
  <table class="booktabs">
    <thead><tr><th>Summary Parameter</th><th class="r">Calculated / Supplied</th><th class="c">Unit</th><th class="c">Compliance</th></tr></thead>
    <tbody>
      <tr><td>Minimum Required Battery Capacity (F. Capacity)</td><td class="r num b brand">${result.correctedRequiredSize.toFixed(2)}</td><td class="c">${esc(result.unitLabel)}</td><td class="c">—</td></tr>
      <tr class="lt-controlling"><td>Supplied Battery Bank — ${esc(result.selectedModelName)} (G. Supplied Battery)</td><td class="r num b">${result.curveMode === "rt_amps_per_plate" ? result.selectedPosPlates : result.selectedAhTotal.toFixed(0)}</td><td class="c">${esc(result.unitLabel)}</td><td class="c"><span class="badge ${badgeCls(result.sizingStatus)}">${result.sizingStatus} (${result.utilizationPct.toFixed(1)}%)</span></td></tr>
      <tr><td>Governing Battery Charger Rating (${esc(result.charger.governingMethod)})</td><td class="r num b">${result.charger.governingDesignA.toFixed(2)} → ${result.charger.selectedFrameA}</td><td class="c">A DC</td><td class="c">${esc(result.charger.redundancy)}</td></tr>
    </tbody>
  </table>
  </div>

  <!-- SECTION V — MATHEMATICAL FORMULATION WITH EXPLANATIONS & VARIABLE TABLES -->
  <div class="pb"></div>
  <h2 id="sec-05"><span class="sec-num">V.</span>MATHEMATICAL FORMULATION</h2>
  <p class="narr">${esc(narr.sec05)}</p>
  ${secMathHtml}

  <!-- SECTION VI — BAY-BY-BAY DC LOAD SUMMARY & DUTY-CYCLE DIAGRAM -->
  <div class="pb"></div>
  <h2 id="sec-06"><span class="sec-num">VI.</span>BAY-BY-BAY DC LOAD LIST &amp; DUTY CYCLE</h2>
  <p class="narr">${esc(narr.sec06)}</p>
  <h3>6.1. Bay-by-Bay DC Load Summary</h3>
  <table class="booktabs">
    <thead><tr><th>Code</th><th>Bay / Equipment Group</th><th class="c">Bays</th>${result.periods.map((p) => `<th class="r">${mTex(`I_{${p.code}}`)} (A)</th>`).join("")}</tr></thead>
    <tbody>
      ${bayRowsHtml}
      <tr class="lt-total"><td colspan="3" class="r">TOTAL PERIOD CURRENT (A)</td>${result.periods.map((p) => `<td class="r num">${p.amps.toFixed(2)}</td>`).join("")}</tr>
    </tbody>
  </table>

  <h3>6.2. Duty-Cycle Step Diagram</h3>
  <p class="narr">${esc(narr.sec06Chart)}</p>
  ${renderDutySvg(result)}

  <!-- SECTION VII & VIII — OEM Kt & MULTI-SECTION WORKSHEET -->
  <div class="pb"></div>
  <h2 id="sec-07"><span class="sec-num">VII.</span>OEM BATTERY DATA &amp; CAPACITY RATING FACTOR (${mTex("K_t")})</h2>
  <p class="narr">${formatProseSubscriptsHtml(narr.sec07)}</p>
  <table class="booktabs">
    <thead><tr><th class="r">Target ${mTex("t")} (m)</th><th class="r">${mTex("t_1")}</th><th class="r">${mTex("t_2")}</th><th class="r">${mTex("I_1")} (A)</th><th class="r">${mTex("I_2")} (A)</th><th class="r">Factor 1</th><th class="r">Factor 2</th><th class="r">Resolved</th></tr></thead>
    <tbody>${ktRowsHtml}</tbody>
  </table>

  <h2 id="sec-08"><span class="sec-num">VIII.</span>MULTI-SECTION ${esc(result.standardLabel.toUpperCase())} WORKSHEET &amp; SELECTION</h2>
  <p class="narr">${formatProseSubscriptsHtml(narr.sec08)}</p>
  <table class="booktabs">
    <thead><tr><th class="c">Sec</th><th class="c">Per</th><th>Description</th><th class="r">${mTex("A_p")}</th><th class="r">${mTex("\\Delta A")}</th><th class="r">${mTex("T_{P,S}")}</th><th class="r">Factor</th><th class="r">${mTex("T_t")}</th><th class="r">Contrib</th></tr></thead>
    <tbody>${matHtml}</tbody>
  </table>
  <div class="summary-strip">
    <div class="num">Uncorrected ${result.uncorrectedSize.toFixed(2)} × ${mTex("T_f")} ${result.standard === "ieee485" ? result.tempFactorIeee485.toFixed(3) : "1.000"} × ${mTex("K_d")} ${result.designMargin.toFixed(2)} × ${mTex("K_a")} ${result.agingFactor.toFixed(2)} = <strong class="brand">${result.correctedRequiredSize.toFixed(2)} ${esc(result.unitLabel)}</strong></div>
    <div class="num">Selected: <strong>${result.curveMode === "rt_amps_per_plate" ? `${result.selectedPosPlates} pl` : `${result.selectedAhTotal.toFixed(0)} Ah`}</strong> (${result.utilizationPct.toFixed(1)}%) <span class="badge ${badgeCls(result.sizingStatus)}">${result.sizingStatus}</span></div>
  </div>

  <!-- SECTION IX & X — CELL WINDOW, CHARGER, AUXILIARY SAFETY & AUDIT LOG -->
  <div class="pb"></div>
  <h2 id="sec-09"><span class="sec-num">IX.</span>CELL COUNT, VOLTAGE WINDOW, CHARGER &amp; SAFETY</h2>
  <p class="narr">${esc(narr.sec09)}</p>
  <div class="grid2">
    <div class="param-block">
      <h4><span>9.1. Cell Window (IEEE 946)</span><span class="badge ${badgeCls(result.cellWindow.status)}">${result.cellWindow.status}</span></h4>
      <table class="booktabs param-table">
        <thead><tr><th>Parameter</th><th class="r">Value</th></tr></thead>
        <tbody>
          <tr><td>Installed Series (${mTex("N_{\\mathrm{series}}")})</td><td class="r num b">${result.cellWindow.nSeries} cells</td></tr>
          <tr><td>Loose Spares / Bank</td><td class="r num">${result.cellWindow.nSparePerBank} cells</td></tr>
          <tr class="lt-controlling"><td>Total Order Qty (${result.cellWindow.nBanks} bank)</td><td class="r num b brand">${result.cellWindow.nOrderTotal} cells</td></tr>
          <tr><td>Bank / Load EOD (${result.cellWindow.cableDropPct}% drop)</td><td class="r num">${result.cellWindow.vEodBank} / ${result.cellWindow.vLoadEod} V</td></tr>
          <tr><td>Bank Float / Boost</td><td class="r num">${result.cellWindow.vFloatBank} / ${result.cellWindow.vBoostBank} V</td></tr>
          <tr><td>Dropper Diodes (0.70 V/stage)</td><td class="r num">${result.cellWindow.needDropperDiodes ? `~${result.cellWindow.dropperDiodesEst} stages (${result.cellWindow.dropperVReq} V)` : "None"}</td></tr>
        </tbody>
      </table>
    </div>
    <div class="param-block">
      <h4>9.2. Charger Sizing (${esc(result.charger.redundancy)})</h4>
      <table class="booktabs param-table">
        <thead><tr><th>Parameter</th><th class="r">Value</th></tr></thead>
        <tbody>
          <tr><td>Continuous Load (${mTex("I_{\\mathrm{cont}}")})</td><td class="r num">${result.charger.iContA.toFixed(2)} A</td></tr>
          <tr><td>OEM ${mTex("0.2 \\times C")} (design)</td><td class="r num">${result.charger.oem02C5.iDesignA.toFixed(2)} A → <strong>${result.charger.oem02C5.selectedFrameA} A</strong></td></tr>
          <tr><td>IEEE 946 (design)</td><td class="r num">${result.charger.ieee946.iDesignA.toFixed(2)} A → <strong>${result.charger.ieee946.selectedFrameA} A</strong></td></tr>
          <tr class="lt-controlling"><td>${esc(result.charger.governingMethod)}</td><td class="r num brand">${result.charger.selectedFrameA} A</td></tr>
          <tr><td>Ripple Limit</td><td class="r num">${esc(result.charger.rippleLimitPct)}</td></tr>
        </tbody>
      </table>
    </div>
  </div>
  ${safetyTables ? `<div class="grid3">${safetyTables}</div>` : ""}

  <h2 id="sec-10"><span class="sec-num">X.</span>AUDIT LOG &amp; ENGINEERING DISCLAIMER</h2>
  <p class="narr">${esc(narr.sec10)}</p>
  ${result.auditFlags.map((f) => `<div class="flag flag-${f.severity}"><strong>[${esc(f.code)}]</strong> ${esc(f.message)}</div>`).join("")}
  <p class="disc">Engineering calculation aid aligned to IEEE Std 1115-2014, IEEE Std 485-2020, IEEE Std 946, IEC 60623, IEC 60896, IEC 62485-2, IEEE Std 1635 / ASHRAE 21, and NFPA 70E Annex D.5. Does not replace licensed PE / LEW sign-off, certified project OEM datasheets, or formal commercial studies (ETAP / DIgSILENT PowerFactory / SKM).</p>
</body>
</html>`;
}

export async function POST(req: Request) {
  let body: {
    project?: unknown;
    pageSize?: string;
    orientation?: string;
    marginMm?: number;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = BatteryProjectSchema.safeParse(body.project);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid project payload.", issues: parsed.error.issues }, { status: 400 });
  }

  const allowedSizes = ["A4", "A3", "Letter", "Legal"] as const;
  const pageSize = allowedSizes.includes(body.pageSize as (typeof allowedSizes)[number])
    ? (body.pageSize as "A4" | "A3" | "Letter" | "Legal")
    : "A4";
  const orientation = body.orientation === "landscape" ? "landscape" : "portrait";
  const marginMm =
    typeof body.marginMm === "number" && body.marginMm >= 8 && body.marginMm <= 30
      ? body.marginMm
      : 14;

  const project = parsed.data as BatteryProject;
  const result = calculateBatteryProject(project);
  const html = buildDossierHtml(project, result, pageSize, orientation, marginMm);

  let execPath = findChromiumExecutable();
  let launchArgs: string[] = [];
  if (!execPath) {
    const sparticuz = (await import("@sparticuz/chromium")).default;
    execPath = await sparticuz.executablePath();
    launchArgs = sparticuz.args;
  }

  const browser = await chromium.launch({
    headless: true,
    args: launchArgs,
    ...(execPath ? { executablePath: execPath } : {}),
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);

    // Pass 1: Render PDF to measure exact 1-indexed page numbers of every section (#sec-01..#sec-10)
    const pass1Buf = await page.pdf({
      format: pageSize,
      landscape: orientation === "landscape",
      printBackground: true,
      preferCSSPageSize: true,
    });
    const pageMap = extractSectionPagesFromPdf(pass1Buf);

    // Pass 2: Inject exact measured page numbers into TOC and emit final PDF
    await page.evaluate((map) => {
      document.querySelectorAll<HTMLElement>("[data-toc-pg]").forEach((el) => {
        const key = el.getAttribute("data-toc-pg") || "";
        if (map[key]) el.textContent = String(map[key]);
      });
    }, pageMap);

    const finalBuf = await page.pdf({
      format: pageSize,
      landscape: orientation === "landscape",
      printBackground: true,
      preferCSSPageSize: true,
    });

    const safeName = (project.meta.documentNo || project.meta.projectCode || "DC_Battery_Calc").replace(
      /[^a-zA-Z0-9_-]/g,
      "_"
    );
    return new NextResponse(Buffer.from(finalBuf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeName}.pdf"`,
      },
    });
  } finally {
    await browser.close();
  }
}
