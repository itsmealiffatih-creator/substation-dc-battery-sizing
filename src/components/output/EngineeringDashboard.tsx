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
      ? "var(--ink)"
      : result.sizingStatus === "WARN"
        ? "var(--amber)"
        : "var(--danger)";

  return (
    <div className="mb-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
      <button
        type="button"
        onClick={() => onNavigate("sizing")}
        className="group flex cursor-pointer flex-col justify-between rounded-[var(--radius-card)] border border-line bg-surface p-4 text-left transition-all hover:border-border-strong card-lift btn-press"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.07em] text-ink-muted">
            Selected Bank
          </span>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-line bg-surface-elevated text-ink-muted">
            <BatteryCharging className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2.5 truncate font-display text-base font-bold text-ink">
          {result.selectedModelName}
        </div>
        <div className="mt-1 flex items-baseline justify-between font-secondary text-xs text-ink-muted tabular-nums">
          <span>
            {result.curveMode === "rt_amps_per_plate"
              ? `${result.selectedPosPlates} pos. plates`
              : `${result.selectedAhTotal.toFixed(0)} Ah`}
          </span>
          <span className="font-bold text-ink">{result.utilizationPct.toFixed(1)}%</span>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
          <div
            className="h-full rounded-full motion-safe:transition-[width]"
            style={{ width: `${utilClamped}%`, backgroundColor: barColor }}
          />
        </div>
      </button>

      <button
        type="button"
        onClick={() => onNavigate("sizing")}
        className="group flex cursor-pointer flex-col justify-between rounded-[var(--radius-card)] border border-line bg-surface p-4 text-left transition-all hover:border-border-strong card-lift btn-press"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.07em] text-ink-muted">
            Required Size
          </span>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-line bg-surface-elevated text-ink-muted">
            <Activity className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2.5 font-display text-2xl font-bold leading-none tracking-[-0.025em] text-ink tabular-nums">
          {result.correctedRequiredSize.toFixed(1)}{" "}
          <span className="font-secondary text-xs font-semibold text-ink-muted">{result.unitLabel}</span>
        </div>
        <div className="mt-2.5 font-secondary text-[11px] text-ink-muted tabular-nums">
          Controlling: <strong className="text-ink">S{result.controllingSection}</strong> · Peak{" "}
          {result.peakAmps.toFixed(1)} A
        </div>
      </button>

      <button
        type="button"
        onClick={() => onNavigate("equipment")}
        className="group flex cursor-pointer flex-col justify-between rounded-[var(--radius-card)] border border-line bg-surface p-4 text-left transition-all hover:border-border-strong card-lift btn-press"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.07em] text-ink-muted">
            Cell Window
          </span>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-line bg-surface-elevated text-ink-muted">
            <Cpu className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2.5 font-display text-2xl font-bold leading-none tracking-[-0.025em] text-ink tabular-nums">
          {result.cellWindow.nSeries}
          <span className="ml-1 font-secondary text-xs font-semibold text-ink-muted">
            + {result.cellWindow.nSparePerBank} sp
          </span>
        </div>
        <div className="mt-2.5 font-secondary text-[11px] text-ink-muted tabular-nums">
          EOD {result.cellWindow.vLoadEod.toFixed(1)} V ·{" "}
          {result.cellWindow.needDropperDiodes
            ? `~${result.cellWindow.dropperDiodesEst} diode stg`
            : "No diodes"}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onNavigate("equipment")}
        className="group flex cursor-pointer flex-col justify-between rounded-[var(--radius-card)] border border-line bg-surface p-4 text-left transition-all hover:border-border-strong card-lift btn-press"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.07em] text-ink-muted">
            Charger Frame
          </span>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-line bg-surface-elevated text-ink-muted">
            <Zap className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2.5 font-display text-2xl font-bold leading-none tracking-[-0.025em] text-ink tabular-nums">
          {result.charger.selectedFrameA}
          <span className="ml-1 font-secondary text-xs font-semibold text-ink-muted">A DC</span>
        </div>
        <div className="mt-2.5 truncate font-secondary text-[11px] text-ink-muted">
          {result.charger.governingMethod} · {result.charger.redundancy}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onNavigate("audit")}
        className="group flex cursor-pointer flex-col justify-between rounded-[var(--radius-card)] border border-line bg-surface p-4 text-left transition-all hover:border-border-strong card-lift btn-press"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.07em] text-ink-muted">
            Compliance
          </span>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-line bg-surface-elevated text-ink-muted">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2.5">
          <StatusBadge status={result.overallStatus} />
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-2 font-secondary text-[11px] font-semibold tabular-nums">
          <span className={failCount > 0 ? "text-fail-fg" : "text-ink-muted"}>{failCount} FAIL</span>
          <span className={warnCount > 0 ? "text-warn-fg" : "text-ink-muted"}>{warnCount} WARN</span>
          <span className="text-ink-muted">{infoCount} INFO</span>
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

  const suppliedVal =
    result.curveMode === "rt_amps_per_plate"
      ? (result.selectedPosPlates ?? 0)
      : result.selectedAhTotal;
  const reserveVal = Math.max(0, suppliedVal - result.correctedRequiredSize);

  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
          <div>
            <h3 className="font-display text-sm font-bold text-ink">
              Section Capacity Profile (<MathSym tex="S_1 \dots S_N" />)
            </h3>
            <p className="mt-0.5 font-secondary text-xs text-ink-muted">
              Hover a section to inspect subtotal; click to open Sizing &amp; Curves.
            </p>
          </div>
          {activeSec && (
            <span className="rounded-[var(--radius-pill)] border border-line bg-surface-elevated px-2.5 py-0.5 font-secondary text-[11px] font-bold text-ink tabular-nums">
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
                className="flex w-full cursor-pointer items-center gap-3 rounded-[var(--radius-control)] py-0.5 text-left font-secondary text-xs tabular-nums transition-colors hover:bg-surface-elevated/60"
              >
                <span
                  className={`w-10 shrink-0 font-bold ${
                    sec.isControlling ? "text-ink" : "text-ink-muted"
                  }`}
                >
                  S{sec.section}
                  {sec.isControlling ? "*" : ""}
                </span>
                <div className="relative h-5 flex-1 overflow-hidden rounded-[6px] bg-surface-elevated">
                  <div
                    className="h-full rounded-[6px] motion-safe:transition-[width]"
                    style={{
                      width: `${Math.max(8, pct)}%`,
                      backgroundColor: sec.isControlling
                        ? "var(--ink)"
                        : isHighlighted
                          ? "var(--ink-muted)"
                          : "var(--border-strong)",
                    }}
                  />
                </div>
                <span className="w-16 shrink-0 text-right font-bold text-ink">
                  {sec.subtotal.toFixed(1)}
                </span>
                <span className="w-14 shrink-0 text-right text-[11px] text-ink-muted">
                  {sec.endTimeMin.toFixed(0)} m
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 font-secondary text-[11px] text-ink-muted tabular-nums">
          <span>
            Required:{" "}
            <strong className="text-ink">
              {result.correctedRequiredSize.toFixed(2)} {result.unitLabel}
            </strong>
          </span>
          <span>
            Reserve:{" "}
            <strong className="text-pass-fg">
              +{reserveVal.toFixed(2)} {result.unitLabel} ({Math.max(0, 100 - result.utilizationPct).toFixed(1)}%)
            </strong>
          </span>
        </div>
      </div>

      <VoltageEnvelopeChargerCard cw={cw} charger={result.charger} />
    </div>
  );
}

/** Combined Concept 1 Annotated Voltage Ruler Schematic + Concept 5 Diagnostic KPI Table Cards. */
function VoltageEnvelopeChargerCard({
  cw,
  charger,
}: {
  cw: CalculationResult["cellWindow"];
  charger: CalculationResult["charger"];
}) {
  const loadMargin = cw.vLoadEod - cw.vMinBus;
  const floatMargin = cw.vFloatBank - cw.vMaxBus;
  const boostMargin = cw.vBoostBank - cw.vMaxBus;
  const overCount = (cw.floatExceedsMax ? 1 : 0) + (cw.boostExceedsMax ? 1 : 0);

  const headerPillLabel = cw.eodFail
    ? `FAIL · Load EOD ${loadMargin.toFixed(1)} V below Vmin`
    : overCount > 0
      ? `WARN · ${cw.boostExceedsMax ? `Boost +${boostMargin.toFixed(1)} V above Vmax` : `Float +${floatMargin.toFixed(1)} V above Vmax`}`
      : "PASS · Within Window";

  const pillTone = cw.eodFail
    ? "border-[color-mix(in_srgb,var(--danger)_35%,var(--border))] bg-[color-mix(in_srgb,var(--danger)_10%,var(--surface))] text-[var(--danger)]"
    : overCount > 0
      ? "border-[color-mix(in_srgb,var(--amber)_40%,var(--border))] bg-[color-mix(in_srgb,var(--amber)_12%,var(--surface))] text-[var(--amber)]"
      : "border-[color-mix(in_srgb,var(--pass-ink)_35%,var(--border))] bg-[color-mix(in_srgb,var(--pass-ink)_10%,var(--surface))] text-[var(--pass-ink)]";

  // Nice axis range and major/minor tick steps across 48 V / 110 V / 125 V / 220 V systems.
  const rawVals = [cw.vMinBus, cw.vMaxBus, cw.vLoadEod, cw.vEodBank, cw.vFloatBank, cw.vBoostBank];
  const rawSpan = Math.max(10, Math.max(...rawVals) - Math.min(...rawVals));
  const majorStep = rawSpan > 90 ? 20 : rawSpan > 35 ? 10 : 5;
  const minorStep = majorStep === 20 ? 5 : majorStep === 10 ? 2 : 1;
  const pad = Math.max(majorStep * 0.5, rawSpan * 0.08);
  const axisMin = Math.floor((Math.min(...rawVals) - pad) / majorStep) * majorStep;
  const axisMax = Math.ceil((Math.max(...rawVals) + pad) / majorStep) * majorStep;

  const W = 880;
  const H = 228;
  const padL = 38;
  const padR = 38;
  const plotW = W - padL - padR;
  const axisY = 128;
  const bandTop = 62;
  const xOf = (v: number) =>
    padL + ((Math.min(axisMax, Math.max(axisMin, v)) - axisMin) / Math.max(1, axisMax - axisMin)) * plotW;

  const xWinMin = xOf(cw.vMinBus);
  const xWinMax = xOf(cw.vMaxBus);
  const xRightEdge = xOf(axisMax);
  const xLeftEdge = xOf(axisMin);

  const majorTicks: number[] = [];
  for (let v = axisMin; v <= axisMax + 1e-6; v += majorStep) majorTicks.push(Math.round(v));
  const minorTicks: number[] = [];
  for (let v = axisMin; v <= axisMax + 1e-6; v += minorStep) {
    if (Math.round(v) % majorStep !== 0) minorTicks.push(Math.round(v));
  }

  // Clamp label centers so callouts never clip at left/right SVG margins.
  const clampX = (x: number, halfW: number) => Math.min(W - padR - halfW + 16, Math.max(padL + halfW - 16, x));
  const xLoad = xOf(cw.vLoadEod);
  const xBank = xOf(cw.vEodBank);
  const xFloat = xOf(cw.vFloatBank);
  const xBoost = xOf(cw.vBoostBank);

  const fontSans = '"Open Sans", "Google Sans", Arial, sans-serif';

  // Ensure Charger bars share one scale and show margin vs governing criterion.
  const chgMax = Math.max(
    1,
    charger.oem02C5.iDesignA,
    charger.ieee946.iDesignA,
    charger.selectedFrameA
  );
  const chgMarginA = charger.selectedFrameA - charger.governingDesignA;
  const chgMarginPct =
    charger.governingDesignA > 0 ? (chgMarginA / charger.governingDesignA) * 100 : 0;

  // Compact horizontal spacing guard for top-row labels (Bank EOD vs Boost).
  const bankLabelX = clampX(xBank, 68);
  let boostLabelX = clampX(xBoost, 68);
  if (Math.abs(boostLabelX - bankLabelX) < 145) {
    boostLabelX = clampX(Math.max(xBoost, bankLabelX + 148), 68);
  }
  // Compact horizontal spacing guard for bottom-row labels (Load EOD vs Float).
  const loadLabelX = clampX(xLoad, 76);
  let floatLabelX = clampX(xFloat, 96);
  if (Math.abs(floatLabelX - loadLabelX) < 168) {
    floatLabelX = clampX(Math.max(xFloat, loadLabelX + 172), 96);
  }

  const hatchId = `ov-hatch-${cw.nSeries}-${Math.round(cw.vMaxBus)}`;
  const uvHatchId = `uv-hatch-${cw.nSeries}-${Math.round(cw.vMinBus)}`;

  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">
      {/* Header Row */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3.5">
        <div>
          <h3 className="font-display text-[15px] font-bold tracking-[-0.01em] text-ink">
            DC Bus Voltage Envelope &amp; Charger Adequacy
          </h3>
          <p className="mt-0.5 font-secondary text-xs text-ink-muted tabular-nums">
            {cw.nSeries} series cells · {cw.cableDropPct.toFixed(1)}% feeder drop at EOD ({cw.cableDropV.toFixed(1)} V loss)
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-[var(--radius-pill)] border px-3 py-1 font-display text-[11px] font-bold tabular-nums ${pillTone}`}
        >
          {headerPillLabel}
        </span>
      </div>

      {/* Concept 5 — 4 Border-Framed Diagnostic KPI Table Cards */}
      <div className="mb-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="rounded-[var(--radius-control)] border border-line bg-surface-elevated/45 px-3.5 py-2.5">
          <div className="font-display text-[11px] font-semibold text-ink-muted">Load EOD</div>
          <div className="mt-0.5 font-display text-xl font-bold leading-tight text-ink tabular-nums">
            {cw.vLoadEod.toFixed(1)} V
          </div>
          <div
            className="mt-1 font-secondary text-[11px] font-semibold tabular-nums"
            style={{ color: cw.eodFail ? "var(--danger)" : "var(--pass-ink)" }}
          >
            {loadMargin >= 0 ? "+" : ""}{loadMargin.toFixed(1)} V margin · {cw.eodFail ? "FAIL" : "PASS"}
          </div>
        </div>

        <div className="rounded-[var(--radius-control)] border border-line bg-surface-elevated/45 px-3.5 py-2.5">
          <div className="font-display text-[11px] font-semibold text-ink-muted">Bank EOD</div>
          <div className="mt-0.5 font-display text-xl font-bold leading-tight text-ink tabular-nums">
            {cw.vEodBank.toFixed(1)} V
          </div>
          <div className="mt-1 font-secondary text-[11px] font-medium text-ink-muted tabular-nums">
            {cw.cableDropV.toFixed(1)} V feeder loss
          </div>
        </div>

        <div className="rounded-[var(--radius-control)] border border-line bg-surface-elevated/45 px-3.5 py-2.5">
          <div className="font-display text-[11px] font-semibold text-ink-muted">Float Charge</div>
          <div className="mt-0.5 font-display text-xl font-bold leading-tight text-ink tabular-nums">
            {cw.vFloatBank.toFixed(1)} V
          </div>
          <div
            className="mt-1 font-secondary text-[11px] font-semibold tabular-nums"
            style={{ color: cw.floatExceedsMax ? "var(--amber)" : "var(--pass-ink)" }}
          >
            {cw.floatExceedsMax
              ? `+${floatMargin.toFixed(1)} V over Vmax · WARN`
              : `${Math.abs(floatMargin).toFixed(1)} V below Vmax · PASS`}
          </div>
        </div>

        <div className="rounded-[var(--radius-control)] border border-line bg-surface-elevated/45 px-3.5 py-2.5">
          <div className="font-display text-[11px] font-semibold text-ink-muted">Boost Charge</div>
          <div className="mt-0.5 font-display text-xl font-bold leading-tight text-ink tabular-nums">
            {cw.vBoostBank.toFixed(1)} V
          </div>
          <div
            className="mt-1 font-secondary text-[11px] font-semibold tabular-nums"
            style={{ color: cw.boostExceedsMax ? "var(--danger)" : "var(--pass-ink)" }}
          >
            {cw.boostExceedsMax
              ? `+${boostMargin.toFixed(1)} V over Vmax · WARN`
              : `${Math.abs(boostMargin).toFixed(1)} V below Vmax · PASS`}
          </div>
        </div>
      </div>

      {/* Concept 1 — Dual-Band Annotated Voltage Envelope Ruler Schematic */}
      <div className="w-full overflow-x-auto pb-1">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full min-w-[600px] select-none"
          role="img"
          aria-label={`DC bus voltage envelope from ${axisMin} V to ${axisMax} V showing allowable window ${cw.vMinBus.toFixed(1)} to ${cw.vMaxBus.toFixed(1)} V`}
          style={{ fontFamily: fontSans, fontVariantNumeric: "lining-nums tabular-nums" }}
        >
          <defs>
            <pattern id={hatchId} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="var(--amber)" fillOpacity="0.07" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="var(--amber)" strokeOpacity="0.22" strokeWidth="1.5" />
            </pattern>
            <pattern id={uvHatchId} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <rect width="8" height="8" fill="var(--danger)" fillOpacity="0.06" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="var(--danger)" strokeOpacity="0.18" strokeWidth="1.5" />
            </pattern>
          </defs>

          {/* Under-voltage zone (shown only when Load EOD falls under Vmin) */}
          {cw.eodFail && xWinMin > xLeftEdge && (
            <rect
              x={xLeftEdge}
              y={bandTop}
              width={xWinMin - xLeftEdge}
              height={axisY - bandTop}
              fill={`url(#${uvHatchId})`}
            />
          )}

          {/* Allowable Equipment Window (green shaded band) */}
          <rect
            x={xWinMin}
            y={bandTop}
            width={Math.max(2, xWinMax - xWinMin)}
            height={axisY - bandTop}
            fill="var(--pass-ink)"
            fillOpacity="0.08"
          />
          <line x1={xWinMin} y1={bandTop} x2={xWinMin} y2={axisY} stroke="var(--pass-ink)" strokeWidth="2" strokeOpacity="0.55" />
          <line x1={xWinMax} y1={bandTop} x2={xWinMax} y2={axisY} stroke="var(--pass-ink)" strokeWidth="2" strokeOpacity="0.55" />

          {/* Over-Voltage Zone (> Vmax) */}
          {xRightEdge > xWinMax && (
            <>
              <rect
                x={xWinMax}
                y={bandTop}
                width={xRightEdge - xWinMax}
                height={axisY - bandTop}
                fill={`url(#${hatchId})`}
              />
              <text
                x={(xWinMax + xRightEdge) / 2}
                y={bandTop - 10}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fill="var(--amber)"
              >
                {`Over-Voltage Zone (> ${cw.vMaxBus.toFixed(1)} V)`}
              </text>
            </>
          )}

          {/* Dimension bracket for Allowable Equipment Window */}
          <line x1={xWinMin} y1={34} x2={xWinMax} y2={34} stroke="var(--ink-muted)" strokeWidth="1.2" />
          <line x1={xWinMin} y1={28} x2={xWinMin} y2={40} stroke="var(--ink-muted)" strokeWidth="1.2" />
          <line x1={xWinMax} y1={28} x2={xWinMax} y2={40} stroke="var(--ink-muted)" strokeWidth="1.2" />
          <text
            x={clampX((xWinMin + xWinMax) / 2, 132)}
            y={22}
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="600"
            fill="var(--ink)"
          >
            {`Allowable Equipment Window: ${cw.vMinBus.toFixed(1)} V – ${cw.vMaxBus.toFixed(1)} V (Vmin – Vmax)`}
          </text>

          {/* Horizontal ruler axis */}
          <line x1={xLeftEdge} y1={axisY} x2={xRightEdge} y2={axisY} stroke="var(--border-strong)" strokeWidth="1.5" />
          {minorTicks.map((v) => {
            const tx = xOf(v);
            return <line key={`mn-${v}`} x1={tx} y1={axisY} x2={tx} y2={axisY + 5} stroke="var(--border-strong)" strokeWidth="1" />;
          })}
          {majorTicks.map((v) => {
            const tx = xOf(v);
            return (
              <g key={`mj-${v}`}>
                <line x1={tx} y1={axisY} x2={tx} y2={axisY + 9} stroke="var(--ink-muted)" strokeWidth="1.2" />
                <text x={tx} y={axisY + 23} textAnchor="middle" fontSize="11" fontWeight="500" fill="var(--ink-muted)">
                  {`${v} V`}
                </text>
              </g>
            );
          })}

          {/* Top Callout: Bank EOD */}
          <g>
            <line x1={xBank} y1={axisY} x2={xBank} y2={100} stroke="var(--ink)" strokeWidth="1.6" />
            {Math.abs(bankLabelX - xBank) > 4 && (
              <line x1={xBank} y1={100} x2={bankLabelX} y2={100} stroke="var(--ink)" strokeWidth="1.1" strokeOpacity="0.6" />
            )}
            <circle cx={xBank} cy={axisY} r="5.5" fill="var(--ink)" stroke="var(--surface)" strokeWidth="1.5" />
            <text x={bankLabelX} y={79} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--ink)">
              {`Bank EOD: ${cw.vEodBank.toFixed(1)} V`}
            </text>
            <text x={bankLabelX} y={94} textAnchor="middle" fontSize="10.5" fontWeight="500" fill="var(--ink-muted)">
              {`includes +${cw.cableDropV.toFixed(1)} V cable drop`}
            </text>
          </g>

          {/* Top Callout: Boost */}
          <g>
            <line
              x1={xBoost}
              y1={axisY}
              x2={xBoost}
              y2={100}
              stroke={cw.boostExceedsMax ? "var(--danger)" : "var(--ink-muted)"}
              strokeWidth="1.6"
            />
            {Math.abs(boostLabelX - xBoost) > 4 && (
              <line
                x1={xBoost}
                y1={100}
                x2={boostLabelX}
                y2={100}
                stroke={cw.boostExceedsMax ? "var(--danger)" : "var(--ink-muted)"}
                strokeWidth="1.1"
                strokeOpacity="0.6"
              />
            )}
            <circle
              cx={xBoost}
              cy={axisY}
              r="5.5"
              fill={cw.boostExceedsMax ? "var(--danger)" : "var(--ink-muted)"}
              stroke="var(--surface)"
              strokeWidth="1.5"
            />
            <text
              x={boostLabelX}
              y={79}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={cw.boostExceedsMax ? "var(--danger)" : "var(--ink)"}
            >
              {`Boost: ${cw.vBoostBank.toFixed(1)} V`}
            </text>
            <text
              x={boostLabelX}
              y={94}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill={cw.boostExceedsMax ? "var(--danger)" : "var(--pass-ink)"}
            >
              {cw.boostExceedsMax
                ? `+${boostMargin.toFixed(1)} V above Vmax`
                : `${Math.abs(boostMargin).toFixed(1)} V below Vmax`}
            </text>
          </g>

          {/* Bottom Callout: Load EOD */}
          <g>
            <line
              x1={xLoad}
              y1={axisY}
              x2={xLoad}
              y2={166}
              stroke={cw.eodFail ? "var(--danger)" : "var(--pass-ink)"}
              strokeWidth="1.6"
            />
            {Math.abs(loadLabelX - xLoad) > 4 && (
              <line
                x1={xLoad}
                y1={166}
                x2={loadLabelX}
                y2={166}
                stroke={cw.eodFail ? "var(--danger)" : "var(--pass-ink)"}
                strokeWidth="1.1"
                strokeOpacity="0.6"
              />
            )}
            <circle
              cx={xLoad}
              cy={axisY}
              r="5.5"
              fill={cw.eodFail ? "var(--danger)" : "var(--pass-ink)"}
              stroke="var(--surface)"
              strokeWidth="1.5"
            />
            <text
              x={loadLabelX}
              y={184}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={cw.eodFail ? "var(--danger)" : "var(--pass-ink)"}
            >
              {`Load EOD: ${cw.vLoadEod.toFixed(1)} V`}
            </text>
            <text
              x={loadLabelX}
              y={200}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="500"
              fill={cw.eodFail ? "var(--danger)" : "var(--pass-ink)"}
            >
              {`${loadMargin >= 0 ? "+" : ""}${loadMargin.toFixed(1)} V ${loadMargin >= 0 ? "margin above Vmin" : "below Vmin"}`}
            </text>
          </g>

          {/* Bottom Callout: Float */}
          <g>
            <line
              x1={xFloat}
              y1={axisY}
              x2={xFloat}
              y2={166}
              stroke={cw.floatExceedsMax ? "var(--amber)" : "var(--ink)"}
              strokeWidth="1.6"
            />
            {Math.abs(floatLabelX - xFloat) > 4 && (
              <line
                x1={xFloat}
                y1={166}
                x2={floatLabelX}
                y2={166}
                stroke={cw.floatExceedsMax ? "var(--amber)" : "var(--ink)"}
                strokeWidth="1.1"
                strokeOpacity="0.6"
              />
            )}
            <circle
              cx={xFloat}
              cy={axisY}
              r="5.5"
              fill={cw.floatExceedsMax ? "var(--amber)" : "var(--ink)"}
              stroke="var(--surface)"
              strokeWidth="1.5"
            />
            <text
              x={floatLabelX}
              y={184}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={cw.floatExceedsMax ? "var(--amber)" : "var(--ink)"}
            >
              {`Float: ${cw.vFloatBank.toFixed(1)} V`}
            </text>
            <text
              x={floatLabelX}
              y={200}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="500"
              fill={cw.floatExceedsMax ? "var(--amber)" : "var(--pass-ink)"}
            >
              {cw.floatExceedsMax
                ? `+${floatMargin.toFixed(1)} V above Vmax${cw.needDropperDiodes ? " (check Vdrop diode)" : ""}`
                : `${Math.abs(floatMargin).toFixed(1)} V below Vmax`}
            </text>
          </g>
        </svg>
      </div>

      {/* Concept 1 — Charger Sizing Comparison (A DC) */}
      <div className="mt-4 border-t border-line pt-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-display text-xs font-bold tracking-[0.02em] text-ink">
            Charger Sizing Comparison (A DC)
          </h4>
          <span className="font-secondary text-[11px] text-ink-muted tabular-nums">
            Governing: <strong className="text-ink">{charger.governingMethod}</strong> ({charger.governingDesignA.toFixed(1)} A)
          </span>
        </div>
        <div className="space-y-2.5 text-xs tabular-nums">
          {[
            {
              key: "ieee",
              label: "IEEE 946 Minimum",
              val: charger.ieee946.iDesignA,
              color: "var(--pass-ink)",
              opacity: 0.78,
            },
            {
              key: "oem",
              label: <>OEM <MathSym tex="0.2 \times C_5" /></>,
              val: charger.oem02C5.iDesignA,
              color: "var(--border-strong)",
              opacity: 1,
            },
            {
              key: "sel",
              label: "Selected Charger Frame",
              val: charger.selectedFrameA,
              color: "var(--ink)",
              opacity: 1,
              badge: true,
            },
          ].map((row) => (
            <div key={row.key} className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
              <span className="w-40 shrink-0 font-display font-medium text-ink-muted">
                {row.label}
              </span>
              <div className="h-3.5 min-w-[120px] flex-1 overflow-hidden rounded-full bg-surface-elevated">
                <div
                  className="h-full rounded-full motion-safe:transition-[width]"
                  style={{
                    width: `${Math.max(5, Math.min(100, (row.val / chgMax) * 100))}%`,
                    backgroundColor: row.color,
                    opacity: row.opacity,
                  }}
                />
              </div>
              <div className="flex shrink-0 items-center justify-end gap-2">
                <span className="w-16 text-right font-secondary text-xs font-bold text-ink">
                  {row.val.toFixed(1)} A
                </span>
                {row.badge && (
                  <span
                    className={`whitespace-nowrap rounded-[var(--radius-pill)] border px-2.5 py-0.5 font-secondary text-[11px] font-semibold ${
                      chgMarginA >= 0
                        ? "border-line bg-surface-elevated text-ink"
                        : "border-[color-mix(in_srgb,var(--danger)_35%,var(--border))] bg-[color-mix(in_srgb,var(--danger)_10%,var(--surface))] text-[var(--danger)]"
                    }`}
                  >
                    {chgMarginA >= 0 ? "+" : ""}{chgMarginA.toFixed(1)} A / {chgMarginPct >= 0 ? "+" : ""}{chgMarginPct.toFixed(1)}% margin
                  </span>
                )}
              </div>
            </div>
          ))}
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
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5 lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-ink">Duty-Cycle Current Profile</h3>
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              {result.totalDurationMin.toFixed(0)} min · {result.totalRawAh.toFixed(2)} Ah raw
            </span>
          </div>
          <DutyCycleSvgChart periods={result.periods} />
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <h3 className="mb-3 font-display text-sm font-bold text-ink">Period Summary</h3>
          <div className="latex-table-wrap">
            <table className="latex-table latex-table-compact text-xs">
              <thead>
                <tr>
                  <th className="text-left">Per</th>
                  <th className="text-right">I (A)</th>
                  <th className="text-right">Min</th>
                  <th className="text-right">Ah</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums">
                {result.periods.map((p) => (
                  <tr key={p.id}>
                    <td className="font-bold text-ink">{p.code}</td>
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
      </div>

      {/* Expanded Bay-by-Bay Load Table */}
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-ink">
              Expanded Bay-by-Bay DC Load Summary ({result.bayGroups.length} groups · {totalItems} load items)
            </h3>
            <p className="mt-0.5 font-secondary text-xs text-ink-muted">
              Every bay is expanded by default. Filter by group or search equipment name.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search bay or load..."
                className="rounded-[var(--radius-control)] border border-border-strong bg-canvas py-1.5 pl-8 pr-3 font-secondary text-xs text-ink placeholder:text-ink-muted focus:border-accent-bright focus:outline-none"
              />
            </div>
            {(["all", "primary", "secondary", "others"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSecFilter(s)}
                className={`cursor-pointer rounded-[var(--radius-pill)] border px-3 py-1 font-display text-[11px] font-semibold capitalize transition-colors btn-press ${
                  secFilter === s
                    ? "border-border-strong bg-surface-elevated text-ink"
                    : "border-line bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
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
                    <td colSpan={6 + result.periods.length} className="font-display">
                      {secNames[sec]}
                    </td>
                  </tr>
                  {bays.map((b) => {
                    const isOpen = !collapsedBays[b.id];
                    return (
                      <Fragment key={b.id}>
                        <tr
                          onClick={() => toggleBay(b.id)}
                          className="cursor-pointer bg-surface-elevated/50 transition-colors hover:bg-surface-elevated"
                        >
                          <td className="font-secondary font-bold text-ink tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              {isOpen ? (
                                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              {b.code}
                            </span>
                          </td>
                          <td colSpan={4} className="font-display font-bold text-ink">
                            {b.name}{" "}
                            <span className="font-secondary font-normal text-ink-muted">
                              ({b.items.length} items)
                            </span>
                          </td>
                          <td className="text-center font-mono font-bold tabular-nums">{b.bayQty}</td>
                          {result.periods.map((p) => (
                            <td key={p.id} className="text-right font-mono font-bold text-ink tabular-nums">
                              {(b.subtotalByPeriod[p.id] ?? 0).toFixed(2)}
                            </td>
                          ))}
                        </tr>
                        {isOpen &&
                          b.items.map((it) => (
                            <tr key={it.id}>
                              <td />
                              <td className="pl-5 font-secondary text-ink-muted">{it.description}</td>
                              <td className="text-center font-mono text-ink-muted tabular-nums">
                                {it.inputMode === "watts" ? `${it.unitWatts.toFixed(0)} W` : "—"}
                              </td>
                              <td className="text-center font-mono text-ink-muted tabular-nums">
                                {it.voltageV.toFixed(0)} V
                              </td>
                              <td className="text-right font-mono text-ink-muted tabular-nums">
                                {it.unitAmps.toFixed(3)}
                              </td>
                              <td className="text-center font-mono text-ink-muted tabular-nums">{b.bayQty}</td>
                              {result.periods.map((p) => {
                                const q = it.qtyPerBayByPeriod[p.id] ?? 0;
                                const a = it.periodAmpsTotal[p.id] ?? 0;
                                return (
                                  <td key={p.id} className="text-right font-secondary text-ink tabular-nums">
                                    {a.toFixed(2)}
                                    {q > 0 && q !== 1 && (
                                      <span className="ml-1 text-[10px] text-ink-muted">({q}×)</span>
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
                    <td colSpan={6} className="text-right font-display">
                      Subtotal — {secNames[sec]}
                    </td>
                    {result.periods.map((p) => (
                      <td key={p.id} className="text-right font-mono tabular-nums">
                        {(result.sectionTotals[sec][p.id] ?? 0).toFixed(2)}
                      </td>
                    ))}
                  </tr>
                </Fragment>
              ))}
              <tr className="lt-total">
                <td colSpan={6} className="text-right font-display">
                  TOTAL PERIOD CURRENT (A)
                </td>
                {result.periods.map((p) => (
                  <td key={p.id} className="text-right font-mono tabular-nums">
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
      <div className="no-print mb-3.5 flex flex-wrap items-center gap-1.5 text-[11px]">
        {(["ALL", "FAIL", "WARN", "INFO"] as const).map((sev) => (
          <button
            key={sev}
            type="button"
            onClick={() => setFilter(sev)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-pill)] border px-3 py-1 font-display font-semibold transition-colors btn-press ${
              filter === sev
                ? "border-brand bg-brand text-on-brand"
                : "border-line bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
            }`}
          >
            {sev === "FAIL" && <XCircle className="h-3 w-3" aria-hidden="true" />}
            {sev === "WARN" && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
            {sev === "INFO" && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
            <span>
              {sev} ({counts[sev]})
            </span>
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {visible.map((f) => (
          <div
            key={f.id}
            className={`rounded-[var(--radius-control)] border px-3.5 py-2.5 font-secondary text-xs leading-relaxed ${
              f.severity === "FAIL"
                ? "border-fail-fg/45 bg-fail-bg text-fail-fg"
                : f.severity === "WARN"
                  ? "border-warn-fg/45 bg-warn-bg text-warn-fg"
                  : "border-line bg-surface-elevated text-ink-muted"
            }`}
          >
            <strong className="mr-1.5 font-secondary font-bold tabular-nums">[{f.code}]</strong>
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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <div className="flex items-center gap-4">
          {project.meta.companyLogoDataUrl ? (
            <span className="inline-flex h-12 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-line bg-[#ffffff] px-2.5 py-1.5">
              <img
                src={project.meta.companyLogoDataUrl}
                alt={project.meta.companyName}
                className="h-8 w-auto max-w-[90px] object-contain"
              />
            </span>
          ) : (
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-line bg-surface-elevated p-2">
              <img
                src="/img/logo.svg"
                alt={project.meta.companyName}
                className="light-only print:block h-8 w-auto max-w-[82px] object-contain"
              />
              <img
                src="/img/logo-white.svg"
                alt={project.meta.companyName}
                className="dark-only print:hidden h-8 w-auto max-w-[82px] object-contain"
              />
            </span>
          )}
          <div className="min-w-0">
            <div className="font-secondary text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted tabular-nums">
              Interactive Engineering Dashboard · {project.meta.documentNo} ({project.meta.revision})
            </div>
            <h1 className="mt-0.5 font-display text-lg font-bold tracking-[-0.025em] text-brand-title sm:text-xl">
              {project.meta.projectName}
            </h1>
            <p className="mt-0.5 font-secondary text-xs text-ink-muted">
              {project.meta.substationVoltageKv || "Substation DC"} ·{" "}
              <span className="font-mono tabular-nums">{project.criteria.nominalVoltageV} V DC</span> ·{" "}
              {result.standardLabel}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {project.batteryData.isTemplateData && <TemplateBadge />}
          <StatusBadge status={result.overallStatus} />
        </div>
      </div>

      {/* KPI Cards */}
      <DashboardKpiStrip result={result} onNavigate={setActiveTab} />

      {/* Dashboard Navigation Tabs */}
      <nav
        aria-label="Dashboard tabs"
        className="mb-6 flex flex-wrap gap-1 rounded-[var(--radius-card)] border border-line bg-surface-elevated p-1.5 text-xs"
      >
        {DASHBOARD_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`cursor-pointer rounded-[var(--radius-control)] px-3.5 py-2 font-display font-semibold transition-all btn-press ${
              activeTab === t.id
                ? "bg-brand text-on-brand shadow-[0_6px_16px_-6px_rgba(1,94,234,0.5)]"
                : "text-ink-muted hover:bg-surface hover:text-ink"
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
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h3 className="mb-3 font-display text-sm font-bold text-ink">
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
                <tbody className="font-mono tabular-nums">
                  {result.ktTable.map((row) => (
                    <tr key={row.durationMin}>
                      <td className="text-right font-bold text-ink">{row.durationMin.toFixed(1)}</td>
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

          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h3 className="mb-3 font-display text-sm font-bold text-ink">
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
                          <td className="text-center font-secondary tabular-nums">S{r.section}</td>
                          <td className="text-center font-secondary font-semibold text-ink">{r.periodCode}</td>
                          <td className="font-secondary">{r.label}</td>
                          <td className="text-right font-mono tabular-nums">{r.aP.toFixed(2)}</td>
                          <td className="text-right font-mono tabular-nums">{r.deltaA >= 0 ? `+${r.deltaA.toFixed(2)}` : r.deltaA.toFixed(2)}</td>
                          <td className="text-right font-mono tabular-nums">{r.tPSMin.toFixed(1)}</td>
                          <td className="text-right font-mono tabular-nums">{r.ratingFactor.toFixed(result.curveMode === "cell_amps" ? 3 : 4)}</td>
                          <td className="text-right font-mono tabular-nums">{r.ttDivisor.toFixed(3)}</td>
                          <td className="text-right font-mono tabular-nums">{r.contribution >= 0 ? `+${r.contribution.toFixed(3)}` : r.contribution.toFixed(3)}</td>
                        </tr>
                      ))}
                      <tr className={sec.isControlling ? "lt-controlling" : "lt-subtotal"}>
                        <td colSpan={8} className="text-right font-display">
                          Section {sec.section} Subtotal (<MathSym tex={`t = ${sec.endTimeMin.toFixed(1)}\\,\\mathrm{m}`} />)
                          {sec.isControlling ? " — CONTROLLING" : ""}
                        </td>
                        <td className="text-right font-mono tabular-nums">{sec.subtotal.toFixed(3)}</td>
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
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-ink">
                1. Cell Count &amp; Voltage Window (IEEE Std 946)
              </h3>
              <StatusBadge status={result.cellWindow.status} />
            </div>
            <div className="latex-table-wrap">
              <table className="latex-table latex-table-compact text-xs">
                <thead><tr><th className="text-left">Step</th><th className="text-left">Parameter</th><th className="text-right">Value</th></tr></thead>
                <tbody>
                  <tr><td className="font-secondary font-bold text-ink-muted">Step 1</td><td className="font-secondary">Bus limits (<MathSym tex="V_{\min} / V_{\max}" />)</td><td className="text-right font-secondary tabular-nums">{result.cellWindow.vMinBus.toFixed(2)} / {result.cellWindow.vMaxBus.toFixed(2)} V</td></tr>
                  <tr><td className="font-secondary font-bold text-ink-muted">Step 2</td><td className="font-secondary">Installed series cells (<MathSym tex="N_{\mathrm{series}}" />)</td><td className="text-right font-secondary font-bold tabular-nums">{result.cellWindow.nSeries} cells</td></tr>
                  <tr><td className="font-secondary font-bold text-ink-muted">Step 3</td><td className="font-secondary">Loose spares / bank</td><td className="text-right font-secondary tabular-nums">{result.cellWindow.nSparePerBank} cells</td></tr>
                  <tr><td className="font-secondary font-bold text-ink-muted">Step 4</td><td className="font-secondary">Bank / Load EOD ({result.cellWindow.cableDropPct}% drop)</td><td className="text-right font-secondary tabular-nums">{result.cellWindow.vEodBank} / {result.cellWindow.vLoadEod} V</td></tr>
                  <tr><td className="font-secondary font-bold text-ink-muted">Step 5</td><td className="font-secondary">Float / Boost bank voltage</td><td className="text-right font-secondary tabular-nums">{result.cellWindow.vFloatBank} / {result.cellWindow.vBoostBank} V</td></tr>
                  <tr><td className="font-secondary font-bold text-ink-muted">Step 6</td><td className="font-secondary">Dropper diodes (0.70 V/stage)</td><td className="text-right font-secondary tabular-nums">{result.cellWindow.needDropperDiodes ? `~${result.cellWindow.dropperDiodesEst} stages (${result.cellWindow.dropperVReq} V)` : "None required"}</td></tr>
                  <tr className="lt-controlling"><td className="font-display font-bold">Result</td><td className="font-display">Total order quantity ({result.cellWindow.nBanks} bank)</td><td className="text-right font-secondary text-ink tabular-nums">{result.cellWindow.nOrderTotal} cells</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h3 className="mb-3 font-display text-sm font-bold text-ink">
              2. Dual-Mode Battery Charger Sizing ({result.charger.redundancy})
            </h3>
            <div className="latex-table-wrap">
              <table className="latex-table latex-table-compact text-xs">
                <thead><tr><th className="text-left">Step</th><th className="text-left">Parameter</th><th className="text-right">Value</th></tr></thead>
                <tbody>
                  <tr><td className="font-secondary font-bold text-ink-muted">Step 1</td><td className="font-secondary">Continuous load (<MathSym tex="I_{\mathrm{cont}}" />)</td><td className="text-right font-secondary tabular-nums">{result.charger.iContA.toFixed(2)} A</td></tr>
                  <tr><td className="font-secondary font-bold text-ink-muted">Step 2</td><td className="font-secondary">OEM <MathSym tex="0.2 \times C" /> design</td><td className="text-right font-secondary tabular-nums">{result.charger.oem02C5.iDesignA.toFixed(2)} A → <strong>{result.charger.oem02C5.selectedFrameA} A</strong></td></tr>
                  <tr><td className="font-secondary font-bold text-ink-muted">Step 3</td><td className="font-secondary">IEEE 946 design (<MathSym tex={`K_{\\mathrm{eff}}=${result.charger.ieee946.kEff}`} />, {result.charger.ieee946.rechargeHours} h)</td><td className="text-right font-secondary tabular-nums">{result.charger.ieee946.iDesignA.toFixed(2)} A → <strong>{result.charger.ieee946.selectedFrameA} A</strong></td></tr>
                  <tr><td className="font-secondary font-bold text-ink-muted">Step 4</td><td className="font-secondary">Output ripple limit</td><td className="text-right font-secondary tabular-nums">{result.charger.rippleLimitPct}</td></tr>
                  <tr className="lt-controlling"><td className="font-display font-bold">Result</td><td className="font-display">{result.charger.governingMethod}</td><td className="text-right font-secondary text-ink tabular-nums">{result.charger.selectedFrameA} A DC</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {result.dcShortCircuit && (
            <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-ink">
                  3. DC Short-Circuit Verification (IEEE Std 946)
                </h3>
                <StatusBadge status={result.dcShortCircuit.status} />
              </div>
              <div className="latex-table-wrap">
                <table className="latex-table latex-table-compact text-xs">
                  <thead><tr><th className="text-left">Metric</th><th className="text-right">Value</th></tr></thead>
                  <tbody className="font-mono tabular-nums">
                    <tr><td><MathSym tex="V_{\mathrm{oc,bank}}" /></td><td className="text-right">{result.dcShortCircuit.vOcBankV} V</td></tr>
                    <tr><td><MathSym tex="R_b / R_2" /></td><td className="text-right">{result.dcShortCircuit.rBattOhm.toFixed(4)} / {result.dcShortCircuit.rCableOhm.toFixed(4)} Ω</td></tr>
                    <tr><td><MathSym tex="T_1 / t_{\mathrm{peak}}" /></td><td className="text-right">{result.dcShortCircuit.t1Ms} / {result.dcShortCircuit.tPeakMs} ms</td></tr>
                    <tr><td><MathSym tex="I_b / I_c" /></td><td className="text-right">{result.dcShortCircuit.iBattScA} / {result.dcShortCircuit.iChargerScA} A</td></tr>
                    <tr className="lt-controlling"><td><MathSym tex="I_{\mathrm{bf,total}}" /></td><td className="text-right text-ink">{result.dcShortCircuit.iBfTotalA} A</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result.ups && <UpsReport result={result.ups} />}

          {result.ventilation && (
            <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
              <h3 className="mb-3 font-display text-sm font-bold text-ink">
                4. Battery Room <MathSym tex="\mathrm{H}_2" /> Ventilation
              </h3>
              <div className="latex-table-wrap">
                <table className="latex-table latex-table-compact text-xs">
                  <thead><tr><th className="text-left">Metric</th><th className="text-right">Value</th></tr></thead>
                  <tbody>
                    <tr><td className="font-secondary">Cells in room</td><td className="text-right font-mono tabular-nums">{result.ventilation.nTotalCells} cells</td></tr>
                    <tr><td className="font-secondary">IEC 62485-2 Float / Boost</td><td className="text-right font-mono tabular-nums">{result.ventilation.qIecFloatM3h} / {result.ventilation.qIecBoostM3h} m³/h</td></tr>
                    <tr><td className="font-secondary">Net Louver Area</td><td className="text-right font-mono tabular-nums">≥ {result.ventilation.iecLouverFreeAreaCm2} cm²</td></tr>
                    <tr><td className="font-secondary">IEEE 1635 Exhaust</td><td className="text-right font-mono tabular-nums">{result.ventilation.qIeeeM3h} m³/h</td></tr>
                    <tr className="lt-controlling"><td className="font-display">Governing ({result.ventilation.governingStd})</td><td className="text-right font-secondary text-ink tabular-nums">{result.ventilation.qGoverningM3h} m³/h</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result.arcFlash && (
            <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-ink">
                  5. DC Arc-Flash Screening (NFPA 70E D.5)
                </h3>
                <StatusBadge status={result.arcFlash.status} />
              </div>
              <div className="latex-table-wrap">
                <table className="latex-table latex-table-compact text-xs">
                  <thead><tr><th className="text-left">Metric</th><th className="text-right">Value</th></tr></thead>
                  <tbody className="font-mono tabular-nums">
                    <tr><td><MathSym tex="I_{\mathrm{arc}}" /></td><td className="text-right">{result.arcFlash.iArcA} A</td></tr>
                    <tr><td><MathSym tex="t_{\mathrm{clear}} / D" /></td><td className="text-right">{result.arcFlash.clearingTimeS} s / {result.arcFlash.workingDistanceCm} cm</td></tr>
                    <tr><td><MathSym tex="\mathrm{IE}_{\mathrm{open}}" /></td><td className="text-right">{result.arcFlash.ieOpenCalCm2.toFixed(3)} cal/cm²</td></tr>
                    <tr><td className="font-secondary">AFB (open / box)</td><td className="text-right">{result.arcFlash.afbOpenCm} / {result.arcFlash.afbBoxCm} cm</td></tr>
                    <tr className="lt-controlling"><td><MathSym tex="\mathrm{IE}_{\mathrm{box}}" /> (3×)</td><td className="text-right text-ink">{result.arcFlash.ieBoxCalCm2.toFixed(3)} cal/cm²</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: INPUTS & AUDIT LOG */}
      {activeTab === "audit" && (
        <div className="space-y-6">
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h3 className="mb-3 font-display text-sm font-bold text-ink">
              Key Design Inputs &amp; Basis
            </h3>
            <div className="latex-table-wrap">
              <table className="latex-table latex-table-compact text-xs">
                <thead><tr><th className="text-left">Parameter</th><th className="text-right">Input Value</th></tr></thead>
                <tbody>
                  <tr><td className="font-secondary">Standard / Chemistry</td><td className="text-right font-display font-semibold">{result.standardLabel} · {result.chemistryLabel}</td></tr>
                  <tr><td className="font-secondary">Nominal DC / Bus Window</td><td className="text-right font-mono tabular-nums">{project.criteria.nominalVoltageV} V ({project.criteria.vMinPct}% – {project.criteria.vMaxPct}%)</td></tr>
                  <tr><td className="font-secondary">Arrangement / Parallel Strings</td><td className="text-right font-mono tabular-nums">{project.criteria.arrangement} · {project.criteria.parallelStrings} str</td></tr>
                  <tr><td className="font-secondary">Autonomy / Min Temp / Ref Temp</td><td className="text-right font-mono tabular-nums">{project.criteria.autonomyHours} h · {project.criteria.minTempC} °C / {project.criteria.refTempC} °C</td></tr>
                  <tr><td className="font-secondary">Design Margin (<MathSym tex="K_d" />) / Aging (<MathSym tex="K_a" />)</td><td className="text-right font-mono tabular-nums">{result.designMargin.toFixed(2)} / {result.agingFactor.toFixed(2)}</td></tr>
                  <tr><td className="font-secondary">Cell Voltages (<MathSym tex="V_{\mathrm{EOD}} / V_{\mathrm{float}} / V_{\mathrm{boost}}" />)</td><td className="text-right font-mono tabular-nums">{project.batteryData.eodvVpc.toFixed(2)} / {project.batteryData.floatVpc.toFixed(2)} / {project.batteryData.boostVpc.toFixed(2)} Vpc</td></tr>
                  <tr><td className="font-secondary">OEM Datasheet Source</td><td className="text-right font-secondary">{project.batteryData.sourceLabel}</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h3 className="mb-3 font-display text-sm font-bold text-ink">
              Automated Design-Rule Audit Log
            </h3>
            <InteractiveAuditFlags flags={result.auditFlags} />
          </div>
        </div>
      )}
    </div>
  );
}
