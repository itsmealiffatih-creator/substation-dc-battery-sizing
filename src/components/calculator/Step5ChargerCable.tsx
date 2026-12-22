import type { BatteryProject, ChargerBasis, ChargerMode } from "@/lib/engine/types";
import { MathSym } from "@/components/ui/MathSym";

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
      <div className="border-b border-[#E5E7EB] pb-3">
        <h2 className="text-lg font-bold text-[#111827]">
          <span className="sec-num">5</span>Charger Sizing &amp; DC Feeder Cable
        </h2>
        <p className="mt-1 text-xs text-[#6B7280]">
          Cable drop is applied exclusively to end-of-discharge (EOD) bus voltage — never masking
          float/boost over-voltage (Defect D4 guard).
        </p>
      </div>

      {/* Cable Drop */}
      <div className="space-y-4 rounded-[6px] border border-[#E5E7EB] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#111827]">DC Battery-to-Board Feeder Cable Drop</h3>
          <div className="flex gap-1.5">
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
                className={`cursor-pointer rounded-[4px] border px-2.5 py-1 text-xs font-semibold ${
                  cc.cableDropMode === m.id
                    ? "border-[#015EEA] bg-[#E6F0FD] text-[#015EEA]"
                    : "border-[#D1D5DB] bg-white text-[#374151]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {cc.cableDropMode === "percent" ? (
            <label className="block col-span-2 sm:col-span-1">
              <span className="mb-1 block text-xs font-semibold text-[#374151]">Voltage Drop (%)</span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.5}
                value={cc.cableDropPct}
                onChange={(e) => setCc({ cableDropPct: Math.max(0, Math.min(25, Number(e.target.value) || 0)) })}
                className="eng-input eng-input-num"
              />
            </label>
          ) : null}
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#374151]">1-Way Length (m)</span>
            <input
              type="number"
              min={0}
              value={cc.cableLength1WayM}
              onChange={(e) => setCc({ cableLength1WayM: Math.max(0, Number(e.target.value) || 0) })}
              className="eng-input eng-input-num"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#374151]">Area (mm²)</span>
            <input
              type="number"
              min={1.5}
              value={cc.cableAreaMm2}
              onChange={(e) => setCc({ cableAreaMm2: Math.max(1.5, Number(e.target.value) || 70) })}
              className="eng-input eng-input-num"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#374151]">Parallel Runs / Leg</span>
            <input
              type="number"
              min={1}
              value={cc.cableRunsPerLeg}
              onChange={(e) => setCc({ cableRunsPerLeg: Math.max(1, Math.round(Number(e.target.value) || 1)) })}
              className="eng-input eng-input-num"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#374151]">Conductor Temp (°C)</span>
            <input
              type="number"
              min={0}
              max={90}
              value={cc.cableTempC}
              onChange={(e) => setCc({ cableTempC: Number(e.target.value) || 30 })}
              className="eng-input eng-input-num"
            />
          </label>
        </div>
        <p className="text-[11px] text-[#6B7280]">
          Cable geometry (`Length`, `Area`, `Runs`) also feeds the IEEE 946 DC Short-Circuit loop
          resistance R₂ in Step 6.
        </p>
      </div>

      {/* Charger Sizing */}
      <div className="space-y-4 rounded-[6px] border border-[#E5E7EB] p-4">
        <h3 className="text-sm font-bold text-[#111827]">Dual-Mode Battery Charger Sizing</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#374151]">Sizing Method</span>
            <select
              value={cc.chargerMode}
              onChange={(e) => setCc({ chargerMode: e.target.value as ChargerMode })}
              className="eng-input"
            >
              <option value="compare_both">Compare Both (Recommended — Governing Frame)</option>
              <option value="oem_02c5">OEM Ni-Cd Rule (I_batt = 0.2 × C₅)</option>
              <option value="ieee946">IEEE 946 Formula (K_eff × C / t_recharge)</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#374151]">IEEE 946 Recharge Basis</span>
            <select
              value={cc.chargerBasis}
              onChange={(e) => setCc({ chargerBasis: e.target.value as ChargerBasis })}
              className="eng-input"
            >
              <option value="full_capacity">Full Bank Capacity (Utility Conservative)</option>
              <option value="discharged_ah">Duty-Cycle Discharged Ah</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#374151]">Recharge Efficiency <MathSym tex="K_{\mathrm{eff}}" /></span>
            <input
              type="number"
              min={1.0}
              max={2.0}
              step={0.05}
              value={cc.kEff}
              onChange={(e) => setCc({ kEff: Math.max(1.0, Number(e.target.value) || 1.2) })}
              className="eng-input eng-input-num"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#374151]">Recharge Time (h)</span>
            <input
              type="number"
              min={1}
              step={0.5}
              value={cc.rechargeHours}
              onChange={(e) => setCc({ rechargeHours: Math.max(1, Number(e.target.value) || 8) })}
              className="eng-input eng-input-num"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#374151]">Charger Margin (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              value={cc.chargerMarginPct}
              onChange={(e) => setCc({ chargerMarginPct: Math.max(0, Number(e.target.value) || 0) })}
              className="eng-input eng-input-num"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#374151]">Charger Redundancy</span>
            <select
              value={cc.chargerRedundancy}
              onChange={(e) => setCc({ chargerRedundancy: e.target.value as "1x100" | "2x100" | "n_plus_1" })}
              className="eng-input"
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
