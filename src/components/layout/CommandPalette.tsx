"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Calculator,
  Compass,
  Copy,
  FileBarChart2,
  FolderOpen,
  Moon,
  Plus,
  Search,
  Sun,
  X,
} from "lucide-react";
import { createBlankProject } from "@/lib/engine/presets";
import type { BatteryProject } from "@/lib/engine/types";
import { listProjects, saveProject } from "@/lib/storage/projects";
import { PORTFOLIO_META, PORTFOLIO_URL } from "./PortfolioMark";
import { useActiveProjectId } from "./WorkspaceNav";
import { useWorld } from "./WorldProvider";

interface CmdItem {
  id: string;
  group: "Workspace" | "Actions" | "Saved Projects" | "Portfolio";
  title: string;
  subtitle: string;
  keywords: string;
  external?: boolean;
  run: () => void;
}

export function CommandPalette() {
  const router = useRouter();
  const activeId = useActiveProjectId();
  const { cmdOpen, setCmdOpen, worldAMode, toggleWorldAMode } = useWorld();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [copiedNote, setCopiedNote] = useState(false);
  const [projects, setProjects] = useState<BatteryProject[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (cmdOpen) {
      lastFocusRef.current = document.activeElement as HTMLElement | null;
      setQuery("");
      setCursor(0);
      setCopiedNote(false);
      listProjects()
        .then((list) => setProjects(list.slice(0, 8)))
        .catch(() => setProjects([]));
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (lastFocusRef.current) {
      lastFocusRef.current.focus();
      lastFocusRef.current = null;
    }
  }, [cmdOpen]);

  const items = useMemo<CmdItem[]>(() => {
    const goInternal = (href: string) => {
      setCmdOpen(false);
      router.push(href);
    };

    const goExternal = (href: string) => {
      setCmdOpen(false);
      window.location.assign(href);
    };

    const workspace: CmdItem[] = [
      {
        id: "ws-home",
        group: "Workspace",
        title: "Saved Projects",
        subtitle: "Projects hub — browse, import JSON, duplicate, or open battery studies",
        keywords: "home saved projects hub index overview battery",
        run: () => goInternal("/"),
      },
      {
        id: "ws-calc",
        group: "Workspace",
        title: "Input & Config (Active Project)",
        subtitle: "6-step DC load list, design criteria, OEM Kt curves, charger & cable sizing",
        keywords: "calculator input config load list duty cycle ieee 1115 485",
        run: () => goInternal(`/calculator/${activeId}`),
      },
      {
        id: "ws-output",
        group: "Workspace",
        title: "Output & Engineering Report",
        subtitle: "Pure LaTeX Section 01, duty-cycle SVG, live-formula Excel & vector PDF dossier",
        keywords: "output report pdf excel latex dossier calculation results",
        run: () => goInternal(`/output/${activeId}`),
      },
      {
        id: "ws-info",
        group: "Workspace",
        title: "Information & Standards Reference",
        subtitle: "IEEE 1115-2014, IEEE 485-2020, IEEE 946, IEC 62485-2 methodology & tables",
        keywords: "info information standards methodology tables ieee iec reference",
        run: () => goInternal("/info"),
      },
    ];

    const actions: CmdItem[] = [
      {
        id: "act-new-calc",
        group: "Actions",
        title: "New Calculation",
        subtitle: "Create a blank substation DC battery sizing project and open Input & Config",
        keywords: "new create blank calculation project start",
        run: () => {
          setCmdOpen(false);
          saveProject(createBlankProject())
            .then((project) => router.push(`/calculator/${project.id}`))
            .catch(() => {});
        },
      },
      {
        id: "act-toggle-theme",
        group: "Actions",
        title:
          worldAMode === "light"
            ? "Switch to dark control-room mode"
            : "Switch to light drafting mode",
        subtitle: "Toggle light / dark surface theme (synced via alif_v3_mode)",
        keywords: "theme dark light mode appearance toggle",
        run: () => {
          toggleWorldAMode();
          setCmdOpen(false);
        },
      },
      {
        id: "act-copy-email",
        group: "Actions",
        title: `Copy email: ${PORTFOLIO_META.email}`,
        subtitle: "Copy direct engineering contact address to clipboard",
        keywords: "copy email mailto contact alif",
        run: () => {
          navigator.clipboard?.writeText(PORTFOLIO_META.email).catch(() => {});
          setCopiedNote(true);
          window.setTimeout(() => {
            setCopiedNote(false);
            setCmdOpen(false);
          }, 700);
        },
      },
    ];

    const savedProjectItems: CmdItem[] = projects.map((p) => ({
      id: `proj-${p.id}`,
      group: "Saved Projects",
      title: p.meta.projectName || "Untitled Project",
      subtitle: `${p.meta.documentNo || p.meta.projectCode || p.id} · ${p.meta.substationVoltageKv || "Substation"} · ${p.criteria.standard === "ieee1115" ? "IEEE 1115" : "IEEE 485"}`,
      keywords: `project saved ${p.meta.projectName} ${p.meta.documentNo} ${p.meta.substationVoltageKv} ${p.criteria.standard}`,
      run: () => goInternal(`/calculator/${p.id}`),
    }));

    const portfolio: CmdItem[] = [
      {
        id: "pf-overview",
        group: "Portfolio",
        title: "Portfolio Overview",
        subtitle: "Alif Fatih — 500/275/150 kV GIS & AIS substation engineering portfolio",
        keywords: "portfolio overview home alif fatih",
        external: true,
        run: () => goExternal(`${PORTFOLIO_URL}/`),
      },
      {
        id: "pf-projects",
        group: "Portfolio",
        title: `Project Experiences (${PORTFOLIO_META.projectsCount})`,
        subtitle: "Filter across 9 clients and 500/275/150/20 kV classes",
        keywords: "portfolio projects damac equinix vantage amman pln gis substation",
        external: true,
        run: () => goExternal(`${PORTFOLIO_URL}/projects/`),
      },
      {
        id: "pf-calculators",
        group: "Portfolio",
        title: `Electrical Calculators (${PORTFOLIO_META.calculatorsCount})`,
        subtitle: "Relay TCC coordination, battery sizing, cable short-circuit & voltage drop",
        keywords: "portfolio calculators tools tcc cable voltdrop workbench",
        external: true,
        run: () => goExternal(`${PORTFOLIO_URL}/calculators/`),
      },
      {
        id: "pf-research",
        group: "Portfolio",
        title: `Research & Notes (${PORTFOLIO_META.articlesCount})`,
        subtitle: "M.Eng. / B.Eng. theses & Kata Ensipedia engineering notes",
        keywords: "portfolio research thoughts articles thesis notes",
        external: true,
        run: () => goExternal(`${PORTFOLIO_URL}/thoughts/`),
      },
      {
        id: "pf-about",
        group: "Portfolio",
        title: "About & Credentials",
        subtitle: "Siemens Energy, UI M.Eng./B.Eng., ETAP & PowerFactory stack",
        keywords: "portfolio about bio education credentials siemens etap",
        external: true,
        run: () => goExternal(`${PORTFOLIO_URL}/about/`),
      },
      {
        id: "pf-contact",
        group: "Portfolio",
        title: "Contact / Start a Scope",
        subtitle: "Direct project inquiry form, email copy, LinkedIn",
        keywords: "portfolio contact hire scope email linkedin",
        external: true,
        run: () => goExternal(`${PORTFOLIO_URL}/hire-me/`),
      },
    ];

    return [...workspace, ...actions, ...savedProjectItems, ...portfolio];
  }, [activeId, projects, router, setCmdOpen, toggleWorldAMode, worldAMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    const terms = q.split(/\s+/);
    return items
      .filter((it) => {
        const hay = `${it.group} ${it.title} ${it.subtitle} ${it.keywords}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .slice(0, 16);
  }, [items, query]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  if (!cmdOpen) return null;

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      setCmdOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => (filtered.length ? (c + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => (filtered.length ? (c - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === "Enter" && filtered[cursor]) {
      e.preventDefault();
      filtered[cursor].run();
    }
  }

  function iconFor(item: CmdItem) {
    if (item.id === "act-toggle-theme") {
      return worldAMode === "light" ? (
        <Moon size={15} strokeWidth={2.25} aria-hidden="true" />
      ) : (
        <Sun size={15} strokeWidth={2.25} aria-hidden="true" />
      );
    }
    if (item.id === "act-new-calc") return <Plus size={15} strokeWidth={2.25} aria-hidden="true" />;
    if (item.id === "act-copy-email") return <Copy size={15} strokeWidth={2.25} aria-hidden="true" />;
    if (item.id === "ws-home" || item.group === "Saved Projects") {
      return <FolderOpen size={15} strokeWidth={2.25} aria-hidden="true" />;
    }
    if (item.id === "ws-calc" || item.id === "pf-calculators") {
      return <Calculator size={15} strokeWidth={2.25} aria-hidden="true" />;
    }
    if (item.id === "ws-output") return <FileBarChart2 size={15} strokeWidth={2.25} aria-hidden="true" />;
    if (item.id === "ws-info" || item.id === "pf-research") {
      return <BookOpen size={15} strokeWidth={2.25} aria-hidden="true" />;
    }
    if (item.id === "pf-projects") return <Briefcase size={15} strokeWidth={2.25} aria-hidden="true" />;
    return <Compass size={15} strokeWidth={2.25} aria-hidden="true" />;
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-sm flex items-start justify-center pt-[10vh] px-4 no-print"
      onClick={() => setCmdOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick command palette"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
        className="w-full max-w-2xl rounded-[var(--radius-card)] border border-line-strong bg-surface text-ink shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-line">
          <Search size={17} strokeWidth={2.25} className="text-accent-bright shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to battery workspace, saved projects, theme, or portfolio..."
            aria-label="Search commands, battery projects, and portfolio links"
            className="w-full border-0 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCmdOpen(false)}
            aria-label="Close command palette"
            className="p-1 cursor-pointer rounded-[var(--radius-control)] text-ink-muted hover:text-ink hover:bg-surface-elevated"
          >
            <X size={15} strokeWidth={2.25} aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[56vh] overflow-y-auto p-1.5">
          {copiedNote && (
            <div className="px-3 py-2 mb-1.5 rounded-[var(--radius-control)] bg-accent-soft text-accent-bright text-xs font-semibold">
              Copied {PORTFOLIO_META.email} to clipboard
            </div>
          )}

          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-muted">
              No matches for &ldquo;{query}&rdquo;. Try &ldquo;Output&rdquo;, &ldquo;IEEE 1115&rdquo;, or &ldquo;Projects&rdquo;.
            </p>
          ) : (
            <ul role="listbox" aria-label="Search results" className="space-y-0.5">
              {filtered.map((item, idx) => {
                const selected = idx === cursor;
                return (
                  <li key={item.id} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onMouseEnter={() => setCursor(idx)}
                      onClick={item.run}
                      className={`w-full text-left px-3 py-2 cursor-pointer rounded-[var(--radius-control)] flex items-center gap-3 transition-colors ${
                        selected ? "bg-accent-soft text-accent-bright" : "text-ink hover:bg-surface-elevated"
                      }`}
                    >
                      <span className="w-7 h-7 rounded-[var(--radius-control)] border border-line bg-canvas flex items-center justify-center shrink-0">
                        {iconFor(item)}
                      </span>
                      <span className="min-w-0 flex-grow">
                        <span className="block font-display text-sm font-semibold truncate">{item.title}</span>
                        <span className="block text-xs text-ink-muted truncate">{item.subtitle}</span>
                      </span>
                      <span className="text-[11px] text-ink-muted shrink-0">{item.group}</span>
                      {item.external ? (
                        <ArrowUpRight size={13} strokeWidth={2.25} className="opacity-60 shrink-0" aria-hidden="true" />
                      ) : (
                        <ArrowRight size={13} strokeWidth={2.25} className="opacity-60 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="px-4 py-2 border-t border-line bg-canvas flex items-center justify-between text-[11px] text-ink-muted">
          <span>Up/Down to navigate, Enter to open, Esc to close</span>
          <span className="font-mono">Ctrl K</span>
        </div>
      </div>
    </div>
  );
}
