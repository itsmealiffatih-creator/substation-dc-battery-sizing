import type { BatteryProject, ChargerBasis, ChargerMode } from "@/lib/engine/types";
import { MathSym } from "@/components/ui/MathSym";

const FIELD_CLS =
  "eng-input rounded-[var(--radius-control)] border-border-strong bg-surface font-secondary text-ink focus:border-accent-bright";
const NUM_CLS =
  "eng-input eng-input-num rounded-[var(--radius-control)] border-border-strong bg-surface font-mono tabular-nums focus:border-accent-bright";

export function Step5ChargerCable({
  project,
  onChange,
}: {
  project: BatteryProject;
  onChange: (next: BatteryProject) => void;
}) {
  const cc = project.chargerAndCable;
  const setCc = (patch: Partial<BatteryProject["chargerAndCable"]>) =>
    onChange({ ...project, chargerAndCable: { ...cc, ...patch } });

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-3.5">
        <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-[0.09em] text-accent-bright">
          Step 05 of 06
        </p>
        <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink sm:text-xl">
          Charger Sizing &amp; DC Feeder Cable
        </h2>
        <p className="mt-1 font-secondary text-xs leading-relaxed text-ink-muted sm:text-[13px]">
          Cable drop is applied exclusively to end-of-discharge (EOD) bus voltage — never masking
          float/boost over-voltage (Defect D4 guard).
        </p>
      </div>

      {/* Cable Drop */}
      <div className="space-y-4 rounded-[var(--radius-card)] border border-line bg-surface-elevated/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-ink">
            DC Battery-to-Board Feeder Cable Drop
          </h3>
          <div className="inline-flex rounded-[var(--radius-control)] border border-line bg-surface p-0.5">
            {(
              [
                { id: "percent", label: "Direct %" },
                { id: "geometry", label: "Cable Geometry" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setCc({ cableDropMode: m.id })}
                className={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-3 py-1 font-display text-xs font-semibold transition-colors btn-press ${
                  cc.cableDropMode === m.id
                    ? "bg-brand text-on-brand"
                    : "text-ink-muted hover:bg-surface-elevated hover:text-ink"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {cc.cableDropMode === "percent" ? (
            <label className="col-span-2 block sm:col-span-1">
              <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
                Voltage Drop (%)
              </span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.5}
                value={cc.cableDropPct}
                onChange={(e) => setCc({ cableDropPct: Math.max(0, Math.min(25, Number(e.target.value) || 0)) })}
                className={NUM_CLS}
              />
            </label>
          ) : null}
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              1-Way Length (m)
            </span>
            <input
              type="number"
              min={0}
              value={cc.cableLength1WayM}
              onChange={(e) => setCc({ cableLength1WayM: Math.max(0, Number(e.target.value) || 0) })}
              className={NUM_CLS}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              Area (mm²)
            </span>
            <input
              type="number"
              min={1.5}
              value={cc.cableAreaMm2}
              onChange={(e) => setCc({ cableAreaMm2: Math.max(1.5, Number(e.target.value) || 70) })}
              className={NUM_CLS}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              Parallel Runs / Leg
            </span>
            <input
              type="number"
              min={1}
              value={cc.cableRunsPerLeg}
              onChange={(e) => setCc({ cableRunsPerLeg: Math.max(1, Math.round(Number(e.target.value) || 1)) })}
              className={NUM_CLS}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              Conductor Temp (°C)
            </span>
            <input
              type="number"
              min={0}
              max={90}
              value={cc.cableTempC}
              onChange={(e) => setCc({ cableTempC: Number(e.target.value) || 30 })}
              className={NUM_CLS}
            />
          </label>
        </div>
        <p className="font-secondary text-[11.5px] text-ink-muted">
          Cable geometry (<code className="font-mono text-ink">Length</code>,{" "}
          <code className="font-mono text-ink">Area</code>,{" "}
          <code className="font-mono text-ink">Runs</code>) also feeds the IEEE 946 DC Short-Circuit
          loop resistance <MathSym tex="R_2" /> in Step 6.
        </p>
      </div>

      {/* Charger Sizing */}
      <div className="space-y-4 rounded-[var(--radius-card)] border border-line bg-surface-elevated/60 p-4 sm:p-5">
        <h3 className="font-display text-sm font-bold text-ink">
          Dual-Mode Battery Charger Sizing
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              Sizing Method
            </span>
            <select
              value={cc.chargerMode}
              onChange={(e) => setCc({ chargerMode: e.target.value as ChargerMode })}
              className={FIELD_CLS}
            >
              <option value="compare_both">Compare Both (Recommended — Governing Frame)</option>
              <option value="oem_02c5">OEM Ni-Cd Rule (I_batt = 0.2 × C₅)</option>
              <option value="ieee946">IEEE 946 Formula (K_eff × C / t_recharge)</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              IEEE 946 Recharge Basis
            </span>
            <select
              value={cc.chargerBasis}
              onChange={(e) => setCc({ chargerBasis: e.target.value as ChargerBasis })}
              className={FIELD_CLS}
            >
              <option value="full_capacity">Full Bank Capacity (Utility Conservative)</option>
              <option value="discharged_ah">Duty-Cycle Discharged Ah</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              Recharge Efficiency <MathSym tex="K_{\mathrm{eff}}" />
            </span>
            <input
              type="number"
              min={1.0}
              max={2.0}
              step={0.05}
              value={cc.kEff}
              onChange={(e) => setCc({ kEff: Math.max(1.0, Number(e.target.value) || 1.2) })}
              className={NUM_CLS}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              Recharge Time (h)
            </span>
            <input
              type="number"
              min={1}
              step={0.5}
              value={cc.rechargeHours}
              onChange={(e) => setCc({ rechargeHours: Math.max(1, Number(e.target.value) || 8) })}
              className={NUM_CLS}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              Charger Margin (%)
            </span>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              value={cc.chargerMarginPct}
              onChange={(e) => setCc({ chargerMarginPct: Math.max(0, Number(e.target.value) || 0) })}
              className={NUM_CLS}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              Charger Redundancy
            </span>
            <select
              value={cc.chargerRedundancy}
              onChange={(e) => setCc({ chargerRedundancy: e.target.value as "1x100" | "2x100" | "n_plus_1" })}
              className={FIELD_CLS}
            >
              <option value="2x100">2 × 100% Redundant Chargers</option>
              <option value="n_plus_1">N + 1 Modular Rectifiers</option>
              <option value="1x100">1 × 100% Single Charger</option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
