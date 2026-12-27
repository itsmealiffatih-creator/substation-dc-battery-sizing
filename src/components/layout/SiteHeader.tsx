"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { createBlankProject } from "@/lib/engine/presets";
import { saveProject } from "@/lib/storage/projects";
import { PORTFOLIO_URL, PortfolioMark } from "./PortfolioMark";
import { ThemeToggle } from "./ThemeToggle";
import { WorkspaceNav } from "./WorkspaceNav";

export function SiteHeader() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    function onOutside(event: PointerEvent | FocusEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    }
    const desktop = window.matchMedia("(min-width: 64rem)");
    const close = () => setOpen(false);
    desktop.addEventListener("change", close);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("focusin", onOutside);
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
    };
  }, [open]);

  async function newCalculation() {
    const project = await saveProject(createBlankProject());
    setOpen(false);
    router.push(`/calculator/${project.id}`);
  }

  const newButton = (
    <button type="button" onClick={newCalculation} className="cursor-pointer rounded bg-brand px-3 py-1.5 text-sm font-semibold text-on-brand hover:bg-brand-hover">
      New Calculation
    </button>
  );
  return (
    <header ref={header} className="no-print sticky top-0 z-50 border-b border-line bg-surface">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <a href={PORTFOLIO_URL} aria-label="Alif Fatih’s portfolio" className="flex min-w-0 items-center gap-2.5 rounded">
          <PortfolioMark />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold text-ink sm:text-base">Substation DC Battery Sizing</span>
            <span className="block text-xs text-ink-muted">Alif Fatih · Portfolio</span>
          </span>
        </a>
        <WorkspaceNav label="Primary" className="ml-auto hidden items-center gap-0.5 lg:flex" />
        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden lg:block">{newButton}</div>
          <ThemeToggle />
          <button type="button" ref={trigger} aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "Close navigation" : "Open navigation"}
            onClick={() => setOpen(!open)} className="grid h-8 w-8 cursor-pointer place-items-center rounded border border-line-strong text-ink hover:bg-surface-elevated lg:hidden">
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
      <div id="mobile-menu" hidden={!open} className="absolute inset-x-0 top-full border-y border-line bg-surface p-3 shadow-sm lg:hidden">
        <WorkspaceNav label="Mobile navigation" className="mb-3 grid gap-1" onNavigate={() => setOpen(false)} />
        {newButton}
      </div>
    </header>
  );
}
