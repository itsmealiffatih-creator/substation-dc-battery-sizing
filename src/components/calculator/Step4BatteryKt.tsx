"use client";

import { useMemo, useState } from "react";
import { getOemSeriesByManufacturer, OEM_SERIES_CATALOG } from "@/lib/engine/oemCatalog";
import { OEM_BATTERY_PRESETS } from "@/lib/engine/presets";
import { validateMonotonicDischargeCurve } from "@/lib/engine/schema";
import { CHEM_DB } from "@/lib/engine/tables";
import type { BatteryProject, CurveMode, OemCellModel } from "@/lib/engine/types";
import { TemplateBadge } from "@/components/ui/StatusBadge";
import { MathSym } from "@/components/ui/MathSym";

const FIELD_CLS =
  "eng-input rounded-[var(--radius-control)] border-border-strong bg-canvas font-secondary text-ink focus:border-accent-bright";
const NUM_CLS =
  "eng-input eng-input-num rounded-[var(--radius-control)] border-border-strong bg-canvas font-mono tabular-nums focus:border-accent-bright";

export function Step4BatteryKt({
  project,
  onChange,
}: {
  project: BatteryProject;
  onChange: (next: BatteryProject) => void;
}) {
  const bd = project.batteryData;
  const setBd = (patch: Partial<BatteryProject["batteryData"]>) =>
    onChange({ ...project, batteryData: { ...bd, ...patch } });

  const [mfg, setMfg] = useState<"SAFT" | "FIAMM">(
    project.criteria.standard === "ieee1115" ? "SAFT" : "FIAMM"
  );
  const seriesForMfg = useMemo(() => getOemSeriesByManufacturer(mfg), [mfg]);
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>(
    seriesForMfg[0]?.id ?? OEM_SERIES_CATALOG[0].id
  );

  const activeSeries = useMemo(
    () => seriesForMfg.find((s) => s.id === selectedSeriesId) ?? seriesForMfg[0],
    [seriesForMfg, selectedSeriesId]
  );

  const eodvOptions = useMemo(
    () => (activeSeries ? Object.keys(activeSeries.eodvTables).sort((a, b) => Number(b) - Number(a)) : []),
    [activeSeries]
  );
  const [selectedEodv, setSelectedEodv] = useState<string>(eodvOptions[0] ?? "1.14");
  const effectiveEodv = eodvOptions.includes(selectedEodv) ? selectedEodv : (eodvOptions[0] ?? "");
  const previewModels = activeSeries && effectiveEodv ? (activeSeries.eodvTables[effectiveEodv] ?? []) : [];

  const [modelSearch, setModelSearch] = useState("");
  const [pasteErr, setPasteErr] = useState<string | null>(null);
  const [pasteText, setPasteText] = useState("");

  const handleMfgSwitch = (nextMfg: "SAFT" | "FIAMM") => {
    setMfg(nextMfg);
    const list = getOemSeriesByManufacturer(nextMfg);
    if (list[0]) {
      setSelectedSeriesId(list[0].id);
      const eodvs = Object.keys(list[0].eodvTables).sort((a, b) => Number(b) - Number(a));
      if (eodvs[0]) setSelectedEodv(eodvs[0]);
    }
  };

  const handleLoadOfficialSeries = (singleModelName?: string) => {
    if (!activeSeries || !effectiveEodv) return;
    const rawModels = activeSeries.eodvTables[effectiveEodv] ?? [];
    if (rawModels.length === 0) return;

    const chosenModels = singleModelName
      ? rawModels.filter((m) => m.model === singleModelName)
      : rawModels;
    const chemInfo = CHEM_DB[activeSeries.chemistry];

    onChange({
      ...project,
      criteria: {
        ...project.criteria,
        standard: activeSeries.standard,
        chemistry: activeSeries.chemistry,
        refTempC: activeSeries.refTempC,
        interpolationMode: activeSeries.standard === "ieee1115" ? "linear_ieee1115" : "loglog",
      },
      chargerAndCable: {
        ...project.chargerAndCable,
        kEff: chemInfo.kEffCharger,
        chargerMode: activeSeries.standard === "ieee1115" ? project.chargerAndCable.chargerMode : "ieee946",
      },
      batteryData: {
        ...bd,
        curveMode: "cell_amps",
        sourceLabel: `${activeSeries.series} @ ${effectiveEodv} Vpc — ${activeSeries.sourceDoc}`,
        isTemplateData: false,
        eodvVpc: Number(effectiveEodv),
        floatVpc: activeSeries.floatVpc,
        boostVpc: activeSeries.boostVpc,
        ocvVpc: activeSeries.ocvVpc,
        models: chosenModels.map((m) => ({ ...m, pointsMinToAmps: { ...m.pointsMinToAmps } })),
        selectedModelName: singleModelName ? chosenModels[0]?.model : undefined,
        factorPoints: undefined,
      },
    });
  };

  const applyLegacyPreset = (presetId: string) => {
    const p = OEM_BATTERY_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setBd({
      curveMode: p.curveMode,
      sourceLabel: p.sourceLabel,
      isTemplateData: true,
      eodvVpc: p.eodvVpc,
      floatVpc: p.floatVpc,
      boostVpc: p.boostVpc,
      ocvVpc: p.ocvVpc,
      models: p.models?.map((m) => ({ ...m, pointsMinToAmps: { ...m.pointsMinToAmps } })),
      selectedModelName: p.models?.[0]?.model,
      factorPoints: p.factorPoints ? { ...p.factorPoints } : undefined,
      ahPerPosPlate: p.ahPerPosPlate,
    });
  };

  const curveErrors = (() => {
    if (bd.curveMode === "cell_amps") {
      const m = bd.models?.[0];
      return m ? validateMonotonicDischargeCurve(m.pointsMinToAmps, "cell_amps") : ["No OEM cell models defined."];
    }
    return bd.factorPoints ? validateMonotonicDischargeCurve(bd.factorPoints, bd.curveMode) : ["No factor points defined."];
  })();

  const handleParsePaste = () => {
    setPasteErr(null);
    const pts: Record<string, number> = {};
    for (const line of pasteText.split(/\r?\n/)) {
      const parts = line.trim().split(/[\t,;\s]+/);
      if (parts.length < 2) continue;
      const t = Number(parts[0]);
      const v = Number(parts[1]);
      if (!Number.isFinite(t) || !Number.isFinite(v) || t <= 0 || v <= 0) continue;
      pts[String(t)] = v;
    }
    const errs = validateMonotonicDischargeCurve(pts, bd.curveMode);
    if (errs.length > 0) {
      setPasteErr(errs[0]);
      return;
    }
    if (bd.curveMode === "cell_amps" && bd.models && bd.models[0]) {
      const first = bd.models[0];
      setBd({
        isTemplateData: false,
        sourceLabel: "Custom OEM Datasheet Entry",
        models: [{ ...first, pointsMinToAmps: pts }, ...bd.models.slice(1)],
      });
    } else {
      setBd({
        isTemplateData: false,
        sourceLabel: "Custom OEM Curve Entry",
        factorPoints: pts,
      });
    }
    setPasteText("");
  };

  const filteredLoadedModels = useMemo(() => {
    if (!bd.models) return [];
    const q = modelSearch.trim().toLowerCase();
    if (!q) return bd.models;
    return bd.models.filter((m) => m.model.toLowerCase().includes(q) || String(m.ratedAh).includes(q));
  }, [bd.models, modelSearch]);

  const saftCount = useMemo(
    () => getOemSeriesByManufacturer("SAFT").reduce((acc, s) => acc + Object.values(s.eodvTables).reduce((a, b) => a + b.length, 0), 0),
    []
  );
  const fiammCount = useMemo(
    () => getOemSeriesByManufacturer("FIAMM").reduce((acc, s) => acc + Object.values(s.eodvTables).reduce((a, b) => a + b.length, 0), 0),
    []
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3.5">
        <div>
          <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-[0.09em] text-accent-bright">
            Step 04 of 06
          </p>
          <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink sm:text-xl">
            OEM Battery Data &amp; <MathSym tex="K_t" /> Setup (SAFT Ni-Cd &amp; FIAMM Lead-Acid)
          </h2>
          <p className="mt-1 font-secondary text-xs leading-relaxed text-ink-muted sm:text-[13px]">
            Select directly from verified official SAFT ({saftCount} curves) &amp; FIAMM ({fiammCount}{" "}
            curves) OEM PDF datasheets, or enter custom <MathSym tex="K_t" /> /{" "}
            <MathSym tex="R_T" /> tables. Installed series cells are strictly separated from loose
            warehouse spares.
          </p>
        </div>
        {bd.isTemplateData ? (
          <TemplateBadge />
        ) : (
          <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-pass-fg/40 bg-pass-bg px-2.5 py-0.5 font-display text-[11px] font-bold uppercase tracking-[0.04em] text-pass-fg">
            VERIFIED OEM DATASHEET
          </span>
        )}
      </div>

      {/* Verified Official SAFT & FIAMM OEM Datasheet Browser */}
      <div className="rounded-[var(--radius-card)] border border-brand/30 bg-surface-elevated p-4 sm:p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-ink">
            Official OEM Datasheet Library (Zero-Error Extracted)
          </span>
          <div className="inline-flex rounded-[var(--radius-control)] border border-line bg-surface p-0.5">
            {(["SAFT", "FIAMM"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleMfgSwitch(m)}
                className={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 font-display text-xs font-semibold transition-colors btn-press ${
                  mfg === m
                    ? "bg-brand text-on-brand"
                    : "text-ink-muted hover:bg-surface-elevated hover:text-ink"
                }`}
              >
                {m === "SAFT" ? "SAFT Ni-Cd (IEEE 1115)" : "FIAMM Lead-Acid (IEEE 485)"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              Battery Series &amp; Plate Class ({seriesForMfg.length} official ranges)
            </span>
            <select
              value={activeSeries?.id ?? ""}
              onChange={(e) => {
                setSelectedSeriesId(e.target.value);
                const s = seriesForMfg.find((x) => x.id === e.target.value);
                if (s) {
                  const eodvs = Object.keys(s.eodvTables).sort((a, b) => Number(b) - Number(a));
                  if (eodvs[0]) setSelectedEodv(eodvs[0]);
                }
              }}
              className="eng-input rounded-[var(--radius-control)] border-border-strong bg-surface font-secondary text-xs text-ink focus:border-accent-bright"
            >
              {seriesForMfg.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.series} ({Object.keys(s.eodvTables).length} EODV tables)
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              End-of-Discharge Voltage
            </span>
            <select
              value={effectiveEodv}
              onChange={(e) => setSelectedEodv(e.target.value)}
              className="eng-input rounded-[var(--radius-control)] border-border-strong bg-surface font-mono text-xs text-ink tabular-nums focus:border-accent-bright"
            >
              {eodvOptions.map((ev) => (
                <option key={ev} value={ev}>
                  {ev} V/cell ({activeSeries?.eodvTables[ev]?.length ?? 0} models)
                </option>
              ))}
            </select>
          </label>
        </div>

        {activeSeries && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
            <div className="font-secondary text-xs text-ink-muted">
              <div>
                <strong className="text-ink">{activeSeries.plateClass}</strong> · Ref {activeSeries.refTempC} °C · Float{" "}
                <span className="font-mono tabular-nums text-ink">{activeSeries.floatVpc} Vpc</span> · Boost{" "}
                <span className="font-mono tabular-nums text-ink">{activeSeries.boostVpc} Vpc</span> · {activeSeries.ratedBasis}
              </div>
              <div className="mt-0.5 text-[11px] text-ink-muted">Source: {activeSeries.sourceDoc}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleLoadOfficialSeries()}
                className="cursor-pointer rounded-[var(--radius-pill)] bg-brand px-4 py-2 font-display text-xs font-semibold text-on-brand shadow-[0_6px_20px_-6px_rgba(1,94,234,0.65)] transition-colors hover:bg-brand-hover btn-press"
              >
                Load Full Series ({previewModels.length} Models · Auto-Size)
              </button>
              <button
                type="button"
                onClick={() => applyLegacyPreset("saft-sbm300-114")}
                className="cursor-pointer rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 font-display text-xs font-semibold text-ink transition-colors hover:border-border-strong btn-press"
              >
                150 kV GIS Sample SBM300
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
            Curve Entry Mode
          </span>
          <select
            value={bd.curveMode}
            onChange={(e) => {
              const mode = e.target.value as CurveMode;
              if (mode === "cell_amps" && (!bd.models || bd.models.length === 0)) {
                handleLoadOfficialSeries();
              } else if (mode === "kt_factor" && !bd.factorPoints) {
                applyLegacyPreset("opzs-tubular-kt-180");
              } else if (mode === "rt_amps_per_plate" && !bd.factorPoints) {
                setBd({
                  curveMode: mode,
                  ahPerPosPlate: 100,
                  factorPoints: { "1": 90, "15": 65, "60": 45, "180": 24, "300": 16, "480": 11 },
                });
              } else {
                setBd({ curveMode: mode });
              }
            }}
            className={FIELD_CLS}
          >
            <option value="cell_amps">OEM Discharge Current Table — A vs. t (SAFT / FIAMM Default)</option>
            <option value="kt_factor">Capacity Rating Factor — Kₜ vs. t (Ah / A)</option>
            <option value="rt_amps_per_plate">Positive-Plate Method — Rₜ vs. t (IEEE 485)</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
            Datasheet Source Reference
          </span>
          <input
            type="text"
            value={bd.sourceLabel}
            onChange={(e) => setBd({ sourceLabel: e.target.value })}
            className={FIELD_CLS}
          />
        </label>

        <div className="grid grid-cols-2 gap-2 sm:col-span-2 sm:grid-cols-4">
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              <MathSym tex="V_{\mathrm{EOD}}" /> (V/cell)
            </span>
            <input
              type="number"
              step={0.01}
              value={bd.eodvVpc}
              onChange={(e) => setBd({ eodvVpc: Number(e.target.value) || 1.14 })}
              className={NUM_CLS}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              <MathSym tex="V_{\mathrm{float}}" /> (V/cell)
            </span>
            <input
              type="number"
              step={0.01}
              value={bd.floatVpc}
              onChange={(e) => setBd({ floatVpc: Number(e.target.value) || 1.4 })}
              className={NUM_CLS}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              <MathSym tex="V_{\mathrm{boost}}" /> (V/cell)
            </span>
            <input
              type="number"
              step={0.01}
              value={bd.boostVpc}
              onChange={(e) => setBd({ boostVpc: Number(e.target.value) || 1.5 })}
              className={NUM_CLS}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
              <MathSym tex="V_{\mathrm{oc}}" /> (V/cell)
            </span>
            <input
              type="number"
              step={0.01}
              value={bd.ocvVpc}
              onChange={(e) => setBd({ ocvVpc: Number(e.target.value) || 1.29 })}
              className={NUM_CLS}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
            Loose Warehouse Spare Cells / Bank (Excluded from V &amp; I_sc)
          </span>
          <input
            type="number"
            min={0}
            value={bd.spareCellsPerBank}
            onChange={(e) => setBd({ spareCellsPerBank: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
            className={NUM_CLS}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
            Manual Series Cells Override (blank = auto-size)
          </span>
          <input
            type="number"
            min={1}
            placeholder="Auto"
            value={bd.seriesCellsOverride ?? ""}
            onChange={(e) =>
              setBd({
                seriesCellsOverride: e.target.value ? Math.max(1, Math.round(Number(e.target.value))) : undefined,
              })
            }
            className={NUM_CLS}
          />
        </label>
      </div>

      {/* Loaded OEM Models Table */}
      {bd.curveMode === "cell_amps" && bd.models && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 font-display text-xs font-semibold text-ink-muted">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand"
                checked={!bd.selectedModelName}
                onChange={(e) =>
                  setBd({ selectedModelName: e.target.checked ? undefined : bd.models?.[0]?.model })
                }
              />
              <span>Auto-select smallest passing OEM cell model ({bd.models.length} loaded)</span>
            </label>
            {bd.models.length > 6 && (
              <input
                type="search"
                value={modelSearch}
                onChange={(e) => setModelSearch(e.target.value)}
                placeholder="Filter model or Ah..."
                className="eng-input w-48 rounded-[var(--radius-control)] border-border-strong bg-canvas py-1 font-secondary text-xs text-ink placeholder:text-ink-muted focus:border-accent-bright"
              />
            )}
          </div>

          <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            <div className="max-h-72 overflow-x-auto overflow-y-auto">
              <table className="w-full min-w-[560px] border-collapse text-xs">
                <thead className="sticky top-0 z-10 border-b border-line bg-surface-elevated font-display text-[10.5px] font-bold uppercase tracking-[0.05em] text-ink-muted">
                  <tr>
                    <th className="px-3 py-2 text-left">Active</th>
                    <th className="px-3 py-2 text-left">Model</th>
                    <th className="px-3 py-2 text-right">Rated Ah</th>
                    <th className="px-3 py-2 text-right">
                      <i>R</i><sub>int</sub> (mΩ)
                    </th>
                    <th className="px-3 py-2 text-right">Points</th>
                    <th className="px-3 py-2 text-right">Short / 8 h Current</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredLoadedModels.map((m) => {
                    const origIdx = bd.models!.findIndex((x) => x.model === m.model);
                    const updateModel = (patch: Partial<OemCellModel>) =>
                      setBd({
                        models: bd.models!.map((x, i) => (i === origIdx ? { ...x, ...patch } : x)),
                      });
                    const shortAmp = m.pointsMinToAmps["1"] ?? m.pointsMinToAmps["10"] ?? m.pointsMinToAmps["30"];
                    const shortLbl = m.pointsMinToAmps["1"] ? "1m" : m.pointsMinToAmps["10"] ? "10m" : "30m";
                    const longAmp = m.pointsMinToAmps["480"] ?? m.pointsMinToAmps["600"];
                    const longLbl = m.pointsMinToAmps["480"] ? "8h" : "10h";
                    return (
                      <tr
                        key={m.model}
                        className={
                          (bd.selectedModelName ?? "") === m.model
                            ? "bg-brand-light/55"
                            : "transition-colors hover:bg-surface-elevated/50"
                        }
                      >
                        <td className="px-3 py-2">
                          <input
                            type="radio"
                            name="active-oem-model"
                            className="accent-brand"
                            checked={(bd.selectedModelName ?? "") === m.model}
                            onChange={() => setBd({ selectedModelName: m.model })}
                          />
                        </td>
                        <td className="px-3 py-2 font-display font-bold text-ink">{m.model}</td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            value={m.ratedAh}
                            onChange={(e) => updateModel({ ratedAh: Math.max(1, Number(e.target.value) || m.ratedAh) })}
                            className="w-20 rounded-[var(--radius-control)] border border-border-strong bg-canvas px-2 py-0.5 text-right font-mono text-accent-bright tabular-nums focus:border-accent-bright focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            step={0.05}
                            min={0}
                            value={m.rIntMohm}
                            onChange={(e) => updateModel({ rIntMohm: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-20 rounded-[var(--radius-control)] border border-border-strong bg-canvas px-2 py-0.5 text-right font-mono text-accent-bright tabular-nums focus:border-accent-bright focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-ink-muted tabular-nums">
                          {Object.keys(m.pointsMinToAmps).length}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-ink tabular-nums">
                          {shortAmp ?? "—"} A ({shortLbl}) / {longAmp ?? "—"} A ({longLbl})
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {bd.curveMode === "rt_amps_per_plate" && (
        <label className="block max-w-xs">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
            Rated Ah per Positive Plate
          </span>
          <input
            type="number"
            min={1}
            value={bd.ahPerPosPlate ?? 100}
            onChange={(e) => setBd({ ahPerPosPlate: Number(e.target.value) || 100 })}
            className={NUM_CLS}
          />
        </label>
      )}

      {curveErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-[var(--radius-card)] border border-fail-fg/45 bg-fail-bg px-3.5 py-2.5 font-secondary text-xs text-fail-fg"
        >
          <strong>Defect D6 Monotonic Curve Guard:</strong> {curveErrors[0]}
        </div>
      )}

      {/* Fast Paste Custom OEM Points */}
      <div className="rounded-[var(--radius-card)] border border-line bg-surface-elevated p-4">
        <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
          Paste Custom Curve Points (<code className="font-mono text-ink">minutes</code>,{" "}
          {bd.curveMode === "kt_factor" ? <MathSym tex="K_t" /> : <code className="font-mono text-ink">Amps</code>} per line)
        </span>
        <textarea
          rows={3}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder={bd.curveMode === "kt_factor" ? "1, 0.66\n60, 1.98\n480, 8.38" : "1, 449\n60, 149\n480, 35.9"}
          className="eng-input rounded-[var(--radius-control)] border-border-strong bg-surface font-mono text-xs text-ink focus:border-accent-bright"
        />
        <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleParsePaste}
            className="cursor-pointer rounded-[var(--radius-control)] bg-brand px-3.5 py-1.5 font-display text-xs font-semibold text-on-brand transition-colors hover:bg-brand-hover btn-press"
          >
            Replace Curve Points
          </button>
          <button
            type="button"
            onClick={() => setBd({ isTemplateData: false })}
            className="cursor-pointer rounded-[var(--radius-control)] border border-line bg-surface px-3.5 py-1.5 font-display text-xs font-semibold text-ink transition-colors hover:border-border-strong btn-press"
          >
            Mark Verified Against OEM Datasheet
          </button>
        </div>
        {pasteErr && <p className="mt-2 font-secondary text-xs text-fail-fg">{pasteErr}</p>}
      </div>
    </div>
  );
}
