import { CHEM_DB } from "@/lib/engine/tables";
import { computeIeee485TempFactor } from "@/lib/engine/calculate";
import type { BatteryProject, ChemistryId, InterpolationMode, StandardId, SystemArrangement } from "@/lib/engine/types";
import { MathSym } from "@/components/ui/MathSym";

export function Step2Criteria({
  project,
  onChange,
}: {
  project: BatteryProject;
  onChange: (next: BatteryProject) => void;
}) {
  const c = project.criteria;
  const setCrit = (patch: Partial<BatteryProject["criteria"]>) =>
    onChange({ ...project, criteria: { ...c, ...patch } });

  const handleStandardSwitch = (std: StandardId) => {
    const defaultChem: ChemistryId = std === "ieee1115" ? "nicd_med" : "lead_acid_vla";
    const info = CHEM_DB[defaultChem];
    onChange({
      ...project,
      criteria: {
        ...c,
        standard: std,
        chemistry: defaultChem,
        refTempC: info.refTempC,
      },
      chargerAndCable: {
        ...project.chargerAndCable,
        kEff: info.kEffCharger,
      },
      batteryData: {
        ...project.batteryData,
        eodvVpc: info.vEodDefault,
        floatVpc: info.vFloat,
        boostVpc: info.vBoost,
        ocvVpc: info.vOc,
      },
    });
  };

  const chemsForStd = (Object.entries(CHEM_DB) as Array<[ChemistryId, (typeof CHEM_DB)[ChemistryId]]>).filter(
    ([, info]) => info.standardId === c.standard
  );

  const tfPreview = c.standard === "ieee485" ? computeIeee485TempFactor(c.minTempC) : null;

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-3">
        <h2 className="text-lg font-bold text-ink">
          <span className="sec-num">2</span>Technical &amp; Design Criteria
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          Select governing IEEE sizing standard, nominal DC voltage, arrangement, and correction factors.
        </p>
      </div>

      {/* Standard Switch */}
      <div>
        <span className="mb-2 block text-xs font-semibold text-ink-muted">Governing Sizing Standard</span>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              {
                id: "ieee1115",
                title: "IEEE Std 1115-2014",
                sub: (
                  <>
                    Nickel-Cadmium (Ni-Cd L / M / H) — per-period <MathSym tex="T_t" />
                  </>
                ),
              },
              {
                id: "ieee485",
                title: "IEEE Std 485-2020",
                sub: (
                  <>
                    Lead-Acid (VLA / VRLA) — Table 1 <MathSym tex="T_f \ge 1.00" />
                  </>
                ),
              },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleStandardSwitch(opt.id)}
              className={`cursor-pointer rounded-(--radius-card) border p-3.5 text-left ${
                c.standard === opt.id
                  ? "border-brand bg-brand-light"
                  : "border-line-strong bg-surface hover:bg-surface-elevated"
              }`}
            >
              <div className="font-mono text-sm font-bold text-ink">{opt.title}</div>
              <div className="mt-1 text-xs text-ink-muted">{opt.sub}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-ink-muted">Battery Chemistry &amp; Plate Class</span>
          <select
            value={c.chemistry}
            onChange={(e) => {
              const chemId = e.target.value as ChemistryId;
              const info = CHEM_DB[chemId];
              setCrit({ chemistry: chemId, refTempC: info.refTempC });
            }}
            className="eng-input"
          >
            {chemsForStd.map(([id, info]) => (
              <option key={id} value={id}>{info.label}</option>
            ))}
          </select>
        </label>

        <div>
          <span className="mb-1 block text-xs font-semibold text-ink-muted">Nominal DC Bus Voltage (<MathSym tex="V_n" />)</span>
          <div className="flex gap-1.5">
            {[48, 110, 125, 220].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCrit({ nominalVoltageV: v })}
                className={`cursor-pointer rounded-(--radius-card) border px-2.5 py-2 font-mono text-xs font-semibold ${
                  c.nominalVoltageV === v
                    ? "border-brand bg-brand-light text-brand-bright"
                    : "border-line-strong bg-surface text-ink-muted"
                }`}
              >
                {v}V
              </button>
            ))}
            <input
              type="number"
              min={12}
              value={c.nominalVoltageV}
              onChange={(e) => setCrit({ nominalVoltageV: Number(e.target.value) || 110 })}
              aria-label="Custom nominal DC voltage"
              className="eng-input eng-input-num w-24"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">Min Bus Limit (%)</span>
            <input
              type="number"
              min={50}
              max={99}
              step={1}
              value={c.vMinPct}
              onChange={(e) => setCrit({ vMinPct: Number(e.target.value) })}
              className="eng-input eng-input-num"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">Max Bus Limit (%)</span>
            <input
              type="number"
              min={101}
              max={150}
              step={1}
              value={c.vMaxPct}
              onChange={(e) => setCrit({ vMaxPct: Number(e.target.value) })}
              className="eng-input eng-input-num"
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-muted">System Arrangement (Spares &amp; <MathSym tex="\mathrm{H}_2" /> Room)</span>
          <select
            value={c.arrangement}
            onChange={(e) => setCrit({ arrangement: e.target.value as SystemArrangement })}
            className="eng-input"
          >
            <option value="1x100">1 × 100% (Single Bank)</option>
            <option value="2x100_same_room">2 × 100% Dual Bank — Same Battery Room</option>
            <option value="2x100_separate_rooms">2 × 100% Dual Bank — Separate Battery Rooms</option>
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">Parallel Strings (<MathSym tex="N_{\mathrm{str}}" />)</span>
            <input
              type="number"
              min={1}
              max={12}
              value={c.parallelStrings}
              onChange={(e) => setCrit({ parallelStrings: Math.max(1, Math.round(Number(e.target.value) || 1)) })}
              className="eng-input eng-input-num"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">Autonomy (h)</span>
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={c.autonomyHours}
              onChange={(e) => setCrit({ autonomyHours: Number(e.target.value) || 8 })}
              className="eng-input eng-input-num"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">Design Margin (<MathSym tex="K_d" />)</span>
            <input
              type="number"
              min={1.0}
              max={2.0}
              step={0.01}
              value={c.designMargin}
              onChange={(e) => setCrit({ designMargin: Math.max(1.0, Number(e.target.value) || 1.0) })}
              className="eng-input eng-input-num"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">Aging Factor (<MathSym tex="K_a" />)</span>
            <input
              type="number"
              min={1.0}
              max={2.0}
              step={0.01}
              value={c.agingFactor}
              onChange={(e) => setCrit({ agingFactor: Math.max(1.0, Number(e.target.value) || 1.0) })}
              className="eng-input eng-input-num"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">Min Electrolyte Temp (°C)</span>
            <input
              type="number"
              step={0.5}
              value={c.minTempC}
              onChange={(e) => setCrit({ minTempC: Number(e.target.value) })}
              className="eng-input eng-input-num"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">OEM Ref Temp (°C)</span>
            <select
              value={c.refTempC}
              onChange={(e) => setCrit({ refTempC: Number(e.target.value) })}
              className="eng-input font-mono"
            >
              <option value={20}>20 °C (IEC 60623)</option>
              <option value={25}>25 °C (IEEE / 77 °F)</option>
            </select>
          </label>
        </div>

        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-ink-muted"><MathSym tex="K_t" /> / Curve Interpolation Mode</span>
          <select
            value={c.interpolationMode}
            onChange={(e) => setCrit({ interpolationMode: e.target.value as InterpolationMode })}
            className="eng-input"
          >
            <option value="linear_ieee1115">IEEE 1115 Annex A Linear Interpolation (Matches Reference Excel)</option>
            <option value="loglog">Log-Log Interpolation (Peukert / IEEE 485 Alternative)</option>
          </select>
        </label>
      </div>

      {/* Defect D2 live guard readout */}
      {tfPreview && (
        <div
          className={`rounded-(--radius-card) border px-4 py-3 text-xs ${
            tfPreview.warning
              ? "border-warn-fg bg-warn-bg text-warn-fg"
              : "border-line bg-surface-elevated text-ink-muted"
          }`}
        >
          <span className="font-mono font-semibold">IEEE 485 Table 1 <MathSym tex={`T_f = ${tfPreview.tf.toFixed(3)}`} /></span>
          {tfPreview.warning ? ` — ${tfPreview.warning}` : " — Valid conservative baseline (>= 1.000)."}
        </div>
      )}
    </div>
  );
}
