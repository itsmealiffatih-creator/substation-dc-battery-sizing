"use client";

import { useState } from "react";
import { Plus, Trash2, ClipboardPaste } from "lucide-react";
import { BAY_PRESETS, instantiateBayPreset } from "@/lib/engine/presets";
import type { BatteryProject, BayGroup, LoadItem, LoadSection, PeriodCategory } from "@/lib/engine/types";
import { TemplateBadge } from "@/components/ui/StatusBadge";

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function Step3LoadList({
  project,
  onChange,
}: {
  project: BatteryProject;
  onChange: (next: BatteryProject) => void;
}) {
  const [presetOpen, setPresetOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteTargetBayId, setPasteTargetBayId] = useState<string>("");

  const periods = project.periods;
  const vn = project.criteria.nominalVoltageV;

  const updatePeriod = (id: string, patch: Partial<BatteryProject["periods"][number]>) => {
    onChange({
      ...project,
      periods: periods.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  };

  const addPeriod = () => {
    if (periods.length >= 10) return;
    const nextIdx = periods.length + 1;
    const pid = `A${nextIdx}`;
    onChange({
      ...project,
      periods: [
        ...periods,
        { id: pid, code: pid, label: `Additional Period ${nextIdx}`, category: "non_continuous", durationMin: 1 },
      ],
    });
  };

  const removePeriod = (id: string) => {
    if (periods.length <= 1) return;
    onChange({
      ...project,
      periods: periods.filter((p) => p.id !== id),
    });
  };

  const updateBay = (bayId: string, updater: (b: BayGroup) => BayGroup) => {
    onChange({
      ...project,
      bayGroups: project.bayGroups.map((b) => (b.id === bayId ? updater(b) : b)),
    });
  };

  const removeBay = (bayId: string) => {
    onChange({
      ...project,
      bayGroups: project.bayGroups.filter((b) => b.id !== bayId),
    });
  };

  const addCustomBay = (section: LoadSection) => {
    const newBay: BayGroup = {
      id: uid("bay"),
      section,
      code: section === "primary" ? "1.x" : section === "secondary" ? "2.x" : "3.x",
      name: "Custom Equipment Group",
      bayQty: 1,
      applyBayQtyToAllPeriods: true,
      items: [
        {
          id: uid("li"),
          description: "New DC Load Item",
          inputMode: "watts",
          unitWatts: 100,
          directAmps: 0,
          voltageV: vn,
          qtyPerBayByPeriod: Object.fromEntries(periods.map((p) => [p.id, 1])),
        },
      ],
    };
    onChange({ ...project, bayGroups: [...project.bayGroups, newBay] });
  };

  const addItemToBay = (bayId: string) => {
    updateBay(bayId, (b) => ({
      ...b,
      items: [
        ...b.items,
        {
          id: uid("li"),
          description: "New DC Load",
          inputMode: "watts",
          unitWatts: 50,
          directAmps: 0,
          voltageV: vn,
          qtyPerBayByPeriod: Object.fromEntries(periods.map((p) => [p.id, 0])),
        },
      ],
    }));
  };

  const handleBulkPaste = () => {
    const targetId = pasteTargetBayId || project.bayGroups[0]?.id;
    if (!targetId || !pasteText.trim()) return;
    const newItems: LoadItem[] = [];
    for (const rawLine of pasteText.split(/\r?\n/)) {
      const cols = rawLine.split(/\t|,/);
      if (cols.length < 2) continue;
      const desc = cols[0].trim();
      const watts = Number(cols[1].trim());
      if (!desc || Number.isNaN(watts)) continue;
      const v = Number(cols[2]?.trim()) || vn;
      const qMap: Record<string, number> = {};
      periods.forEach((p, idx) => {
        qMap[p.id] = Number(cols[3 + idx]?.trim()) || 0;
      });
      newItems.push({
        id: uid("li"),
        description: desc,
        inputMode: "watts",
        unitWatts: Math.max(0, watts),
        directAmps: 0,
        voltageV: v,
        qtyPerBayByPeriod: qMap,
        sourceRef: "Imported TSV/CSV",
      });
    }
    if (newItems.length > 0) {
      updateBay(targetId, (b) => ({ ...b, items: [...b.items, ...newItems] }));
    }
    setPasteText("");
    setPasteOpen(false);
  };

  const sections: Array<{ key: LoadSection; title: string }> = [
    { key: "primary", title: "1. Primary / HV Switchgear Equipment" },
    { key: "secondary", title: "2. Secondary / P&C & SAS Panels" },
    { key: "others", title: "3. Others / Common Station Auxiliaries" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
        <div>
          <h2 className="text-lg font-bold text-ink">
            <span className="sec-num">3</span>Bay-by-Bay DC Load List &amp; Duty Cycle
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Every item computes <code>I = P / V</code> dynamically. Bay Qty multiplies{" "}
            <strong>all</strong> duty periods uniformly (Defect D3 guard).
          </p>
        </div>
        <TemplateBadge />
      </div>

      {/* Duty-Cycle Periods Manager */}
      <div className="rounded-(--radius-card) border border-line bg-surface-elevated p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-[0.05em] text-ink-muted">
            Chronological Duty-Cycle Periods ({periods.length} of 10 max)
          </h3>
          <button
            type="button"
            onClick={addPeriod}
            disabled={periods.length >= 10}
            className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-brand bg-surface px-2.5 py-1 text-xs font-semibold text-brand-bright disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> Add Period
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {periods.map((p) => (
            <div key={p.id} className="rounded-(--radius-card) border border-line bg-surface p-2.5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-brand-bright">{p.code}</span>
                <select
                  value={p.category}
                  onChange={(e) => updatePeriod(p.id, { category: e.target.value as PeriodCategory })}
                  className="rounded border border-line-strong bg-surface px-1.5 py-0.5 text-[11px] text-ink"
                >
                  <option value="momentary">Momentary</option>
                  <option value="non_continuous">Non-continuous</option>
                  <option value="continuous">Continuous</option>
                </select>
                {periods.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removePeriod(p.id)}
                    aria-label={`Remove ${p.code}`}
                    className="cursor-pointer text-ink-muted hover:text-fail-fg"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <input
                type="text"
                value={p.label}
                onChange={(e) => updatePeriod(p.id, { label: e.target.value })}
                className="eng-input mb-1.5 py-1 text-xs"
              />
              <label className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                <span className="whitespace-nowrap">Duration (min)</span>
                <input
                  type="number"
                  min={0.1}
                  step={0.5}
                  value={p.durationMin}
                  onChange={(e) => updatePeriod(p.id, { durationMin: Math.max(0.1, Number(e.target.value) || 1) })}
                  className="eng-input eng-input-num w-24 py-1 text-xs"
                />
              </label>
            </div>
          ))}
        </div>

        {/* Optional Random Load */}
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-xs">
          <label className="flex cursor-pointer items-center gap-2 font-semibold text-ink">
            <input
              type="checkbox"
              checked={Boolean(project.randomLoad?.enabled)}
              onChange={(e) =>
                onChange({
                  ...project,
                  randomLoad: {
                    label: project.randomLoad?.label || "Random Auxiliary CB Close",
                    amps: project.randomLoad?.amps || 20,
                    durationMin: project.randomLoad?.durationMin || 1,
                    enabled: e.target.checked,
                  },
                })
              }
            />
            Include Random Load (IEEE 485 Cl. 6.2.2)
          </label>
          {project.randomLoad?.enabled && (
            <>
              <input
                type="text"
                value={project.randomLoad.label}
                onChange={(e) =>
                  onChange({ ...project, randomLoad: { ...project.randomLoad!, label: e.target.value } })
                }
                placeholder="Label"
                className="eng-input w-48 py-1 text-xs"
              />
              <input
                type="number"
                min={0}
                value={project.randomLoad.amps}
                onChange={(e) =>
                  onChange({ ...project, randomLoad: { ...project.randomLoad!, amps: Number(e.target.value) || 0 } })
                }
                aria-label="Random load current (A)"
                className="eng-input eng-input-num w-20 py-1 text-xs"
              />
              <span className="font-mono text-ink-muted">A</span>
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={project.randomLoad.durationMin}
                onChange={(e) =>
                  onChange({
                    ...project,
                    randomLoad: { ...project.randomLoad!, durationMin: Math.max(0.5, Number(e.target.value) || 1) },
                  })
                }
                aria-label="Random load duration (min)"
                className="eng-input eng-input-num w-20 py-1 text-xs"
              />
              <span className="font-mono text-ink-muted">min</span>
            </>
          )}
        </div>
      </div>

      {/* Action Buttons: Presets + Bulk Paste */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setPresetOpen((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-(--radius-card) border border-brand bg-brand-light px-3 py-1.5 text-xs font-semibold text-brand-bright"
        >
          <Plus className="h-3.5 w-3.5" /> Add Substation Bay Preset
        </button>
        <button
          type="button"
          onClick={() => {
            setPasteTargetBayId(project.bayGroups[0]?.id ?? "");
            setPasteOpen((v) => !v);
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-(--radius-card) border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted"
        >
          <ClipboardPaste className="h-3.5 w-3.5" /> Paste TSV / CSV Rows
        </button>
      </div>

      {presetOpen && (
        <div className="grid grid-cols-1 gap-2 rounded-(--radius-card) border border-brand bg-surface-elevated p-3 sm:grid-cols-2 lg:grid-cols-3">
          {BAY_PRESETS.map((bp) => (
            <button
              key={bp.key}
              type="button"
              onClick={() => {
                const bay = instantiateBayPreset(
                  bp,
                  vn,
                  periods.map((p) => p.id)
                );
                onChange({ ...project, bayGroups: [...project.bayGroups, bay] });
                setPresetOpen(false);
              }}
              className="cursor-pointer rounded-[4px] border border-line-strong bg-surface px-3 py-2 text-left text-xs hover:border-brand hover:bg-brand-light"
            >
              <span className="font-mono font-semibold text-brand-bright">{bp.code}</span>{" "}
              <span className="font-semibold text-ink">{bp.name}</span>
              <span className="mt-0.5 block text-[11px] text-ink-muted">
                {bp.section} · default {bp.defaultBayQty} bay(s)
              </span>
            </button>
          ))}
        </div>
      )}

      {pasteOpen && (
        <div className="space-y-2 rounded-(--radius-card) border border-line-strong bg-surface-elevated p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink">
              Format: <code>Description, Watts, Voltage, {periods.map((p) => `Qty_${p.code}`).join(", ")}</code>
            </span>
            <select
              value={pasteTargetBayId}
              onChange={(e) => setPasteTargetBayId(e.target.value)}
              className="rounded border border-line-strong bg-surface px-2 py-1 text-xs text-ink"
            >
              {project.bayGroups.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} {b.name}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={4}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={"Relay Panel, 83, 110, 1, 1, 1\nTrip Coil, 312, 110, 1, 0, 0"}
            className="eng-input font-mono text-xs"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleBulkPaste}
              className="cursor-pointer rounded-[4px] bg-brand px-3 py-1.5 text-xs font-semibold text-on-brand"
            >
              Append Rows
            </button>
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              className="cursor-pointer rounded-[4px] border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Bay Groups by Discipline Section */}
      {sections.map(({ key, title }) => {
        const bays = project.bayGroups.filter((b) => b.section === key);
        return (
          <div key={key} className="space-y-3">
            <div className="flex items-center justify-between border-b border-line pb-1.5">
              <h3 className="text-sm font-bold text-ink">{title}</h3>
              <button
                type="button"
                onClick={() => addCustomBay(key)}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-bright hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Custom Bay
              </button>
            </div>

            {bays.length === 0 ? (
              <p className="text-xs italic text-ink-muted">No bays in this section.</p>
            ) : (
              bays.map((bay) => (
                <div key={bay.id} className="overflow-hidden border-y border-ink">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-elevated px-3 py-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={bay.code}
                        onChange={(e) => updateBay(bay.id, (b) => ({ ...b, code: e.target.value }))}
                        aria-label="Bay code"
                        className="w-16 rounded border border-line-strong bg-surface px-1.5 py-0.5 text-xs font-semibold text-brand-bright"
                      />
                      <input
                        type="text"
                        value={bay.name}
                        onChange={(e) => updateBay(bay.id, (b) => ({ ...b, name: e.target.value }))}
                        aria-label="Bay name"
                        className="w-60 rounded border border-line-strong bg-surface px-2 py-0.5 text-xs font-semibold text-ink"
                      />
                      <label className="flex items-center gap-1.5 text-xs text-ink-muted">
                        <span>Bays:</span>
                        <input
                          type="number"
                          min={1}
                          value={bay.bayQty}
                          onChange={(e) =>
                            updateBay(bay.id, (b) => ({
                              ...b,
                              bayQty: Math.max(1, Math.round(Number(e.target.value) || 1)),
                            }))
                          }
                          className="w-14 rounded border border-line-strong bg-surface px-1.5 py-0.5 text-right text-xs font-semibold tabular-nums text-brand-bright"
                        />
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => addItemToBay(bay.id)}
                        className="cursor-pointer rounded-[4px] border border-line-strong bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-muted hover:border-brand hover:text-brand-bright"
                      >
                        + Row
                      </button>
                      <button
                        type="button"
                        onClick={() => removeBay(bay.id)}
                        aria-label={`Remove ${bay.name}`}
                        className="cursor-pointer rounded-[4px] p-1 text-ink-muted hover:bg-fail-bg hover:text-fail-fg"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="latex-table-wrap">
                    <table className="latex-table latex-table-compact min-w-[640px] border-t-0 text-xs">
                      <thead>
                        <tr>
                          <th className="text-left">Equipment Description</th>
                          <th className="text-center">Mode</th>
                          <th className="text-right">P (W) / I (A)</th>
                          <th className="text-right">V (V)</th>
                          <th className="text-right">Unit I (A)</th>
                          {periods.map((p) => (
                            <th key={p.id} className="text-center">
                              Qty {p.code}
                            </th>
                          ))}
                          <th className="w-8" />
                        </tr>
                      </thead>
                      <tbody>
                        {bay.items.map((item) => {
                          const unitI =
                            item.inputMode === "amps"
                              ? item.directAmps
                              : item.unitWatts / (item.voltageV || vn);
                          const updateItem = (patch: Partial<LoadItem>) =>
                            updateBay(bay.id, (b) => ({
                              ...b,
                              items: b.items.map((x) => (x.id === item.id ? { ...x, ...patch } : x)),
                            }));
                          return (
                            <tr key={item.id} className="hover:bg-surface-elevated">
                              <td className="px-2 py-1.5">
                                <input
                                  type="text"
                                  value={item.description}
                                  onChange={(e) => updateItem({ description: e.target.value })}
                                  className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-ink hover:border-line-strong focus:border-brand focus:bg-surface"
                                />
                              </td>
                              <td className="px-1.5 py-1.5 text-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateItem({
                                      inputMode: item.inputMode === "watts" ? "amps" : "watts",
                                    })
                                  }
                                  className="cursor-pointer rounded border border-line-strong px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted"
                                >
                                  {item.inputMode === "watts" ? "W" : "A"}
                                </button>
                              </td>
                              <td className="px-1.5 py-1.5 text-right">
                                {item.inputMode === "watts" ? (
                                  <input
                                    type="number"
                                    min={0}
                                    step={1}
                                    value={item.unitWatts}
                                    onChange={(e) => updateItem({ unitWatts: Number(e.target.value) || 0 })}
                                    className="w-20 rounded border border-line bg-surface px-1.5 py-0.5 text-right font-mono tabular-nums text-brand-bright"
                                  />
                                ) : (
                                  <input
                                    type="number"
                                    min={0}
                                    step={0.01}
                                    value={item.directAmps}
                                    onChange={(e) => updateItem({ directAmps: Number(e.target.value) || 0 })}
                                    className="w-20 rounded border border-line bg-surface px-1.5 py-0.5 text-right font-mono tabular-nums text-brand-bright"
                                  />
                                )}
                              </td>
                              <td className="px-1.5 py-1.5 text-right">
                                <input
                                  type="number"
                                  min={1}
                                  value={item.voltageV}
                                  onChange={(e) => updateItem({ voltageV: Math.max(1, Number(e.target.value) || vn) })}
                                  className="w-16 rounded border border-line bg-surface px-1.5 py-0.5 text-right font-mono tabular-nums text-brand-bright"
                                />
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono font-semibold tabular-nums text-ink">
                                {unitI.toFixed(2)}
                              </td>
                              {periods.map((p) => (
                                <td key={p.id} className="px-1 py-1.5 text-center">
                                  <input
                                    type="number"
                                    min={0}
                                    step={1}
                                    value={item.qtyPerBayByPeriod[p.id] ?? 0}
                                    onChange={(e) =>
                                      updateItem({
                                        qtyPerBayByPeriod: {
                                          ...item.qtyPerBayByPeriod,
                                          [p.id]: Math.max(0, Number(e.target.value) || 0),
                                        },
                                      })
                                    }
                                    className="w-12 rounded border border-line bg-surface px-1 py-0.5 text-center font-mono tabular-nums text-brand-bright"
                                  />
                                </td>
                              ))}
                              <td className="px-1 py-1.5 text-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateBay(bay.id, (b) => ({
                                      ...b,
                                      items: b.items.filter((x) => x.id !== item.id),
                                    }))
                                  }
                                  aria-label={`Delete ${item.description}`}
                                  className="cursor-pointer text-ink-muted hover:text-fail-fg"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}
