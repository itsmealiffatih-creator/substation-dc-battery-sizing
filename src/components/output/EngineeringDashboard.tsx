"use client";
import { UpsReport } from "./UpsReport";

import { Fragment, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Search,
  ShieldCheck,
  XCircle,
  Zap,
} from "lucide-react";
import type { BatteryProject, CalculationResult, LoadSection } from "@/lib/engine/types";
import { DutyCycleSvgChart } from "@/components/output/DutyCycleSvgChart";
import { MathSym } from "@/components/ui/MathSym";
import { StatusBadge, TemplateBadge } from "@/components/ui/StatusBadge";

export type DashboardTab =
  | "overview"
  | "loads"
  | "sizing"
  | "equipment"
  | "audit";

export const DASHBOARD_TABS: Array<{ id: DashboardTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "loads", label: "DC Load Summary" },
  { id: "sizing", label: "Sizing & Curves" },
  { id: "equipment", label: "Cell, Charger & Safety" },
  { id: "audit", label: "Inputs & Audit Log" },
];

export function DashboardKpiStrip({
  result,
  onNavigate,
}: {
  result: CalculationResult;
  onNavigate: (tab: DashboardTab) => void;
}) {
  const failCount = result.auditFlags.filter((f) => f.severity === "FAIL").length;
  const warnCount = result.auditFlags.filter((f) => f.severity === "WARN").length;
  const infoCount = result.auditFlags.filter((f) => f.severity === "INFO").length;
  const utilClamped = Math.min(100, Math.max(0, result.utilizationPct));
  const barColor =
    result.sizingStatus === "PASS"
      ? "#015EEA"
      : result.sizingStatus === "WARN"
        ? "#D97706"
        : "#DC2626";

  return (
    <div className="mb-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
      <button
        type="button"
        onClick={() => onNavigate("sizing")}
        className="group flex cursor-pointer flex-col justify-between border border-[#E5E7EB] border-t-[3px] border-t-[#015EEA] bg-white p-4 text-left transition-all hover:border-[#015EEA] hover:shadow-sm"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#4B5563]">
            Selected Bank
          </span>
          <BatteryCharging className="h-4 w-4 text-[#015EEA]" aria-hidden="true" />
        </div>
        <div className="mt-2 truncate text-base font-bold text-[#111827] group-hover:text-[#015EEA]">
          {result.selectedModelName}
        </div>
        <div className="mt-1 flex items-baseline justify-between text-xs text-[#4B5563] tabular-nums">
          <span>
            {result.curveMode === "rt_amps_per_plate"
              ? `${result.selectedPosPlates} pos. plates`
              : `${result.selectedAhTotal.toFixed(0)} Ah`}
          </span>
          <span className="font-bold text-[#111827]">{result.utilizationPct.toFixed(1)}%</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden bg-[#E5E7EB]">
          <div className="h-full transition-all" style={{ width: `${utilClamped}%`, backgroundColor: barColor }} />
        </div>
      </button>

      <button
        type="button"
        onClick={() => onNavigate("sizing")}
        className="group flex cursor-pointer flex-col justify-between border border-[#E5E7EB] border-t-[3px] border-t-[#111827] bg-white p-4 text-left transition-all hover:border-[#015EEA] hover:shadow-sm"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#4B5563]">
            Required Size
          </span>
          <Activity className="h-4 w-4 text-[#111827]" aria-hidden="true" />
        </div>
        <div className="mt-2 text-2xl font-bold leading-none text-[#111827] tabular-nums group-hover:text-[#015EEA]">
          {result.correctedRequiredSize.toFixed(1)}{" "}
          <span className="text-xs font-semibold text-[#4B5563]">{result.unitLabel}</span>
        </div>
        <div className="mt-2 text-[11px] text-[#4B5563] tabular-nums">
          Controlling: <strong className="text-[#015EEA]">S{result.controllingSection}</strong> · Peak{" "}
          {result.peakAmps.toFixed(1)} A
        </div>
      </button>

      <button
        type="button"
        onClick={() => onNavigate("equipment")}
        className="group flex cursor-pointer flex-col justify-between border border-[#E5E7EB] border-t-[3px] border-t-[#111827] bg-white p-4 text-left transition-all hover:border-[#015EEA] hover:shadow-sm"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#4B5563]">
            Cell Window
          </span>
          <Cpu className="h-4 w-4 text-[#111827]" aria-hidden="true" />
        </div>
        <div className="mt-2 text-2xl font-bold leading-none text-[#111827] tabular-nums group-hover:text-[#015EEA]">
          {result.cellWindow.nSeries}
          <span className="ml-1 text-xs font-semibold text-[#4B5563]">
            + {result.cellWindow.nSparePerBank} sp
          </span>
        </div>
        <div className="mt-2 text-[11px] text-[#4B5563] tabular-nums">
          EOD {result.cellWindow.vLoadEod.toFixed(1)} V ·{" "}
          {result.cellWindow.needDropperDiodes
            ? `~${result.cellWindow.dropperDiodesEst} diode stg`
            : "No diodes"}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onNavigate("equipment")}
        className="group flex cursor-pointer flex-col justify-between border border-[#E5E7EB] border-t-[3px] border-t-[#111827] bg-white p-4 text-left transition-all hover:border-[#015EEA] hover:shadow-sm"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#4B5563]">
            Charger Frame
          </span>
          <Zap className="h-4 w-4 text-[#111827]" aria-hidden="true" />
        </div>
        <div className="mt-2 text-2xl font-bold leading-none text-[#111827] tabular-nums group-hover:text-[#015EEA]">
          {result.charger.selectedFrameA}
          <span className="ml-1 text-xs font-semibold text-[#4B5563]">A DC</span>
        </div>
        <div className="mt-2 truncate text-[11px] text-[#4B5563]">
          {result.charger.governingMethod} · {result.charger.redundancy}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onNavigate("audit")}
        className="group flex cursor-pointer flex-col justify-between border border-[#E5E7EB] border-t-[3px] bg-white p-4 text-left transition-all hover:border-[#015EEA] hover:shadow-sm"
        style={{
          borderTopColor:
            result.overallStatus === "PASS"
              ? "#166534"
              : result.overallStatus === "WARN"
                ? "#D97706"
                : "#DC2626",
        }}
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#4B5563]">
            Compliance
          </span>
          <ShieldCheck className="h-4 w-4 text-[#111827]" aria-hidden="true" />
        </div>
        <div className="mt-2">
          <StatusBadge status={result.overallStatus} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold tabular-nums">
          <span className={failCount > 0 ? "text-[#991B1B]" : "text-[#6B7280]"}>{failCount} FAIL</span>
          <span className={warnCount > 0 ? "text-[#92400E]" : "text-[#6B7280]"}>{warnCount} WARN</span>
          <span className="text-[#4B5563]">{infoCount} INFO</span>
        </div>
      </button>
    </div>
  );
}

/**
 * Interactive visual diagnostics panel: Section Profile, DC Voltage Envelope, Reserve Margin & Charger Bars.
 */
export function DashboardVisuals({
  result,
  onJumpToTab,
}: {
  result: CalculationResult;
  onJumpToTab: (tab: DashboardTab) => void;
}) {
  const [hoveredSec, setHoveredSec] = useState<number | null>(null);
  const maxSecVal = Math.max(1, ...result.sections.map((s) => s.subtotal));
  const activeSec =
    result.sections.find((s) => s.section === hoveredSec) ??
    result.sections.find((s) => s.isControlling) ??
    result.sections[0];

  const cw = result.cellWindow;
  const vVals = [cw.vMinBus, cw.vLoadEod, cw.vEodBank, cw.vFloatBank, cw.vBoostBank, cw.vMaxBus];
  const vLo = Math.floor(Math.min(...vVals) - 6);
  const vHi = Math.ceil(Math.max(...vVals) + 6);
  const vPct = (v: number) => ((v - vLo) / Math.max(1, vHi - vLo)) * 100;

  const chgMax = Math.max(
    1,
    result.charger.oem02C5.iDesignA,
    result.charger.ieee946.iDesignA,
    result.charger.selectedFrameA
  );

  const suppliedVal =
    result.curveMode === "rt_amps_per_plate"
      ? (result.selectedPosPlates ?? 0)
      : result.selectedAhTotal;
  const reserveVal = Math.max(0, suppliedVal - result.correctedRequiredSize);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="border border-[#E5E7EB] bg-white p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E7EB] pb-2.5">
          <div>
            <h3 className="text-sm font-bold text-[#111827]">
              Section Capacity Profile (<MathSym tex="S_1 \dots S_N" />)
            </h3>
            <p className="text-[11px] text-[#6B7280]">
              Hover a section to inspect subtotal; click to open Sizing &amp; Curves.
            </p>
          </div>
          {activeSec && (
            <span className="rounded-[3px] border border-[#BFDBFE] bg-[#E6F0FD] px-2 py-0.5 text-[11px] font-bold text-[#015EEA] tabular-nums">
              S{activeSec.section} · {activeSec.subtotal.toFixed(2)} {result.unitLabel}
            </span>
          )}
        </div>
        <div className="space-y-2.5 pt-1">
          {result.sections.map((sec) => {
            const pct = (sec.subtotal / maxSecVal) * 100;
            const isHighlighted = sec.section === activeSec?.section;
            return (
              <button
                key={sec.section}
                type="button"
                onMouseEnter={() => setHoveredSec(sec.section)}
                onMouseLeave={() => setHoveredSec(null)}
                onClick={() => onJumpToTab("sizing")}
                className="flex w-full cursor-pointer items-center gap-3 text-left text-xs tabular-nums"
              >
                <span className={`w-10 shrink-0 font-bold ${sec.isControlling ? "text-[#015EEA]" : "text-[#374151]"}`}>
                  S{sec.section}
                  {sec.isControlling ? "*" : ""}
                </span>
                <div className="relative h-6 flex-1 overflow-hidden bg-[#F3F4F6]">
                  <div
                    className="flex h-full items-center justify-end pr-2 text-[10px] font-bold text-white transition-all"
                    style={{
                      width: `${Math.max(12, pct)}%`,
                      backgroundColor: sec.isControlling ? "#015EEA" : isHighlighted ? "#1E40AF" : "#64748B",
                    }}
                  >
                    {sec.subtotal.toFixed(1)}
                  </div>
                </div>
                <span className="w-16 shrink-0 text-right text-[11px] text-[#4B5563]">
                  {sec.endTimeMin.toFixed(0)} min
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3 text-[11px] text-[#374151] tabular-nums">
          <span>
            Required: <strong className="text-[#111827]">{result.correctedRequiredSize.toFixed(2)} {result.unitLabel}</strong>
          </span>
          <span>
            Reserve: <strong className="text-[#166534]">+{reserveVal.toFixed(2)} {result.unitLabel} ({Math.max(0, 100 - result.utilizationPct).toFixed(1)}%)</strong>
          </span>
        </div>
      </div>

      <div className="border border-[#E5E7EB] bg-white p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E7EB] pb-2.5">
          <div>
            <h3 className="text-sm font-bold text-[#111827]">
              DC Bus Voltage Envelope (<MathSym tex="V_{\mathrm{min}} \to V_{\mathrm{max}}" />)
            </h3>
            <p className="text-[11px] text-[#6B7280]">
              {cw.nSeries} series cells · {cw.cableDropPct.toFixed(1)}% feeder drop at EOD
            </p>
          </div>
          <StatusBadge status={cw.status} />
        </div>
        <div className="pt-2 pb-1">
          <div className="relative h-14 w-full">
            <div className="absolute left-0 right-0 top-6 h-2 bg-[#F3F4F6]" />
            <div
              className="absolute top-5 h-4 border-x-2 border-[#111827] bg-[#E6F0FD]/80"
              style={{
                left: `${vPct(cw.vMinBus)}%`,
                width: `${Math.max(2, vPct(cw.vMaxBus) - vPct(cw.vMinBus))}%`,
              }}
            />
            {[
              { lbl: "Load EOD", v: cw.vLoadEod, c: cw.eodFail ? "#DC2626" : "#166534", top: true },
              { lbl: "Bank EOD", v: cw.vEodBank, c: "#015EEA", top: false },
              { lbl: "Float", v: cw.vFloatBank, c: cw.floatExceedsMax ? "#D97706" : "#111827", top: true },
              { lbl: "Boost", v: cw.vBoostBank, c: cw.boostExceedsMax ? "#DC2626" : "#4B5563", top: false },
            ].map((mk) => (
              <div
                key={mk.lbl}
                className="absolute flex -translate-x-1/2 flex-col items-center"
                style={{ left: `${Math.min(96, Math.max(4, vPct(mk.v)))}%`, top: mk.top ? "0px" : "22px" }}
              >
                {mk.top && (
                  <span className="whitespace-nowrap text-[9.5px] font-bold tabular-nums" style={{ color: mk.c }}>
                    {mk.lbl} {mk.v.toFixed(1)}
                  </span>
                )}
                <span className="h-3.5 w-2 rounded-[1px] border border-white" style={{ backgroundColor: mk.c }} />
                {!mk.top && (
                  <span className="mt-0.5 whitespace-nowrap text-[9.5px] font-bold tabular-nums" style={{ color: mk.c }}>
                    {mk.lbl} {mk.v.toFixed(1)}
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] font-semibold text-[#4B5563] tabular-nums">
            <span><MathSym tex="V_{\mathrm{min}}" /> = {cw.vMinBus.toFixed(1)} V</span>
            <span><MathSym tex="V_{\mathrm{max}}" /> = {cw.vMaxBus.toFixed(1)} V</span>
          </div>
        </div>

        <div className="mt-4 border-t border-[#E5E7EB] pt-3">
          <div className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#4B5563]">
            Charger Sizing Comparison (A DC)
          </div>
          <div className="space-y-1.5 text-[11px] tabular-nums">
            {[
              { label: <>OEM <MathSym tex="0.2 \times C" /></>, key: "oem", val: result.charger.oem02C5.iDesignA, color: "#64748B" },
              { label: "IEEE 946", key: "ieee", val: result.charger.ieee946.iDesignA, color: "#0F766E" },
              { label: "Selected Frame", key: "sel", val: result.charger.selectedFrameA, color: "#015EEA" },
            ].map((row) => (
              <div key={row.key} className="flex items-center gap-2.5">
                <span className="w-24 shrink-0 font-semibold text-[#374151]">{row.label}</span>
                <div className="h-3.5 flex-1 bg-[#F3F4F6]">
                  <div className="h-full" style={{ width: `${Math.max(6, (row.val / chgMax) * 100)}%`, backgroundColor: row.color }} />
                </div>
                <span className="w-16 shrink-0 text-right font-bold text-[#111827]">{row.val.toFixed(1)} A</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Expanded Interactive Bay-by-Bay DC Load Summary (ALL bays expanded by default + search & filter). */
export function ExpandedBayLoadDashboard({ result }: { result: CalculationResult }) {
  const [secFilter, setSecFilter] = useState<"all" | LoadSection>("all");
  const [query, setQuery] = useState("");
  const [collapsedBays, setCollapsedBays] = useState<Record<string, boolean>>({});

  const secNames: Record<LoadSection, string> = {
    primary: "1. Primary / HV Switchgear Equipment",
    secondary: "2. Secondary / P&C & SAS Panels",
    others: "3. Others / Common Station Auxiliaries",
  };

  const toggleBay = (bayId: string) =>
    setCollapsedBays((prev) => ({ ...prev, [bayId]: !prev[bayId] }));

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (["primary", "secondary", "others"] as LoadSection[])
      .filter((sec) => secFilter === "all" || secFilter === sec)
      .map((sec) => {
        const bays = result.bayGroups
          .filter((b) => b.section === sec)
          .map((b) => {
            if (!q) return b;
            const matchBay =
              b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q);
            const items = b.items.filter((it) => it.description.toLowerCase().includes(q));
            if (matchBay) return b;
            if (items.length > 0) return { ...b, items };
            return null;
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);
        return { sec, bays };
      })
      .filter((g) => g.bays.length > 0);
  }, [result.bayGroups, secFilter, query]);

  const totalItems = result.bayGroups.reduce((acc, b) => acc + b.items.length, 0);

  return (
    <div className="space-y-5">
      {/* Duty Cycle Chart + Period Table */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="border border-[#E5E7EB] bg-white p-4 lg:col-span-2">
          <div className="mb-2 flex items-baseline justify-between">
            <h3 className="text-sm font-bold text-[#111827]">Duty-Cycle Current Profile</h3>
            <span className="text-xs text-[#4B5563] tabular-nums">
              {result.totalDurationMin.toFixed(0)} min · {result.totalRawAh.toFixed(2)} Ah raw
            </span>
          </div>
          <DutyCycleSvgChart periods={result.periods} />
        </div>
        <div className="border border-[#E5E7EB] bg-white p-4">
          <h3 className="mb-2 text-sm font-bold text-[#111827]">Period Summary</h3>
          <table className="latex-table latex-table-compact text-xs">
            <thead>
              <tr>
                <th className="text-left">Per</th>
                <th className="text-right">I (A)</th>
                <th className="text-right">Min</th>
                <th className="text-right">Ah</th>
              </tr>
            </thead>
            <tbody>
              {result.periods.map((p) => (
                <tr key={p.id}>
                  <td className="font-bold text-[#015EEA]">{p.code}</td>
                  <td className="text-right">{p.amps.toFixed(2)}</td>
                  <td className="text-right">{p.durationEffMin.toFixed(0)}</td>
                  <td className="text-right">{p.rawAh.toFixed(2)}</td>
                </tr>
              ))}
              <tr className="lt-total">
                <td>Total</td>
                <td className="text-right">Peak {result.peakAmps.toFixed(1)}</td>
                <td className="text-right">{result.totalDurationMin.toFixed(0)}</td>
                <td className="text-right">{result.totalRawAh.toFixed(2)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Expanded Bay-by-Bay Load Table */}
      <div className="border border-[#E5E7EB] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#111827]">
              Expanded Bay-by-Bay DC Load Summary ({result.bayGroups.length} groups · {totalItems} load items)
            </h3>
            <p className="text-[11px] text-[#6B7280]">
              Every bay is expanded by default. Filter by group or search equipment name.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search bay or load..."
                className="rounded-[4px] border border-[#D1D5DB] bg-white py-1.5 pl-8 pr-3 text-xs text-[#111827] focus:border-[#015EEA] focus:outline-none"
              />
            </div>
            {(["all", "primary", "secondary", "others"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSecFilter(s)}
                className={`cursor-pointer rounded-[4px] border px-2.5 py-1.5 text-[11px] font-semibold capitalize transition-colors ${
                  secFilter === s
                    ? "border-[#015EEA] bg-[#015EEA] text-white"
                    : "border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F9FAFB]"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="latex-table-wrap">
          <table className="latex-table latex-table-compact min-w-[760px] text-xs">
            <thead>
              <tr>
                <th className="text-left">Code</th>
                <th className="text-left">Bay / Load Item Description</th>
                <th className="text-center">Power</th>
                <th className="text-center">Volt</th>
                <th className="text-right">Unit I (A)</th>
                <th className="text-center">Bays</th>
                {result.periods.map((p) => (
                  <th key={p.id} className="text-right">
                    <MathSym tex={`I_{${p.code}}`} /> (A)
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredSections.map(({ sec, bays }) => (
                <Fragment key={sec}>
                  <tr className="lt-group">
                    <td colSpan={6 + result.periods.length}>{secNames[sec]}</td>
                  </tr>
                  {bays.map((b) => {
                    const isOpen = !collapsedBays[b.id];
                    return (
                      <Fragment key={b.id}>
                        <tr
                          onClick={() => toggleBay(b.id)}
                          className="cursor-pointer bg-[#FAFAFA] hover:bg-[#E6F0FD]/50"
                        >
                          <td className="font-bold text-[#015EEA]">
                            <span className="inline-flex items-center gap-1">
                              {isOpen ? (
                                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              {b.code}
                            </span>
                          </td>
                          <td colSpan={4} className="font-bold text-[#111827]">
                            {b.name}{" "}
                            <span className="font-normal text-[#6B7280]">({b.items.length} items)</span>
                          </td>
                          <td className="text-center font-bold">{b.bayQty}</td>
                          {result.periods.map((p) => (
                            <td key={p.id} className="text-right font-bold text-[#111827]">
                              {(b.subtotalByPeriod[p.id] ?? 0).toFixed(2)}
                            </td>
                          ))}
                        </tr>
                        {isOpen &&
                          b.items.map((it) => (
                            <tr key={it.id}>
                              <td />
                              <td className="pl-5 text-[#374151]">{it.description}</td>
                              <td className="text-center text-[#4B5563]">
                                {it.inputMode === "watts" ? `${it.unitWatts.toFixed(0)} W` : "—"}
                              </td>
                              <td className="text-center text-[#4B5563]">{it.voltageV.toFixed(0)} V</td>
                              <td className="text-right text-[#374151]">{it.unitAmps.toFixed(3)}</td>
                              <td className="text-center text-[#6B7280]">{b.bayQty}</td>
                              {result.periods.map((p) => {
                                const q = it.qtyPerBayByPeriod[p.id] ?? 0;
                                const a = it.periodAmpsTotal[p.id] ?? 0;
                                return (
                                  <td key={p.id} className="text-right text-[#111827]">
                                    {a.toFixed(2)}
                                    {q > 0 && q !== 1 && (
                                      <span className="ml-1 text-[10px] text-[#015EEA]">({q}×)</span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                      </Fragment>
                    );
                  })}
                  <tr className="lt-subtotal">
                    <td colSpan={6} className="text-right">
                      Subtotal — {secNames[sec]}
                    </td>
                    {result.periods.map((p) => (
                      <td key={p.id} className="text-right">
                        {(result.sectionTotals[sec][p.id] ?? 0).toFixed(2)}
                      </td>
                    ))}
                  </tr>
                </Fragment>
              ))}
              <tr className="lt-total">
                <td colSpan={6} className="text-right">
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
      </div>
    </div>
  );
}

/** Interactive Audit Log with severity filter chips (ALL / FAIL / WARN / INFO). */
export function InteractiveAuditFlags({ flags }: { flags: CalculationResult["auditFlags"] }) {
  const [filter, setFilter] = useState<"ALL" | "FAIL" | "WARN" | "INFO">("ALL");
  const counts = {
    ALL: flags.length,
    FAIL: flags.filter((f) => f.severity === "FAIL").length,
    WARN: flags.filter((f) => f.severity === "WARN").length,
    INFO: flags.filter((f) => f.severity === "INFO").length,
  };
  const visible = filter === "ALL" ? flags : flags.filter((f) => f.severity === filter);
  if (flags.length === 0) return null;

  return (
    <div>
      <div className="no-print mb-3 flex flex-wrap items-center gap-1.5 text-[11px]">
        {(["ALL", "FAIL", "WARN", "INFO"] as const).map((sev) => (
          <button
            key={sev}
            type="button"
            onClick={() => setFilter(sev)}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-[4px] border px-2.5 py-1 font-semibold transition-colors ${
              filter === sev
                ? "border-[#111827] bg-[#111827] text-white"
                : "border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F9FAFB]"
            }`}
          >
            {sev === "FAIL" && <XCircle className="h-3 w-3" aria-hidden="true" />}
            {sev === "WARN" && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
            {sev === "INFO" && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
            {sev} ({counts[sev]})
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {visible.map((f) => (
          <div
            key={f.id}
            className={`border border-l-[3px] px-3.5 py-2 text-xs ${
              f.severity === "FAIL"
                ? "border-[#FECACA] border-l-[#991B1B] bg-[#FEE2E2] text-[#991B1B]"
                : f.severity === "WARN"
                  ? "border-[#FDE68A] border-l-[#D97706] bg-[#FEF3C7] text-[#92400E]"
                  : "border-[#E5E7EB] border-l-[#015EEA] bg-[#F9FAFB] text-[#374151]"
            }`}
          >
            <strong className="mr-1.5">[{f.code}]</strong>
            {f.message}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Complete standalone Engineering Result Dashboard (no report narrative sections).
 */
export function EngineeringDashboardView({
  project,
  result,
}: {
  project: BatteryProject;
  result: CalculationResult;
}) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
      {/* Compact Dashboard Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-[1.5px] border-[#111827] bg-white p-4">
        <div className="flex items-center gap-4">
          <img
            src={project.meta.companyLogoDataUrl || "/img/logo.svg"}
            alt={project.meta.companyName}
            className="h-10 w-auto max-w-[90px] object-contain"
          />
          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#015EEA]">
              Interactive Engineering Dashboard · {project.meta.documentNo} ({project.meta.revision})
            </div>
            <h1 className="text-lg font-bold tracking-tight text-[#111827] sm:text-xl">
              {project.meta.projectName}
            </h1>
            <p className="text-xs text-[#4B5563]">
              {project.meta.substationVoltageKv || "Substation DC"} · {project.criteria.nominalVoltageV} V DC · {result.standardLabel}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {project.batteryData.isTemplateData && <TemplateBadge />}
          <StatusBadge status={result.overallStatus} />
        </div>
      </div>

      {/* KPI Cards */}
      <DashboardKpiStrip result={result} onNavigate={setActiveTab} />

      {/* Dashboard Navigation Tabs */}
      <nav
        aria-label="Dashboard tabs"
        className="mb-6 flex flex-wrap gap-1.5 border-b border-[#E5E7EB] pb-3 text-xs"
      >
        {DASHBOARD_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`cursor-pointer rounded-[4px] border px-3 py-1.5 font-semibold transition-colors ${
              activeTab === t.id
                ? "border-[#015EEA] bg-[#015EEA] text-white"
                : "border-[#E5E7EB] bg-white text-[#374151] hover:border-[#015EEA] hover:bg-[#E6F0FD] hover:text-[#015EEA]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* TAB: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <DashboardVisuals result={result} onJumpToTab={setActiveTab} />
          <ExpandedBayLoadDashboard result={result} />
        </div>
      )}

      {/* TAB: DC LOAD SUMMARY */}
      {activeTab === "loads" && <ExpandedBayLoadDashboard result={result} />}

      {/* TAB: SIZING & CURVES */}
      {activeTab === "sizing" && (
        <div className="space-y-6">
          <div className="border border-[#E5E7EB] bg-white p-5">
            <h3 className="mb-3 text-sm font-bold text-[#111827]">
              OEM <MathSym tex="K_t" /> / Discharge Curve Lookup
            </h3>
            <div className="latex-table-wrap">
              <table className="latex-table latex-table-compact text-xs">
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
                      <td className="text-right font-bold text-[#015EEA]">{row.durationMin.toFixed(1)}</td>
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
            </div>
          </div>

          <div className="border border-[#E5E7EB] bg-white p-5">
            <h3 className="mb-3 text-sm font-bold text-[#111827]">
              Multi-Section Sizing Worksheet ({result.standardLabel})
            </h3>
            <div className="latex-table-wrap">
              <table className="latex-table latex-table-compact text-xs">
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
                          <td className="text-center">S{r.section}</td>
                          <td className="text-center font-semibold text-[#015EEA]">{r.periodCode}</td>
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
                          Section {sec.section} Subtotal (<MathSym tex={`t = ${sec.endTimeMin.toFixed(1)}\\,\\mathrm{m}`} />)
                          {sec.isControlling ? " — CONTROLLING" : ""}
                        </td>
                        <td className="text-right">{sec.subtotal.toFixed(3)}</td>
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: CELL, CHARGER & SAFETY (Step-by-step stacked) */}
      {activeTab === "equipment" && (
        <div className="space-y-5">
          <div className="border border-[#E5E7EB] bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111827]">1. Cell Count &amp; Voltage Window (IEEE Std 946)</h3>
              <StatusBadge status={result.cellWindow.status} />
            </div>
            <table className="latex-table latex-table-compact text-xs">
              <thead><tr><th className="text-left">Step</th><th className="text-left">Parameter</th><th className="text-right">Value</th></tr></thead>
              <tbody>
                <tr><td className="font-bold text-[#015EEA]">Step 1</td><td>Bus limits (<MathSym tex="V_{\min} / V_{\max}" />)</td><td className="text-right">{result.cellWindow.vMinBus.toFixed(2)} / {result.cellWindow.vMaxBus.toFixed(2)} V</td></tr>
                <tr><td className="font-bold text-[#015EEA]">Step 2</td><td>Installed series cells (<MathSym tex="N_{\mathrm{series}}" />)</td><td className="text-right font-bold">{result.cellWindow.nSeries} cells</td></tr>
                <tr><td className="font-bold text-[#015EEA]">Step 3</td><td>Loose spares / bank</td><td className="text-right">{result.cellWindow.nSparePerBank} cells</td></tr>
                <tr><td className="font-bold text-[#015EEA]">Step 4</td><td>Bank / Load EOD ({result.cellWindow.cableDropPct}% drop)</td><td className="text-right">{result.cellWindow.vEodBank} / {result.cellWindow.vLoadEod} V</td></tr>
                <tr><td className="font-bold text-[#015EEA]">Step 5</td><td>Float / Boost bank voltage</td><td className="text-right">{result.cellWindow.vFloatBank} / {result.cellWindow.vBoostBank} V</td></tr>
                <tr><td className="font-bold text-[#015EEA]">Step 6</td><td>Dropper diodes (0.70 V/stage)</td><td className="text-right">{result.cellWindow.needDropperDiodes ? `~${result.cellWindow.dropperDiodesEst} stages (${result.cellWindow.dropperVReq} V)` : "None required"}</td></tr>
                <tr className="lt-controlling"><td className="font-bold">Result</td><td>Total order quantity ({result.cellWindow.nBanks} bank)</td><td className="text-right text-[#015EEA]">{result.cellWindow.nOrderTotal} cells</td></tr>
              </tbody>
            </table>
          </div>

          <div className="border border-[#E5E7EB] bg-white p-5">
            <h3 className="mb-3 text-sm font-bold text-[#111827]">2. Dual-Mode Battery Charger Sizing ({result.charger.redundancy})</h3>
            <table className="latex-table latex-table-compact text-xs">
              <thead><tr><th className="text-left">Step</th><th className="text-left">Parameter</th><th className="text-right">Value</th></tr></thead>
              <tbody>
                <tr><td className="font-bold text-[#015EEA]">Step 1</td><td>Continuous load (<MathSym tex="I_{\mathrm{cont}}" />)</td><td className="text-right">{result.charger.iContA.toFixed(2)} A</td></tr>
                <tr><td className="font-bold text-[#015EEA]">Step 2</td><td>OEM <MathSym tex="0.2 \times C" /> design</td><td className="text-right">{result.charger.oem02C5.iDesignA.toFixed(2)} A → <strong>{result.charger.oem02C5.selectedFrameA} A</strong></td></tr>
                <tr><td className="font-bold text-[#015EEA]">Step 3</td><td>IEEE 946 design (<MathSym tex={`K_{\\mathrm{eff}}=${result.charger.ieee946.kEff}`} />, {result.charger.ieee946.rechargeHours} h)</td><td className="text-right">{result.charger.ieee946.iDesignA.toFixed(2)} A → <strong>{result.charger.ieee946.selectedFrameA} A</strong></td></tr>
                <tr><td className="font-bold text-[#015EEA]">Step 4</td><td>Output ripple limit</td><td className="text-right">{result.charger.rippleLimitPct}</td></tr>
                <tr className="lt-controlling"><td className="font-bold">Result</td><td>{result.charger.governingMethod}</td><td className="text-right text-[#015EEA]">{result.charger.selectedFrameA} A DC</td></tr>
              </tbody>
            </table>
          </div>

          {result.dcShortCircuit && (
            <div className="border border-[#E5E7EB] bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111827]">3. DC Short-Circuit Verification (IEEE Std 946)</h3>
                <StatusBadge status={result.dcShortCircuit.status} />
              </div>
              <table className="latex-table latex-table-compact text-xs">
                <thead><tr><th className="text-left">Metric</th><th className="text-right">Value</th></tr></thead>
                <tbody>
                  <tr><td><MathSym tex="V_{\mathrm{oc,bank}}" /></td><td className="text-right">{result.dcShortCircuit.vOcBankV} V</td></tr>
                  <tr><td><MathSym tex="R_b / R_2" /></td><td className="text-right">{result.dcShortCircuit.rBattOhm.toFixed(4)} / {result.dcShortCircuit.rCableOhm.toFixed(4)} Ω</td></tr>
                  <tr><td><MathSym tex="T_1 / t_{\mathrm{peak}}" /></td><td className="text-right">{result.dcShortCircuit.t1Ms} / {result.dcShortCircuit.tPeakMs} ms</td></tr>
                  <tr><td><MathSym tex="I_b / I_c" /></td><td className="text-right">{result.dcShortCircuit.iBattScA} / {result.dcShortCircuit.iChargerScA} A</td></tr>
                  <tr className="lt-controlling"><td><MathSym tex="I_{\mathrm{bf,total}}" /></td><td className="text-right text-[#015EEA]">{result.dcShortCircuit.iBfTotalA} A</td></tr>
                </tbody>
              </table>
            </div>
          )}

          {result.ups && <UpsReport result={result.ups} />}

          {result.ventilation && (
            <div className="border border-[#E5E7EB] bg-white p-5">
              <h3 className="mb-3 text-sm font-bold text-[#111827]">4. Battery Room <MathSym tex="\mathrm{H}_2" /> Ventilation</h3>
              <table className="latex-table latex-table-compact text-xs">
                <thead><tr><th className="text-left">Metric</th><th className="text-right">Value</th></tr></thead>
                <tbody>
                  <tr><td>Cells in room</td><td className="text-right">{result.ventilation.nTotalCells} cells</td></tr>
                  <tr><td>IEC 62485-2 Float / Boost</td><td className="text-right">{result.ventilation.qIecFloatM3h} / {result.ventilation.qIecBoostM3h} m³/h</td></tr>
                  <tr><td>Net Louver Area</td><td className="text-right">≥ {result.ventilation.iecLouverFreeAreaCm2} cm²</td></tr>
                  <tr><td>IEEE 1635 Exhaust</td><td className="text-right">{result.ventilation.qIeeeM3h} m³/h</td></tr>
                  <tr className="lt-controlling"><td>Governing ({result.ventilation.governingStd})</td><td className="text-right text-[#015EEA]">{result.ventilation.qGoverningM3h} m³/h</td></tr>
                </tbody>
              </table>
            </div>
          )}

          {result.arcFlash && (
            <div className="border border-[#E5E7EB] bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111827]">5. DC Arc-Flash Screening (NFPA 70E D.5)</h3>
                <StatusBadge status={result.arcFlash.status} />
              </div>
              <table className="latex-table latex-table-compact text-xs">
                <thead><tr><th className="text-left">Metric</th><th className="text-right">Value</th></tr></thead>
                <tbody>
                  <tr><td><MathSym tex="I_{\mathrm{arc}}" /></td><td className="text-right">{result.arcFlash.iArcA} A</td></tr>
                  <tr><td><MathSym tex="t_{\mathrm{clear}} / D" /></td><td className="text-right">{result.arcFlash.clearingTimeS} s / {result.arcFlash.workingDistanceCm} cm</td></tr>
                  <tr><td><MathSym tex="\mathrm{IE}_{\mathrm{open}}" /></td><td className="text-right">{result.arcFlash.ieOpenCalCm2.toFixed(3)} cal/cm²</td></tr>
                  <tr><td>AFB (open / box)</td><td className="text-right">{result.arcFlash.afbOpenCm} / {result.arcFlash.afbBoxCm} cm</td></tr>
                  <tr className="lt-controlling"><td><MathSym tex="\mathrm{IE}_{\mathrm{box}}" /> (3×)</td><td className="text-right text-[#015EEA]">{result.arcFlash.ieBoxCalCm2.toFixed(3)} cal/cm²</td></tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: INPUTS & AUDIT LOG */}
      {activeTab === "audit" && (
        <div className="space-y-6">
          <div className="border border-[#E5E7EB] bg-white p-5">
            <h3 className="mb-3 text-sm font-bold text-[#111827]">Key Design Inputs &amp; Basis</h3>
            <table className="latex-table latex-table-compact text-xs">
              <thead><tr><th className="text-left">Parameter</th><th className="text-right">Input Value</th></tr></thead>
              <tbody>
                <tr><td>Standard / Chemistry</td><td className="text-right font-semibold">{result.standardLabel} · {result.chemistryLabel}</td></tr>
                <tr><td>Nominal DC / Bus Window</td><td className="text-right">{project.criteria.nominalVoltageV} V ({project.criteria.vMinPct}% – {project.criteria.vMaxPct}%)</td></tr>
                <tr><td>Arrangement / Parallel Strings</td><td className="text-right">{project.criteria.arrangement} · {project.criteria.parallelStrings} str</td></tr>
                <tr><td>Autonomy / Min Temp / Ref Temp</td><td className="text-right">{project.criteria.autonomyHours} h · {project.criteria.minTempC} °C / {project.criteria.refTempC} °C</td></tr>
                <tr><td>Design Margin (<MathSym tex="K_d" />) / Aging (<MathSym tex="K_a" />)</td><td className="text-right">{result.designMargin.toFixed(2)} / {result.agingFactor.toFixed(2)}</td></tr>
                <tr><td>Cell Voltages (<MathSym tex="V_{\mathrm{EOD}} / V_{\mathrm{float}} / V_{\mathrm{boost}}" />)</td><td className="text-right">{project.batteryData.eodvVpc.toFixed(2)} / {project.batteryData.floatVpc.toFixed(2)} / {project.batteryData.boostVpc.toFixed(2)} Vpc</td></tr>
                <tr><td>OEM Datasheet Source</td><td className="text-right">{project.batteryData.sourceLabel}</td></tr>
              </tbody>
            </table>
          </div>

          <div className="border border-[#E5E7EB] bg-white p-5">
            <h3 className="mb-3 text-sm font-bold text-[#111827]">Automated Design-Rule Audit Log</h3>
            <InteractiveAuditFlags flags={result.auditFlags} />
          </div>
        </div>
      )}
    </div>
  );
}
