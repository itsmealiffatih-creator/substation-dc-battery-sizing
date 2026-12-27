"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { createContext, useContext, useState, type ReactNode } from "react";

export type OutputViewMode = "engineering" | "pdf";

interface ReportAccordionContextValue {
  viewMode: OutputViewMode;
  isSectionOpen: (id: string) => boolean;
  isSubOpen: (id: string) => boolean;
  toggleSection: (id: string) => void;
  toggleSub: (id: string) => void;
  openSection: (id: string) => void;
  expandAll: () => void;
  collapseAll: () => void;
}

const ReportAccordionContext = createContext<ReportAccordionContextValue | null>(null);

export function ReportAccordionProvider({
  viewMode,
  sectionIds,
  subIds,
  children,
}: {
  viewMode: OutputViewMode;
  sectionIds: string[];
  subIds: string[];
  children: ReactNode;
}) {
  const [closedSections, setClosedSections] = useState<Record<string, boolean>>({});
  const [closedSubs, setClosedSubs] = useState<Record<string, boolean>>({});

  const isSectionOpen = (id: string) => viewMode === "pdf" || !closedSections[id];
  const isSubOpen = (id: string) => viewMode === "pdf" || !closedSubs[id];

  const toggleSection = (id: string) => {
    setClosedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openSection = (id: string) => {
    setClosedSections((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const toggleSub = (id: string) => {
    setClosedSubs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    setClosedSections({});
    setClosedSubs({});
  };

  const collapseAll = () => {
    const nextSec: Record<string, boolean> = {};
    for (const id of sectionIds) nextSec[id] = true;
    const nextSub: Record<string, boolean> = {};
    for (const id of subIds) nextSub[id] = true;
    setClosedSections(nextSec);
    setClosedSubs(nextSub);
  };

  return (
    <ReportAccordionContext.Provider
      value={{
        viewMode,
        isSectionOpen,
        isSubOpen,
        toggleSection,
        toggleSub,
        openSection,
        expandAll,
        collapseAll,
      }}
    >
      {children}
    </ReportAccordionContext.Provider>
  );
}

export function useReportAccordion() {
  const ctx = useContext(ReportAccordionContext);
  if (!ctx) {
    throw new Error("useReportAccordion must be used within ReportAccordionProvider");
  }
  return ctx;
}

export function ReportSection({
  id,
  numeral,
  title,
  breakAvoid = false,
  children,
}: {
  id: string;
  numeral: string;
  title: ReactNode;
  breakAvoid?: boolean;
  children: ReactNode;
}) {
  const { viewMode, isSectionOpen, toggleSection } = useReportAccordion();
  const isPdf = viewMode === "pdf";
  const open = isSectionOpen(id);

  return (
    <section
      id={id}
      className={`scroll-mt-24 ${breakAvoid ? "print-break-avoid" : ""} ${
        isPdf ? "pt-1" : "border-b border-line/70 pb-8 last:border-b-0"
      }`}
    >
      {isPdf ? (
        <h2 className="mb-3.5 border-b-[1.5px] border-[#111317] pb-1.5 font-sans text-[15px] font-bold uppercase tracking-tight text-[#111317]">
          <span className="mr-2 font-bold text-[#111317]">{numeral}</span>
          {title}
        </h2>
      ) : (
        <h2 className="border-b border-line">
          <button
            type="button"
            onClick={() => toggleSection(id)}
            aria-expanded={open}
            className="group flex w-full cursor-pointer items-center justify-between gap-3 py-3 text-left font-display text-xl font-bold uppercase tracking-tight text-ink transition-colors hover:text-accent-bright btn-press"
          >
            <span>
              <span className="mr-2 font-sans font-bold text-ink tabular-nums">{numeral}</span>
              {title}
            </span>
            <span className="no-print inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-line bg-surface-elevated text-ink-muted transition-colors group-hover:border-brand/40 group-hover:bg-brand-light group-hover:text-accent-bright">
              {open ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronRight className="h-4 w-4" aria-hidden="true" />}
            </span>
          </button>
        </h2>
      )}
      {open && <div className={isPdf ? "pt-0" : "pt-6"}>{children}</div>}
    </section>
  );
}

export function ReportSubsection({
  id,
  title,
  accentLeft = false,
  className = "",
  children,
}: {
  id: string;
  title: ReactNode;
  accentLeft?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { viewMode, isSubOpen, toggleSub } = useReportAccordion();
  const isPdf = viewMode === "pdf";
  const open = isSubOpen(id);

  const wrapperCls = accentLeft
    ? `print-break-avoid border-t border-line pt-4 first:border-t-0 first:pt-0 ${isPdf ? "border-[#cbd5e1] py-2" : "py-2"} ${className}`
    : `print-break-avoid ${className}`;

  return (
    <div className={wrapperCls}>
      {isPdf ? (
        <h3 className="mb-2 font-sans text-[12px] font-bold text-[#111317]">{title}</h3>
      ) : (
        <h3 className="font-display text-base font-bold text-ink">
          <button
            type="button"
            onClick={() => toggleSub(id)}
            aria-expanded={open}
            className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-control)] py-1.5 text-left transition-colors hover:text-accent-bright btn-press"
          >
            <span className="flex items-baseline gap-2">{title}</span>
            <span className="no-print inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-ink-muted transition-colors group-hover:bg-brand-light group-hover:text-accent-bright">
              {open ? <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
            </span>
          </button>
        </h3>
      )}
      {open && <div className={isPdf ? "pt-0" : "pt-3"}>{children}</div>}
    </div>
  );
}
