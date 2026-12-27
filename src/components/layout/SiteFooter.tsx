"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Copy, Mail } from "lucide-react";
import {
  PORTFOLIO_META,
  PORTFOLIO_NAV_ITEMS,
  PORTFOLIO_URL,
  PortfolioMark,
} from "./PortfolioMark";

const TOOL_ITEMS = [
  {
    label: "Relay TCC Coordination",
    href: `${PORTFOLIO_URL}/calculators/?tool=tcc`,
    std: "IEC 60255",
  },
  {
    label: "DC Battery & Charger",
    href: `${PORTFOLIO_URL}/calculators/?tool=battery`,
    std: "IEEE 485",
  },
  {
    label: "Cable Short-Circuit",
    href: `${PORTFOLIO_URL}/calculators/?tool=cablethermal`,
    std: "IEC 60364",
  },
  {
    label: "Cable Voltage Drop",
    href: `${PORTFOLIO_URL}/calculators/?tool=voltdrop`,
    std: "3φ / 1φ / DC",
  },
] as const;

export function SiteFooter() {
  const [copied, setCopied] = useState(false);

  const copyEmail = useCallback(() => {
    navigator.clipboard?.writeText(PORTFOLIO_META.email).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }, []);

  return (
    <footer className="no-print mt-auto bg-surface border-t border-t-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative py-6 md:py-7">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
            {/* Column 1: Identity */}
            <div className="space-y-2.5">
              <a href={`${PORTFOLIO_URL}/`} className="inline-flex items-center gap-2.5 group">
                <PortfolioMark
                  size={28}
                  alt={PORTFOLIO_META.name}
                  className="h-7 w-7 shrink-0 transition-transform duration-200 group-hover:scale-105"
                />
                <div className="min-w-0 leading-none">
                  <p className="font-display text-[14.5px] font-bold text-ink tracking-[-0.02em]">
                    {PORTFOLIO_META.shortName}
                  </p>
                  <p className="text-[11px] font-semibold text-accent-bright mt-0.5">
                    {PORTFOLIO_META.footerRole}
                  </p>
                </div>
              </a>

              <p className="text-xs text-ink-muted leading-relaxed max-w-[30ch]">
                Primary substation design and ETAP / PowerFactory studies across Southeast Asia.
              </p>

              <p className="text-[11.5px] text-ink-muted">
                {PORTFOLIO_META.location} · <span className="tabular">{PORTFOLIO_META.timezone}</span>
              </p>
            </div>

            {/* Column 2: Navigation with live counts */}
            <div>
              <h2 className="font-display text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted mb-2.5">
                Navigation
              </h2>
              <ul className="space-y-1.5 text-sm">
                {PORTFOLIO_NAV_ITEMS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="group inline-flex items-center justify-between w-full max-w-[200px] text-ink-muted hover:text-accent-bright transition-colors"
                    >
                      <span className="font-medium">{item.label}</span>
                      {"count" in item && item.count && (
                        <span className="tabular text-[11px] font-semibold px-1.5 py-0.5 rounded-[var(--radius-control)] bg-surface-elevated border border-line text-ink-muted group-hover:border-accent-bright/35 group-hover:text-accent-bright transition-colors">
                          {item.count}
                        </span>
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 3: Engineering Tools & Standards */}
            <div>
              <h2 className="font-display text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted mb-2.5">
                Tools &amp; Standards
              </h2>
              <ul className="space-y-1.5 text-sm">
                {TOOL_ITEMS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="group flex items-baseline justify-between gap-2 text-ink-muted hover:text-accent-bright transition-colors"
                    >
                      <span className="font-medium truncate">{item.label}</span>
                      <span className="text-[10.5px] text-ink-muted/80 shrink-0 tabular">
                        {item.std}
                      </span>
                    </a>
                  </li>
                ))}
                <li className="pt-1">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-bright hover:underline"
                  >
                    <span>DC Battery Sizing Pro</span>
                    <span className="rounded-[var(--radius-pill)] bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent-bright">
                      Active
                    </span>
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 4: Direct Contact */}
            <div className="space-y-2.5">
              <h2 className="font-display text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted mb-2.5">
                Get in Touch
              </h2>

              <button
                type="button"
                onClick={copyEmail}
                aria-label={copied ? "Email copied to clipboard" : `Copy ${PORTFOLIO_META.email}`}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 cursor-pointer rounded-[var(--radius-control)] border border-line bg-surface-elevated/70 hover:border-accent-bright/40 text-xs font-medium text-ink transition-colors btn-press"
              >
                <span className="inline-flex items-center gap-2 min-w-0 truncate">
                  <Mail size={14} strokeWidth={2.25} className="text-accent-bright shrink-0" aria-hidden="true" />
                  <span className="truncate">{PORTFOLIO_META.email}</span>
                </span>
                {copied ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-pass-fg shrink-0">
                    <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                    <span>Copied</span>
                  </span>
                ) : (
                  <Copy size={13} strokeWidth={2.25} className="text-ink-muted shrink-0" aria-hidden="true" />
                )}
              </button>

              <div className="flex items-center gap-2 pt-0.5">
                <a
                  href={PORTFOLIO_META.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[var(--radius-control)] border border-line bg-surface text-xs font-semibold text-ink hover:border-line-strong transition-colors btn-press"
                >
                  <span>LinkedIn</span>
                  <ArrowUpRight size={12} strokeWidth={2.25} aria-hidden="true" />
                </a>
                <a
                  href={`${PORTFOLIO_URL}/hire-me/`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-pill)] bg-brand hover:bg-brand-hover text-white text-xs font-semibold transition-colors btn-press on-brand shadow-[0_6px_18px_-6px_rgba(1,94,234,0.6)]"
                >
                  <span>Start a Scope</span>
                  <ArrowRight size={12} strokeWidth={2.25} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-line flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs text-ink-muted">
            <span>&copy; 2026 {PORTFOLIO_META.name}</span>
            <span>500 / 275 / 150 kV GIS &amp; AIS Substation Design · ETAP &amp; PowerFactory</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
