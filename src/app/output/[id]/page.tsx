"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronsDownUp,
  ChevronsUpDown,
  Download,
  FileSpreadsheet,
  FileText,
  LayoutList,
  Loader2,
  Printer,
} from "lucide-react";
import { calculateBatteryProject } from "@/lib/engine/calculate";
import { buildActiveLatexFormulas } from "@/lib/engine/formulas";
import { createGis150SampleProject } from "@/lib/engine/presets";
import { buildFormalReportContent, formatProseSubscriptsHtml } from "@/lib/engine/reportText";
import type { BatteryProject, LoadSection } from "@/lib/engine/types";
import { downloadExcelWorkbook } from "@/lib/export/excelExport";
import { exportProjectJson, getProject, saveProject } from "@/lib/storage/projects";
import {
  ReportAccordionProvider,
  ReportSection,
  ReportSubsection,
  useReportAccordion,
  type OutputViewMode,
} from "@/components/output/CollapsibleReport";
import {
  DASHBOARD_TABS,
  DashboardKpiStrip,
  DashboardVisuals,
  InteractiveAuditFlags,
  type DashboardTab,
} from "@/components/output/EngineeringDashboard";
import {
  DEFAULT_PDF_PAGE_CONFIG,
  PDF_MARGIN_MM,
  PdfDynamicPrintStyle,
  PdfPageSheet,
  PdfPageToolbar,
  type PdfPageConfig,
} from "@/components/output/PdfPageSheet";
import { DutyCycleSvgChart } from "@/components/output/DutyCycleSvgChart";
import { LatexFormulaSection } from "@/components/output/LatexFormulaSection";
import { MathSym } from "@/components/ui/MathSym";
import { StatusBadge, TemplateBadge } from "@/components/ui/StatusBadge";

function DashboardControls({
  activeTab,
  onTabChange,
}: {
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
}) {
  const { viewMode, expandAll, collapseAll } = useReportAccordion();
  if (viewMode === "pdf") return null;

  return (
    <nav
      aria-label="Dashboard sections"
      className="no-print mb-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4 text-xs"
    >
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Dashboard view filter">
        {DASHBOARD_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            onClick={() => onTabChange(t.id)}
            className={`cursor-pointer rounded-[4px] border px-3 py-1.5 font-semibold transition-colors ${
              activeTab === t.id
                ? "border-[#015EEA] bg-[#015EEA] text-white"
                : "border-[#E5E7EB] bg-[#F9FAFB] text-[#374151] hover:border-[#015EEA] hover:bg-[#E6F0FD] hover:text-[#015EEA]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={expandAll}
          className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-semibold text-[#374151] transition-colors hover:border-[#015EEA] hover:text-[#015EEA]"
        >
          <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          Expand all
        </button>
        <button
          type="button"
          onClick={collapseAll}
          className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-[#D1D5DB] bg-white px-2.5 py-1.5 font-semibold text-[#374151] transition-colors hover:border-[#015EEA] hover:text-[#015EEA]"
        >
          <ChevronsDownUp className="h-3.5 w-3.5" aria-hidden="true" />
          Collapse all
        </button>
      </div>
    </nav>
  );
}

/** Helper that renders a group of sections either inline (Dashboard) or inside a segregated PDF sheet. */
function SheetWrapper({
  isPdf,
  showInDashboard,
  pageNumber,
  totalPages,
  config,
  headerLeft,
  headerRight,
  footerLeft,
  sheetLabel,
  children,
}: {
  isPdf: boolean;
  showInDashboard: boolean;
  pageNumber: number;
  totalPages: number;
  config: PdfPageConfig;
  headerLeft: string;
  headerRight: string;
  footerLeft: string;
  sheetLabel: string;
  children: React.ReactNode;
}) {
  if (isPdf) {
    return (
      <PdfPageSheet
        pageNumber={pageNumber}
        totalPages={totalPages}
        config={config}
        headerLeft={headerLeft}
        headerRight={headerRight}
        footerLeft={footerLeft}
        sheetLabel={sheetLabel}
      >
        <div className="space-y-7">{children}</div>
      </PdfPageSheet>
    );
  }
  if (!showInDashboard) return null;
  return <div className="space-y-16">{children}</div>;
}

export default function OutputReportPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "gis-150kv-sample";
  const [project, setProject] = useState<BatteryProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingXlsx, setExportingXlsx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<OutputViewMode>("engineering");
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>("all");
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
      <div className="mx-auto max-w-5xl px-4 py-16 text-sm text-[#6B7280] sm:px-6 lg:px-8">
        Generating calculation report...
      </div>
    );
  }

  if (errorMsg || !result || !formal) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="border border-[#FECACA] bg-[#FEE2E2] p-6 text-sm text-[#991B1B]">
          <strong>Cannot render output:</strong> {errorMsg}
          <div className="mt-4">
            <Link href={`/calculator/${project.id}`} className="font-semibold underline">
              Return to Input &amp; Config
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const secNames: Record<LoadSection, string> = {
    primary: "1. Primary / HV Switchgear Equipment",
    secondary: "2. Secondary / P&C & SAS Panels",
    others: "3. Others / Common Station Auxiliaries",
  };

  const anchorItems = [
    { id: "sec-01", lbl: "I. Introduction" },
    { id: "sec-02", lbl: "II. Definitions" },
    { id: "sec-03", lbl: "III. Standards" },
    { id: "sec-04", lbl: "IV. Design Criteria" },
    { id: "sec-05", lbl: "V. Math Formulas" },
    { id: "sec-06", lbl: "VI. Load & Chart" },
    { id: "sec-07", lbl: "VII. OEM & Kt" },
    { id: "sec-08", lbl: "VIII. Worksheet" },
    { id: "sec-09", lbl: "IX. Cell, Chg & Safety" },
    { id: "sec-10", lbl: "X. Audit & Sign-off" },
  ];

  const arrangementLabel =
    project.criteria.arrangement === "1x100"
      ? "1 × 100% single battery bank (equipped with dedicated charger)"
      : project.criteria.arrangement === "2x100_same_room"
        ? "2 × 100% dual battery system (equipped with 2 chargers — same battery room)"
        : "2 × 100% dual battery system (equipped with 2 chargers — separate battery rooms)";

  const narr = formal.sectionNarratives;
  const allSectionIds = anchorItems.map((it) => it.id);
  const allSubIds = [
    "sub-1-1",
    "sub-1-2",
    "sub-1-3",
    "sub-4-1",
    "sub-4-2",
    "sub-4-3",
    "sub-4-4",
    ...formulas.map((_g, idx) => `sub-5-${idx + 1}`),
    "sub-6-1",
    "sub-6-2",
    "sub-9-1",
    "sub-9-2",
    "sub-9-3",
  ];
  const isPdf = viewMode === "pdf";
  const TOTAL_PDF_PAGES = 7;
  const pdfHdrLeft = `${project.meta.documentNo} (${project.meta.revision}) · ${result.standardLabel}`;
  const pdfHdrRight = `${project.criteria.nominalVoltageV} V DC · ${result.selectedModelName}`;
  const pdfFtrLeft = `${project.meta.companyName} · ${project.meta.projectName}`;

  const handleDashboardNavigate = (tab: DashboardTab, sectionId?: string) => {
    setDashboardTab(tab);
    if (sectionId) {
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  };

  const showOverview = dashboardTab === "all" || dashboardTab === "overview";
  const showLoads = dashboardTab === "all" || dashboardTab === "loads";
  const showSizing = dashboardTab === "all" || dashboardTab === "sizing";
  const showElectrical = dashboardTab === "all" || dashboardTab === "electrical";
  const showCompliance = dashboardTab === "all" || dashboardTab === "compliance";

  return (
    <ReportAccordionProvider viewMode={viewMode} sectionIds={allSectionIds} subIds={allSubIds}>
      {isPdf && <PdfDynamicPrintStyle config={pdfConfig} />}
      <div
        className={`w-full transition-colors ${
          isPdf ? "min-h-screen bg-[#E5E7EB] pb-14 print:bg-white print:pb-0" : "bg-[#FAFAFA]"
        }`}
      >
        {/* Top Toolbar (Always full max-w-6xl, hidden in print) */}
        <div className="no-print mx-auto mb-5 flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pt-6 sm:px-6 md:pt-8 lg:px-8">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/calculator/${project.id}`}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Edit Inputs
            </Link>

            {/* Dual View Toggle: Engineering Result Dashboard vs. Printed PDF Pages */}
            <div
              role="group"
              aria-label="Output view mode"
              className="inline-flex rounded-[4px] border border-[#D1D5DB] bg-white p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode("engineering")}
                aria-pressed={viewMode === "engineering"}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === "engineering"
                    ? "bg-[#015EEA] text-white"
                    : "text-[#374151] hover:bg-[#F9FAFB]"
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
                Engineering Result View
              </button>
              <button
                type="button"
                onClick={() => setViewMode("pdf")}
                aria-pressed={viewMode === "pdf"}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === "pdf"
                    ? "bg-[#111827] text-white"
                    : "text-[#374151] hover:bg-[#F9FAFB]"
                }`}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Printed PDF View
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportProjectJson(project)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              JSON
            </button>
            <button
              type="button"
              onClick={handleExcel}
              disabled={exportingXlsx}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#015EEA] bg-white px-3.5 py-2 text-xs font-semibold text-[#015EEA] hover:bg-[#E6F0FD] disabled:opacity-50"
            >
              {exportingXlsx ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Export Excel (.xlsx)
            </button>
            {isPdf && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#111827] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F9FAFB]"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print
              </button>
            )}
            <button
              type="button"
              onClick={handlePdf}
              disabled={exportingPdf}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#015EEA] px-4 py-2 text-xs font-semibold text-white hover:bg-[#014BC0] disabled:opacity-50"
            >
              {exportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Export PDF (.pdf)
            </button>
          </div>
        </div>

        {/* Page Setup Bar (Printed PDF View only) */}
        {isPdf && (
          <div className="px-4 sm:px-6 lg:px-8">
            <PdfPageToolbar
              config={pdfConfig}
              totalPages={TOTAL_PDF_PAGES}
              onChange={setPdfConfig}
            />
          </div>
        )}

        {pdfNotice && (
          <div className="no-print mx-auto mb-5 w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="border border-[#FDE68A] bg-[#FEF3C7] px-3.5 py-2 text-xs text-[#92400E]">
              {pdfNotice}
            </div>
          </div>
        )}

        {/* Main Report Container */}
        <div
          className={
            isPdf
              ? "mx-auto flex w-full flex-col gap-9 px-4 sm:px-6 print:block print:gap-0 print:px-0"
              : "mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8"
          }
        >
          {/* PAGE 1 (Cover Sheet in PDF View, Compact Header in Dashboard View) */}
          {isPdf ? (
            <PdfPageSheet
              pageNumber={1}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              isCover
              sheetLabel="Cover Sheet"
            >
              <div className="flex min-h-[235mm] flex-col justify-between">
                <div>
                  <div className="mb-10 flex items-center justify-between border-b-2 border-[#111827] pb-5">
                    <img
                      src={project.meta.companyLogoDataUrl || "/img/logo.svg"}
                      alt={project.meta.companyName}
                      className="h-12 w-auto max-w-[140px] object-contain"
                    />
                    <div className="text-right text-xs">
                      <div className="font-bold uppercase tracking-[0.06em] text-[#015EEA]">
                        {project.meta.documentNo}
                      </div>
                      <div className="text-[#4B5563]">
                        {project.meta.revision} · {project.meta.date}
                      </div>
                    </div>
                  </div>

                  <div className="mb-8 border-l-4 border-l-[#015EEA] pl-5">
                    <div className="text-xs font-bold uppercase tracking-[0.08em] text-[#015EEA]">
                      Detail Engineering Design (DED) — {project.meta.clientName || project.meta.companyName}
                    </div>
                    <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-[#111827]">
                      Stationary DC Battery &amp; Charger Sizing Calculation
                    </h1>
                    <p className="mt-2 text-lg font-semibold text-[#374151]">
                      {project.meta.projectName}
                    </p>
                    <p className="mt-1 text-xs text-[#6B7280]">
                      {project.meta.substationVoltageKv || "Substation DC Auxiliary System"} · {result.standardLabel} &amp; IEEE Std 946
                    </p>
                  </div>

                  {/* Cover KPI Summary Table */}
                  <div className="mb-8 grid grid-cols-2 gap-3 border-y-[1.5px] border-[#111827] bg-[#F9FAFB] p-4 sm:grid-cols-4">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#4B5563]">Selected Bank</div>
                      <div className="mt-1 text-sm font-bold text-[#111827]">{result.selectedModelName}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#4B5563]">Required Size</div>
                      <div className="mt-1 text-sm font-bold text-[#015EEA] tabular-nums">
                        {result.correctedRequiredSize.toFixed(2)} {result.unitLabel}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#4B5563]">Cells / Bank</div>
                      <div className="mt-1 text-sm font-bold text-[#111827] tabular-nums">
                        {result.cellWindow.nSeries} + {result.cellWindow.nSparePerBank} sp
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#4B5563]">Charger Frame</div>
                      <div className="mt-1 text-sm font-bold text-[#111827] tabular-nums">
                        {result.charger.selectedFrameA} A DC
                      </div>
                    </div>
                  </div>

                  {/* Table of Contents */}
                  <div>
                    <div className="mb-2 border-b border-[#111827] pb-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#111827]">
                      Contents
                    </div>
                    <ul className="space-y-1.5 text-xs text-[#374151]">
                      {[
                        ["I–III. Introduction, Definitions & Standards", "2"],
                        ["IV. Technical Data & Design Criteria", "3"],
                        ["V. Mathematical Formulation (KaTeX)", "4"],
                        ["VI. Bay-by-Bay DC Load List & Duty Cycle", "5"],
                        ["VII–VIII. OEM Curve Lookup & Sizing Worksheet", "6"],
                        ["IX–X. Cell Window, Charger, Safety & Sign-Off", "7"],
                      ].map(([label, pg]) => (
                        <li key={label} className="flex items-baseline justify-between border-b border-dotted border-[#D1D5DB] pb-1">
                          <span className="font-semibold text-[#111827]">{label}</span>
                          <span className="font-bold text-[#015EEA] tabular-nums">{pg}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Cover Revision & Approval Footer */}
                <div className="mt-10 border-[1.5px] border-[#111827]">
                  <table className="w-full border-collapse text-center text-[11px]">
                    <tbody className="divide-y divide-[#111827]">
                      <tr>
                        <td className="border-r border-[#111827] px-2 py-2.5 font-bold">
                          {project.meta.revision}
                          <div className="text-[10px] font-normal italic text-[#4B5563]">
                            Issued for {project.meta.purpose}
                          </div>
                        </td>
                        <td className="border-r border-[#111827] px-2 py-2.5 tabular-nums">{project.meta.date}</td>
                        <td className="border-r border-[#111827] px-2 py-2.5 font-semibold">{project.meta.preparedBy || "—"}</td>
                        <td className="border-r border-[#111827] px-2 py-2.5 font-semibold">{project.meta.checkedBy || "—"}</td>
                        <td className="px-2 py-2.5 font-semibold">{project.meta.approvedBy || "—"}</td>
                      </tr>
                      <tr className="bg-[#F9FAFB] font-bold">
                        <td className="border-r border-[#111827] px-2 py-1.5">Revision</td>
                        <td className="border-r border-[#111827] px-2 py-1.5">Date</td>
                        <td className="border-r border-[#111827] px-2 py-1.5">Prepared By</td>
                        <td className="border-r border-[#111827] px-2 py-1.5">Checked By</td>
                        <td className="px-2 py-1.5">Approved By</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </PdfPageSheet>
          ) : (
            <>
              {/* Compact Dashboard Title Block */}
              <div className="print-break-avoid mb-6 border-[1.5px] border-[#111827] bg-white">
                <div className="grid grid-cols-1 border-b border-[#111827] sm:grid-cols-[110px_1fr_205px]">
                  <div className="flex items-center justify-center border-b border-[#111827] p-4 sm:border-b-0 sm:border-r">
                    <img
                      src={project.meta.companyLogoDataUrl || "/img/logo.svg"}
                      alt={project.meta.companyName}
                      className="h-12 w-auto max-w-[90px] object-contain"
                    />
                  </div>
                  <div className="p-4 text-center sm:text-left">
                    <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#015EEA]">
                      Engineering Calculation Dashboard — {project.meta.clientName || project.meta.companyName}
                    </div>
                    <h1 className="mt-1 text-xl font-bold leading-snug tracking-tight text-[#111827] sm:text-2xl">
                      Stationary DC Battery &amp; Charger Sizing Calculation
                    </h1>
                    <p className="mt-0.5 text-sm font-semibold text-[#374151]">{project.meta.projectName}</p>
                  </div>
                  <div className="flex flex-col justify-center border-t border-[#111827] bg-[#F9FAFB] p-4 text-xs sm:border-l sm:border-t-0">
                    <div className="font-bold text-[#111827]">{project.meta.documentNo}</div>
                    <div className="mt-0.5 text-[#374151]">
                      {project.meta.revision} · Issued for {project.meta.purpose}
                    </div>
                    <div className="mt-2">
                      <StatusBadge status={result.overallStatus} />
                    </div>
                  </div>
                </div>
                <dl className="spec border-b-0 border-t-0" style={{ "--spec-cols": 5 } as React.CSSProperties}>
                  <div>
                    <dt>Substation</dt>
                    <dd>{project.meta.substationVoltageKv || "—"}</dd>
                  </div>
                  <div>
                    <dt>Nominal DC</dt>
                    <dd>{project.criteria.nominalVoltageV} V DC</dd>
                  </div>
                  <div>
                    <dt>Standard</dt>
                    <dd>{result.standardLabel}</dd>
                  </div>
                  <div>
                    <dt>Selected Bank</dt>
                    <dd>{result.selectedModelName}</dd>
                  </div>
                  <div>
                    <dt>Issue Date</dt>
                    <dd>{project.meta.date}</dd>
                  </div>
                </dl>
              </div>

              {/* Interactive Executive KPI Strip */}
              <DashboardKpiStrip result={result} onNavigate={handleDashboardNavigate} />

              {/* Category Filter Tabs + Expand/Collapse Controls */}
              <DashboardControls activeTab={dashboardTab} onTabChange={setDashboardTab} />

              {/* Interactive Engineering Diagnostic Visuals */}
              {showOverview && (
                <DashboardVisuals
                  result={result}
                  onJumpToSection={(secId) => handleDashboardNavigate("sizing", secId)}
                />
              )}

              {/* Template Notice if applicable */}
              {project.batteryData.isTemplateData && (
                <div className="mb-10 flex flex-wrap items-center justify-between gap-2 border border-[#FDE68A] border-l-[3px] border-l-[#D97706] bg-[#FEF3C7] px-4 py-3 text-xs text-[#92400E]">
                  <span>
                    This calculation currently uses starter template battery/load data. Verify every point
                    against certified OEM datasheets (or load an official SAFT / FIAMM series in Step 4) prior to IFA/IFC issue.
                  </span>
                  <TemplateBadge />
                </div>
              )}
            </>
          )}

          <div className={isPdf ? "flex flex-col gap-9 print:block print:gap-0" : "space-y-16"}>
            {/* PAGE 2: SECTIONS I, II & III */}
            <SheetWrapper
              isPdf={isPdf}
              showInDashboard={showCompliance}
              pageNumber={2}
              totalPages={TOTAL_PDF_PAGES}
              config={pdfConfig}
              headerLeft={pdfHdrLeft}
              headerRight={pdfHdrRight}
              footerLeft={pdfFtrLeft}
              sheetLabel="Sections I–III"
            >
        {/* SECTION I — INTRODUCTION & SCOPE */}
        <ReportSection id="sec-01" numeral="I." title="INTRODUCTION & SCOPE" breakAvoid>
          <div className={`text-sm leading-relaxed text-[#111827] ${isPdf ? "space-y-5" : "space-y-8"}`}>
            <ReportSubsection id="sub-1-1" title="1.1. Purpose & Scope">
              <p className="text-[#374151]">{formal.purposeParagraph}</p>
              <p className="mt-2.5 text-[#374151]">{formal.verificationClause}</p>
            </ReportSubsection>

            <ReportSubsection id="sub-1-2" title="1.2. Calculation Methodology">
              <p className="mb-3 text-sm text-[#374151]">
                The battery and charger sizing workflow progresses through four sequential engineering verification stages so load data, duty-cycle durations, and manufacturer discharge curves remain traceable end to end:
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {formal.methodologySteps.map((stepText, idx) => (
                  <div
                    key={idx}
                    className="border border-[#E5E7EB] border-l-[3px] border-l-[#015EEA] bg-[#F9FAFB] px-3.5 py-3 text-xs leading-relaxed text-[#374151]"
                  >
                    <span className="mr-1.5 font-bold text-[#015EEA]">Step {idx + 1}.</span>
                    {stepText}
                  </div>
                ))}
              </div>
            </ReportSubsection>

            <ReportSubsection id="sub-1-3" title="1.3. Fault & Scenario Assumption">
              <p className="border-l-[3px] border-l-[#111827] bg-[#F9FAFB] px-4 py-3.5 text-sm text-[#374151]">
                {formal.scenarioAssumption}
              </p>
            </ReportSubsection>
          </div>
        </ReportSection>

        {/* SECTION II — DEFINITIONS */}
        <ReportSection id="sec-02" numeral="II." title="DEFINITIONS" breakAvoid>
          <p className="mb-5 text-sm leading-relaxed text-[#374151]">{narr.sec02}</p>
          <div className="latex-table-wrap">
            <table className="latex-table text-left text-sm">
              <thead>
                <tr>
                  <th className="w-[24%]">Term</th>
                  <th>Contractual &amp; Engineering Definition</th>
                </tr>
              </thead>
              <tbody>
                {formal.definitions.map((d) => (
                  <tr key={d.term}>
                    <td className="font-bold uppercase tracking-[0.03em] text-[#111827]">{d.term}</td>
                    <td className="leading-relaxed text-[#374151]">{d.definition}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ReportSection>

        {/* SECTION III — CODES, STANDARDS, AND SPECIFICATIONS */}
        <ReportSection id="sec-03" numeral="III." title="CODES, STANDARDS, AND SPECIFICATIONS" breakAvoid>
          <p className="mb-5 text-sm leading-relaxed text-[#374151]">{narr.sec03}</p>
          <div className="latex-table-wrap">
            <table className="latex-table text-left text-xs sm:text-sm">
              <thead>
                <tr>
                  <th className="w-[28%]">Document Number</th>
                  <th>Document Title</th>
                </tr>
              </thead>
              <tbody>
                {formal.standardsTable.map((row, idx) => (
                  <tr key={`${row.code}-${idx}`}>
                    <td className="font-semibold text-[#111827]">{row.code}</td>
                    <td className="text-[#374151]">{row.title}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ReportSection>

        {/* PAGE 3: SECTION IV — TECHNICAL DATA & DESIGN CRITERIA */}
        </SheetWrapper>
        <SheetWrapper
          isPdf={isPdf}
          showInDashboard={showOverview}
          pageNumber={3}
          totalPages={TOTAL_PDF_PAGES}
          config={pdfConfig}
          headerLeft={pdfHdrLeft}
          headerRight={pdfHdrRight}
          footerLeft={pdfFtrLeft}
          sheetLabel="Section IV · Design Criteria"
        >
        <ReportSection id="sec-04" numeral="IV." title="TECHNICAL DATA & DESIGN CRITERIA" breakAvoid>
          <p className="mb-6 text-sm leading-relaxed text-[#374151]">{narr.sec04}</p>

          <div className={`text-sm ${isPdf ? "space-y-6" : "space-y-9"}`}>
            <ReportSubsection id="sub-4-1" title="4.1. Governing Standards (A. Standard)">
              <ul className="list-disc space-y-1.5 pl-6 text-sm text-[#374151]">
                <li>
                  <strong className="text-[#111827]">{result.standardLabel}</strong> —{" "}
                  {result.standard === "ieee1115"
                    ? "Sizing Nickel-Cadmium Batteries for Stationary Applications"
                    : "Sizing Lead-Acid Batteries for Stationary Applications"}
                </li>
                <li>
                  <strong className="text-[#111827]">IEEE Std 946</strong> — Design of DC Power Systems for Stationary Applications (Cell Window, Dropper Diodes, Charger &amp; DC Short-Circuit)
                </li>
              </ul>
            </ReportSubsection>

            <ReportSubsection id="sub-4-2" title="4.2. Network System Configuration (B. Network System Configuration)">
              <p className="mb-2.5 text-sm text-[#374151]">
                The substation feeder and panel count below establishes the exact bay multiplication scope for {project.meta.substationVoltageKv || "the DC auxiliary system"}:
              </p>
              <ul className="list-disc space-y-1.5 pl-6 text-xs text-[#374151] sm:text-sm">
                {formal.networkConfigItems.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </ReportSubsection>

            <ReportSubsection id="sub-4-3" title="4.3. Design Criteria (C. Design Criteria)">
              <div className="latex-table-wrap">
                <table className="latex-table text-left text-xs sm:text-sm">
                  <thead>
                    <tr>
                      <th className="w-[38%]">Design Parameter</th>
                      <th>Adopted Engineering Basis</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="font-semibold text-[#111827]">Type of Battery</td>
                      <td>{result.chemistryLabel}</td>
                    </tr>
                    <tr>
                      <td className="font-semibold text-[#111827]">Nominal System Voltage (<MathSym tex="V_n" />)</td>
                      <td>{project.criteria.nominalVoltageV} Volt DC</td>
                    </tr>
                    <tr>
                      <td className="font-semibold text-[#111827]">Maximum System Voltage (<MathSym tex="V_{\mathrm{max}}" />)</td>
                      <td>
                        {result.cellWindow.vMaxBus.toFixed(2)} Volt (+{(project.criteria.vMaxPct - 100).toFixed(0)}%)
                      </td>
                    </tr>
                    <tr>
                      <td className="font-semibold text-[#111827]">Minimum System Voltage (<MathSym tex="V_{\mathrm{min}}" />)</td>
                      <td>
                        {result.cellWindow.vMinBus.toFixed(2)} Volt (-{(100 - project.criteria.vMinPct).toFixed(0)}%)
                      </td>
                    </tr>
                    <tr>
                      <td className="font-semibold text-[#111827]">System Arrangement</td>
                      <td>
                        {arrangementLabel} · {project.criteria.parallelStrings} string(s)/bank
                      </td>
                    </tr>
                    <tr>
                      <td className="font-semibold text-[#111827]">Calculation Principle (Margins)</td>
                      <td>
                        {Math.round((result.designMargin - 1) * 100)}% Design Margin (<MathSym tex={`K_d = ${result.designMargin.toFixed(2)}`} />) ·{" "}
                        {Math.round((result.agingFactor - 1) * 100)}% Aging Factor (<MathSym tex={`K_a = ${result.agingFactor.toFixed(2)}`} />)
                      </td>
                    </tr>
                    <tr>
                      <td className="font-semibold text-[#111827]">Temperature Correction Basis</td>
                      <td
                        dangerouslySetInnerHTML={{
                          __html: formatProseSubscriptsHtml(
                            `T_min = ${project.criteria.minTempC} °C (OEM Ref ${project.criteria.refTempC} °C) · ${
                              result.standard === "ieee485"
                                ? `IEEE 485 Table 1 T_f = ${result.tempFactorIeee485.toFixed(3)} (clamped ≥ 1.00)`
                                : "IEEE 1115 per-period T_t(T_min, T_{P,S}) divisor ≤ 1.00"
                            }`
                          ),
                        }}
                      />
                    </tr>
                    <tr>
                      <td className="font-semibold text-[#111827]">End-of-Discharge Cell Voltage (<MathSym tex="V_{\mathrm{EOD}}" />)</td>
                      <td>
                        {project.batteryData.eodvVpc.toFixed(2)} V/cell (Float {project.batteryData.floatVpc.toFixed(2)} V/cell · Boost {project.batteryData.boostVpc.toFixed(2)} V/cell)
                      </td>
                    </tr>
                    <tr>
                      <td className="font-semibold text-[#111827]">Number of Cells</td>
                      <td>
                        <strong>{result.cellWindow.nSeries} installed series cells</strong>/bank (+ {result.cellWindow.nSparePerBank} loose warehouse spares = {result.cellWindow.nOrderPerBank}/bank · {result.cellWindow.nOrderTotal} total order qty)
                      </td>
                    </tr>
                    <tr>
                      <td className="font-semibold text-[#111827]">OEM Datasheet Reference</td>
                      <td>{project.batteryData.sourceLabel}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </ReportSubsection>

            <ReportSubsection
              id="sub-4-4"
              title="4.4. Load Specification (D), Capacity Summary (F) & Supplied Battery (G)"
            >
              <p className="mb-3 text-sm text-[#374151]">
                {formal.loadSpecNote} Total backup autonomy is {result.totalDurationMin.toFixed(0)} min ({(result.totalDurationMin / 60).toFixed(2)} h) with {result.totalRawAh.toFixed(2)} Ah raw duty-cycle energy.
              </p>
              <div className="latex-table-wrap">
                <table className="latex-table text-xs sm:text-sm">
                  <thead>
                    <tr>
                      <th className="text-left">Summary Parameter</th>
                      <th className="text-right">Calculated / Supplied</th>
                      <th className="text-center">Unit</th>
                      <th className="text-center">Compliance</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Minimum Required Battery Capacity (F. Capacity)</td>
                      <td className="text-right font-bold text-[#015EEA]">{result.correctedRequiredSize.toFixed(2)}</td>
                      <td className="text-center">{result.unitLabel}</td>
                      <td className="text-center">—</td>
                    </tr>
                    <tr className="lt-controlling">
                      <td>Supplied Battery Bank — {result.selectedModelName} (G. Supplied Battery)</td>
                      <td className="text-right">
                        {result.curveMode === "rt_amps_per_plate"
                          ? `${result.selectedPosPlates}`
                          : result.selectedAhTotal.toFixed(0)}
                      </td>
                      <td className="text-center">{result.unitLabel}</td>
                      <td className="text-center">
                        <StatusBadge status={result.sizingStatus} />{" "}
                        <span className="ml-1 text-xs font-semibold">({result.utilizationPct.toFixed(1)}%)</span>
                      </td>
                    </tr>
                    <tr>
                      <td>Governing Battery Charger Rating ({result.charger.governingMethod})</td>
                      <td className="text-right font-bold">
                        {result.charger.governingDesignA.toFixed(2)} → {result.charger.selectedFrameA}
                      </td>
                      <td className="text-center">A DC</td>
                      <td className="text-center">{result.charger.redundancy}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </ReportSubsection>
          </div>
        </ReportSection>

        {/* PAGE 4: SECTION V — MATHEMATICAL FORMULATION */}
        </SheetWrapper>
        <SheetWrapper
          isPdf={isPdf}
          showInDashboard={showSizing}
          pageNumber={4}
          totalPages={TOTAL_PDF_PAGES}
          config={pdfConfig}
          headerLeft={pdfHdrLeft}
          headerRight={pdfHdrRight}
          footerLeft={pdfFtrLeft}
          sheetLabel="Section V · Mathematical Formulation"
        >
        <LatexFormulaSection
          groups={formulas}
          sectionIntro={narr.sec05}
          sectionNumeral="V."
          sectionId="sec-05"
          groupPrefix="5"
        />
        </SheetWrapper>

        {/* PAGE 5: SECTION VI — BAY-BY-BAY DC LOAD LIST & DUTY CYCLE */}
        <SheetWrapper
          isPdf={isPdf}
          showInDashboard={showLoads}
          pageNumber={5}
          totalPages={TOTAL_PDF_PAGES}
          config={pdfConfig}
          headerLeft={pdfHdrLeft}
          headerRight={pdfHdrRight}
          footerLeft={pdfFtrLeft}
          sheetLabel="Section VI · Load List & Duty Cycle"
        >
        <ReportSection id="sec-06" numeral="VI." title="BAY-BY-BAY DC LOAD LIST & DUTY CYCLE">
          <p className="mb-6 text-sm leading-relaxed text-[#374151]">{narr.sec06}</p>

          <div className={isPdf ? "space-y-6" : "space-y-10"}>
            <ReportSubsection id="sub-6-1" title="6.1. Bay-by-Bay DC Load Summary">
          <div className="latex-table-wrap">
            <table className="latex-table min-w-[640px] text-xs">
              <thead>
                <tr>
                  <th className="text-left">Code</th>
                  <th className="text-left">Bay / Equipment Group</th>
                  <th className="text-center">Bays</th>
                  {result.periods.map((p) => (
                    <th key={p.id} className="text-right">
                      <MathSym tex={`I_{${p.code}}`} /> (A)
                    </th>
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
                        <td colSpan={3 + result.periods.length}>{secNames[sec]}</td>
                      </tr>
                      {bays.map((b) => (
                        <tr key={b.id}>
                          <td className="font-semibold text-[#015EEA]">{b.code}</td>
                          <td className="text-[#111827]">{b.name}</td>
                          <td className="text-center">{b.bayQty}</td>
                          {result.periods.map((p) => (
                            <td key={p.id} className="text-right text-[#111827]">
                              {(b.subtotalByPeriod[p.id] ?? 0).toFixed(2)}
                            </td>
                          ))}
                        </tr>
                      ))}
                      <tr className="lt-subtotal">
                        <td colSpan={3} className="text-right text-[#374151]">
                          Subtotal — {secNames[sec]}
                        </td>
                        {result.periods.map((p) => (
                          <td key={p.id} className="text-right text-[#111827]">
                            {(result.sectionTotals[sec][p.id] ?? 0).toFixed(2)}
                          </td>
                        ))}
                      </tr>
                    </Fragment>
                  );
                })}
                <tr className="lt-total">
                  <td colSpan={3} className="text-right">
                    TOTAL PERIOD CURRENT (A)
                  </td>
                  {result.periods.map((p) => (
                    <td key={p.id} className="text-right">
                      {p.amps.toFixed(2)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

            </ReportSubsection>

            <ReportSubsection id="sub-6-2" title="6.2. Duty-Cycle Step Diagram & Energy Profile">
          <p className="mb-3 text-sm leading-relaxed text-[#374151]">{narr.sec06Chart}</p>
          <DutyCycleSvgChart periods={result.periods} />
          <div className="latex-table-wrap mt-4">
            <table className="latex-table latex-table-compact text-xs">
              <thead>
                <tr>
                  <th className="text-left">Period</th>
                  <th className="text-left">Description</th>
                  <th className="text-right">Current (A)</th>
                  <th className="text-right">Duration (min)</th>
                  <th className="text-right">Raw Energy (Ah)</th>
                </tr>
              </thead>
              <tbody>
                {result.periods.map((p) => (
                  <tr key={p.id}>
                    <td className="font-bold text-[#015EEA]">{p.code}</td>
                    <td className="text-[#111827]">{p.label}</td>
                    <td className="text-right">{p.amps.toFixed(2)}</td>
                    <td className="text-right">
                      {p.durationEffMin.toFixed(1)}
                      {p.wasClampedToOneMin ? " (clamped)" : ""}
                    </td>
                    <td className="text-right">{p.rawAh.toFixed(2)}</td>
                  </tr>
                ))}
                <tr className="lt-subtotal">
                  <td colSpan={3} className="text-right">
                    Total Autonomy / Raw Energy
                  </td>
                  <td className="text-right">{result.totalDurationMin.toFixed(1)}</td>
                  <td className="text-right">{result.totalRawAh.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>
            </ReportSubsection>
          </div>
        </ReportSection>

        {/* PAGE 6: SECTIONS VII & VIII — OEM DATA & WORKSHEET */}
        </SheetWrapper>
        <SheetWrapper
          isPdf={isPdf}
          showInDashboard={showSizing}
          pageNumber={6}
          totalPages={TOTAL_PDF_PAGES}
          config={pdfConfig}
          headerLeft={pdfHdrLeft}
          headerRight={pdfHdrRight}
          footerLeft={pdfFtrLeft}
          sheetLabel="Sections VII–VIII · Curves & Worksheet"
        >
        <ReportSection
          id="sec-07"
          numeral="VII."
          title={
            <>
              OEM BATTERY DATA &amp; CAPACITY RATING FACTOR (<MathSym tex="K_t" />)
            </>
          }
          breakAvoid
        >
          <p
            className="mb-4 text-sm leading-relaxed text-[#374151]"
            dangerouslySetInnerHTML={{ __html: formatProseSubscriptsHtml(narr.sec07) }}
          />
          <div className="latex-table-wrap">
            <table className="latex-table latex-table-compact min-w-[600px] text-xs">
              <thead>
                <tr>
                  <th className="text-right">Target <MathSym tex="t" /> (min)</th>
                  <th className="text-right"><MathSym tex="t_1" /> (min)</th>
                  <th className="text-right"><MathSym tex="t_2" /> (min)</th>
                  <th className="text-right"><MathSym tex="I_1" /> (A)</th>
                  <th className="text-right"><MathSym tex="I_2" /> (A)</th>
                  <th className="text-right">Factor 1</th>
                  <th className="text-right">Factor 2</th>
                  <th className="text-right">Resolved Factor</th>
                </tr>
              </thead>
              <tbody>
                {result.ktTable.map((row) => (
                  <tr key={row.durationMin}>
                    <td className="text-right font-bold text-[#015EEA]">{row.durationMin.toFixed(1)}</td>
                    <td className="text-right">{row.t1Min.toFixed(1)}</td>
                    <td className="text-right">{row.t2Min !== null ? row.t2Min.toFixed(1) : "—"}</td>
                    <td className="text-right">{row.i1Amps !== null ? row.i1Amps.toFixed(1) : "—"}</td>
                    <td className="text-right">{row.i2Amps !== null ? row.i2Amps.toFixed(1) : "—"}</td>
                    <td className="text-right">{row.kt1 !== null ? row.kt1.toFixed(3) : "—"}</td>
                    <td className="text-right">{row.kt2 !== null ? row.kt2.toFixed(3) : "—"}</td>
                    <td className="text-right font-bold text-[#111827]">
                      {row.factor.toFixed(row.kind === "cell_amps" ? 3 : 4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ReportSection>

        {/* SECTION VIII — MULTI-SECTION IEEE WORKSHEET & BATTERY SELECTION */}
        <ReportSection
          id="sec-08"
          numeral="VIII."
          title={`MULTI-SECTION ${result.standardLabel.toUpperCase()} SIZING WORKSHEET & SELECTION`}
        >
          <p
            className="mb-4 text-sm leading-relaxed text-[#374151]"
            dangerouslySetInnerHTML={{ __html: formatProseSubscriptsHtml(narr.sec08) }}
          />
          <div className="latex-table-wrap">
            <table className="latex-table latex-table-compact min-w-[680px] text-xs">
              <thead>
                <tr>
                  <th className="text-center">Sec</th>
                  <th className="text-center">Per</th>
                  <th className="text-left">Load Period</th>
                  <th className="text-right"><MathSym tex="A_p" /> (A)</th>
                  <th className="text-right"><MathSym tex="\Delta A" /> (A)</th>
                  <th className="text-right"><MathSym tex="T_{P,S}" /> (m)</th>
                  <th className="text-right">{result.curveMode === "rt_amps_per_plate" ? <MathSym tex="R_T" /> : <MathSym tex="K_t" />}</th>
                  <th className="text-right"><MathSym tex="T_t" /></th>
                  <th className="text-right">Contrib ({result.unitLabel})</th>
                </tr>
              </thead>
              <tbody>
                {result.sections.map((sec) => (
                  <Fragment key={sec.section}>
                    {sec.rows.map((r) => (
                      <tr key={`s${sec.section}p${r.period}`}>
                        <td className="text-center text-[#4B5563]">S{r.section}</td>
                        <td className="text-center font-semibold text-[#015EEA]">{r.periodCode}</td>
                        <td className="text-[#111827]">{r.label}</td>
                        <td className="text-right">{r.aP.toFixed(2)}</td>
                        <td className={`text-right ${r.deltaA < 0 ? "text-[#4B5563]" : "text-[#111827]"}`}>
                          {r.deltaA >= 0 ? `+${r.deltaA.toFixed(2)}` : r.deltaA.toFixed(2)}
                        </td>
                        <td className="text-right">{r.tPSMin.toFixed(1)}</td>
                        <td className="text-right">
                          {r.ratingFactor.toFixed(result.curveMode === "cell_amps" ? 3 : 4)}
                        </td>
                        <td className="text-right">{r.ttDivisor.toFixed(3)}</td>
                        <td className="text-right">
                          {r.contribution >= 0 ? `+${r.contribution.toFixed(3)}` : r.contribution.toFixed(3)}
                        </td>
                      </tr>
                    ))}
                    <tr className={sec.isControlling ? "lt-controlling" : "lt-subtotal"}>
                      <td colSpan={8} className="text-right">
                        Section {sec.section} Subtotal (<MathSym tex={`t = ${sec.endTimeMin.toFixed(1)}\\,\\mathrm{m}`} />)
                        {sec.isControlling ? " — CONTROLLING" : ""}
                      </td>
                      <td className="text-right">{sec.subtotal.toFixed(3)}</td>
                    </tr>
                  </Fragment>
                ))}
                {result.randomLoadCalc && (
                  <tr className="bg-[#F9FAFB]">
                    <td className="text-center font-semibold">R</td>
                    <td className="text-center text-[#015EEA]">RAND</td>
                    <td className="text-[#111827]">{result.randomLoadCalc.label}</td>
                    <td className="text-right">{result.randomLoadCalc.amps.toFixed(2)}</td>
                    <td className="text-right">+{result.randomLoadCalc.amps.toFixed(2)}</td>
                    <td className="text-right">{result.randomLoadCalc.durationEffMin.toFixed(1)}</td>
                    <td className="text-right">{result.randomLoadCalc.ratingFactor.toFixed(3)}</td>
                    <td className="text-right">{result.randomLoadCalc.ttDivisor.toFixed(3)}</td>
                    <td className="text-right font-semibold">+{result.randomLoadCalc.contribution.toFixed(3)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-4 border-y-[1.5px] border-[#111827] bg-[#F9FAFB] px-4 py-3 text-xs tabular-nums">
            <div>
              <span className="text-[#4B5563]">Uncorrected: </span>
              <strong>{result.uncorrectedSize.toFixed(2)}</strong>
              <span className="mx-2 text-[#9CA3AF]">×</span>
              <span><MathSym tex="T_f" /> {result.standard === "ieee485" ? result.tempFactorIeee485.toFixed(3) : "1.000"}</span>
              <span className="mx-1 text-[#9CA3AF]">×</span>
              <span><MathSym tex="K_d" /> {result.designMargin.toFixed(2)}</span>
              <span className="mx-1 text-[#9CA3AF]">×</span>
              <span><MathSym tex="K_a" /> {result.agingFactor.toFixed(2)}</span>
              <span className="mx-2 text-[#9CA3AF]">=</span>
              <strong className="text-sm text-[#015EEA]">
                {result.correctedRequiredSize.toFixed(2)} {result.unitLabel}
              </strong>
            </div>
            <div className="flex items-center gap-3">
              <span>
                Selected ({result.selectedModelName}):{" "}
                <strong>
                  {result.curveMode === "rt_amps_per_plate"
                    ? `${result.selectedPosPlates} pos. plates`
                    : `${result.selectedAhTotal.toFixed(0)} Ah`}
                </strong>{" "}
                ({result.utilizationPct.toFixed(1)}%)
              </span>
              <StatusBadge status={result.sizingStatus} />
            </div>
          </div>
        </ReportSection>

        {/* PAGE 7: SECTIONS IX & X — CELL WINDOW, CHARGER, SAFETY & AUDIT */}
        </SheetWrapper>
        <SheetWrapper
          isPdf={isPdf}
          showInDashboard={showElectrical || showCompliance}
          pageNumber={7}
          totalPages={TOTAL_PDF_PAGES}
          config={pdfConfig}
          headerLeft={pdfHdrLeft}
          headerRight={pdfHdrRight}
          footerLeft={pdfFtrLeft}
          sheetLabel="Sections IX–X · Equipment, Safety & Sign-Off"
        >
        {(isPdf || showElectrical) && (
        <ReportSection
          id="sec-09"
          numeral="IX."
          title="CELL COUNT, VOLTAGE WINDOW, CHARGER & AUXILIARY SAFETY"
        >
          <p className="mb-6 text-sm leading-relaxed text-[#374151]">{narr.sec09}</p>

          <div className={isPdf ? "space-y-6" : "space-y-9"}>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* 9.1 Cell Window */}
              <ReportSubsection
                id="sub-9-1"
                title={
                  <span className="inline-flex items-center gap-2">
                    <span>9.1. Cell Window &amp; Dropper Diodes (IEEE 946)</span>
                    <StatusBadge status={result.cellWindow.status} />
                  </span>
                }
              >
              <div className="latex-table-wrap">
                <table className="latex-table latex-table-compact">
                  <thead>
                    <tr>
                      <th className="text-left">Parameter</th>
                      <th className="text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Installed Series Cells (<MathSym tex="N_{\mathrm{series}}" />)</td>
                      <td className="text-right font-bold text-[#111827]">{result.cellWindow.nSeries} cells</td>
                    </tr>
                    <tr>
                      <td>Loose Spare Cells / Bank</td>
                      <td className="text-right">{result.cellWindow.nSparePerBank} cells</td>
                    </tr>
                    <tr className="lt-controlling">
                      <td>Total Order Qty ({result.cellWindow.nBanks} bank × {project.criteria.parallelStrings} str)</td>
                      <td className="text-right text-[#015EEA]">{result.cellWindow.nOrderTotal} cells</td>
                    </tr>
                    <tr>
                      <td>Bank / Load EOD ({result.cellWindow.cableDropPct}% drop)</td>
                      <td className="text-right">{result.cellWindow.vEodBank} V / {result.cellWindow.vLoadEod} V</td>
                    </tr>
                    <tr>
                      <td>Bank Float / Boost Voltage</td>
                      <td className="text-right">{result.cellWindow.vFloatBank} V / {result.cellWindow.vBoostBank} V</td>
                    </tr>
                    <tr>
                      <td>Silicon Dropper Diodes (0.70 V/stage)</td>
                      <td className="text-right">
                        {result.cellWindow.needDropperDiodes
                          ? `~${result.cellWindow.dropperDiodesEst} stages (${result.cellWindow.dropperVReq} V drop)`
                          : "Not required"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              </ReportSubsection>

              {/* 9.2 Dual-Mode Charger */}
              <ReportSubsection
                id="sub-9-2"
                title={`9.2. Battery Charger Sizing (${result.charger.redundancy})`}
              >
              <div className="latex-table-wrap">
                <table className="latex-table latex-table-compact">
                  <thead>
                    <tr>
                      <th className="text-left">Parameter</th>
                      <th className="text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Continuous Load (<MathSym tex="I_{\mathrm{cont}}" />)</td>
                      <td className="text-right font-semibold">{result.charger.iContA.toFixed(2)} A</td>
                    </tr>
                    <tr>
                      <td>OEM <MathSym tex="0.2 \times C" /> (<MathSym tex="I_{\mathrm{batt}}" /> / Tot / +margin)</td>
                      <td className="text-right">
                        {result.charger.oem02C5.iBattA.toFixed(1)} / {result.charger.oem02C5.iTotalA.toFixed(2)} /{" "}
                        {result.charger.oem02C5.iDesignA.toFixed(2)} A → <strong>{result.charger.oem02C5.selectedFrameA} A</strong>
                      </td>
                    </tr>
                    <tr>
                      <td>IEEE 946 (<MathSym tex={`K_{\\mathrm{eff}} = ${result.charger.ieee946.kEff}`} />, {result.charger.ieee946.rechargeHours} h)</td>
                      <td className="text-right">
                        {result.charger.ieee946.iBattA.toFixed(1)} / {result.charger.ieee946.iTotalA.toFixed(2)} /{" "}
                        {result.charger.ieee946.iDesignA.toFixed(2)} A → <strong>{result.charger.ieee946.selectedFrameA} A</strong>
                      </td>
                    </tr>
                    <tr className="lt-controlling">
                      <td>{result.charger.governingMethod}</td>
                      <td className="text-right text-[#015EEA]">{result.charger.selectedFrameA} A</td>
                    </tr>
                    <tr>
                      <td>Output Ripple Limit</td>
                      <td className="text-right">{result.charger.rippleLimitPct}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              </ReportSubsection>
            </div>

            {/* 9.3 Optional Safety Modules (Sharp LaTeX booktabs tables) */}
            {(result.dcShortCircuit || result.ventilation || result.arcFlash) && (
              <ReportSubsection
                id="sub-9-3"
                title={
                  <>
                    9.3. Auxiliary Safety Verification (DC Fault, <MathSym tex="\mathrm{H}_2" /> Ventilation &amp; Arc Flash)
                  </>
                }
              >
                <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {result.dcShortCircuit && (
                <div className="print-break-avoid">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase text-[#111827]">9.3A. IEEE 946 DC Fault</h3>
                    <StatusBadge status={result.dcShortCircuit.status} />
                  </div>
                  <div className="latex-table-wrap">
                    <table className="latex-table latex-table-compact">
                      <thead>
                        <tr>
                          <th className="text-left">Metric</th>
                          <th className="text-right">Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr><td><MathSym tex="V_{\mathrm{oc}}" /> bank</td><td className="text-right">{result.dcShortCircuit.vOcBankV} V</td></tr>
                        <tr><td><MathSym tex="R_b" /> / <MathSym tex="R_2" /></td><td className="text-right">{result.dcShortCircuit.rBattOhm.toFixed(4)} / {result.dcShortCircuit.rCableOhm.toFixed(4)} Ω</td></tr>
                        <tr><td><MathSym tex="T_1" /> / <MathSym tex="t_{\mathrm{peak}}" /></td><td className="text-right">{result.dcShortCircuit.t1Ms} / {result.dcShortCircuit.tPeakMs} ms</td></tr>
                        <tr><td><MathSym tex="I_b" /> / <MathSym tex="I_c" /></td><td className="text-right">{result.dcShortCircuit.iBattScA} / {result.dcShortCircuit.iChargerScA} A</td></tr>
                        <tr className="lt-controlling">
                          <td><MathSym tex="I_{\mathrm{bf,total}}" /></td>
                          <td className="text-right text-[#015EEA]">{result.dcShortCircuit.iBfTotalA} A</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {result.ventilation && (
                <div className="print-break-avoid">
                  <div className="mb-2">
                    <h3 className="text-xs font-bold uppercase text-[#111827]">9.3B. <MathSym tex="\mathrm{H}_2" /> Ventilation</h3>
                  </div>
                  <div className="latex-table-wrap">
                    <table className="latex-table latex-table-compact">
                      <thead>
                        <tr>
                          <th className="text-left">Metric</th>
                          <th className="text-right">Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr><td>Cells in room</td><td className="text-right">{result.ventilation.nTotalCells} ({result.ventilation.nBanksInRoom} bank)</td></tr>
                        <tr><td>IEC Float / Boost</td><td className="text-right">{result.ventilation.qIecFloatM3h} / {result.ventilation.qIecBoostM3h} m³/h</td></tr>
                        <tr><td>Net Louver Area</td><td className="text-right">≥ {result.ventilation.iecLouverFreeAreaCm2} cm²</td></tr>
                        <tr><td>IEEE 1635</td><td className="text-right">{result.ventilation.qIeeeM3h} m³/h ({result.ventilation.qIeeeCfm} CFM)</td></tr>
                        <tr className="lt-controlling">
                          <td>Governing</td>
                          <td className="text-right text-[#015EEA]">
                            {result.ventilation.qGoverningM3h} m³/h
                            {result.ventilation.requiredAch !== null ? ` (${result.ventilation.requiredAch} ACH)` : ""}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {result.arcFlash && (
                <div className="print-break-avoid">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase text-[#111827]">9.3C. NFPA 70E D.5</h3>
                    <StatusBadge status={result.arcFlash.status} />
                  </div>
                  <div className="latex-table-wrap">
                    <table className="latex-table latex-table-compact">
                      <thead>
                        <tr>
                          <th className="text-left">Metric</th>
                          <th className="text-right">Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr><td><MathSym tex="I_{\mathrm{arc}}" /> (<MathSym tex="0.5 \cdot I_{\mathrm{bf}}" />)</td><td className="text-right">{result.arcFlash.iArcA} A</td></tr>
                        <tr><td><MathSym tex="t_{\mathrm{clear}}" /> / <MathSym tex="D" /></td><td className="text-right">{result.arcFlash.clearingTimeS} s / {result.arcFlash.workingDistanceCm} cm</td></tr>
                        <tr><td><MathSym tex="\mathrm{IE}_{\mathrm{open}}" /> air</td><td className="text-right">{result.arcFlash.ieOpenCalCm2.toFixed(3)} cal/cm²</td></tr>
                        <tr><td>AFB (open / box)</td><td className="text-right">{result.arcFlash.afbOpenCm} / {result.arcFlash.afbBoxCm} cm</td></tr>
                        <tr className="lt-controlling">
                          <td><MathSym tex="\mathrm{IE}_{\mathrm{box}}" /> (3×)</td>
                          <td className="text-right text-[#015EEA]">{result.arcFlash.ieBoxCalCm2.toFixed(3)} cal/cm²</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
                </div>
              </ReportSubsection>
            )}
          </div>
        </ReportSection>
        )}

        {/* SECTION X — AUDIT LOG, VERIFICATION & ENGINEERING SIGN-OFF */}
        {(isPdf || showCompliance) && (
        <ReportSection id="sec-10" numeral="X." title="AUDIT LOG, VERIFICATION & ENGINEERING SIGN-OFF" breakAvoid>
          <p className="mb-4 text-sm leading-relaxed text-[#374151]">{narr.sec10}</p>

          <InteractiveAuditFlags flags={result.auditFlags} />

          {/* Formal Sharp-Edged EPC Revision & Approval Block */}
          <div className="overflow-x-auto border-[1.5px] border-[#111827]">
            <table className="w-full min-w-[560px] border-collapse text-center text-xs">
              <tbody className="divide-y divide-[#111827] bg-white">
                <tr className="bg-white">
                  <td className="border-r border-[#111827] px-3 py-3 font-bold">
                    {project.meta.revision}
                    <div className="text-[11px] font-normal italic text-[#4B5563]">
                      (Issued for {project.meta.purpose})
                    </div>
                  </td>
                  <td className="border-r border-[#111827] px-3 py-3 tabular-nums">{project.meta.date}</td>
                  <td className="border-r border-[#111827] px-3 py-3 font-semibold">{project.meta.preparedBy || "—"}</td>
                  <td className="border-r border-[#111827] px-3 py-3 font-semibold">{project.meta.checkedBy || "—"}</td>
                  <td className="px-3 py-3 font-semibold">{project.meta.approvedBy || "—"}</td>
                </tr>
                <tr className="bg-[#F9FAFB] font-bold text-[#111827]">
                  <td rowSpan={2} className="border-r border-[#111827] px-3 py-2 align-middle">
                    Revision
                  </td>
                  <td rowSpan={2} className="border-r border-[#111827] px-3 py-2 align-middle">
                    Date
                  </td>
                  <td className="border-r border-[#111827] px-3 py-1.5">Prepared By</td>
                  <td className="border-r border-[#111827] px-3 py-1.5">Checked By</td>
                  <td className="px-3 py-1.5">Approved By</td>
                </tr>
                <tr className="bg-[#F9FAFB] font-semibold text-[#374151]">
                  <td colSpan={2} className="border-r border-[#111827] px-3 py-1.5">
                    {project.meta.companyName}
                  </td>
                  <td className="px-3 py-1.5">{project.meta.clientName || "Owner / Company"}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="mt-5 text-[11px] leading-relaxed text-[#6B7280]">
            Engineering calculation aid aligned to IEEE Std 1115-2014, IEEE Std 485-2020, IEEE Std
            946, IEC 60623, IEC 60896, IEC 62485-2, IEEE Std 1635 / ASHRAE 21, and NFPA 70E Annex
            D.5. Does not replace licensed PE / LEW sign-off, certified project OEM datasheets, or
            formal commercial studies (ETAP / DIgSILENT PowerFactory / SKM).
          </p>
        </ReportSection>
        )}
        </SheetWrapper>
      </div>
        </div>
      </div>
    </ReportAccordionProvider>
  );
}
