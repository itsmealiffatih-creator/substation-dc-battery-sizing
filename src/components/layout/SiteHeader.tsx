"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Menu, Plus, Search, X } from "lucide-react";
import { createBlankProject } from "@/lib/engine/presets";
import { saveProject } from "@/lib/storage/projects";
import {
  PORTFOLIO_META,
  PORTFOLIO_NAV_ITEMS,
  PORTFOLIO_URL,
  PortfolioMark,
} from "./PortfolioMark";
import { ThemeToggle } from "./ThemeToggle";
import { WorkspaceNav } from "./WorkspaceNav";
import { useWorld } from "./WorldProvider";

const ACTIVE_PORTFOLIO_HREF = `${PORTFOLIO_URL}/calculators/`;

export function SiteHeader() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { setCmdOpen } = useWorld();
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });
  const [animateIndicator, setAnimateIndicator] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const navTrackRef = useRef<HTMLDivElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const hasMeasuredRef = useRef(false);

  const targetHref = hoveredHref ?? ACTIVE_PORTFOLIO_HREF;

  const measureIndicator = useCallback(() => {
    const track = navTrackRef.current;
    if (!track || !targetHref) {
      setIndicator((prev) => (prev.opacity === 0 ? prev : { ...prev, opacity: 0 }));
      return;
    }
    const el = linkRefs.current[targetHref];
    if (!el) {
      setIndicator((prev) => (prev.opacity === 0 ? prev : { ...prev, opacity: 0 }));
      return;
    }
    const trackRect = track.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    if (trackRect.width === 0 || elRect.width === 0) return;

    const left = elRect.left - trackRect.left;
    const width = elRect.width;

    if (!hasMeasuredRef.current) {
      hasMeasuredRef.current = true;
      setIndicator({ left, width, opacity: 1 });
      requestAnimationFrame(() => setAnimateIndicator(true));
    } else {
      setIndicator({ left, width, opacity: 1 });
    }
  }, [targetHref]);

  useLayoutEffect(() => {
    measureIndicator();
  }, [measureIndicator]);

  useEffect(() => {
    const track = navTrackRef.current;
    if (!track) return;
    const ro = new ResizeObserver(() => measureIndicator());
    ro.observe(track);
    let cancelled = false;
    document.fonts?.ready?.then(() => {
      if (!cancelled) measureIndicator();
    });
    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [measureIndicator]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
        btnRef.current?.focus();
      }
    }
    function onOutside(e: PointerEvent | FocusEvent) {
      if (e.target instanceof Node && headerRef.current && !headerRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    function onResize() {
      if (window.innerWidth >= 768) setMenuOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("focusin", onOutside);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
      window.removeEventListener("resize", onResize);
    };
  }, [menuOpen]);

  async function handleNewCalculation() {
    const project = await saveProject(createBlankProject());
    setMenuOpen(false);
    router.push(`/calculator/${project.id}`);
  }

  return (
    <>
      <header
        ref={headerRef}
        style={{
          backgroundColor: "var(--header-bg, var(--surface))",
          backdropFilter: "blur(var(--header-blur, 16px)) saturate(150%)",
          WebkitBackdropFilter: "blur(var(--header-blur, 16px)) saturate(150%)",
        }}
        className="no-print sticky top-0 z-50 border-b border-b-brand/15 shadow-[0_1px_0_0_rgba(0,80,200,0.06),0_8px_24px_-18px_rgba(6,24,59,0.2)] transition-colors"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            <a
              href={`${PORTFOLIO_URL}/`}
              className="flex items-center gap-2.5 sm:gap-3 min-w-0 rounded-[var(--radius-control)] py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 group shrink-0"
            >
              <PortfolioMark
                size={34}
                alt={PORTFOLIO_META.name}
                className="h-9 w-9 shrink-0 transition-transform duration-200 group-hover:scale-105"
              />
              <div className="min-w-0 leading-none">
                <span className="block font-display text-[13.5px] sm:text-[14.5px] font-bold text-brand-title tracking-[-0.02em] leading-[1.15] truncate">
                  {PORTFOLIO_META.roleTitle}
                </span>
                <span className="block font-secondary text-[11px] sm:text-[11.5px] font-semibold text-accent-bright tracking-[0.01em] leading-[1.2] mt-0.5 truncate">
                  {PORTFOLIO_META.shortName}
                </span>
              </div>
            </a>

            <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
              <div
                ref={navTrackRef}
                onMouseLeave={() => setHoveredHref(null)}
                className="relative flex items-center gap-1"
              >
                {/* Animated sliding active / hover pill */}
                <span
                  aria-hidden="true"
                  style={{
                    transform: `translateX(${indicator.left}px)`,
                    width: `${indicator.width}px`,
                    opacity: indicator.opacity,
                  }}
                  className={`pointer-events-none absolute left-0 z-0 inset-y-0.5 bg-accent-soft ring-1 ring-brand/20 rounded-[var(--nav-radius,10px)] ${
                    animateIndicator
                      ? "transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      : ""
                  }`}
                />

                {PORTFOLIO_NAV_ITEMS.map((item) => {
                  const active = item.href === ACTIVE_PORTFOLIO_HREF;
                  const highlighted = targetHref === item.href;

                  return (
                    <a
                      key={item.href}
                      ref={(node) => {
                        linkRefs.current[item.href] = node;
                      }}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onMouseEnter={() => setHoveredHref(item.href)}
                      onFocus={() => setHoveredHref(item.href)}
                      onBlur={() => setHoveredHref(null)}
                      className={`relative z-10 font-display px-3 py-1.5 rounded-[var(--nav-radius,10px)] text-[13.5px] transition-colors whitespace-nowrap btn-press ${
                        highlighted || active
                          ? "text-accent-bright font-semibold"
                          : "text-ink-muted hover:text-accent-bright font-medium"
                      }`}
                    >
                      {item.label}
                    </a>
                  );
                })}
              </div>

              <div className="h-4 w-px bg-line mx-2" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                aria-label="Search site and commands"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 cursor-pointer rounded-[var(--nav-radius,10px)] border border-line bg-surface/90 text-xs text-ink-muted hover:text-ink hover:border-line-strong transition-colors btn-press whitespace-nowrap"
              >
                <Search size={13} strokeWidth={2.25} aria-hidden="true" />
                <kbd className="font-mono text-[10.5px] px-1.5 py-0.5 rounded-[calc(var(--nav-radius,10px)*0.6)] bg-surface-elevated border border-line text-ink-muted kbd-cap">
                  Ctrl K
                </kbd>
              </button>

              <ThemeToggle />

              <a
                href={`${PORTFOLIO_URL}/hire-me/`}
                className="ml-1 font-display inline-flex items-center gap-1.5 bg-brand hover:bg-brand-hover text-white px-4 py-1.5 rounded-[var(--nav-radius,10px)] text-[13.5px] font-semibold transition-all whitespace-nowrap btn-press on-brand shadow-[0_6px_20px_-6px_rgba(1,94,234,0.65)] hover:shadow-[0_8px_24px_-6px_rgba(1,94,234,0.8)]"
              >
                <span>Contact</span>
                <ArrowRight size={13} strokeWidth={2.25} aria-hidden="true" />
              </a>
            </nav>

            <div className="flex md:hidden items-center gap-1">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                aria-label="Search site and commands"
                className="inline-flex items-center justify-center p-2 cursor-pointer rounded-[var(--radius-control)] text-ink-muted hover:text-ink hover:bg-surface-elevated btn-press"
              >
                <Search size={19} strokeWidth={2.25} aria-hidden="true" />
              </button>
              <ThemeToggle mobile />
              <button
                ref={btnRef}
                type="button"
                aria-label={menuOpen ? "Close navigation menu" : "Toggle navigation menu"}
                aria-expanded={menuOpen}
                aria-controls="mobile-menu"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex items-center justify-center p-2 cursor-pointer rounded-[var(--radius-control)] text-ink hover:bg-surface-elevated btn-press"
              >
                {menuOpen ? (
                  <X size={21} strokeWidth={2.25} aria-hidden="true" />
                ) : (
                  <Menu size={21} strokeWidth={2.25} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {menuOpen && (
          <nav
            id="mobile-menu"
            aria-label="Mobile navigation"
            className="md:hidden border-t border-line bg-surface"
          >
            <div className="px-4 py-3 space-y-3">
              <div>
                <p className="px-3 pb-1.5 font-display text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                  DC Battery Sizing Pro
                </p>
                <WorkspaceNav
                  label="Mobile battery sizing navigation"
                  variant="mobile"
                  className="flex flex-col space-y-1"
                  onNavigate={() => setMenuOpen(false)}
                />
                <button
                  type="button"
                  onClick={handleNewCalculation}
                  className="mt-2 w-full font-display inline-flex items-center justify-center gap-1.5 cursor-pointer bg-brand hover:bg-brand-hover text-white px-4 py-2.5 rounded-[var(--radius-pill)] text-sm font-semibold transition-colors btn-press on-brand"
                >
                  <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
                  <span>New Calculation</span>
                </button>
              </div>

              <div className="border-t border-line pt-2.5">
                <p className="px-3 pb-1.5 font-display text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                  Alif Fatih Portfolio
                </p>
                <div className="flex flex-col space-y-1">
                  {PORTFOLIO_NAV_ITEMS.map((item) => {
                    const active = item.href === ACTIVE_PORTFOLIO_HREF;
                    return (
                      <a
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`font-display px-3 py-2 rounded-[var(--radius-pill)] text-sm font-semibold transition-colors ${
                          active
                            ? "bg-accent-soft text-accent-bright"
                            : "text-ink-muted hover:text-ink hover:bg-surface-elevated"
                        }`}
                      >
                        {item.label}
                      </a>
                    );
                  })}
                  <a
                    href={`${PORTFOLIO_URL}/hire-me/`}
                    className="mt-1.5 font-display bg-brand hover:bg-brand-hover text-white px-4 py-2.5 rounded-[var(--radius-pill)] text-sm font-semibold text-center on-brand"
                  >
                    Contact
                  </a>
                </div>
              </div>
            </div>
          </nav>
        )}
      </header>

      {/* Slim Tool Workspace Bar directly beneath the master portfolio header */}
      <div className="no-print border-b border-line bg-surface-elevated">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-11 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="hidden sm:inline-flex items-center gap-2 shrink-0 font-display text-xs font-bold text-ink tracking-[-0.01em] whitespace-nowrap">
              <span className="h-2 w-2 rounded-full bg-brand shrink-0" aria-hidden="true" />
              <span>DC Battery Sizing Pro</span>
            </span>
            <span className="hidden sm:block h-3.5 w-px bg-line shrink-0" aria-hidden="true" />
            <WorkspaceNav
              label="DC Battery Sizing workspace"
              variant="bar"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar"
            />
          </div>

          <button
            type="button"
            onClick={handleNewCalculation}
            className="shrink-0 font-display inline-flex items-center gap-1.5 cursor-pointer rounded-[var(--nav-radius,10px)] bg-brand hover:bg-brand-hover text-white px-3 py-1 text-xs font-semibold transition-colors btn-press on-brand"
          >
            <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
            <span>
              New<span className="hidden sm:inline"> Calculation</span>
            </span>
          </button>
        </div>
      </div>
    </>
  );
}
