"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronRight, Download, Layers } from "lucide-react";
import { calculateBatteryProject } from "@/lib/engine/calculate";
import { createGis150SampleProject } from "@/lib/engine/presets";
import type { BatteryProject } from "@/lib/engine/types";
import { exportProjectJson, getProject, saveProject } from "@/lib/storage/projects";
import { LiveSummaryRail } from "@/components/calculator/LiveSummaryRail";
import { Step1Project } from "@/components/calculator/Step1Project";
import { Step2Criteria } from "@/components/calculator/Step2Criteria";
import { Step3LoadList } from "@/components/calculator/Step3LoadList";
import { Step4BatteryKt } from "@/components/calculator/Step4BatteryKt";
import { Step5ChargerCable } from "@/components/calculator/Step5ChargerCable";
import { Step6Optional } from "@/components/calculator/Step6Optional";

const STEPS = [
  { num: 1, short: "Project" },
  { num: 2, short: "Criteria" },
  { num: 3, short: "Load List" },
  { num: 4, short: "OEM & Kt" },
  { num: 5, short: "Charger" },
  { num: 6, short: "Optional" },
];

export default function CalculatorPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "gis-150kv-sample";
  const [project, setProject] = useState<BatteryProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeStep, setActiveStep] = useState(3);
  const [expandAll, setExpandAll] = useState(false);
  const [savedAt, setSavedAt] = useState<string>("");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<BatteryProject | null>(null);

  const flushPendingSave = () => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const pending = pendingSaveRef.current;
    if (pending) {
      pendingSaveRef.current = null;
      void saveProject(pending);
    }
  };

  useEffect(() => {
    window.addEventListener("pagehide", flushPendingSave);
    return () => {
      window.removeEventListener("pagehide", flushPendingSave);
      flushPendingSave();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let found = await getProject(id);
      if (!found) {
        // Hydrate 150 kV GIS sample automatically if deep-linked to sample ID
        found = createGis150SampleProject(id);
        await saveProject(found);
      }
      if (!cancelled) {
        setProject(found);
        setSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleProjectChange = (next: BatteryProject) => {
    setProject(next);
    pendingSaveRef.current = next;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const toSave = pendingSaveRef.current;
      pendingSaveRef.current = null;
      saveTimer.current = null;
      if (!toSave) return;
      await saveProject(toSave);
      setSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    }, 250);
  };

  const { result, errorMsg } = useMemo(() => {
    if (!project) return { result: null, errorMsg: null };
    try {
      return { result: calculateBatteryProject(project), errorMsg: null };
    } catch (e) {
      return { result: null, errorMsg: e instanceof Error ? e.message : String(e) };
    }
  }, [project]);

  if (loading || !project) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 font-secondary text-sm text-ink-muted sm:px-6 lg:px-8">
        Loading substation battery project...
      </div>
    );
  }

  const jumpToStep = (step: number) => {
    setExpandAll(false);
    setActiveStep(step);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const stdBadge = project.criteria.standard === "ieee1115" ? "IEEE Std 1115" : "IEEE Std 485";

  return (
    <div className="w-full bg-canvas text-ink">
      {/* Subpage Header Band */}
      <section className="border-b border-line bg-canvas">
        <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 md:py-6 lg:px-8">
          <nav
            aria-label="Breadcrumb"
            className="mb-2 flex flex-wrap items-center gap-1.5 font-display text-xs font-semibold text-ink-muted"
          >
            <Link href="/" className="transition-colors hover:text-accent-bright">
              Overview
            </Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-muted/70" aria-hidden="true" />
            <span className="truncate font-mono text-ink">
              {project.meta.documentNo || project.meta.projectCode}
            </span>
          </nav>

          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="min-w-0">
              <p className="mb-1 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 font-display text-[11.5px] font-bold uppercase tracking-[0.1em] text-accent-bright">
                <span className="shrink-0 whitespace-nowrap font-mono tabular-nums">CLC-01</span>
                <span aria-hidden="true">·</span>
                <span>{stdBadge}</span>
                <span aria-hidden="true">·</span>
                <span className="shrink-0 whitespace-nowrap font-mono tabular-nums">{project.criteria.nominalVoltageV} V DC</span>
              </p>
              <h1 className="truncate font-display text-[1.55rem] font-bold leading-[1.15] tracking-[-0.028em] text-brand-title sm:text-[1.95rem]">
                {project.meta.projectName}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {savedAt && (
                <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-line bg-surface-elevated px-2.5 py-1 font-mono text-[11px] font-medium text-ink-muted tabular-nums">
                  <Check className="h-3.5 w-3.5 text-pass-fg" aria-hidden="true" />
                  <span>Saved {savedAt}</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => exportProjectJson(project)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-line bg-surface px-3.5 py-2 font-display text-xs font-semibold text-ink transition-colors hover:border-border-strong btn-press"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save JSON</span>
              </button>
              <Link
                href={`/output/${project.id}`}
                onClick={flushPendingSave}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] bg-brand px-4 py-2 font-display text-xs font-semibold text-on-brand shadow-[0_6px_20px_-6px_rgba(1,94,234,0.65)] transition-colors hover:bg-brand-hover btn-press"
              >
                <span>View Output</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* 6-Step Horizontal Stepper */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-2">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Calculation steps">
            {STEPS.map((st) => {
              const isActive = !expandAll && activeStep === st.num;
              return (
                <button
                  key={st.num}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setExpandAll(false);
                    setActiveStep(st.num);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] px-3 py-1.5 font-display text-xs font-semibold transition-all btn-press ${
                    isActive
                      ? "bg-brand text-on-brand shadow-[0_6px_16px_-6px_rgba(1,94,234,0.55)]"
                      : "text-ink-muted hover:bg-surface-elevated hover:text-ink"
                  }`}
                >
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums ${
                      isActive ? "text-on-brand" : "text-accent-bright"
                    }`}
                  >
                    0{st.num}
                  </span>
                  <span>{st.short}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setExpandAll((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border px-3 py-1.5 font-display text-xs font-semibold transition-colors btn-press ${
              expandAll
                ? "border-brand/35 bg-brand-light text-accent-bright"
                : "border-line bg-surface-elevated text-ink-muted hover:border-border-strong hover:text-ink"
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{expandAll ? "Step View" : "Expand All"}</span>
          </button>
        </div>

        {/* Main Split Grid: Step Panel + Sticky Live Calculation Rail */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_296px]">
          <div className="space-y-8 rounded-[var(--radius-card)] border border-line border-t-2 border-t-brand bg-surface p-5 sm:p-6">
            {(expandAll || activeStep === 1) && <Step1Project project={project} onChange={handleProjectChange} />}
            {(expandAll || activeStep === 2) && <Step2Criteria project={project} onChange={handleProjectChange} />}
            {(expandAll || activeStep === 3) && <Step3LoadList project={project} onChange={handleProjectChange} />}
            {(expandAll || activeStep === 4) && <Step4BatteryKt project={project} onChange={handleProjectChange} />}
            {(expandAll || activeStep === 5) && <Step5ChargerCable project={project} onChange={handleProjectChange} />}
            {(expandAll || activeStep === 6) && <Step6Optional project={project} onChange={handleProjectChange} />}

            {!expandAll && (
              <div className="flex items-center justify-between border-t border-line pt-5">
                <button
                  type="button"
                  disabled={activeStep <= 1}
                  onClick={() => jumpToStep(Math.max(1, activeStep - 1))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-line bg-surface px-4 py-2 font-display text-sm font-semibold text-ink transition-colors hover:border-border-strong btn-press disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </button>
                {activeStep < 6 ? (
                  <button
                    type="button"
                    onClick={() => jumpToStep(activeStep + 1)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-pill)] bg-brand px-5 py-2 font-display text-sm font-semibold text-on-brand shadow-[0_6px_20px_-6px_rgba(1,94,234,0.65)] transition-colors hover:bg-brand-hover btn-press"
                  >
                    <span>Next Step</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <Link
                    href={`/output/${project.id}`}
                    onClick={flushPendingSave}
                    className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] bg-brand px-5 py-2 font-display text-sm font-semibold text-on-brand shadow-[0_6px_20px_-6px_rgba(1,94,234,0.65)] transition-colors hover:bg-brand-hover btn-press"
                  >
                    <span>View Output Report</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            )}
          </div>

          <LiveSummaryRail
            projectId={project.id}
            result={result}
            errorMsg={errorMsg}
            onJumpToStep={jumpToStep}
          />
        </div>
      </div>
    </div>
  );
}
