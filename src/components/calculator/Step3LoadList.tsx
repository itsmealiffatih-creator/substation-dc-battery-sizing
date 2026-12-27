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
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3.5">
        <div>
          <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-[0.09em] text-accent-bright">
            Step 03 of 06
          </p>
          <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink sm:text-xl">
            Bay-by-Bay DC Load List &amp; Duty Cycle
          </h2>
          <p className="mt-1 font-secondary text-xs leading-relaxed text-ink-muted sm:text-[13px]">
            Every item computes <code className="font-mono text-ink">I = P / V</code> dynamically.
            Bay Qty multiplies <strong className="text-ink">all</strong> duty periods uniformly
            (Defect D3 guard).
          </p>
        </div>
        <TemplateBadge />
      </div>

      {/* Duty-Cycle Periods Manager */}
      <div className="rounded-[var(--radius-card)] border border-line bg-surface-elevated p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xs font-bold uppercase tracking-[0.07em] text-ink-muted">
            Chronological Duty-Cycle Periods ({periods.length} of 10 max)
          </h3>
          <button
            type="button"
            onClick={addPeriod}
            disabled={periods.length >= 10}
            className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-control)] border border-brand/35 bg-brand-light px-2.5 py-1 font-display text-xs font-semibold text-accent-bright transition-colors hover:bg-brand hover:text-on-brand btn-press disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Period</span>
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {periods.map((p) => (
            <div
              key={p.id}
              className="rounded-[var(--radius-control)] border border-line bg-surface p-3"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-accent-bright">{p.code}</span>
                <select
                  value={p.category}
                  onChange={(e) => updatePeriod(p.id, { category: e.target.value as PeriodCategory })}
                  className="rounded-[var(--radius-control)] border border-border-strong bg-canvas px-2 py-0.5 font-secondary text-[11px] text-ink focus:border-accent-bright focus:outline-none"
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
                    className="cursor-pointer rounded-[var(--radius-control)] p-1 text-ink-muted transition-colors hover:bg-fail-bg hover:text-fail-fg"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <input
                type="text"
                value={p.label}
                onChange={(e) => updatePeriod(p.id, { label: e.target.value })}
                className="eng-input mb-2 rounded-[var(--radius-control)] border-border-strong bg-canvas py-1 font-secondary text-xs text-ink focus:border-accent-bright"
              />
              <label className="flex items-center justify-between gap-2 font-secondary text-xs text-ink-muted">
                <span className="whitespace-nowrap">Duration (min)</span>
                <input
                  type="number"
                  min={0.1}
                  step={0.5}
                  value={p.durationMin}
                  onChange={(e) => updatePeriod(p.id, { durationMin: Math.max(0.1, Number(e.target.value) || 1) })}
                  className="eng-input eng-input-num w-24 rounded-[var(--radius-control)] border-border-strong bg-canvas py-1 font-mono text-xs tabular-nums focus:border-accent-bright"
                />
              </label>
            </div>
          ))}
        </div>

        {/* Optional Random Load */}
        <div className="mt-3.5 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-xs">
          <label className="flex cursor-pointer items-center gap-2 font-display font-semibold text-ink">
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand"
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
            <span>Include Random Load (IEEE 485 Cl. 6.2.2)</span>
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
                className="eng-input w-48 rounded-[var(--radius-control)] border-border-strong bg-surface py-1 font-secondary text-xs text-ink focus:border-accent-bright"
              />
              <input
                type="number"
                min={0}
                value={project.randomLoad.amps}
                onChange={(e) =>
                  onChange({ ...project, randomLoad: { ...project.randomLoad!, amps: Number(e.target.value) || 0 } })
                }
                aria-label="Random load current (A)"
                className="eng-input eng-input-num w-20 rounded-[var(--radius-control)] border-border-strong bg-surface py-1 font-mono text-xs tabular-nums focus:border-accent-bright"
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
                className="eng-input eng-input-num w-20 rounded-[var(--radius-control)] border-border-strong bg-surface py-1 font-mono text-xs tabular-nums focus:border-accent-bright"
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
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-brand/35 bg-brand-light px-3.5 py-2 font-display text-xs font-semibold text-accent-bright transition-colors hover:bg-brand hover:text-on-brand btn-press"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Substation Bay Preset</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setPasteTargetBayId(project.bayGroups[0]?.id ?? "");
            setPasteOpen((v) => !v);
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-line bg-surface px-3.5 py-2 font-display text-xs font-semibold text-ink transition-colors hover:border-border-strong btn-press"
        >
          <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Paste TSV / CSV Rows</span>
        </button>
      </div>

      {presetOpen && (
        <div className="grid grid-cols-1 gap-2 rounded-[var(--radius-card)] border border-brand/35 bg-surface-elevated p-3.5 sm:grid-cols-2 lg:grid-cols-3">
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
              className="cursor-pointer rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5 text-left text-xs transition-colors hover:border-brand/40 hover:bg-brand-light/60 btn-press"
            >
              <span className="font-mono font-bold text-accent-bright">{bp.code}</span>{" "}
              <span className="font-display font-semibold text-ink">{bp.name}</span>
              <span className="mt-0.5 block font-secondary text-[11px] text-ink-muted">
                {bp.section} · default {bp.defaultBayQty} bay(s)
              </span>
            </button>
          ))}
        </div>
      )}

      {pasteOpen && (
        <div className="space-y-2.5 rounded-[var(--radius-card)] border border-border-strong bg-surface-elevated p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-display font-semibold text-ink">
              Format:{" "}
              <code className="font-mono text-accent-bright">
                Description, Watts, Voltage, {periods.map((p) => `Qty_${p.code}`).join(", ")}
              </code>
            </span>
            <select
              value={pasteTargetBayId}
              onChange={(e) => setPasteTargetBayId(e.target.value)}
              className="rounded-[var(--radius-control)] border border-border-strong bg-surface px-2.5 py-1 font-secondary text-xs text-ink focus:border-accent-bright focus:outline-none"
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
            className="eng-input rounded-[var(--radius-control)] border-border-strong bg-surface font-mono text-xs text-ink focus:border-accent-bright"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleBulkPaste}
              className="cursor-pointer rounded-[var(--radius-control)] bg-brand px-3.5 py-1.5 font-display text-xs font-semibold text-on-brand transition-colors hover:bg-brand-hover btn-press"
            >
              Append Rows
            </button>
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              className="cursor-pointer rounded-[var(--radius-control)] border border-line bg-surface px-3.5 py-1.5 font-display text-xs font-semibold text-ink-muted transition-colors hover:border-border-strong hover:text-ink btn-press"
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
            <div className="flex items-center justify-between border-b border-line pb-2">
              <h3 className="font-display text-sm font-bold text-ink">{title}</h3>
              <button
                type="button"
                onClick={() => addCustomBay(key)}
                className="inline-flex cursor-pointer items-center gap-1 font-display text-xs font-semibold text-accent-bright hover:underline"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Custom Bay</span>
              </button>
            </div>

            {bays.length === 0 ? (
              <p className="font-secondary text-xs italic text-ink-muted">No bays in this section.</p>
            ) : (
              bays.map((bay) => (
                <div
                  key={bay.id}
                  className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-elevated px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={bay.code}
                        onChange={(e) => updateBay(bay.id, (b) => ({ ...b, code: e.target.value }))}
                        aria-label="Bay code"
                        className="w-16 rounded-[var(--radius-control)] border border-border-strong bg-surface px-2 py-1 font-mono text-xs font-bold text-accent-bright focus:border-accent-bright focus:outline-none"
                      />
                      <input
                        type="text"
                        value={bay.name}
                        onChange={(e) => updateBay(bay.id, (b) => ({ ...b, name: e.target.value }))}
                        aria-label="Bay name"
                        className="w-60 rounded-[var(--radius-control)] border border-border-strong bg-surface px-2.5 py-1 font-display text-xs font-semibold text-ink focus:border-accent-bright focus:outline-none"
                      />
                      <label className="flex items-center gap-1.5 font-display text-xs font-semibold text-ink-muted">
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
                          className="w-14 rounded-[var(--radius-control)] border border-border-strong bg-surface px-2 py-1 text-right font-mono text-xs font-bold text-accent-bright tabular-nums focus:border-accent-bright focus:outline-none"
                        />
                      </label>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => addItemToBay(bay.id)}
                        className="cursor-pointer rounded-[var(--radius-control)] border border-line bg-surface px-2.5 py-1 font-display text-[11px] font-semibold text-ink transition-colors hover:border-border-strong btn-press"
                      >
                        + Row
                      </button>
                      <button
                        type="button"
                        onClick={() => removeBay(bay.id)}
                        aria-label={`Remove ${bay.name}`}
                        className="cursor-pointer rounded-[var(--radius-control)] p-1.5 text-ink-muted transition-colors hover:bg-fail-bg hover:text-fail-fg"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="w-full overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-line bg-surface-elevated/50 font-display text-[10.5px] font-bold uppercase tracking-[0.05em] text-ink-muted">
                          <th className="px-3 py-2 text-left">Equipment Description</th>
                          <th className="px-1.5 py-2 text-center">Mode</th>
                          <th className="px-1.5 py-2 text-right">P (W) / I (A)</th>
                          <th className="px-1.5 py-2 text-right">V (V)</th>
                          <th className="px-2 py-2 text-right">Unit I (A)</th>
                          {periods.map((p) => (
                            <th key={p.id} className="px-1 py-2 text-center">
                              Qty {p.code}
                            </th>
                          ))}
                          <th className="w-8" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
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
                            <tr key={item.id} className="transition-colors hover:bg-surface-elevated/50">
                              <td className="px-2 py-1.5">
                                <input
                                  type="text"
                                  value={item.description}
                                  onChange={(e) => updateItem({ description: e.target.value })}
                                  className="w-full rounded-[var(--radius-control)] border border-transparent bg-transparent px-2 py-1 font-secondary text-ink hover:border-border-strong focus:border-accent-bright focus:bg-canvas focus:outline-none"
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
                                  className="cursor-pointer rounded-[var(--radius-control)] border border-border-strong bg-surface-elevated px-2 py-0.5 font-mono text-[10.5px] font-bold text-ink transition-colors hover:border-brand hover:text-accent-bright btn-press"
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
                                    className="w-20 rounded-[var(--radius-control)] border border-border-strong bg-canvas px-2 py-1 text-right font-mono text-accent-bright tabular-nums focus:border-accent-bright focus:outline-none"
                                  />
                                ) : (
                                  <input
                                    type="number"
                                    min={0}
                                    step={0.01}
                                    value={item.directAmps}
                                    onChange={(e) => updateItem({ directAmps: Number(e.target.value) || 0 })}
                                    className="w-20 rounded-[var(--radius-control)] border border-border-strong bg-canvas px-2 py-1 text-right font-mono text-accent-bright tabular-nums focus:border-accent-bright focus:outline-none"
                                  />
                                )}
                              </td>
                              <td className="px-1.5 py-1.5 text-right">
                                <input
                                  type="number"
                                  min={1}
                                  value={item.voltageV}
                                  onChange={(e) => updateItem({ voltageV: Math.max(1, Number(e.target.value) || vn) })}
                                  className="w-16 rounded-[var(--radius-control)] border border-border-strong bg-canvas px-2 py-1 text-right font-mono text-accent-bright tabular-nums focus:border-accent-bright focus:outline-none"
                                />
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono font-semibold text-ink tabular-nums">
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
                                    className="w-12 rounded-[var(--radius-control)] border border-border-strong bg-canvas px-1 py-1 text-center font-mono text-accent-bright tabular-nums focus:border-accent-bright focus:outline-none"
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
                                  className="cursor-pointer rounded-[var(--radius-control)] p-1 text-ink-muted transition-colors hover:bg-fail-bg hover:text-fail-fg"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
