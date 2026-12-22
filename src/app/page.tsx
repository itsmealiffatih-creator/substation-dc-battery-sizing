"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Download, FileUp, FolderOpen, Search, Trash2, BarChart3 } from "lucide-react";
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
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 md:py-14 lg:px-8">
      {/* Restrained Engineering Hero */}
      <section className="grid grid-cols-1 items-center gap-10 pb-10 lg:grid-cols-[1.35fr_0.65fr]">
        <div>
          <h1 className="max-w-2xl text-3xl font-black leading-[1.12] tracking-[-0.025em] text-[#111827] sm:text-4xl">
            Substation DC battery sizing, verified to IEEE 1115, 485 &amp; 946.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#374151]">
            Step-by-step stationary battery calculations mirroring your 8-stage substation workflow —
            with documented LaTeX mathematical formulation, sharp engineering tables, live-formula
            8-tab Excel export, and vector A4 PDF dossiers.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleNew}
              className="cursor-pointer rounded-[6px] bg-[#015EEA] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#014BC0]"
            >
              New Calculation
            </button>
            <button
              type="button"
              onClick={handleLoadSample}
              className="cursor-pointer rounded-[6px] border border-[#015EEA] bg-white px-4 py-2.5 text-sm font-semibold text-[#015EEA] transition-colors hover:bg-[#E6F0FD]"
            >
              Load 150 kV GIS Sample (SUB150)
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[6px] border border-[#D1D5DB] bg-white px-4 py-2.5 text-sm font-semibold text-[#374151] transition-colors hover:bg-[#F9FAFB]"
            >
              <FileUp className="h-4 w-4" aria-hidden="true" />
              Import JSON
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
              className="mt-4 max-w-xl rounded-[6px] border border-[#FECACA] bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
            >
              {importError}
            </div>
          )}
        </div>

        {/* Restrained Monochrome Inline SVG DC Single-Line Diagram */}
        <div className="hidden justify-end lg:flex" aria-hidden="true">
          <svg
            viewBox="0 0 360 190"
            className="w-full max-w-[360px] text-[#111827] opacity-[0.14]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            {/* AC incomer & rectifier */}
            <line x1="30" y1="24" x2="110" y2="24" />
            <text x="26" y="17" fontSize="10" fontFamily="Open Sans, Google Sans, Segoe UI, Arial, sans-serif" fill="currentColor" stroke="none">
              400 VAC
            </text>
            <rect x="44" y="42" width="52" height="36" />
            <line x1="44" y1="78" x2="96" y2="42" />
            <line x1="70" y1="24" x2="70" y2="42" />
            <line x1="70" y1="78" x2="70" y2="112" />
            {/* DC Bus */}
            <line x1="25" y1="112" x2="335" y2="112" strokeWidth="3.5" />
            <text x="240" y="102" fontSize="10" fontFamily="Open Sans, Google Sans, Segoe UI, Arial, sans-serif" fill="currentColor" stroke="none">
              110 VDC BUS
            </text>
            {/* Battery Bank */}
            <line x1="160" y1="112" x2="160" y2="136" />
            <line x1="142" y1="136" x2="178" y2="136" strokeWidth="2.5" />
            <line x1="150" y1="146" x2="170" y2="146" strokeWidth="4" />
            <line x1="142" y1="156" x2="178" y2="156" strokeWidth="2.5" />
            <line x1="150" y1="166" x2="170" y2="166" strokeWidth="4" />
            <line x1="160" y1="166" x2="160" y2="180" />
            <text x="186" y="154" fontSize="9.5" fontFamily="Open Sans, Google Sans, Segoe UI, Arial, sans-serif" fill="currentColor" stroke="none">
              2x100% Ni-Cd / LA
            </text>
            {/* Feeders */}
            <line x1="260" y1="112" x2="260" y2="168" />
            <line x1="295" y1="112" x2="295" y2="168" />
            <rect x="254" y="128" width="12" height="16" fill="#FFFFFF" />
            <rect x="289" y="128" width="12" height="16" fill="#FFFFFF" />
            <text x="250" y="182" fontSize="9" fontFamily="Open Sans, Google Sans, Segoe UI, Arial, sans-serif" fill="currentColor" stroke="none">
              P&amp;C  TC1/TC2
            </text>
            {/* Charger 2 */}
            <rect x="196" y="42" width="52" height="36" />
            <line x1="196" y1="78" x2="248" y2="42" />
            <line x1="222" y1="24" x2="222" y2="42" />
            <line x1="182" y1="24" x2="262" y2="24" />
            <line x1="222" y1="78" x2="222" y2="112" />
          </svg>
        </div>
      </section>

      {/* Portfolio Signature .spec Strip */}
      <dl className="spec mb-10" style={{ "--spec-cols": 5 } as React.CSSProperties}>
        <div>
          <dt>Standards</dt>
          <dd>IEEE 1115 / 485 / 946</dd>
        </div>
        <div>
          <dt>Safety Modules</dt>
          <dd>IEC 62485-2 / 70E D.5</dd>
        </div>
        <div>
          <dt>Nominal Voltages</dt>
          <dd>48 / 110 / 125 / 220 V</dd>
        </div>
        <div>
          <dt>Outputs</dt>
          <dd>LaTeX · 8-Tab XLSX · PDF</dd>
        </div>
        <div>
          <dt>Storage Mode</dt>
          <dd>Local Browser + JSON</dd>
        </div>
      </dl>

      {/* Saved Projects Register */}
      <section aria-labelledby="projects-heading">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 id="projects-heading" className="text-xl font-bold tracking-tight text-[#111827]">
              Saved projects
            </h2>
            <p className="text-xs text-[#6B7280]">
              Stored locally in your browser (IndexedDB). Export JSON to archive or share calculations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search project or doc no."
                aria-label="Search saved projects"
                className="eng-input w-56 pl-9 text-xs sm:text-sm"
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
                className={`cursor-pointer rounded-[6px] border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  filter === chip.id
                    ? "border-[#015EEA] bg-[#E6F0FD] text-[#015EEA]"
                    : "border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F9FAFB]"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="latex-table-wrap">
          <table className="latex-table min-w-[780px] text-left">
            <thead>
              <tr>
                <th>Project / Document No.</th>
                <th>Voltage</th>
                <th>Standard</th>
                <th className="text-right">V<sub>dc</sub></th>
                <th className="text-right">Q<sub>req</sub> / Selected</th>
                <th className="text-center">Status</th>
                <th>Updated</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#6B7280]">
                    Loading workspace projects...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#6B7280]">
                    No matching projects found. Click <strong>New Calculation</strong> or{" "}
                    <strong>Load 150 kV GIS Sample (SUB150)</strong> to begin.
                  </td>
                </tr>
              ) : (
                filtered.map(({ project, selectedLabel, status }) => (
                  <tr key={project.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3">
                      <Link
                        href={`/calculator/${project.id}`}
                        className="font-semibold text-[#111827] hover:text-[#015EEA]"
                      >
                        {project.meta.projectName}
                      </Link>
                      <div className="mt-0.5 flex items-center gap-2 font-mono text-xs text-[#6B7280]">
                        <span>{project.meta.documentNo || "—"}</span>
                        <span>·</span>
                        <span>{project.meta.revision}</span>
                        {project.batteryData.isTemplateData && (
                          <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                            TEMPLATE
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-[#374151]">
                      {project.meta.substationVoltageKv || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-[#374151]">
                      {project.criteria.standard === "ieee1115" ? "IEEE 1115" : "IEEE 485"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-xs tabular-nums text-[#111827]">
                      {project.criteria.nominalVoltageV} V
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-xs font-semibold tabular-nums text-[#111827]">
                      {selectedLabel}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-center">
                      <StatusBadge status={status} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-[#6B7280]">
                      {project.updatedAt.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/calculator/${project.id}`}
                          title="Open Input & Config"
                          className="inline-flex items-center gap-1 rounded-[4px] border border-[#D1D5DB] px-2 py-1 text-xs font-semibold text-[#374151] hover:border-[#015EEA] hover:text-[#015EEA]"
                        >
                          <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          Open
                        </Link>
                        <Link
                          href={`/output/${project.id}`}
                          title="View Calculation Output"
                          className="inline-flex items-center gap-1 rounded-[4px] border border-[#015EEA] bg-[#E6F0FD] px-2 py-1 text-xs font-semibold text-[#015EEA] hover:bg-[#015EEA] hover:text-white"
                        >
                          <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                          Output
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(project.id)}
                          title="Duplicate project"
                          aria-label={`Duplicate ${project.meta.projectName}`}
                          className="cursor-pointer rounded-[4px] border border-[#E5E7EB] p-1.5 text-[#4B5563] hover:bg-[#F3F4F6]"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => exportProjectJson(project)}
                          title="Export project JSON"
                          aria-label={`Export JSON for ${project.meta.projectName}`}
                          className="cursor-pointer rounded-[4px] border border-[#E5E7EB] p-1.5 text-[#4B5563] hover:bg-[#F3F4F6]"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        {confirmDeleteId === project.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(project.id)}
                            className="cursor-pointer rounded-[4px] bg-[#991B1B] px-2 py-1 text-xs font-semibold text-white"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(project.id)}
                            title="Delete project"
                            aria-label={`Delete ${project.meta.projectName}`}
                            className="cursor-pointer rounded-[4px] border border-[#E5E7EB] p-1.5 text-[#6B7280] hover:border-[#FECACA] hover:bg-[#FEE2E2] hover:text-[#991B1B]"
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
      </section>
    </div>
  );
}
