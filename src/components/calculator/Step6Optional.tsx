import { UpsSchema, upsDefaults, upsInputs, upsBasis } from "@/lib/engine/ups";
import type { BatteryProject } from "@/lib/engine/types";
import { MathSym } from "@/components/ui/MathSym";

const NUM_CLS =
  "eng-input eng-input-num rounded-[var(--radius-control)] border-border-strong bg-canvas font-secondary tabular-nums focus:border-ink";

export function Step6Optional({
  project,
  onChange,
}: {
  project: BatteryProject;
  onChange: (next: BatteryProject) => void;
}) {
  const om = project.optionalModules;
  const ups = om.ups ?? upsDefaults;
  const setOm = (patch: Partial<BatteryProject["optionalModules"]>) =>
    onChange({ ...project, optionalModules: { ...om, ...patch } });

  return (
    <div className="space-y-5">
      <div className="border-b border-line pb-3.5">
        <p className="mb-1 font-secondary text-[11px] font-bold uppercase tracking-[0.09em] text-ink-muted tabular-nums">
          Step 06 of 06
        </p>
        <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink sm:text-xl">
          Optional Engineering &amp; Safety Modules
        </h2>
        <p className="mt-1 font-secondary text-xs leading-relaxed text-ink-muted sm:text-[13px]">
          Toggling a module off removes it cleanly from Section 01 LaTeX formulas, Output Section 08,
          Excel Tab 08, and PDF dossier.
        </p>
      </div>

      {/* IEEE 1184 AC UPS & Inverter Sizing */}
      <fieldset
        className={`rounded-[var(--radius-card)] border bg-surface p-4 transition-colors sm:p-5 ${
          ups.enabled ? "border-border-strong" : "border-line hover:border-border-strong"
        }`}
      >
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <div>
            <span className="block font-display text-sm font-bold text-ink">
              IEEE 1184 UPS &amp; inverter sizing
            </span>
            <span className="mt-0.5 block font-secondary text-xs text-ink-muted">
              Steady-state inverter kVA, constant-power DC input, end-of-discharge current, and backup energy.
            </span>
          </div>
          <input
            type="checkbox"
            checked={ups.enabled}
            onChange={(e) => setOm({ ups: { ...ups, enabled: e.target.checked } })}
            className="h-4 w-4 shrink-0 accent-brand"
          />
        </label>
        {ups.enabled && (
          <>
            <p className="mt-2 font-secondary text-xs leading-relaxed text-ink-muted">{upsBasis}</p>
            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-3">
              {upsInputs.map(([key, label]) => (
                <label key={key} className="block">
                  <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
                    {label}
                  </span>
                  <input
                    className={NUM_CLS}
                    type="number"
                    step="any"
                    defaultValue={ups[key]}
                    required
                    onBlur={(e) => {
                      const next = UpsSchema.safeParse({ ...ups, [key]: e.target.valueAsNumber });
                      if (next.success) setOm({ ups: next.data });
                      else {
                        e.target.setCustomValidity(next.error.issues[0].message);
                        e.target.reportValidity();
                        e.target.value = String(ups[key]);
                        e.target.setCustomValidity("");
                      }
                    }}
                  />
                </label>
              ))}
            </div>
          </>
        )}
      </fieldset>

      {/* IEEE 946 DC Short-Circuit */}
      <div
        className={`rounded-[var(--radius-card)] border bg-surface p-4 transition-colors sm:p-5 ${
          om.dcShortCircuit.enabled ? "border-border-strong" : "border-line hover:border-border-strong"
        }`}
      >
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <div>
            <span className="block font-display text-sm font-bold text-ink">
              IEEE Std 946 DC Short-Circuit Current
            </span>
            <span className="mt-0.5 block font-secondary text-xs text-ink-muted">
              Matches workbook Attachment (3): <MathSym tex="R_b" />, <MathSym tex="R_2" />,{" "}
              <MathSym tex="L_b" />, <MathSym tex="T_1" />, peak time <MathSym tex="5 \cdot T_1" />,{" "}
              <MathSym tex="I_b" />, <MathSym tex="I_c" />, <MathSym tex="I_{\mathrm{total}}" />.
            </span>
          </div>
          <input
            type="checkbox"
            checked={om.dcShortCircuit.enabled}
            onChange={(e) => setOm({ dcShortCircuit: { ...om.dcShortCircuit, enabled: e.target.checked } })}
            className="h-4 w-4 shrink-0 accent-brand"
          />
        </label>
        {om.dcShortCircuit.enabled && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
                Battery Time Constant T (ms)
              </span>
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
                className={NUM_CLS}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
                Cable Inductance L (µH)
              </span>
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
                className={NUM_CLS}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
                Charger Current Limit (%)
              </span>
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
                className={NUM_CLS}
              />
            </label>
          </div>
        )}
      </div>

      {/* H2 Ventilation */}
      <div
        className={`rounded-[var(--radius-card)] border bg-surface p-4 transition-colors sm:p-5 ${
          om.h2Ventilation.enabled ? "border-border-strong" : "border-line hover:border-border-strong"
        }`}
      >
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <div>
            <span className="block font-display text-sm font-bold text-ink">
              Battery Room <MathSym tex="\mathrm{H}_2" /> Ventilation (IEC 62485-2 &amp; IEEE 1635)
            </span>
            <span className="mt-0.5 block font-secondary text-xs text-ink-muted">
              Float/boost exhaust airflow, natural louver free area, and room ACH using actual bank count in room.
            </span>
          </div>
          <input
            type="checkbox"
            checked={om.h2Ventilation.enabled}
            onChange={(e) => setOm({ h2Ventilation: { ...om.h2Ventilation, enabled: e.target.checked } })}
            className="h-4 w-4 shrink-0 accent-brand"
          />
        </label>
        {om.h2Ventilation.enabled && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
                Battery Room Volume (m³)
              </span>
              <input
                type="number"
                min={0}
                value={om.h2Ventilation.roomVolumeM3}
                onChange={(e) =>
                  setOm({
                    h2Ventilation: { ...om.h2Ventilation, roomVolumeM3: Math.max(0, Number(e.target.value)) },
                  })
                }
                className={NUM_CLS}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
                IEEE 1635 Target <MathSym tex="\mathrm{H}_2" /> Limit (%)
              </span>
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
                className={NUM_CLS}
              />
            </label>
          </div>
        )}
      </div>

      {/* NFPA 70E D.5 DC Arc Flash */}
      <div
        className={`rounded-[var(--radius-card)] border bg-surface p-4 transition-colors sm:p-5 ${
          om.dcArcFlash.enabled ? "border-border-strong" : "border-line hover:border-border-strong"
        }`}
      >
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <div>
            <span className="block font-display text-sm font-bold text-ink">
              DC Arc-Flash Screening (NFPA 70E Annex D.5 — Doan Method)
            </span>
            <span className="mt-0.5 block font-secondary text-xs text-ink-muted">
              Screening estimate only (≤ 1000 V DC). Final PPE labels require verified DC fuse/MCCB TCCs in ETAP/SKM.
            </span>
          </div>
          <input
            type="checkbox"
            checked={om.dcArcFlash.enabled}
            onChange={(e) => setOm({ dcArcFlash: { ...om.dcArcFlash, enabled: e.target.checked } })}
            className="h-4 w-4 shrink-0 accent-brand"
          />
        </label>
        {om.dcArcFlash.enabled && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
                Fault Clearing Time <MathSym tex="t_{\mathrm{clear}}" /> (s)
              </span>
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
                className={NUM_CLS}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
                Working Distance D (cm)
              </span>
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
                className={NUM_CLS}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
