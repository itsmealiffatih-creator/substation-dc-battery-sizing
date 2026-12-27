"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Copy,
  Download,
  FileUp,
  FolderOpen,
  Search,
  Trash2,
} from "lucide-react";
import { calculateBatteryProject } from "@/lib/engine/calculate";
import { createBlankProject, createGis150SampleProject } from "@/lib/engine/presets";
import type { BatteryProject, ComplianceStatus } from "@/lib/engine/types";
import {
  deleteProject,
  duplicateProject,
  ensureInitialSampleExists,
  exportProjectJson,
  parseImportedProjectJson,
  saveProject,
} from "@/lib/storage/projects";
import { StatusBadge } from "@/components/ui/StatusBadge";

type FilterKind = "all" | "ieee1115" | "ieee485" | "review";

interface RowSummary {
  project: BatteryProject;
  qReq: number;
  selectedLabel: string;
  status: ComplianceStatus;
  errorMsg?: string;
}

const CAPABILITY_METRICS = [
  { label: "Standards", value: "IEEE 1115 / 485 / 946" },
  { label: "Safety Modules", value: "IEC 62485-2 / 70E D.5" },
  { label: "Nominal Voltages", value: "48 / 110 / 125 / 220 V" },
  { label: "Deliverables", value: "LaTeX · 8-Tab XLSX · PDF" },
  { label: "Storage Mode", value: "Local IndexedDB + JSON" },
] as const;

export default function ProjectsHomePage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [projects, setProjects] = useState<BatteryProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKind>("all");
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    ensureInitialSampleExists()
      .then((list) => setProjects(list))
      .finally(() => setLoading(false));
  }, []);

  const rows: RowSummary[] = useMemo(() => {
    return projects.map((p) => {
      try {
        const res = calculateBatteryProject(p);
        const selLabel =
          res.curveMode === "rt_amps_per_plate"
            ? `${res.posPlatesRequired?.toFixed(1)} / ${res.selectedPosPlates} pl`
            : `${res.qRequiredAh.toFixed(1)} / ${res.selectedAhTotal.toFixed(0)} Ah`;
        return { project: p, qReq: res.qRequiredAh, selectedLabel: selLabel, status: res.overallStatus };
      } catch (e) {
        return {
          project: p,
          qReq: 0,
          selectedLabel: "—",
          status: "FAIL" as ComplianceStatus,
          errorMsg: e instanceof Error ? e.message : "Calculation error",
        };
      }
    });
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(({ project, status }) => {
      if (filter === "ieee1115" && project.criteria.standard !== "ieee1115") return false;
      if (filter === "ieee485" && project.criteria.standard !== "ieee485") return false;
      if (filter === "review" && status === "PASS") return false;
      if (!q) return true;
      return (
        project.meta.projectName.toLowerCase().includes(q) ||
        project.meta.documentNo.toLowerCase().includes(q) ||
        project.meta.substationVoltageKv.toLowerCase().includes(q)
      );
    });
  }, [rows, query, filter]);

  const handleNew = async () => {
    const proj = createBlankProject();
    await saveProject(proj);
    router.push(`/calculator/${proj.id}`);
  };

  const handleLoadSample = async () => {
    const sample = createGis150SampleProject();
    await saveProject(sample);
    router.push(`/calculator/${sample.id}`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = parseImportedProjectJson(text);
    if (!res.ok) {
      setImportError(res.error);
      e.target.value = "";
      return;
    }
    await saveProject(res.project);
    setProjects((prev) => [res.project, ...prev]);
    e.target.value = "";
  };

  const handleDuplicate = async (id: string) => {
    const copy = await duplicateProject(id);
    if (copy) setProjects((prev) => [copy, ...prev]);
  };

  const handleDelete = async (id: string) => {
    await deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    setConfirmDeleteId(null);
  };

  return (
    <div className="w-full bg-canvas text-ink">
      {/* Subpage Header Band / Engineering Hero */}
      <section className="border-b border-line bg-canvas">
        <div className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 md:py-9 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
              <p className="mb-2 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 font-display text-[11.5px] font-bold uppercase tracking-[0.1em] text-accent-bright">
                <span className="shrink-0 whitespace-nowrap font-mono tabular-nums">DC-01</span>
                <span aria-hidden="true">·</span>
                <span>Stationary Battery &amp; Charger Sizing Workbench</span>
              </p>
              <h1 className="max-w-2xl font-display text-[2rem] font-bold leading-[1.08] tracking-[-0.032em] text-brand-title sm:text-[2.6rem]">
                Substation DC battery sizing, verified to{" "}
                <span className="text-accent-bright">IEEE 1115, 485 &amp; 946</span>.
              </h1>
              <p className="mt-3 max-w-[58ch] font-secondary text-[15px] leading-relaxed text-ink-muted">
                Step-by-step stationary battery calculations mirroring your 8-stage substation
                workflow — with documented LaTeX mathematical formulation, sharp engineering tables,
                live-formula 8-tab Excel export, and vector A4 PDF dossiers.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleNew}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-pill)] bg-brand px-5 py-2.5 font-display text-sm font-semibold text-on-brand shadow-[0_6px_20px_-6px_rgba(1,94,234,0.65)] transition-colors hover:bg-brand-hover btn-press"
                >
                  <span>New Calculation</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-pill)] border border-line bg-surface px-4 py-2.5 font-display text-sm font-semibold text-ink transition-colors hover:border-border-strong btn-press"
                >
                  Load 150 kV GIS Sample
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-4 py-2.5 font-display text-sm font-semibold text-ink-muted transition-colors hover:border-border-strong hover:text-ink btn-press"
                >
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  <span>Import JSON</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFile}
                  className="sr-only"
                  aria-label="Import project JSON file"
                />
              </div>
              {importError && (
                <div
                  role="alert"
                  className="mt-4 max-w-xl rounded-[var(--radius-control)] border border-fail-fg/45 bg-fail-bg px-3.5 py-2.5 font-secondary text-xs font-medium text-fail-fg"
                >
                  {importError}
                </div>
              )}
            </div>

            {/* Restrained Monochrome Inline SVG DC Single-Line Diagram Card */}
            <div className="hidden lg:col-span-5 lg:block" aria-hidden="true">
              <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
                <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    Auxiliary DC Topology
                  </span>
                  <span className="rounded-[var(--radius-pill)] border border-brand/25 bg-brand-light px-2 py-0.5 font-mono text-[10px] font-bold text-accent-bright">
                    2 × 100% Redundant
                  </span>
                </div>
                <svg
                  viewBox="0 0 360 190"
                  className="w-full text-ink"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                >
                  {/* AC incomer & rectifier 1 */}
                  <line x1="30" y1="24" x2="110" y2="24" strokeOpacity="0.45" />
                  <text
                    x="26"
                    y="16"
                    fontSize="9.5"
                    fontFamily="var(--font-mono, var(--ui-mono, monospace))"
                    fill="var(--ink-muted)"
                    stroke="none"
                  >
                    400 VAC
                  </text>
                  <rect x="44" y="42" width="52" height="36" rx="4" strokeOpacity="0.55" />
                  <line x1="44" y1="78" x2="96" y2="42" strokeOpacity="0.45" />
                  <line x1="70" y1="24" x2="70" y2="42" strokeOpacity="0.45" />
                  <line x1="70" y1="78" x2="70" y2="112" strokeOpacity="0.55" />
                  {/* DC Bus */}
                  <line x1="25" y1="112" x2="335" y2="112" stroke="var(--accent-bright)" strokeWidth="3" />
                  <text
                    x="244"
                    y="102"
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="var(--font-mono, var(--ui-mono, monospace))"
                    fill="var(--accent-bright)"
                    stroke="none"
                  >
                    110 VDC BUS
                  </text>
                  {/* Battery Bank */}
                  <line x1="160" y1="112" x2="160" y2="136" strokeOpacity="0.55" />
                  <line x1="142" y1="136" x2="178" y2="136" strokeWidth="2.2" strokeOpacity="0.7" />
                  <line x1="150" y1="146" x2="170" y2="146" stroke="var(--accent-bright)" strokeWidth="3.5" />
                  <line x1="142" y1="156" x2="178" y2="156" strokeWidth="2.2" strokeOpacity="0.7" />
                  <line x1="150" y1="166" x2="170" y2="166" stroke="var(--accent-bright)" strokeWidth="3.5" />
                  <line x1="160" y1="166" x2="160" y2="180" strokeOpacity="0.55" />
                  <text
                    x="186"
                    y="154"
                    fontSize="9.5"
                    fontFamily="var(--font-mono, var(--ui-mono, monospace))"
                    fill="var(--ink-muted)"
                    stroke="none"
                  >
                    Ni-Cd / LA Bank
                  </text>
                  {/* Feeders */}
                  <line x1="260" y1="112" x2="260" y2="168" strokeOpacity="0.55" />
                  <line x1="295" y1="112" x2="295" y2="168" strokeOpacity="0.55" />
                  <rect x="254" y="128" width="12" height="16" rx="2" fill="var(--surface)" strokeOpacity="0.6" />
                  <rect x="289" y="128" width="12" height="16" rx="2" fill="var(--surface)" strokeOpacity="0.6" />
                  <text
                    x="248"
                    y="182"
                    fontSize="9"
                    fontFamily="var(--font-mono, var(--ui-mono, monospace))"
                    fill="var(--ink-muted)"
                    stroke="none"
                  >
                    P&amp;C · TC1/TC2
                  </text>
                  {/* Charger 2 */}
                  <rect x="196" y="42" width="52" height="36" rx="4" strokeOpacity="0.55" />
                  <line x1="196" y1="78" x2="248" y2="42" strokeOpacity="0.45" />
                  <line x1="222" y1="24" x2="222" y2="42" strokeOpacity="0.45" />
                  <line x1="182" y1="24" x2="262" y2="24" strokeOpacity="0.45" />
                  <line x1="222" y1="78" x2="222" y2="112" strokeOpacity="0.55" />
                </svg>
              </div>
            </div>
          </div>

          {/* Portfolio-Aligned Technical Capability Metrics Strip */}
          <dl className="mt-7 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            <div className="grid grid-cols-2 divide-x divide-y divide-line md:grid-cols-5 md:divide-y-0">
              {CAPABILITY_METRICS.map((item) => (
                <div key={item.label} className="px-4 py-3">
                  <dt className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                    {item.label}
                  </dt>
                  <dd className="mt-1 font-mono text-[13px] font-bold text-ink tabular-nums">
                    {item.value}
                  </dd>
                </div>
              ))}
            </div>
          </dl>
        </div>
      </section>

      {/* Saved Projects Register */}
      <section aria-labelledby="projects-heading" className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-end">
          <div>
            <p className="section-kicker mb-1">Workspace Register</p>
            <h2
              id="projects-heading"
              className="font-display text-xl font-bold tracking-[-0.024em] text-ink sm:text-2xl"
            >
              Saved projects
            </h2>
            <p className="mt-0.5 font-secondary text-xs text-ink-muted sm:text-[13px]">
              Stored locally in your browser (IndexedDB). Export JSON to archive or share calculations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search project or doc no."
                aria-label="Search saved projects"
                className="eng-input w-56 rounded-[var(--radius-control)] border-border-strong bg-surface py-1.5 pl-9 pr-3 font-secondary text-xs text-ink placeholder:text-ink-muted focus:border-accent-bright sm:text-sm"
              />
            </div>
            {(
              [
                { id: "all", label: "All" },
                { id: "ieee1115", label: "IEEE 1115" },
                { id: "ieee485", label: "IEEE 485" },
                { id: "review", label: "Needs Review" },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={`cursor-pointer rounded-[var(--radius-pill)] border px-3 py-1.5 font-display text-xs font-semibold transition-colors btn-press ${
                  filter === chip.id
                    ? "border-brand/35 bg-brand-light text-accent-bright"
                    : "border-line bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-surface-elevated/80 font-display text-[11px] font-bold uppercase tracking-[0.06em] text-ink-muted">
                  <th className="px-4 py-3">Project / Document No.</th>
                  <th className="px-3 py-3">Voltage</th>
                  <th className="px-3 py-3">Standard</th>
                  <th className="px-3 py-3 text-right">
                    V<sub>dc</sub>
                  </th>
                  <th className="px-3 py-3 text-right">
                    Q<sub>req</sub> / Selected
                  </th>
                  <th className="px-3 py-3 text-center">Status</th>
                  <th className="px-3 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center font-secondary text-ink-muted">
                      Loading workspace projects...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center font-secondary text-ink-muted">
                      No matching projects found. Click <strong className="text-ink">New Calculation</strong> or{" "}
                      <strong className="text-ink">Load 150 kV GIS Sample</strong> to begin.
                    </td>
                  </tr>
                ) : (
                  filtered.map(({ project, selectedLabel, status }) => (
                    <tr key={project.id} className="transition-colors hover:bg-surface-elevated/60">
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/calculator/${project.id}`}
                          className="font-display font-semibold text-ink transition-colors hover:text-accent-bright"
                        >
                          {project.meta.projectName}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-ink-muted tabular-nums">
                          <span>{project.meta.documentNo || "—"}</span>
                          <span aria-hidden="true">·</span>
                          <span>{project.meta.revision}</span>
                          {project.batteryData.isTemplateData && (
                            <span className="rounded-[var(--radius-pill)] border border-warn-fg/35 bg-warn-bg px-2 py-0.5 font-display text-[10px] font-bold text-warn-fg">
                              TEMPLATE
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                        {project.meta.substationVoltageKv || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 font-mono text-xs text-ink-muted">
                        {project.criteria.standard === "ieee1115" ? "IEEE 1115" : "IEEE 485"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono text-xs text-ink tabular-nums">
                        {project.criteria.nominalVoltageV} V
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono text-xs font-semibold text-ink tabular-nums">
                        {selectedLabel}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-center">
                        <StatusBadge status={status} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                        {project.updatedAt.slice(0, 10)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/calculator/${project.id}`}
                            title="Open Input & Config"
                            className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-line bg-surface px-2.5 py-1.5 font-display text-xs font-semibold text-ink transition-colors hover:border-border-strong btn-press"
                          >
                            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Open</span>
                          </Link>
                          <Link
                            href={`/output/${project.id}`}
                            title="View Calculation Output"
                            className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-brand/30 bg-brand-light px-2.5 py-1.5 font-display text-xs font-semibold text-accent-bright transition-colors hover:bg-brand hover:text-on-brand btn-press"
                          >
                            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Output</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(project.id)}
                            title="Duplicate project"
                            aria-label={`Duplicate ${project.meta.projectName}`}
                            className="cursor-pointer rounded-[var(--radius-control)] border border-line bg-surface p-1.5 text-ink-muted transition-colors hover:border-border-strong hover:text-ink btn-press"
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => exportProjectJson(project)}
                            title="Export project JSON"
                            aria-label={`Export JSON for ${project.meta.projectName}`}
                            className="cursor-pointer rounded-[var(--radius-control)] border border-line bg-surface p-1.5 text-ink-muted transition-colors hover:border-border-strong hover:text-ink btn-press"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          {confirmDeleteId === project.id ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(project.id)}
                              className="cursor-pointer rounded-[var(--radius-control)] bg-fail-fg px-2.5 py-1.5 font-display text-xs font-semibold text-on-brand transition-colors btn-press"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(project.id)}
                              title="Delete project"
                              aria-label={`Delete ${project.meta.projectName}`}
                              className="cursor-pointer rounded-[var(--radius-control)] border border-line bg-surface p-1.5 text-ink-muted transition-colors hover:border-fail-fg hover:bg-fail-bg hover:text-fail-fg btn-press"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
