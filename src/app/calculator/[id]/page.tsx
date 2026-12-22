"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Download, Layers } from "lucide-react";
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
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      await saveProject(next);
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
      <div className="mx-auto max-w-7xl px-4 py-16 text-sm text-[#6B7280] sm:px-6 lg:px-8">
        Loading substation battery project...
      </div>
    );
  }

  const jumpToStep = (step: number) => {
    setExpandAll(false);
    setActiveStep(step);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 md:py-8 lg:px-8">
      {/* Compact Breadcrumb & Top Actions */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#6B7280]">
            <Link href="/" className="hover:text-[#015EEA]">
              Projects
            </Link>
            <span>/</span>
            <span className="truncate font-mono text-[#111827]">{project.meta.documentNo || project.meta.projectCode}</span>
          </div>
          <h1 className="mt-1 truncate text-xl font-black tracking-tight text-[#111827] sm:text-2xl">
            {project.meta.projectName}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {savedAt && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#4B5563]">
              <Check className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
              Saved {savedAt}
            </span>
          )}
          <button
            type="button"
            onClick={() => exportProjectJson(project)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Save JSON
          </button>
          <Link
            href={`/output/${project.id}`}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#015EEA] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#014BC0]"
          >
            View Output
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* 6-Step Horizontal Stepper */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#E5E7EB] bg-[#F9FAFB] p-2">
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
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-[#015EEA] text-white"
                    : "text-[#374151] hover:bg-[#E6F0FD] hover:text-[#015EEA]"
                }`}
              >
                <span className={`font-mono ${isActive ? "text-white" : "text-[#015EEA]"}`}>{st.num}</span>
                <span>{st.short}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setExpandAll((v) => !v)}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1.5 text-xs font-semibold ${
            expandAll
              ? "border-[#015EEA] bg-[#E6F0FD] text-[#015EEA]"
              : "border-[#D1D5DB] bg-white text-[#374151]"
          }`}
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          {expandAll ? "Step View" : "Expand All"}
        </button>
      </div>

      {/* Main Split Grid: Step Panel + Sticky Live Calculation Rail */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_290px]">
        <div className="space-y-8 rounded-[6px] border border-[#E5E7EB] bg-white p-5 sm:p-6">
          {(expandAll || activeStep === 1) && <Step1Project project={project} onChange={handleProjectChange} />}
          {(expandAll || activeStep === 2) && <Step2Criteria project={project} onChange={handleProjectChange} />}
          {(expandAll || activeStep === 3) && <Step3LoadList project={project} onChange={handleProjectChange} />}
          {(expandAll || activeStep === 4) && <Step4BatteryKt project={project} onChange={handleProjectChange} />}
          {(expandAll || activeStep === 5) && <Step5ChargerCable project={project} onChange={handleProjectChange} />}
          {(expandAll || activeStep === 6) && <Step6Optional project={project} onChange={handleProjectChange} />}

          {!expandAll && (
            <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-5">
              <button
                type="button"
                disabled={activeStep <= 1}
                onClick={() => jumpToStep(Math.max(1, activeStep - 1))}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-semibold text-[#374151] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft className="h-4 w-4" />
                Previous
              </button>
              {activeStep < 6 ? (
                <button
                  type="button"
                  onClick={() => jumpToStep(activeStep + 1)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] bg-[#015EEA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#014BC0]"
                >
                  Next Step
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <Link
                  href={`/output/${project.id}`}
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#015EEA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#014BC0]"
                >
                  View Output Report
                  <ArrowRight className="h-4 w-4" />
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
  );
}
