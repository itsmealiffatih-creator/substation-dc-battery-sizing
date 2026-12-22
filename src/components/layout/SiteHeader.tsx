"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { createBlankProject } from "@/lib/engine/presets";
import { getLastProjectId, saveProject } from "@/lib/storage/projects";

const PORTFOLIO_BASE = "https://engineer-portofolio-v2.vercel.app";

const PORTFOLIO_NAV = [
  { label: "Overview", href: `${PORTFOLIO_BASE}/`, active: false },
  { label: "Projects", href: `${PORTFOLIO_BASE}/projects/`, active: false },
  { label: "Calculators", href: `${PORTFOLIO_BASE}/calculators/`, active: true },
  { label: "Research", href: `${PORTFOLIO_BASE}/thoughts/`, active: false },
  { label: "About", href: `${PORTFOLIO_BASE}/about/`, active: false },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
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

  const handleNewCalc = async () => {
    const proj = createBlankProject();
    await saveProject(proj);
    setMobileOpen(false);
    router.push(`/calculator/${proj.id}`);
  };

  const toolNavItems = [
    { href: "/", label: "Saved Projects", active: pathname === "/" },
    { href: `/calculator/${activeId}`, label: "Input & Config", active: pathname.startsWith("/calculator") },
    { href: `/output/${activeId}`, label: "Output", active: pathname.startsWith("/output") },
    { href: "/info", label: "Information", active: pathname.startsWith("/info") },
  ];

  return (
    <header className="no-print sticky top-0 z-50 w-full bg-white">
      {/* Master Portfolio Header — unified with engineer-portofolio-v2 */}
      <div className="border-b border-[#DFE4EC] bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <a
              href={`${PORTFOLIO_BASE}/`}
              className="flex min-w-0 items-center gap-3 rounded py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0050C8]"
            >
              <img
                src="/img/logo.svg"
                alt="Muhammad Alif Fatih Rahman"
                width={36}
                height={36}
                className="h-9 w-9 shrink-0"
              />
              <div className="min-w-0 leading-none">
                <span
                  className="block truncate text-[14px] font-bold leading-[1.15] tracking-[-0.02em] text-black sm:text-[15px]"
                  style={{ fontFamily: "'Google Sans', 'Open Sans', system-ui, sans-serif" }}
                >
                  Professional Electrical Engineer
                </span>
                <span
                  className="mt-0.5 block truncate text-[11.5px] font-semibold leading-[1.2] tracking-[0.01em] text-[#0050C8] sm:text-[12px]"
                  style={{ fontFamily: "'Open Sans', 'Google Sans', system-ui, sans-serif" }}
                >
                  Alif Fatih
                </span>
              </div>
            </a>

            <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
              {PORTFOLIO_NAV.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  style={{ fontFamily: "'Google Sans', 'Open Sans', system-ui, sans-serif" }}
                  className={`whitespace-nowrap rounded px-3 py-1.5 text-[13.5px] transition-colors ${
                    item.active
                      ? "bg-[#EAF1FC] font-semibold text-[#0050C8]"
                      : "font-medium text-[#4A5565] hover:bg-[#F5F7FA] hover:text-[#0050C8]"
                  }`}
                >
                  {item.label}
                </a>
              ))}

              <div className="mx-2 h-4 w-px bg-[#DFE4EC]" aria-hidden="true" />

              <a
                href={`${PORTFOLIO_BASE}/hire-me/`}
                style={{ fontFamily: "'Google Sans', 'Open Sans', system-ui, sans-serif" }}
                className="whitespace-nowrap rounded bg-[#0050C8] px-4 py-1.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#003E9E]"
              >
                Contact
              </a>
            </nav>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              className="rounded p-2 text-[#111317] hover:bg-[#F5F7FA] md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Tool Sub-Navigation Bar for DC Battery Sizing Pro */}
      <div className="border-b border-[#DFE4EC] bg-[#F5F7FA]">
        <div className="mx-auto flex h-11 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
            <Link
              href="/"
              style={{ fontFamily: "'Open Sans', 'Google Sans', system-ui, sans-serif" }}
              className="shrink-0 rounded bg-[#EAF1FC] px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#0050C8]"
            >
              DC Battery Sizing Pro
            </Link>
            <span className="hidden h-3.5 w-px bg-[#C2CBD8] sm:inline-block" aria-hidden="true" />
            <nav aria-label="Battery sizing workspace" className="hidden items-center gap-1 sm:flex">
              {toolNavItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  style={{ fontFamily: "'Google Sans', 'Open Sans', system-ui, sans-serif" }}
                  className={`whitespace-nowrap rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                    item.active
                      ? "bg-white text-[#0050C8] shadow-[inset_0_0_0_1px_#C2CBD8]"
                      : "text-[#4A5565] hover:bg-white/70 hover:text-[#111317]"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <button
            type="button"
            onClick={handleNewCalc}
            style={{ fontFamily: "'Google Sans', 'Open Sans', system-ui, sans-serif" }}
            className="shrink-0 cursor-pointer rounded bg-[#0050C8] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#003E9E]"
          >
            + New Calculation
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-b border-[#DFE4EC] bg-white px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[#4A5565]">
              Battery Sizing Workspace
            </p>
            {toolNavItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`rounded px-3 py-2 text-sm font-semibold ${
                  item.active ? "bg-[#EAF1FC] text-[#0050C8]" : "text-[#374151]"
                }`}
              >
                {item.label}
              </Link>
            ))}

            <div className="my-2 h-px bg-[#DFE4EC]" />

            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[#4A5565]">
              Portfolio
            </p>
            {PORTFOLIO_NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`rounded px-3 py-2 text-sm font-semibold ${
                  item.active ? "bg-[#EAF1FC] text-[#0050C8]" : "text-[#4A5565]"
                }`}
              >
                {item.label}
              </a>
            ))}
            <a
              href={`${PORTFOLIO_BASE}/hire-me/`}
              className="mt-2 rounded bg-[#0050C8] px-4 py-2.5 text-center text-sm font-semibold text-white"
            >
              Contact
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
