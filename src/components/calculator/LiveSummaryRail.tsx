import Link from "next/link";
import { AlertCircle, ArrowRight } from "lucide-react";
import type { CalculationResult } from "@/lib/engine/types";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { MathSym } from "@/components/ui/MathSym";

export function LiveSummaryRail({
  projectId,
  result,
  errorMsg,
  onJumpToStep,
}: {
  projectId: string;
  result: CalculationResult | null;
  errorMsg: string | null;
  onJumpToStep: (step: number) => void;
}) {
  if (errorMsg || !result) {
    return (
      <aside className="rounded-(--radius-card) border border-fail-fg bg-fail-bg p-5 lg:sticky lg:top-24">
        <div className="flex items-center gap-2 text-sm font-bold text-fail-fg">
          <AlertCircle className="h-4 w-4 shrink-0" />
          Calculation blocked
        </div>
        <p className="mt-2 text-xs text-fail-fg">{errorMsg ?? "Invalid configuration."}</p>
      </aside>
    );
  }

  const actionableFlags = result.auditFlags.filter((f) => f.severity !== "INFO");

  return (
    <aside
      aria-label="Live calculation summary"
      className="rounded-(--radius-card) border border-line bg-surface p-5 lg:sticky lg:top-24"
    >
      <div className="mb-3 flex items-center justify-between border-b border-line pb-2.5">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Live Summary
        </span>
        <StatusBadge status={result.overallStatus} />
      </div>

      {/* Period Currents */}
      <dl className="space-y-1.5 border-b border-line pb-3 font-mono text-xs tabular-nums">
        {result.periods.map((p) => (
          <div key={p.id} className="flex items-baseline justify-between gap-2">
            <dt className="truncate text-ink-muted">
              <MathSym tex={`I_{${p.code}}`} /> ({p.durationEffMin} m)
            </dt>
            <dd className="font-semibold text-ink">{p.amps.toFixed(2)} A</dd>
          </div>
        ))}
      </dl>

      {/* Core Sizing KPIs */}
      <dl className="space-y-2 border-b border-line py-3 font-mono text-xs tabular-nums">
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-muted">Controlling Sec</dt>
          <dd className="font-semibold text-brand-bright">S{result.controllingSection}</dd>
        </div>
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-muted"><MathSym tex="F_{\mathrm{max}}" /> (uncorr)</dt>
          <dd className="font-semibold text-ink">
            {result.maxSectionSubtotal.toFixed(2)} {result.unitLabel}
          </dd>
        </div>
        <div className="rounded-[4px] bg-surface-elevated px-2.5 py-2">
          <dt className="text-[10px] uppercase tracking-[0.05em] text-ink-muted">
            Required ({result.standard === "ieee1115" ? "IEEE 1115" : "IEEE 485"})
          </dt>
          <dd className="mt-0.5 text-lg font-bold text-ink">
            {result.curveMode === "rt_amps_per_plate"
              ? `${result.posPlatesRequired?.toFixed(2)} pl`
              : `${result.qRequiredAh.toFixed(2)} Ah`}
          </dd>
        </div>
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-muted">Selected</dt>
          <dd className="text-right font-semibold text-ink">
            {result.curveMode === "rt_amps_per_plate"
              ? `${result.selectedPosPlates} pl (${result.utilizationPct}%)`
              : `${result.selectedAhTotal.toFixed(0)} Ah (${result.utilizationPct}%)`}
          </dd>
        </div>
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-muted">Cells (Series + Sp)</dt>
          <dd className="font-semibold text-ink">
            {result.cellWindow.nSeries} + {result.cellWindow.nSparePerBank} sp
          </dd>
        </div>
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-muted">Order Total</dt>
          <dd className="font-semibold text-ink">{result.cellWindow.nOrderTotal} cells</dd>
        </div>
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-muted">Charger Frame</dt>
          <dd className="font-semibold text-ink">{result.charger.selectedFrameA} A</dd>
        </div>
      </dl>

      {/* Actionable Flags */}
      {actionableFlags.length > 0 && (
        <div className="mt-3 space-y-1.5 border-b border-line pb-3">
          {actionableFlags.slice(0, 4).map((flag) => (
            <button
              key={flag.id}
              type="button"
              onClick={() => onJumpToStep(flag.step)}
              className={`w-full cursor-pointer rounded-[4px] border px-2.5 py-1.5 text-left text-[11px] leading-snug ${
                flag.severity === "FAIL"
                  ? "border-fail-fg bg-fail-bg text-fail-fg"
                  : "border-warn-fg bg-warn-bg text-warn-fg"
              }`}
            >
              <span className="font-mono font-semibold">{flag.code}:</span>{" "}
              {flag.message.length > 88 ? `${flag.message.slice(0, 88)}…` : flag.message}
            </button>
          ))}
        </div>
      )}

      <Link
        href={`/output/${projectId}`}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-(--radius-card) bg-brand px-4 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-hover"
      >
        <span>Open Output Report</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </aside>
  );
}
