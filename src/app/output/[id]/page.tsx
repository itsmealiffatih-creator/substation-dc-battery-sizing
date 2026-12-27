"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Loader2,
  Printer,
} from "lucide-react";
import katex from "katex";
import { calculateBatteryProject } from "@/lib/engine/calculate";
import { buildActiveLatexFormulas } from "@/lib/engine/formulas";
import { createGis150SampleProject } from "@/lib/engine/presets";
import { buildFormalReportContent, formatProseSubscriptsHtml } from "@/lib/engine/reportText";
import type { BatteryProject, LoadSection } from "@/lib/engine/types";
import { downloadExcelWorkbook } from "@/lib/export/excelExport";
import { exportProjectJson, getProject, saveProject } from "@/lib/storage/projects";
import { UpsReport } from "@/components/output/UpsReport";
import { EngineeringDashboardView } from "@/components/output/EngineeringDashboard";
import {
  DEFAULT_PDF_PAGE_CONFIG,
  PDF_MARGIN_MM,
  PdfDynamicPrintStyle,
  PdfPageSheet,
  PdfPageToolbar,
  type PdfPageConfig,
} from "@/components/output/PdfPageSheet";
import { DutyCycleSvgChart } from "@/components/output/DutyCycleSvgChart";
import { MathSym } from "@/components/ui/MathSym";

type OutputViewMode = "engineering" | "pdf";

export default function OutputReportPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "gis-150kv-sample";
  const [project, setProject] = useState<BatteryProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingXlsx, setExportingXlsx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<OutputViewMode>("engineering");
  const [pdfConfig, setPdfConfig] = useState<PdfPageConfig>(DEFAULT_PDF_PAGE_CONFIG);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let found = await getProject(id);
      if (!found) {
        found = createGis150SampleProject(id);
        await saveProject(found);
      }
      if (!cancelled) {
        setProject(found);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const { result, formulas, formal, errorMsg } = useMemo(() => {
    if (!project) return { result: null, formulas: [], formal: null, errorMsg: null };
    try {
      const calc = calculateBatteryProject(project);
      return {
        result: calc,
        formulas: buildActiveLatexFormulas(project),
        formal: buildFormalReportContent(project, calc),
        errorMsg: null,
      };
    } catch (e) {
      return {
        result: null,
        formulas: [],
        formal: null,
        errorMsg: e instanceof Error ? e.message : String(e),
      };
    }
  }, [project]);

  const handleExcel = async () => {
    if (!project || !result) return;
    setExportingXlsx(true);
    try {
      await downloadExcelWorkbook(project, result);
    } finally {
      setExportingXlsx(false);
    }
  };

  const handlePdf = async () => {
    if (!project) return;
    setPdfNotice(null);
    setExportingPdf(true);
    try {
      const resp = await fetch("/api/export-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project,
          pageSize: pdfConfig.size,
          orientation: pdfConfig.orientation,
          marginMm: PDF_MARGIN_MM[pdfConfig.margin].mm,
        }),
      });
      if (!resp.ok) {
        throw new Error(`PDF server unavailable (${resp.status}) — opening browser Print to PDF.`);
      }
      const blob = await resp.blob();
      const safeName = (project.meta.documentNo || project.meta.projectCode || "DC_Battery_Calc").replace(
        /[^a-zA-Z0-9_-]/g,
        "_"
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeName}_${project.meta.revision.replace(/\s+/g, "")}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPdfNotice(err instanceof Error ? err.message : "Fallback to Print → Save as PDF.");
      setTimeout(() => window.print(), 200);
    } finally {
      setExportingPdf(false);
    }
  };

  if (loading || !project) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 font-secondary text-sm text-ink-muted sm:px-6 lg:px-8">
        Generating calculation output...
      </div>
    );
  }

  if (errorMsg || !result || !formal) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-[var(--radius-card)] border border-fail-fg/50 bg-fail-bg p-6 font-secondary text-sm text-fail-fg">
          <strong className="font-display">Cannot render output:</strong> {errorMsg}
          <div className="mt-4">
            <Link
              href={`/calculator/${project.id}`}
              className="font-display font-semibold text-accent-bright underline underline-offset-2"
            >
              Return to Input &amp; Config
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isPdf = viewMode === "pdf";
  const narr = formal.sectionNarratives;
  const secNames: Record<LoadSection, string> = {
    primary: "1. Primary / HV Switchgear Equipment",
    secondary: "2. Secondary / P&C & SAS Panels",
    others: "3. Others / Common Station Auxiliaries",
  };
  const arrangementLabel =
    project.criteria.arrangement === "1x100"
      ? "1 × 100% single battery bank (equipped with 1 charger)"
      : project.criteria.arrangement === "2x100_same_room"
        ? "2 × 100% dual battery system (equipped with 2 chargers — same battery room)"
        : "2 × 100% dual battery system (equipped with 2 chargers — separate battery rooms)";

  // Split Section V formulas into readable chunks (2 groups per A4 sheet) so no page stretches awkwardly
  const formulaChunks: Array<{ startIdx: number; items: typeof formulas }> = [];
  for (let i = 0; i < formulas.length; i += 2) {
    formulaChunks.push({ startIdx: i, items: formulas.slice(i, i + 2) });
  }

  const secVStartPage = 7;
  const secVIStartPage = secVStartPage + formulaChunks.length;
  const secVIIPage = secVIStartPage + 1;
  const secVIIIPage = secVIIPage + 1;
  const secIXPage = secVIIIPage + 1;
  const secXPage = secIXPage + 1;
  const TOTAL_PDF_PAGES = secXPage;

  const pdfHdrLeft = `${project.meta.documentNo} (${project.meta.revision}) · ${result.standardLabel}`;
  const pdfHdrRight = `${project.criteria.nominalVoltageV} V DC · ${result.selectedModelName}`;
  const pdfFtrLeft = `${project.meta.companyName} · ${project.meta.projectName}`;

  const tocEntries = [
    ["I.", "INTRODUCTION & SCOPE", 3],
    ["II.", "DEFINITIONS", 4],
    ["III.", "CODES, STANDARDS, AND SPECIFICATIONS", 5],
    ["IV.", "TECHNICAL DATA & DESIGN CRITERIA", 6],
    ["V.", "MATHEMATICAL FORMULATION", secVStartPage],
    ["VI.", "BAY-BY-BAY DC LOAD LIST & DUTY CYCLE", secVIStartPage],
    ["VII.", "OEM BATTERY DATA & CAPACITY RATING FACTOR", secVIIPage],
    ["VIII.", `MULTI-SECTION ${result.standardLabel.toUpperCase()} WORKSHEET & SELECTION`, secVIIIPage],
    ["IX.", "CELL COUNT, VOLTAGE WINDOW, CHARGER & SAFETY", secIXPage],
    ["X.", "AUDIT LOG, VERIFICATION & ENGINEERING SIGN-OFF", secXPage],
  ] as const;

  const pdfStatusPill = (status: string) => {
    const cls =
      status === "PASS"
        ? "border-[#166534] bg-[#e6f5eb] text-[#166534]"
        : status === "WARN"
          ? "border-[#b45309] bg-[#fffbeb] text-[#92400e]"
          : "border-[#b91c1c] bg-[#fef2f2] text-[#991b1b]";
    return (
      <span className={`inline-block border px-1.5 py-0.5 text-[9.5px] font-bold uppercase leading-none ${cls}`}>
        {status}
      </span>
    );
  };

  const revisionTable = (
    <table className="w-full border-collapse font-sans text-center text-[11px] text-[#111317] tabular-nums">
      <tbody>
        <tr>
          <td className="h-9 border border-[#9ca3af] bg-[#ffffff]" style={{ width: "18%" }} />
          <td className="h-9 border border-[#9ca3af] bg-[#ffffff]" style={{ width: "16%" }} />
          <td className="h-9 border border-[#9ca3af] bg-[#ffffff]" style={{ width: "22%" }} />
          <td className="h-9 border border-[#9ca3af] bg-[#ffffff]" style={{ width: "22%" }} />
          <td className="h-9 border border-[#9ca3af] bg-[#ffffff]" style={{ width: "22%" }} />
        </tr>
        <tr>
          <td className="border border-[#9ca3af] bg-[#ffffff] px-2 py-2 font-bold">
            {project.meta.revision}
            <div className="text-[10px] font-normal italic text-[#374151]">(Issued for {project.meta.purpose})</div>
          </td>
          <td className="border border-[#9ca3af] bg-[#ffffff] px-2 py-2 tabular-nums">{project.meta.date}</td>
          <td className="border border-[#9ca3af] bg-[#ffffff] px-2 py-2 font-semibold">{project.meta.preparedBy || "—"}</td>
          <td className="border border-[#9ca3af] bg-[#ffffff] px-2 py-2 font-semibold">{project.meta.checkedBy || "—"}</td>
          <td className="border border-[#9ca3af] bg-[#ffffff] px-2 py-2 font-semibold">{project.meta.approvedBy || "—"}</td>
        </tr>
        <tr className="bg-[#f3f4f6] font-bold">
          <td rowSpan={2} className="border border-[#9ca3af] bg-[#f3f4f6] px-2 py-1.5 align-middle">Revision</td>
          <td rowSpan={2} className="border border-[#9ca3af] bg-[#f3f4f6] px-2 py-1.5 align-middle">Date</td>
          <td className="border border-[#9ca3af] bg-[#f3f4f6] px-2 py-1">Prepared By</td>
          <td className="border border-[#9ca3af] bg-[#f3f4f6] px-2 py-1">Checked By</td>
          <td className="border border-[#9ca3af] bg-[#f3f4f6] px-2 py-1">Approved By</td>
        </tr>
        <tr className="bg-[#f3f4f6] font-bold">
          <td colSpan={2} className="border border-[#9ca3af] bg-[#f3f4f6] px-2 py-1">{project.meta.companyName}</td>
          <td className="border border-[#9ca3af] bg-[#f3f4f6] px-2 py-1">{project.meta.clientName || "Owner / Company"}</td>
        </tr>
      </tbody>
    </table>
  );

  return (
    <div
      className={`w-full ${
        isPdf ? "min-h-screen bg-surface-elevated pb-14 print:bg-[#ffffff] print:pb-0" : "bg-canvas"
      }`}
    >
      {isPdf && <PdfDynamicPrintStyle config={pdfConfig} />}

      {/* Subpage Header Band & Action Toolbar (Screen-only) */}
      <div className="no-print mb-6 border-b border-line bg-canvas">
        <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 md:py-5 lg:px-8">
          <nav
            aria-label="Breadcrumb"
            className="mb-2 flex flex-wrap items-center gap-1.5 font-display text-xs font-semibold text-ink-muted"
          >
            <Link href="/" className="transition-colors hover:text-accent-bright">
              Overview
            </Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-muted/70" aria-hidden="true" />
            <Link
              href={`/calculator/${project.id}`}
              className="truncate font-sans tabular-nums transition-colors hover:text-accent-bright"
            >
              {project.meta.documentNo || project.meta.projectCode}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-muted/70" aria-hidden="true" />
            <span className="text-ink">Output &amp; Report</span>
          </nav>

          <p className="mb-3 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 font-display text-[11px] font-bold uppercase tracking-[0.1em] text-accent-bright">
            <span className="shrink-0 whitespace-nowrap font-sans tabular-nums">RPT-01</span>
            <span aria-hidden="true">·</span>
            <span>{result.standardLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0 whitespace-nowrap font-sans tabular-nums">{project.criteria.nominalVoltageV} V DC</span>
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href={`/calculator/${project.id}`}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-line bg-surface px-3.5 py-2 font-display text-xs font-semibold text-ink transition-colors hover:border-border-strong btn-press"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit Inputs</span>
              </Link>

              <div
                role="group"
                aria-label="Output view mode"
                className="inline-flex rounded-[var(--radius-control)] border border-line bg-surface-elevated p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("engineering")}
                  aria-pressed={viewMode === "engineering"}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 font-display text-xs font-semibold transition-colors btn-press ${
                    viewMode === "engineering"
                      ? "bg-brand text-on-brand"
                      : "text-ink-muted hover:bg-surface hover:text-ink"
                  }`}
                >
                  <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Engineering Result View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("pdf")}
                  aria-pressed={viewMode === "pdf"}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 font-display text-xs font-semibold transition-colors btn-press ${
                    viewMode === "pdf"
                      ? "bg-brand text-on-brand"
                      : "text-ink-muted hover:bg-surface hover:text-ink"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Printed PDF View</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => exportProjectJson(project)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 font-display text-xs font-semibold text-ink transition-colors hover:border-border-strong btn-press"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>JSON</span>
              </button>
              <button
                type="button"
                onClick={handleExcel}
                disabled={exportingXlsx}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-brand/35 bg-brand-light px-3.5 py-2 font-display text-xs font-semibold text-accent-bright transition-colors hover:bg-brand hover:text-on-brand btn-press disabled:opacity-50"
              >
                {exportingXlsx ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Export Excel (.xlsx)</span>
              </button>
              {isPdf && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-border-strong bg-surface px-3.5 py-2 font-display text-xs font-semibold text-ink transition-colors hover:border-brand btn-press"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Print</span>
                </button>
              )}
              <button
                type="button"
                onClick={handlePdf}
                disabled={exportingPdf}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-pill)] bg-brand px-4 py-2 font-display text-xs font-semibold text-on-brand shadow-[0_6px_20px_-6px_rgba(1,94,234,0.65)] transition-colors hover:bg-brand-hover btn-press disabled:opacity-50"
              >
                {exportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Export PDF (.pdf)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {pdfNotice && (
        <div className="no-print mx-auto mb-5 w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-[var(--radius-control)] border border-warn-fg/45 bg-warn-bg px-4 py-2.5 font-secondary text-xs text-warn-fg">
            {pdfNotice}
          </div>
        </div>
      )}

      {/* VIEW 1: STANDALONE INTERACTIVE ENGINEERING DASHBOARD (NO REPORT SECTIONS) */}
      {!isPdf && <EngineeringDashboardView project={project} result={result} />}

      {/* VIEW 2: SEGREGATED MULTI-PAGE PRINTED PDF VIEW (CLASSIC PUBLICATION-GRADE ENGINEERING REPORT) */}
      {isPdf && (
        <>
          <div className="px-4 sm:px-6 lg:px-8">
            <PdfPageToolbar
              config={pdfConfig}
              totalPages={TOTAL_PDF_PAGES}
              onChange={setPdfConfig}
            />
          </div>

          <div className="mx-auto flex w-full flex-col gap-9 px-4 sm:px-6 print:block print:gap-0 print:px-0">
            {/* PAGE 1: COVER PAGE ONLY (NO TABLE OF CONTENTS) */}
            <PdfPageSheet
              pageNumber={1}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              isCover
              sheetLabel="Cover Page"
            >
              <div className="flex min-h-[242mm] flex-col justify-between">
                <table className="w-full border-collapse border border-[#9ca3af] bg-[#ffffff] text-[#111317]">
                  <tbody>
                    <tr>
                      <td className="border border-[#9ca3af] p-3 text-center align-middle" style={{ width: "96px" }}>
                        <img
                          src={project.meta.companyLogoDataUrl || "/img/logo.svg"}
                          alt={project.meta.companyName}
                          className="mx-auto h-10 w-auto max-w-[78px] object-contain"
                        />
                      </td>
                      <td className="border border-[#9ca3af] p-3 text-center align-middle">
                        <div className="text-xs font-bold text-[#111317]">Detail Engineering Design (DED)</div>
                        <div className="text-sm font-bold text-[#111317]">{project.meta.projectName}</div>
                        <div className="text-xs font-semibold text-[#374151]">
                          {project.meta.substationVoltageKv || "Substation DC Auxiliary System"}
                        </div>
                      </td>
                      <td
                        className="border border-[#9ca3af] p-3 text-center align-middle text-[11px] font-bold text-[#111317]"
                        style={{ width: "132px" }}
                      >
                        {project.meta.companyName}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="px-4 py-10 text-center">
                  <h1 className="text-[24px] font-bold leading-tight text-[#111317]">
                    Stationary DC Battery &amp; Charger Sizing Calculation
                  </h1>
                  <div className="mt-3 text-lg font-bold text-[#374151]">{project.meta.documentNo}</div>
                  <table className="mx-auto mt-6 w-full max-w-[500px] border-collapse border border-[#9ca3af] text-xs text-[#111317]">
                    <thead>
                      <tr>
                        <th className="border border-[#9ca3af] bg-[#f3f4f6] px-3 py-1.5 text-center text-[9.5px] font-bold uppercase text-[#111317]">
                          Standard
                        </th>
                        <th className="border border-[#9ca3af] bg-[#f3f4f6] px-3 py-1.5 text-center text-[9.5px] font-bold uppercase text-[#111317]">
                          Nominal DC
                        </th>
                        <th className="border border-[#9ca3af] bg-[#f3f4f6] px-3 py-1.5 text-center text-[9.5px] font-bold uppercase text-[#111317]">
                          Selected Bank
                        </th>
                        <th className="border border-[#9ca3af] bg-[#f3f4f6] px-3 py-1.5 text-center text-[9.5px] font-bold uppercase text-[#111317]">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-[#9ca3af] bg-[#ffffff] px-3 py-2 text-center font-bold">
                          {result.standardLabel}
                        </td>
                        <td className="border border-[#9ca3af] bg-[#ffffff] px-3 py-2 text-center font-bold tabular-nums">
                          {project.criteria.nominalVoltageV} V DC
                        </td>
                        <td className="border border-[#9ca3af] bg-[#ffffff] px-3 py-2 text-center font-bold">
                          {result.selectedModelName}
                        </td>
                        <td className="border border-[#9ca3af] bg-[#ffffff] px-3 py-2 text-center">
                          {pdfStatusPill(result.overallStatus)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  {project.batteryData.isTemplateData && (
                    <div className="mx-auto mt-6 max-w-md border border-[#d97706] bg-[#fffbeb] px-3.5 py-2 text-left text-[11px] leading-relaxed text-[#92400e]">
                      <strong>TEMPLATE NOTICE:</strong> Starter battery/load data active. Verify against certified SAFT / FIAMM OEM datasheets prior to IFA/IFC issue.
                    </div>
                  )}
                </div>

                {revisionTable}
              </div>
            </PdfPageSheet>

            {/* PAGE 2: TABLE OF CONTENTS ONLY */}
            <PdfPageSheet
              pageNumber={2}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              sheetLabel="Table of Contents"
            >
              <div className="mt-2 border-y border-[#111317] px-3 py-6">
                <div className="mb-5 text-center text-base font-bold tracking-[0.1em] text-[#111317]">
                  TABLE OF CONTENTS
                </div>
                <ul className="space-y-3 text-xs text-[#111317]">
                  {tocEntries.map(([num, lbl, pg]) => (
                    <li key={num} className="flex items-baseline">
                      <span className="w-8 shrink-0 font-bold text-[#111317]">{num}</span>
                      <span className="font-semibold text-[#111317]">{lbl}</span>
                      <span className="mx-2 flex-1 border-b border-dotted border-[#9ca3af]" />
                      <span className="w-6 shrink-0 text-right font-bold text-[#111317] tabular-nums">{pg}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </PdfPageSheet>

            {/* PAGE 3: SECTION I ONLY */}
            <PdfPageSheet
              pageNumber={3}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              sheetLabel="Section I · Introduction & Scope"
            >
              <h2 className="mb-4 border-b-[1.5px] border-[#111317] pb-1.5 text-[15px] font-bold uppercase text-[#111317]">
                <span className="mr-2">I.</span>INTRODUCTION &amp; SCOPE
              </h2>
              <div className="space-y-5 text-[11px] leading-relaxed text-[#111317]">
                <div>
                  <h3 className="mb-1.5 text-xs font-bold text-[#111317]">1.1. Purpose &amp; Scope</h3>
                  <p className="mb-2">{formal.purposeParagraph}</p>
                  <p>{formal.verificationClause}</p>
                </div>
                <div>
                  <h3 className="mb-1.5 text-xs font-bold text-[#111317]">1.2. Calculation Methodology</h3>
                  <p className="mb-3">
                    The battery and charger sizing workflow progresses through four sequential engineering stages so load data, duty-cycle durations, and manufacturer curves remain traceable end to end:
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {formal.methodologySteps.map((s, i) => (
                      <div key={i} className="border border-[#9ca3af] bg-[#ffffff] p-2.5 text-[11px] leading-relaxed text-[#111317]">
                        <strong className="mr-1 font-bold text-[#111317]">Step {i + 1}.</strong>
                        {s}
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="mb-1.5 text-xs font-bold text-[#111317]">1.3. Fault &amp; Scenario Assumption</h3>
                  <p>{formal.scenarioAssumption}</p>
                </div>
              </div>
            </PdfPageSheet>

            {/* PAGE 4: SECTION II ONLY */}
            <PdfPageSheet
              pageNumber={4}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              sheetLabel="Section II · Definitions"
            >
              <h2 className="mb-4 border-b-[1.5px] border-[#111317] pb-1.5 text-[15px] font-bold uppercase text-[#111317]">
                <span className="mr-2">II.</span>DEFINITIONS
              </h2>
              <p className="mb-4 text-[11px] leading-relaxed text-[#111317]">{narr.sec02}</p>
              <table className="latex-table text-left text-[11px]">
                <thead>
                  <tr>
                    <th style={{ width: "24%" }}>Term</th>
                    <th>Contractual &amp; Engineering Definition</th>
                  </tr>
                </thead>
                <tbody>
                  {formal.definitions.map((d) => (
                    <tr key={d.term}>
                      <td className="font-bold uppercase">{d.term}</td>
                      <td><p className="m-0">{d.definition}</p></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </PdfPageSheet>

            {/* PAGE 5: SECTION III ONLY */}
            <PdfPageSheet
              pageNumber={5}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              sheetLabel="Section III · Standards"
            >
              <h2 className="mb-4 border-b-[1.5px] border-[#111317] pb-1.5 text-[15px] font-bold uppercase text-[#111317]">
                <span className="mr-2">III.</span>CODES, STANDARDS, AND SPECIFICATIONS
              </h2>
              <p className="mb-4 text-[11px] leading-relaxed text-[#111317]">{narr.sec03}</p>
              <table className="latex-table text-left text-[11px]">
                <thead>
                  <tr>
                    <th style={{ width: "28%" }}>Document Number</th>
                    <th>Document Title</th>
                  </tr>
                </thead>
                <tbody>
                  {formal.standardsTable.map((r, i) => (
                    <tr key={`${r.code}-${i}`}>
                      <td className="font-bold">{r.code}</td>
                      <td>{r.title}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </PdfPageSheet>

            {/* PAGE 6: SECTION IV ONLY */}
            <PdfPageSheet
              pageNumber={6}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              sheetLabel="Section IV · Design Criteria"
            >
              <h2 className="mb-3 border-b-[1.5px] border-[#111317] pb-1.5 text-[15px] font-bold uppercase text-[#111317]">
                <span className="mr-2">IV.</span>TECHNICAL DATA &amp; DESIGN CRITERIA
              </h2>
              <p className="mb-4 text-[11px] leading-relaxed text-[#111317]">{narr.sec04}</p>

              <div className="space-y-4 text-[11px] leading-relaxed text-[#111317]">
                <div>
                  <h3 className="mb-1 text-xs font-bold text-[#111317]">4.1. Governing Standards (A. Standard)</h3>
                  <ul className="list-disc space-y-1 pl-5">
                    <li><strong>{result.standardLabel}</strong> — {result.standard === "ieee1115" ? "Sizing Nickel-Cadmium Batteries for Stationary Applications" : "Sizing Lead-Acid Batteries for Stationary Applications"}</li>
                    <li><strong>IEEE Std 946</strong> — Design of DC Power Systems for Stationary Applications</li>
                  </ul>
                </div>

                <div>
                  <h3 className="mb-1 text-xs font-bold text-[#111317]">4.2. Network System Configuration (B. Network System Configuration)</h3>
                  <ul className="list-disc space-y-0.5 pl-5">
                    {formal.networkConfigItems.map((it, i) => (
                      <li key={i}>{it}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="mb-1.5 text-xs font-bold text-[#111317]">4.3. Design Criteria (C. Design Criteria)</h3>
                  <table className="latex-table latex-table-compact text-[10.5px]">
                    <thead><tr><th className="text-left" style={{ width: "36%" }}>Design Parameter</th><th className="text-left">Adopted Engineering Basis</th></tr></thead>
                    <tbody>
                      <tr><td className="font-bold">Type of Battery</td><td>{result.chemistryLabel}</td></tr>
                      <tr><td className="font-bold">Nominal System Voltage (<MathSym tex="V_n" />)</td><td>{project.criteria.nominalVoltageV} Volt DC</td></tr>
                      <tr><td className="font-bold">Maximum / Minimum Voltage (<MathSym tex="V_{\mathrm{max}} / V_{\mathrm{min}}" />)</td><td>{result.cellWindow.vMaxBus.toFixed(2)} V / {result.cellWindow.vMinBus.toFixed(2)} V</td></tr>
                      <tr><td className="font-bold">System Arrangement</td><td>{arrangementLabel} · {project.criteria.parallelStrings} string(s)/bank</td></tr>
                      <tr><td className="font-bold">Margins</td><td><MathSym tex={`K_d = ${result.designMargin.toFixed(2)}`} /> · <MathSym tex={`K_a = ${result.agingFactor.toFixed(2)}`} /></td></tr>
                      <tr><td className="font-bold">Temperature Basis</td><td dangerouslySetInnerHTML={{ __html: formatProseSubscriptsHtml(`T_min = ${project.criteria.minTempC} °C (Ref ${project.criteria.refTempC} °C) · ${result.standard === "ieee485" ? `T_f = ${result.tempFactorIeee485.toFixed(3)}` : "per-period T_t(T_min, T_{P,S})"}`) }} /></tr>
                      <tr><td className="font-bold">Cell Voltage (<MathSym tex="V_{\mathrm{EOD}}" />)</td><td>{project.batteryData.eodvVpc.toFixed(2)} Vpc (Float {project.batteryData.floatVpc.toFixed(2)} · Boost {project.batteryData.boostVpc.toFixed(2)})</td></tr>
                      <tr><td className="font-bold">Number of Cells</td><td>{result.cellWindow.nSeries} series + {result.cellWindow.nSparePerBank} spare/bank ({result.cellWindow.nOrderTotal} total)</td></tr>
                      <tr><td className="font-bold">OEM Datasheet</td><td>{project.batteryData.sourceLabel}</td></tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <h3 className="mb-1.5 text-xs font-bold text-[#111317]">4.4. Capacity Summary &amp; Supplied Battery</h3>
                  <table className="latex-table latex-table-compact text-[10.5px]">
                    <thead><tr><th className="text-left">Summary Parameter</th><th className="text-right">Value</th><th className="text-center">Unit</th><th className="text-center">Status</th></tr></thead>
                    <tbody>
                      <tr><td>Minimum Required Battery Capacity</td><td className="text-right font-bold text-[#111317]">{result.correctedRequiredSize.toFixed(2)}</td><td className="text-center text-[#374151]">{result.unitLabel}</td><td className="text-center">—</td></tr>
                      <tr className="lt-controlling"><td>Supplied Bank — {result.selectedModelName}</td><td className="text-right">{result.curveMode === "rt_amps_per_plate" ? result.selectedPosPlates : result.selectedAhTotal.toFixed(0)}</td><td className="text-center text-[#374151]">{result.unitLabel}</td><td className="text-center">{pdfStatusPill(result.sizingStatus)} <span className="ml-1 text-[10px] font-normal text-[#374151]">({result.utilizationPct.toFixed(1)}%)</span></td></tr>
                      <tr><td>Governing Charger ({result.charger.governingMethod})</td><td className="text-right font-bold">{result.charger.governingDesignA.toFixed(2)} → {result.charger.selectedFrameA}</td><td className="text-center text-[#374151]">A DC</td><td className="text-center">{result.charger.redundancy}</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </PdfPageSheet>

            {/* PAGE 7+: SECTION V — MATHEMATICAL FORMULATION (2 GROUPS PER A4 SHEET) */}
            {formulaChunks.map((chunk, cIdx) => (
              <PdfPageSheet
                key={`sec-05-p${cIdx}`}
                pageNumber={secVStartPage + cIdx}
                totalPages={TOTAL_PDF_PAGES}
                config={pdfConfig}
                headerLeft={pdfHdrLeft}
                headerRight={pdfHdrRight}
                footerLeft={pdfFtrLeft}
                sheetLabel={`Section V · Mathematical Formulation (${cIdx + 1}/${formulaChunks.length})`}
              >
                {cIdx === 0 && (
                  <>
                    <h2 className="mb-3 border-b-[1.5px] border-[#111317] pb-1.5 text-[15px] font-bold uppercase text-[#111317]">
                      <span className="mr-2">V.</span>MATHEMATICAL FORMULATION
                    </h2>
                    <p className="mb-4 text-[11px] leading-relaxed text-[#111317]">{narr.sec05}</p>
                  </>
                )}
                <div className="space-y-5">
                  {chunk.items.map((grp, localIdx) => {
                    const gNum = chunk.startIdx + localIdx + 1;
                    return (
                      <div key={grp.number} className="border-t border-[#cbd5e1] pt-4 first:border-t-0 first:pt-0">
                        <h3 className="mb-1.5 text-xs font-bold text-[#111317]">
                          <span className="mr-1.5">5.{gNum}.</span>
                          {grp.title}
                        </h3>
                        <p
                          className="mb-2.5 text-[11px] leading-relaxed text-[#111317]"
                          dangerouslySetInnerHTML={{ __html: formatProseSubscriptsHtml(grp.explanation) }}
                        />
                        <div className="mb-2.5 border-y border-[#9ca3af] bg-[#ffffff] px-3 py-2.5">
                          {grp.equations.map((tex, eIdx) => (
                            <div
                              key={eIdx}
                              className="overflow-x-auto text-[13.5px] text-[#111317]"
                              dangerouslySetInnerHTML={{
                                __html: katex.renderToString(tex, { displayMode: true, throwOnError: false, strict: false }),
                              }}
                            />
                          ))}
                        </div>
                        <div className="mb-1 text-[10.5px] font-bold uppercase tracking-[0.04em] text-[#111317]">Where:</div>
                        <table className="latex-table latex-table-compact text-[11px]">
                          <thead><tr><th className="text-left" style={{ width: "20%" }}>Symbol</th><th className="text-left">Variable Description</th><th className="text-right" style={{ width: "14%" }}>Unit</th></tr></thead>
                          <tbody>
                            {grp.variables.map((v, vIdx) => (
                              <tr key={vIdx}>
                                <td dangerouslySetInnerHTML={{ __html: katex.renderToString(v.symbol, { displayMode: false, throwOnError: false, strict: false }) }} />
                                <td dangerouslySetInnerHTML={{ __html: formatProseSubscriptsHtml(v.description) }} />
                                <td className="text-right font-semibold text-[#374151]">{v.unit}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </div>
              </PdfPageSheet>
            ))}

            {/* SECTION VI ONLY — EXPANDED BAY-BY-BAY DC LOAD LIST & DUTY CYCLE */}
            <PdfPageSheet
              pageNumber={secVIStartPage}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              sheetLabel="Section VI · Expanded DC Load List"
            >
              <h2 className="mb-3 border-b-[1.5px] border-[#111317] pb-1.5 text-[15px] font-bold uppercase text-[#111317]">
                <span className="mr-2">VI.</span>BAY-BY-BAY DC LOAD LIST &amp; DUTY CYCLE
              </h2>
              <p className="mb-3 text-[11px] leading-relaxed text-[#111317]">{narr.sec06}</p>
              <h3 className="mb-1.5 text-xs font-bold text-[#111317]">6.1. Expanded Bay-by-Bay DC Load Summary</h3>
              <table className="latex-table latex-table-compact mb-5 text-[9.5px]">
                <thead>
                  <tr>
                    <th className="text-left">Code</th>
                    <th className="text-left">Bay / Load Item</th>
                    <th className="text-center">P</th>
                    <th className="text-center">V</th>
                    <th className="text-right">Unit I</th>
                    <th className="text-center">Qty</th>
                    {result.periods.map((p) => (
                      <th key={p.id} className="text-right"><MathSym tex={`I_{${p.code}}`} /></th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(["primary", "secondary", "others"] as LoadSection[]).map((sec) => {
                    const bays = result.bayGroups.filter((b) => b.section === sec);
                    if (bays.length === 0) return null;
                    return (
                      <Fragment key={sec}>
                        <tr className="lt-group">
                          <td colSpan={6 + result.periods.length}>{secNames[sec]}</td>
                        </tr>
                        {bays.map((b) => (
                          <Fragment key={b.id}>
                            <tr className="lt-bay font-bold">
                              <td>{b.code}</td>
                              <td colSpan={4}>{b.name} ({b.items.length} items)</td>
                              <td className="text-center">{b.bayQty}</td>
                              {result.periods.map((p) => (
                                <td key={p.id} className="text-right">{(b.subtotalByPeriod[p.id] ?? 0).toFixed(2)}</td>
                              ))}
                            </tr>
                            {b.items.map((it) => (
                              <tr key={it.id} className="text-[8.5px]">
                                <td />
                                <td className="pl-3">{it.description}</td>
                                <td className="text-center">{it.inputMode === "watts" ? `${it.unitWatts.toFixed(0)}W` : "—"}</td>
                                <td className="text-center">{it.voltageV.toFixed(0)}V</td>
                                <td className="text-right">{it.unitAmps.toFixed(2)}</td>
                                <td className="text-center">{b.bayQty}</td>
                                {result.periods.map((p) => (
                                  <td key={p.id} className="text-right">{(it.periodAmpsTotal[p.id] ?? 0).toFixed(2)}</td>
                                ))}
                              </tr>
                            ))}
                          </Fragment>
                        ))}
                        <tr className="lt-subtotal">
                          <td colSpan={6} className="text-right">Subtotal — {secNames[sec]}</td>
                          {result.periods.map((p) => (
                            <td key={p.id} className="text-right">{(result.sectionTotals[sec][p.id] ?? 0).toFixed(2)}</td>
                          ))}
                        </tr>
                      </Fragment>
                    );
                  })}
                  <tr className="lt-total">
                    <td colSpan={6} className="text-right">TOTAL PERIOD CURRENT (A)</td>
                    {result.periods.map((p) => (
                      <td key={p.id} className="text-right">{p.amps.toFixed(2)}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
              <h3 className="mb-1.5 text-xs font-bold text-[#111317]">6.2. Duty-Cycle Step Diagram</h3>
              <p className="mb-2 text-[11px] leading-relaxed text-[#111317]">{narr.sec06Chart}</p>
              <DutyCycleSvgChart periods={result.periods} />
            </PdfPageSheet>

            {/* SECTION VII ONLY — OEM Kt */}
            <PdfPageSheet
              pageNumber={secVIIPage}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              sheetLabel="Section VII · OEM Curves & Kt"
            >
              <h2 className="mb-4 border-b-[1.5px] border-[#111317] pb-1.5 text-[15px] font-bold uppercase text-[#111317]">
                <span className="mr-2">VII.</span>OEM BATTERY DATA &amp; CAPACITY RATING FACTOR (<MathSym tex="K_t" />)
              </h2>
              <p className="mb-4 text-[11px] leading-relaxed text-[#111317]" dangerouslySetInnerHTML={{ __html: formatProseSubscriptsHtml(narr.sec07) }} />
              <table className="latex-table latex-table-compact text-[10.5px]">
                <thead>
                  <tr>
                    <th className="text-right">Target <MathSym tex="t" /> (m)</th>
                    <th className="text-right"><MathSym tex="t_1" /></th>
                    <th className="text-right"><MathSym tex="t_2" /></th>
                    <th className="text-right"><MathSym tex="I_1" /> (A)</th>
                    <th className="text-right"><MathSym tex="I_2" /> (A)</th>
                    <th className="text-right">Factor 1</th>
                    <th className="text-right">Factor 2</th>
                    <th className="text-right">Resolved</th>
                  </tr>
                </thead>
                <tbody>
                  {result.ktTable.map((row) => (
                    <tr key={row.durationMin}>
                      <td className="text-right font-bold text-[#111317]">{row.durationMin.toFixed(1)}</td>
                      <td className="text-right">{row.t1Min.toFixed(1)}</td>
                      <td className="text-right">{row.t2Min !== null ? row.t2Min.toFixed(1) : "—"}</td>
                      <td className="text-right">{row.i1Amps !== null ? row.i1Amps.toFixed(1) : "—"}</td>
                      <td className="text-right">{row.i2Amps !== null ? row.i2Amps.toFixed(1) : "—"}</td>
                      <td className="text-right">{row.kt1 !== null ? row.kt1.toFixed(3) : "—"}</td>
                      <td className="text-right">{row.kt2 !== null ? row.kt2.toFixed(3) : "—"}</td>
                      <td className="text-right font-bold">{row.factor.toFixed(row.kind === "cell_amps" ? 3 : 4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </PdfPageSheet>

            {/* SECTION VIII ONLY — MULTI-SECTION WORKSHEET */}
            <PdfPageSheet
              pageNumber={secVIIIPage}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              sheetLabel="Section VIII · Sizing Worksheet"
            >
              <h2 className="mb-4 border-b-[1.5px] border-[#111317] pb-1.5 text-[15px] font-bold uppercase text-[#111317]">
                <span className="mr-2">VIII.</span>MULTI-SECTION {result.standardLabel.toUpperCase()} WORKSHEET &amp; SELECTION
              </h2>
              <p className="mb-4 text-[11px] leading-relaxed text-[#111317]" dangerouslySetInnerHTML={{ __html: formatProseSubscriptsHtml(narr.sec08) }} />
              <table className="latex-table latex-table-compact text-[10px]">
                <thead>
                  <tr>
                    <th className="text-center">Sec</th>
                    <th className="text-center">Per</th>
                    <th className="text-left">Description</th>
                    <th className="text-right"><MathSym tex="A_p" /></th>
                    <th className="text-right"><MathSym tex="\Delta A" /></th>
                    <th className="text-right"><MathSym tex="T_{P,S}" /></th>
                    <th className="text-right">Factor</th>
                    <th className="text-right"><MathSym tex="T_t" /></th>
                    <th className="text-right">Contrib</th>
                  </tr>
                </thead>
                <tbody>
                  {result.sections.map((sec) => (
                    <Fragment key={sec.section}>
                      {sec.rows.map((r) => (
                        <tr key={`s${sec.section}p${r.period}`}>
                          <td className="text-center">S{r.section}</td>
                          <td className="text-center font-bold text-[#111317]">{r.periodCode}</td>
                          <td>{r.label}</td>
                          <td className="text-right">{r.aP.toFixed(2)}</td>
                          <td className="text-right">{r.deltaA >= 0 ? `+${r.deltaA.toFixed(2)}` : r.deltaA.toFixed(2)}</td>
                          <td className="text-right">{r.tPSMin.toFixed(1)}</td>
                          <td className="text-right">{r.ratingFactor.toFixed(result.curveMode === "cell_amps" ? 3 : 4)}</td>
                          <td className="text-right">{r.ttDivisor.toFixed(3)}</td>
                          <td className="text-right">{r.contribution >= 0 ? `+${r.contribution.toFixed(3)}` : r.contribution.toFixed(3)}</td>
                        </tr>
                      ))}
                      <tr className={sec.isControlling ? "lt-controlling" : "lt-subtotal"}>
                        <td colSpan={8} className="text-right">
                          Section {sec.section} Subtotal (<MathSym tex={`t = ${sec.endTimeMin.toFixed(1)}\\,\\mathrm{m}`} />){sec.isControlling ? " — CONTROLLING" : ""}
                        </td>
                        <td className="text-right">{sec.subtotal.toFixed(3)}</td>
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
              </table>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-[#9ca3af] bg-[#f9fafb] px-3 py-2 text-[11px] text-[#111317] tabular-nums">
                <span>
                  Uncorrected {result.uncorrectedSize.toFixed(2)} × <MathSym tex="T_f" /> {result.standard === "ieee485" ? result.tempFactorIeee485.toFixed(3) : "1.000"} × <MathSym tex="K_d" /> {result.designMargin.toFixed(2)} × <MathSym tex="K_a" /> {result.agingFactor.toFixed(2)} = <strong>{result.correctedRequiredSize.toFixed(2)} {result.unitLabel}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span>
                    Selected: <strong>{result.curveMode === "rt_amps_per_plate" ? `${result.selectedPosPlates} pl` : `${result.selectedAhTotal.toFixed(0)} Ah`}</strong> ({result.utilizationPct.toFixed(1)}%)
                  </span>
                  {pdfStatusPill(result.sizingStatus)}
                </span>
              </div>
            </PdfPageSheet>

            {/* SECTION IX ONLY — CONCISE STEP-BY-STEP STACKED (NO LEFT/RIGHT GRID) */}
            <PdfPageSheet
              pageNumber={secIXPage}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              sheetLabel="Section IX · Cell, Charger & Safety"
            >
              <h2 className="mb-3 border-b-[1.5px] border-[#111317] pb-1.5 text-[15px] font-bold uppercase text-[#111317]">
                <span className="mr-2">IX.</span>CELL COUNT, VOLTAGE WINDOW, CHARGER &amp; SAFETY
              </h2>
              <p className="mb-4 text-[11px] leading-relaxed text-[#111317]">
                Step-by-step IEEE Std 946 cell count, voltage window, charger sizing, and auxiliary safety verification results.
              </p>

              <div className="space-y-4">
                <div>
                  <h3 className="mb-1 flex items-center justify-between text-xs font-bold text-[#111317]">
                    <span>9.1. Cell Count &amp; Voltage Window (IEEE Std 946)</span>
                    {pdfStatusPill(result.cellWindow.status)}
                  </h3>
                  <table className="latex-table latex-table-compact text-[10px]">
                    <thead><tr><th className="text-left" style={{ width: "12%" }}>Step</th><th className="text-left" style={{ width: "40%" }}>Calculation Parameter</th><th className="text-left" style={{ width: "28%" }}>Formula / Basis</th><th className="text-right" style={{ width: "20%" }}>Result</th></tr></thead>
                    <tbody>
                      <tr><td className="font-bold">Step 1</td><td>DC bus limits (<MathSym tex="V_{\min} / V_{\max}" />)</td><td>Allowable bus window</td><td className="text-right">{result.cellWindow.vMinBus.toFixed(2)} / {result.cellWindow.vMaxBus.toFixed(2)} V</td></tr>
                      <tr><td className="font-bold">Step 2</td><td>Installed series cells (<MathSym tex="N_{\mathrm{series}}" />)</td><td><MathSym tex="V_{\min,\mathrm{batt}} / V_{\mathrm{EOD}}" /></td><td className="text-right font-bold">{result.cellWindow.nSeries} cells</td></tr>
                      <tr><td className="font-bold">Step 3</td><td>Loose warehouse spares / bank</td><td>Per project standard</td><td className="text-right">{result.cellWindow.nSparePerBank} cells</td></tr>
                      <tr><td className="font-bold">Step 4</td><td>Bank / load EOD ({result.cellWindow.cableDropPct}% drop)</td><td><MathSym tex="N_{\mathrm{series}} \cdot V_{\mathrm{EOD}} - \Delta V" /></td><td className="text-right">{result.cellWindow.vEodBank} / {result.cellWindow.vLoadEod} V</td></tr>
                      <tr><td className="font-bold">Step 5</td><td>Bank float / boost voltage</td><td><MathSym tex="N_{\mathrm{series}} \cdot V_{\mathrm{float/boost}}" /></td><td className="text-right">{result.cellWindow.vFloatBank} / {result.cellWindow.vBoostBank} V</td></tr>
                      <tr><td className="font-bold">Step 6</td><td>Dropper diodes (0.70 V/stage)</td><td>Hold ≤ <MathSym tex="V_{\max}" /></td><td className="text-right">{result.cellWindow.needDropperDiodes ? `~${result.cellWindow.dropperDiodesEst} stages (${result.cellWindow.dropperVReq} V)` : "None required"}</td></tr>
                      <tr className="lt-controlling"><td className="font-bold">Result</td><td>Total order quantity ({result.cellWindow.nBanks} bank)</td><td><MathSym tex="N_{\mathrm{series}} + N_{\mathrm{spare}}" /></td><td className="text-right">{result.cellWindow.nOrderTotal} cells</td></tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <h3 className="mb-1 text-xs font-bold text-[#111317]">9.2. Dual-Mode Battery Charger Sizing ({result.charger.redundancy})</h3>
                  <table className="latex-table latex-table-compact text-[10px]">
                    <thead><tr><th className="text-left" style={{ width: "12%" }}>Step</th><th className="text-left" style={{ width: "40%" }}>Calculation Parameter</th><th className="text-left" style={{ width: "28%" }}>Formula / Basis</th><th className="text-right" style={{ width: "20%" }}>Result</th></tr></thead>
                    <tbody>
                      <tr><td className="font-bold">Step 1</td><td>Continuous DC load (<MathSym tex="I_{\mathrm{cont}}" />)</td><td>Autonomy steady burden</td><td className="text-right">{result.charger.iContA.toFixed(2)} A</td></tr>
                      <tr><td className="font-bold">Step 2</td><td>OEM <MathSym tex="0.2 \times C" /> design</td><td><MathSym tex="I_{\mathrm{cont}} + 0.2C" /> (+margin)</td><td className="text-right">{result.charger.oem02C5.iDesignA.toFixed(2)} A → <strong>{result.charger.oem02C5.selectedFrameA} A</strong></td></tr>
                      <tr><td className="font-bold">Step 3</td><td>IEEE 946 design</td><td><MathSym tex="K_{\mathrm{eff}} \cdot C / t_r + I_{\mathrm{cont}}" /></td><td className="text-right">{result.charger.ieee946.iDesignA.toFixed(2)} A → <strong>{result.charger.ieee946.selectedFrameA} A</strong></td></tr>
                      <tr><td className="font-bold">Step 4</td><td>DC output ripple limit</td><td>Standard rectifier spec</td><td className="text-right">{result.charger.rippleLimitPct}</td></tr>
                      <tr className="lt-controlling"><td className="font-bold">Result</td><td>Governing charger frame</td><td>{result.charger.governingMethod}</td><td className="text-right">{result.charger.selectedFrameA} A DC</td></tr>
                    </tbody>
                  </table>
                </div>

                {result.dcShortCircuit && (
                  <div>
                    <h3 className="mb-1 flex items-center justify-between text-xs font-bold text-[#111317]">
                      <span>9.3. DC Short-Circuit Current (IEEE Std 946)</span>
                      {pdfStatusPill(result.dcShortCircuit.status)}
                    </h3>
                    <table className="latex-table latex-table-compact text-[10px]">
                      <thead><tr><th className="text-left" style={{ width: "12%" }}>Step</th><th className="text-left" style={{ width: "40%" }}>Calculation Parameter</th><th className="text-left" style={{ width: "28%" }}>Formula / Basis</th><th className="text-right" style={{ width: "20%" }}>Result</th></tr></thead>
                      <tbody>
                        <tr><td className="font-bold">Step 1</td><td>Open-circuit voltage (<MathSym tex="V_{\mathrm{oc,bank}}" />)</td><td><MathSym tex="N_{\mathrm{series}} \cdot V_{\mathrm{oc}}" /></td><td className="text-right">{result.dcShortCircuit.vOcBankV} V</td></tr>
                        <tr><td className="font-bold">Step 2</td><td>Battery / cable resistance (<MathSym tex="R_b / R_2" />)</td><td>String + loop</td><td className="text-right">{result.dcShortCircuit.rBattOhm.toFixed(4)} / {result.dcShortCircuit.rCableOhm.toFixed(4)} Ω</td></tr>
                        <tr><td className="font-bold">Step 3</td><td>Time constant (<MathSym tex="T_1 / t_{\mathrm{peak}}" />)</td><td><MathSym tex="5 \cdot T_1" /></td><td className="text-right">{result.dcShortCircuit.t1Ms} / {result.dcShortCircuit.tPeakMs} ms</td></tr>
                        <tr><td className="font-bold">Step 4</td><td>Contributions (<MathSym tex="I_b / I_c" />)</td><td>Battery + charger</td><td className="text-right">{result.dcShortCircuit.iBattScA} / {result.dcShortCircuit.iChargerScA} A</td></tr>
                        <tr className="lt-controlling"><td className="font-bold">Result</td><td>Total bolted fault (<MathSym tex="I_{\mathrm{bf,total}}" />)</td><td><MathSym tex="I_b + I_c" /></td><td className="text-right">{result.dcShortCircuit.iBfTotalA} A</td></tr>
                      </tbody>
                    </table>
                  </div>
                )}

                {result.ups && <UpsReport result={result.ups} />}
                {result.ventilation && (
                  <div>
                    <h3 className="mb-1 text-xs font-bold text-[#111317]">9.4. Battery Room <MathSym tex="\mathrm{H}_2" /> Ventilation (IEC 62485-2 / IEEE 1635)</h3>
                    <table className="latex-table latex-table-compact text-[10px]">
                      <thead><tr><th className="text-left" style={{ width: "12%" }}>Step</th><th className="text-left" style={{ width: "40%" }}>Calculation Parameter</th><th className="text-left" style={{ width: "28%" }}>Basis</th><th className="text-right" style={{ width: "20%" }}>Result</th></tr></thead>
                      <tbody>
                        <tr><td className="font-bold">Step 1</td><td>Connected cells in room</td><td>Room bank count</td><td className="text-right">{result.ventilation.nTotalCells} cells</td></tr>
                        <tr><td className="font-bold">Step 2</td><td>IEC float / boost airflow</td><td><MathSym tex="I_{\mathrm{gas}}" /> dilution</td><td className="text-right">{result.ventilation.qIecFloatM3h} / {result.ventilation.qIecBoostM3h} m³/h</td></tr>
                        <tr><td className="font-bold">Step 3</td><td>Louver free area (<MathSym tex="A_{\min}" />)</td><td><MathSym tex="28 \cdot Q_{\mathrm{IEC,boost}}" /></td><td className="text-right">≥ {result.ventilation.iecLouverFreeAreaCm2} cm²</td></tr>
                        <tr><td className="font-bold">Step 4</td><td>IEEE 1635 airflow (<MathSym tex="Q_{\mathrm{IEEE}}" />)</td><td>{result.ventilation.h2LimitPct}% limit</td><td className="text-right">{result.ventilation.qIeeeM3h} m³/h</td></tr>
                        <tr className="lt-controlling"><td className="font-bold">Result</td><td>Governing exhaust (<MathSym tex="Q_{\mathrm{gov}}" />)</td><td>{result.ventilation.governingStd}</td><td className="text-right">{result.ventilation.qGoverningM3h} m³/h</td></tr>
                      </tbody>
                    </table>
                  </div>
                )}

                {result.arcFlash && (
                  <div>
                    <h3 className="mb-1 flex items-center justify-between text-xs font-bold text-[#111317]">
                      <span>9.5. DC Arc-Flash Screening (NFPA 70E D.5)</span>
                      {pdfStatusPill(result.arcFlash.status)}
                    </h3>
                    <table className="latex-table latex-table-compact text-[10px]">
                      <thead><tr><th className="text-left" style={{ width: "12%" }}>Step</th><th className="text-left" style={{ width: "40%" }}>Calculation Parameter</th><th className="text-left" style={{ width: "28%" }}>Basis</th><th className="text-right" style={{ width: "20%" }}>Result</th></tr></thead>
                      <tbody>
                        <tr><td className="font-bold">Step 1</td><td>Arcing current (<MathSym tex="I_{\mathrm{arc}}" />)</td><td><MathSym tex="0.5 \cdot I_{\mathrm{bf,total}}" /></td><td className="text-right">{result.arcFlash.iArcA} A</td></tr>
                        <tr><td className="font-bold">Step 2</td><td>Time (<MathSym tex="t_{\mathrm{clear}}" />) / distance (<MathSym tex="D" />)</td><td>Protective device</td><td className="text-right">{result.arcFlash.clearingTimeS} s / {result.arcFlash.workingDistanceCm} cm</td></tr>
                        <tr><td className="font-bold">Step 3</td><td>Open-air energy (<MathSym tex="\mathrm{IE}_{\mathrm{open}}" />)</td><td>Doan method</td><td className="text-right">{result.arcFlash.ieOpenCalCm2.toFixed(3)} cal/cm²</td></tr>
                        <tr><td className="font-bold">Step 4</td><td>Arc-flash boundary (open / box)</td><td>1.2 cal/cm² threshold</td><td className="text-right">{result.arcFlash.afbOpenCm} / {result.arcFlash.afbBoxCm} cm</td></tr>
                        <tr className="lt-controlling"><td className="font-bold">Result</td><td>Enclosed-box energy (<MathSym tex="\mathrm{IE}_{\mathrm{box}}" />)</td><td>3× multiplier</td><td className="text-right">{result.arcFlash.ieBoxCalCm2.toFixed(3)} cal/cm²</td></tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </PdfPageSheet>

            {/* SECTION X ONLY — AUDIT LOG & ENGINEERING SIGN-OFF */}
            <PdfPageSheet
              pageNumber={secXPage}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              sheetLabel="Section X · Audit Log & Sign-Off"
            >
              <h2 className="mb-4 border-b-[1.5px] border-[#111317] pb-1.5 text-[15px] font-bold uppercase text-[#111317]">
                <span className="mr-2">X.</span>AUDIT LOG, VERIFICATION &amp; ENGINEERING SIGN-OFF
              </h2>
              <p className="mb-4 text-[11px] leading-relaxed text-[#111317]">{narr.sec10}</p>
              <div className="mb-6 space-y-2">
                {result.auditFlags.map((f) => (
                  <div
                    key={f.id}
                    className={`border px-3 py-2 text-[10.5px] leading-relaxed ${
                      f.severity === "FAIL"
                        ? "border-[#dc2626] bg-[#fef2f2] text-[#991b1b]"
                        : f.severity === "WARN"
                          ? "border-[#d97706] bg-[#fffbeb] text-[#92400e]"
                          : "border-[#9ca3af] bg-[#ffffff] text-[#111317]"
                    }`}
                  >
                    <p className="m-0">
                      <strong className="mr-1.5">[{f.code}]</strong>
                      {f.message}
                    </p>
                  </div>
                ))}
              </div>
              {revisionTable}
              <p className="mt-5 text-[10px] italic leading-relaxed text-[#374151]">
                Engineering calculation aid aligned to IEEE Std 1115-2014, IEEE Std 485-2020, IEEE Std 946, IEC 60623, IEC 60896, IEC 62485-2, IEEE Std 1635 / ASHRAE 21, and NFPA 70E Annex D.5. Does not replace licensed PE / LEW sign-off, certified project OEM datasheets, or formal commercial studies (ETAP / DIgSILENT PowerFactory / SKM).
              </p>
            </PdfPageSheet>
          </div>
        </>
      )}
    </div>
  );
}
