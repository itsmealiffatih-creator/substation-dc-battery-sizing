import type { BatteryProject } from "@/lib/engine/types";
import { MathSym } from "@/components/ui/MathSym";

export function Step6Optional({
  project,
  onChange,
}: {
  project: BatteryProject;
  onChange: (next: BatteryProject) => void;
}) {
  const om = project.optionalModules;
  const setOm = (patch: Partial<BatteryProject["optionalModules"]>) =>
    onChange({ ...project, optionalModules: { ...om, ...patch } });

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-3">
        <h2 className="text-lg font-bold text-ink">
          <span className="sec-num">6</span>Optional Engineering &amp; Safety Modules
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          Toggling a module off removes it cleanly from Section 01 LaTeX formulas, Output Section 08,
          Excel Tab 08, and PDF dossier.
        </p>
      </div>

      {/* IEEE 946 DC Short-Circuit */}
      <div className="rounded-(--radius-card) border border-line p-4">
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <div>
            <span className="block text-sm font-bold text-ink">IEEE Std 946 DC Short-Circuit Current</span>
            <span className="text-xs text-ink-muted">
              Matches workbook Attachment (3): <MathSym tex="R_b" />, <MathSym tex="R_2" />, <MathSym tex="L_b" />, <MathSym tex="T_1" />, peak time <MathSym tex="5 \cdot T_1" />, <MathSym tex="I_b" />, <MathSym tex="I_c" />, <MathSym tex="I_{\mathrm{total}}" />.
            </span>
          </div>
          <input
            type="checkbox"
            checked={om.dcShortCircuit.enabled}
            onChange={(e) => setOm({ dcShortCircuit: { ...om.dcShortCircuit, enabled: e.target.checked } })}
            className="h-4 w-4 accent-brand"
          />
        </label>
        {om.dcShortCircuit.enabled && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Battery Time Constant T (ms)</span>
              <input
                type="number"
                step={0.1}
                min={0}
                value={om.dcShortCircuit.batteryTimeConstantMs}
                onChange={(e) =>
                  setOm({
                    dcShortCircuit: { ...om.dcShortCircuit, batteryTimeConstantMs: Math.max(0, Number(e.target.value)) },
                  })
                }
                className="eng-input eng-input-num"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Cable Inductance L (µH)</span>
              <input
                type="number"
                step={1}
                min={0}
                value={om.dcShortCircuit.cableInductanceUh}
                onChange={(e) =>
                  setOm({
                    dcShortCircuit: { ...om.dcShortCircuit, cableInductanceUh: Math.max(0, Number(e.target.value)) },
                  })
                }
                className="eng-input eng-input-num"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Charger Current Limit (%)</span>
              <input
                type="number"
                step={5}
                min={100}
                max={300}
                value={om.dcShortCircuit.chargerLimitPct}
                onChange={(e) =>
                  setOm({
                    dcShortCircuit: { ...om.dcShortCircuit, chargerLimitPct: Math.max(100, Number(e.target.value)) },
                  })
                }
                className="eng-input eng-input-num"
              />
            </label>
          </div>
        )}
      </div>

      {/* H2 Ventilation */}
      <div className="rounded-(--radius-card) border border-line p-4">
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <div>
            <span className="block text-sm font-bold text-ink">
              Battery Room <MathSym tex="\mathrm{H}_2" /> Ventilation (IEC 62485-2 &amp; IEEE 1635)
            </span>
            <span className="text-xs text-ink-muted">
              Float/boost exhaust airflow, natural louver free area, and room ACH using actual bank count in room.
            </span>
          </div>
          <input
            type="checkbox"
            checked={om.h2Ventilation.enabled}
            onChange={(e) => setOm({ h2Ventilation: { ...om.h2Ventilation, enabled: e.target.checked } })}
            className="h-4 w-4 accent-brand"
          />
        </label>
        {om.h2Ventilation.enabled && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Battery Room Volume (m³)</span>
              <input
                type="number"
                min={0}
                value={om.h2Ventilation.roomVolumeM3}
                onChange={(e) =>
                  setOm({
                    h2Ventilation: { ...om.h2Ventilation, roomVolumeM3: Math.max(0, Number(e.target.value)) },
                  })
                }
                className="eng-input eng-input-num"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">IEEE 1635 Target <MathSym tex="\mathrm{H}_2" /> Limit (%)</span>
              <input
                type="number"
                step={0.1}
                min={0.1}
                max={2.0}
                value={om.h2Ventilation.h2LimitPct}
                onChange={(e) =>
                  setOm({
                    h2Ventilation: { ...om.h2Ventilation, h2LimitPct: Math.max(0.1, Number(e.target.value)) },
                  })
                }
                className="eng-input eng-input-num"
              />
            </label>
          </div>
        )}
      </div>

      {/* NFPA 70E D.5 DC Arc Flash */}
      <div className="rounded-(--radius-card) border border-line p-4">
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <div>
            <span className="block text-sm font-bold text-ink">
              DC Arc-Flash Screening (NFPA 70E Annex D.5 — Doan Method)
            </span>
            <span className="text-xs text-ink-muted">
              Screening estimate only (≤ 1000 V DC). Final PPE labels require verified DC fuse/MCCB TCCs in ETAP/SKM.
            </span>
          </div>
          <input
            type="checkbox"
            checked={om.dcArcFlash.enabled}
            onChange={(e) => setOm({ dcArcFlash: { ...om.dcArcFlash, enabled: e.target.checked } })}
            className="h-4 w-4 accent-brand"
          />
        </label>
        {om.dcArcFlash.enabled && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Fault Clearing Time <MathSym tex="t_{\mathrm{clear}}" /> (s)</span>
              <input
                type="number"
                step={0.01}
                min={0.01}
                value={om.dcArcFlash.clearingTimeS}
                onChange={(e) =>
                  setOm({
                    dcArcFlash: { ...om.dcArcFlash, clearingTimeS: Math.max(0.01, Number(e.target.value)) },
                  })
                }
                className="eng-input eng-input-num"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Working Distance D (cm)</span>
              <input
                type="number"
                step={0.5}
                min={10}
                value={om.dcArcFlash.workingDistanceCm}
                onChange={(e) =>
                  setOm({
                    dcArcFlash: { ...om.dcArcFlash, workingDistanceCm: Math.max(10, Number(e.target.value)) },
                  })
                }
                className="eng-input eng-input-num"
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
