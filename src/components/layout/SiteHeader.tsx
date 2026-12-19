"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { createBlankProject } from "@/lib/engine/presets";
import { getLastProjectId, saveProject } from "@/lib/storage/projects";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeId, setActiveId] = useState<string>("gis-150kv-sample");

  useEffect(() => {
    const match = pathname.match(/^\/(?:calculator|output)\/([^/]+)/);
    if (match) {
      setActiveId(match[1]);
    } else {
      const saved = getLastProjectId();
      if (saved) setActiveId(saved);
    }
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setProgress(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pathname]);

  const handleNewCalc = async () => {
    const proj = createBlankProject();
    await saveProject(proj);
    setMobileOpen(false);
    router.push(`/calculator/${proj.id}`);
  };

  const navItems = [
    { href: "/", label: "Projects", active: pathname === "/" },
    { href: `/calculator/${activeId}`, label: "Input & Config", active: pathname.startsWith("/calculator") },
    { href: `/output/${activeId}`, label: "Output", active: pathname.startsWith("/output") },
    { href: "/info", label: "Information", active: pathname.startsWith("/info") },
  ];

  return (
    <header className="no-print sticky top-0 z-50 w-full border-b border-[#E5E7EB] bg-white">
      <div id="energy-bar" style={{ width: `${progress}%` }} aria-hidden="true" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-20 items-center justify-between gap-4">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 rounded-[6px] py-1">
            <img
              src="/img/logo.svg"
              alt="Muhammad Alif Fatih Rahman"
              width={40}
              height={40}
              className="h-9 w-9 shrink-0 sm:h-10 sm:w-10"
            />
            <div className="min-w-0">
              <span className="block truncate text-sm font-bold leading-tight text-[#111827] sm:text-[17px]">
                Muhammad Alif Fatih Rahman
              </span>
              <span className="block truncate font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#015EEA] sm:text-[11px]">
                Substation DC Battery Sizing
              </span>
            </div>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1.5 md:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={`rounded-[6px] px-3.5 py-2 text-sm font-semibold transition-colors ${
                  item.active
                    ? "bg-[#E6F0FD] text-[#015EEA]"
                    : "text-[#374151] hover:bg-[#F9FAFB] hover:text-[#015EEA]"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={handleNewCalc}
              className="ml-2 cursor-pointer rounded-[6px] bg-[#015EEA] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#014BC0]"
            >
              New Calculation
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="rounded-[6px] p-2 text-[#015EEA] md:hidden"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#E5E7EB] bg-white px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`rounded-[6px] px-3 py-2.5 text-sm font-semibold ${
                  item.active ? "bg-[#E6F0FD] text-[#015EEA]" : "text-[#374151]"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={handleNewCalc}
              className="mt-2 rounded-[6px] bg-[#015EEA] px-4 py-2.5 text-left text-sm font-semibold text-white"
            >
              New Calculation
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
