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
      <aside className="rounded-[var(--radius-card)] border border-fail-fg/50 bg-fail-bg p-5 lg:sticky lg:top-24">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-fail-fg">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Calculation blocked</span>
        </div>
        <p className="mt-2 font-secondary text-xs leading-relaxed text-fail-fg">
          {errorMsg ?? "Invalid configuration."}
        </p>
      </aside>
    );
  }

  const actionableFlags = result.auditFlags.filter((f) => f.severity !== "INFO");

  return (
    <aside
      aria-label="Live calculation summary"
      className="rounded-[var(--radius-card)] border border-line bg-surface p-5 lg:sticky lg:top-24"
    >
      <div className="mb-3.5 flex items-center justify-between border-b border-line pb-3">
        <span className="font-display text-[11px] font-bold uppercase tracking-[0.09em] text-accent-bright">
          Live Summary
        </span>
        <StatusBadge status={result.overallStatus} />
      </div>

      {/* Period Currents */}
      <dl className="space-y-1.5 border-b border-line pb-3.5 font-mono text-xs tabular-nums">
        {result.periods.map((p) => (
          <div key={p.id} className="flex items-baseline justify-between gap-2">
            <dt className="truncate font-secondary text-ink-muted">
              <MathSym tex={`I_{${p.code}}`} /> ({p.durationEffMin} m)
            </dt>
            <dd className="font-mono font-semibold text-ink">{p.amps.toFixed(2)} A</dd>
          </div>
        ))}
      </dl>

      {/* Core Sizing KPIs */}
      <dl className="space-y-2 border-b border-line py-3.5 text-xs">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="font-secondary text-ink-muted">Controlling Sec</dt>
          <dd className="font-mono font-bold text-accent-bright tabular-nums">
            S{result.controllingSection}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="font-secondary text-ink-muted">
            <MathSym tex="F_{\mathrm{max}}" /> (uncorr)
          </dt>
          <dd className="font-mono font-semibold text-ink tabular-nums">
            {result.maxSectionSubtotal.toFixed(2)} {result.unitLabel}
          </dd>
        </div>
        <div className="rounded-[var(--radius-control)] border border-line bg-surface-elevated px-3 py-2.5">
          <dt className="font-display text-[10.5px] font-bold uppercase tracking-[0.08em] text-ink-muted">
            Required ({result.standard === "ieee1115" ? "IEEE 1115" : "IEEE 485"})
          </dt>
          <dd className="mt-1 font-mono text-xl font-bold leading-none tracking-[-0.02em] text-accent-bright tabular-nums">
            {result.curveMode === "rt_amps_per_plate"
              ? `${result.posPlatesRequired?.toFixed(2)} pl`
              : `${result.qRequiredAh.toFixed(2)} Ah`}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2 pt-0.5">
          <dt className="font-secondary text-ink-muted">Selected</dt>
          <dd className="text-right font-mono font-semibold text-ink tabular-nums">
            {result.curveMode === "rt_amps_per_plate"
              ? `${result.selectedPosPlates} pl (${result.utilizationPct}%)`
              : `${result.selectedAhTotal.toFixed(0)} Ah (${result.utilizationPct}%)`}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="font-secondary text-ink-muted">Cells (Series + Sp)</dt>
          <dd className="font-mono font-semibold text-ink tabular-nums">
            {result.cellWindow.nSeries} + {result.cellWindow.nSparePerBank} sp
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="font-secondary text-ink-muted">Order Total</dt>
          <dd className="font-mono font-semibold text-ink tabular-nums">
            {result.cellWindow.nOrderTotal} cells
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="font-secondary text-ink-muted">Charger Frame</dt>
          <dd className="font-mono font-semibold text-ink tabular-nums">
            {result.charger.selectedFrameA} A
          </dd>
        </div>
      </dl>

      {/* Actionable Flags */}
      {actionableFlags.length > 0 && (
        <div className="mt-3.5 space-y-1.5 border-b border-line pb-3.5">
          {actionableFlags.slice(0, 4).map((flag) => (
            <button
              key={flag.id}
              type="button"
              onClick={() => onJumpToStep(flag.step)}
              className={`w-full cursor-pointer rounded-[var(--radius-control)] border px-2.5 py-2 text-left font-secondary text-[11px] leading-snug transition-colors btn-press ${
                flag.severity === "FAIL"
                  ? "border-fail-fg/45 bg-fail-bg text-fail-fg hover:border-fail-fg"
                  : "border-warn-fg/45 bg-warn-bg text-warn-fg hover:border-warn-fg"
              }`}
            >
              <span className="font-mono font-bold">{flag.code}:</span>{" "}
              {flag.message.length > 88 ? `${flag.message.slice(0, 88)}…` : flag.message}
            </button>
          ))}
        </div>
      )}

      <Link
        href={`/output/${projectId}`}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-[var(--radius-pill)] bg-brand px-4 py-2.5 font-display text-sm font-semibold text-on-brand shadow-[0_6px_20px_-6px_rgba(1,94,234,0.65)] transition-colors hover:bg-brand-hover btn-press"
      >
        <span>Open Output Report</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </aside>
  );
}
