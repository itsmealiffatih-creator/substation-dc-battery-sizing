"use client";

import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  ShieldCheck,
  XCircle,
  Zap,
} from "lucide-react";
import type { CalculationResult } from "@/lib/engine/types";
import { MathSym } from "@/components/ui/MathSym";
import { StatusBadge } from "@/components/ui/StatusBadge";

export type DashboardTab =
  | "all"
  | "overview"
  | "loads"
  | "sizing"
  | "electrical"
  | "compliance";

export const DASHBOARD_TABS: Array<{ id: DashboardTab; label: string }> = [
  { id: "all", label: "All Sections" },
  { id: "overview", label: "Overview" },
  { id: "loads", label: "Loads & Duty" },
  { id: "sizing", label: "Formulas & Sizing" },
  { id: "electrical", label: "Cell, Charger & Safety" },
  { id: "compliance", label: "Audit & Sign-off" },
];

export function DashboardKpiStrip({
  result,
  onNavigate,
}: {
  result: CalculationResult;
  onNavigate: (tab: DashboardTab, sectionId?: string) => void;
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
    <div className="mb-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
      {/* 1. Selected Bank */}
      <button
        type="button"
        onClick={() => onNavigate("sizing", "sec-08")}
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
          <div
            className="h-full transition-all"
            style={{ width: `${utilClamped}%`, backgroundColor: barColor }}
          />
        </div>
      </button>

      {/* 2. Required Capacity */}
      <button
        type="button"
        onClick={() => onNavigate("sizing", "sec-08")}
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
          Controlling: <strong className="text-[#015EEA]">S{result.controllingSection}</strong> · Uncorr{" "}
          {result.uncorrectedSize.toFixed(1)}
        </div>
      </button>

      {/* 3. Cell Count & Voltage Window */}
      <button
        type="button"
        onClick={() => onNavigate("electrical", "sec-09")}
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

      {/* 4. Battery Charger */}
      <button
        type="button"
        onClick={() => onNavigate("electrical", "sec-09")}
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

      {/* 5. Compliance & Audit */}
      <button
        type="button"
        onClick={() => onNavigate("compliance", "sec-10")}
        className="group flex cursor-pointer flex-col justify-between border border-[#E5E7EB] border-t-[3px] border-t-[#166534] bg-white p-4 text-left transition-all hover:border-[#015EEA] hover:shadow-sm"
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
          <span className={failCount > 0 ? "text-[#991B1B]" : "text-[#6B7280]"}>
            {failCount} FAIL
          </span>
          <span className={warnCount > 0 ? "text-[#92400E]" : "text-[#6B7280]"}>
            {warnCount} WARN
          </span>
          <span className="text-[#4B5563]">{infoCount} INFO</span>
        </div>
      </button>
    </div>
  );
}

/**
 * Interactive visual diagnostics panel for the Engineering Result Dashboard:
 * - Multi-section capacity contribution bar chart (clickable to jump to worksheet)
 * - DC bus operating voltage envelope (Vmin, Load EOD, Bank EOD, Float, Boost, Vmax)
 * - Capacity margin gauge & Charger sizing method comparison
 */
export function DashboardVisuals({
  result,
  onJumpToSection,
}: {
  result: CalculationResult;
  onJumpToSection: (sectionId: string) => void;
}) {
  const [hoveredSec, setHoveredSec] = useState<number | null>(null);

  // --- Multi-section sizing bars ---
  const maxSecVal = Math.max(1, ...result.sections.map((s) => s.subtotal));
  const activeSec =
    result.sections.find((s) => s.section === hoveredSec) ??
    result.sections.find((s) => s.isControlling) ??
    result.sections[0];

  // --- DC Voltage Operating Window ---
  const cw = result.cellWindow;
  const vVals = [cw.vMinBus, cw.vLoadEod, cw.vEodBank, cw.vFloatBank, cw.vBoostBank, cw.vMaxBus];
  const vLo = Math.floor(Math.min(...vVals) - 6);
  const vHi = Math.ceil(Math.max(...vVals) + 6);
  const vPct = (v: number) => ((v - vLo) / Math.max(1, vHi - vLo)) * 100;

  // --- Charger comparison ---
  const chgMax = Math.max(
    1,
    result.charger.oem02C5.iDesignA,
    result.charger.ieee946.iDesignA,
    result.charger.selectedFrameA
  );

  // --- Utilization reserve ---
  const suppliedVal =
    result.curveMode === "rt_amps_per_plate"
      ? (result.selectedPosPlates ?? 0)
      : result.selectedAhTotal;
  const reserveVal = Math.max(0, suppliedVal - result.correctedRequiredSize);

  return (
    <div className="mb-10 grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Card A: Multi-Section Sizing Profile (Interactive) */}
      <div className="border border-[#E5E7EB] bg-white p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E7EB] pb-2.5">
          <div>
            <h3 className="text-sm font-bold text-[#111827]">
              Section Capacity Profile (<MathSym tex="S_1 \dots S_N" />)
            </h3>
            <p className="text-[11px] text-[#6B7280]">
              Hover a section to inspect uncorrected subtotal; click to open Worksheet.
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
                onClick={() => onJumpToSection("sec-08")}
                className="group flex w-full cursor-pointer items-center gap-3 text-left text-xs tabular-nums"
              >
                <span
                  className={`w-10 shrink-0 font-bold ${
                    sec.isControlling ? "text-[#015EEA]" : "text-[#374151]"
                  }`}
                >
                  S{sec.section}
                  {sec.isControlling ? "*" : ""}
                </span>
                <div className="relative h-6 flex-1 overflow-hidden bg-[#F3F4F6]">
                  <div
                    className="flex h-full items-center justify-end pr-2 text-[10px] font-bold text-white transition-all"
                    style={{
                      width: `${Math.max(12, pct)}%`,
                      backgroundColor: sec.isControlling
                        ? "#015EEA"
                        : isHighlighted
                          ? "#1E40AF"
                          : "#64748B",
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

        {/* Margin Reserve Summary Strip */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3 text-[11px] text-[#374151] tabular-nums">
          <span>
            Required (corrected):{" "}
            <strong className="text-[#111827]">
              {result.correctedRequiredSize.toFixed(2)} {result.unitLabel}
            </strong>
          </span>
          <span>
            Reserve Margin:{" "}
            <strong className="text-[#166534]">
              +{reserveVal.toFixed(2)} {result.unitLabel} (
              {Math.max(0, 100 - result.utilizationPct).toFixed(1)}%)
            </strong>
          </span>
        </div>
      </div>

      {/* Card B: DC Bus Operating Voltage Window */}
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

        {/* Interactive horizontal envelope track */}
        <div className="pt-2 pb-1">
          <div className="relative h-14 w-full">
            {/* Base track */}
            <div className="absolute left-0 right-0 top-6 h-2 bg-[#F3F4F6]" />
            {/* Allowable bus operating band */}
            <div
              className="absolute top-5 h-4 border-x-2 border-[#111827] bg-[#E6F0FD]/80"
              style={{
                left: `${vPct(cw.vMinBus)}%`,
                width: `${Math.max(2, vPct(cw.vMaxBus) - vPct(cw.vMinBus))}%`,
              }}
              title={`Allowable DC Bus Window: ${cw.vMinBus.toFixed(2)} V – ${cw.vMaxBus.toFixed(2)} V`}
            />
            {/* Key markers */}
            {[
              { lbl: "Load EOD", v: cw.vLoadEod, c: cw.eodFail ? "#DC2626" : "#166534", top: true },
              { lbl: "Bank EOD", v: cw.vEodBank, c: "#015EEA", top: false },
              { lbl: "Float", v: cw.vFloatBank, c: cw.floatExceedsMax ? "#D97706" : "#111827", top: true },
              { lbl: "Boost", v: cw.vBoostBank, c: cw.boostExceedsMax ? "#DC2626" : "#4B5563", top: false },
            ].map((mk) => (
              <div
                key={mk.lbl}
                className="absolute flex flex-col items-center -translate-x-1/2"
                style={{ left: `${Math.min(96, Math.max(4, vPct(mk.v)))}%`, top: mk.top ? "0px" : "22px" }}
              >
                {mk.top && (
                  <span className="whitespace-nowrap text-[9.5px] font-bold tabular-nums" style={{ color: mk.c }}>
                    {mk.lbl} {mk.v.toFixed(1)}
                  </span>
                )}
                <span
                  className="h-3.5 w-2 rounded-[1px] border border-white"
                  style={{ backgroundColor: mk.c }}
                />
                {!mk.top && (
                  <span className="mt-0.5 whitespace-nowrap text-[9.5px] font-bold tabular-nums" style={{ color: mk.c }}>
                    {mk.lbl} {mk.v.toFixed(1)}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="mt-2 flex items-center justify-between text-[10px] font-semibold text-[#4B5563] tabular-nums">
            <span>
              <MathSym tex="V_{\mathrm{min}}" /> = {cw.vMinBus.toFixed(1)} V
            </span>
            <span>
              <MathSym tex="V_{\mathrm{max}}" /> = {cw.vMaxBus.toFixed(1)} V
            </span>
          </div>
        </div>

        {/* Charger Comparison Bars */}
        <div className="mt-4 border-t border-[#E5E7EB] pt-3">
          <div className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#4B5563]">
            Charger Sizing Comparison (A DC)
          </div>
          <div className="space-y-1.5 text-[11px] tabular-nums">
            {[
              {
                label: <>OEM <MathSym tex="0.2 \times C" /></>,
                key: "oem",
                val: result.charger.oem02C5.iDesignA,
                color: "#64748B",
              },
              {
                label: "IEEE 946",
                key: "ieee",
                val: result.charger.ieee946.iDesignA,
                color: "#0F766E",
              },
              {
                label: "Selected Frame",
                key: "sel",
                val: result.charger.selectedFrameA,
                color: "#015EEA",
              },
            ].map((row) => (
              <div key={row.key} className="flex items-center gap-2.5">
                <span className="w-24 shrink-0 font-semibold text-[#374151]">{row.label}</span>
                <div className="h-3.5 flex-1 bg-[#F3F4F6]">
                  <div
                    className="h-full"
                    style={{
                      width: `${Math.max(6, (row.val / chgMax) * 100)}%`,
                      backgroundColor: row.color,
                    }}
                  />
                </div>
                <span className="w-16 shrink-0 text-right font-bold text-[#111827]">
                  {row.val.toFixed(1)} A
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Interactive Audit Log with severity filter chips (All / FAIL / WARN / INFO).
 */
export function InteractiveAuditFlags({
  flags,
}: {
  flags: CalculationResult["auditFlags"];
}) {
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
    <div className="mb-6">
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
        {visible.length === 0 && (
          <div className="border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-3 text-xs text-[#6B7280]">
            No {filter} audit items for this project.
          </div>
        )}
      </div>
    </div>
  );
}
