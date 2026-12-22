"use client";

import type { ReactNode } from "react";

export type PdfPageSizeId = "A4" | "A3" | "Letter" | "Legal";
export type PdfOrientation = "portrait" | "landscape";
export type PdfMarginPreset = "compact" | "standard" | "wide";

export interface PdfPageConfig {
  size: PdfPageSizeId;
  orientation: PdfOrientation;
  margin: PdfMarginPreset;
  zoom: number;
}

export const PDF_PAGE_SIZES: Record<
  PdfPageSizeId,
  { label: string; widthMm: number; heightMm: number; desc: string }
> = {
  A4: { label: "A4", widthMm: 210, heightMm: 297, desc: "210 × 297 mm" },
  A3: { label: "A3", widthMm: 297, heightMm: 420, desc: "297 × 420 mm" },
  Letter: { label: "Letter", widthMm: 215.9, heightMm: 279.4, desc: "215.9 × 279.4 mm" },
  Legal: { label: "Legal", widthMm: 215.9, heightMm: 355.6, desc: "215.9 × 355.6 mm" },
};

export const PDF_MARGIN_MM: Record<PdfMarginPreset, { label: string; mm: number }> = {
  compact: { label: "Compact (0.5 in)", mm: 12.7 },
  standard: { label: "Standard (1 in)", mm: 25.4 },
  wide: { label: "Wide (1.25 in)", mm: 31.75 },
};

export const DEFAULT_PDF_PAGE_CONFIG: PdfPageConfig = {
  size: "A4",
  orientation: "portrait",
  margin: "standard",
  zoom: 1,
};

export function getPageDimensionsMm(cfg: PdfPageConfig): { widthMm: number; heightMm: number } {
  const spec = PDF_PAGE_SIZES[cfg.size];
  return cfg.orientation === "portrait"
    ? { widthMm: spec.widthMm, heightMm: spec.heightMm }
    : { widthMm: spec.heightMm, heightMm: spec.widthMm };
}

export function PdfPageToolbar({
  config,
  totalPages,
  onChange,
}: {
  config: PdfPageConfig;
  totalPages: number;
  onChange: (next: PdfPageConfig) => void;
}) {
  const dims = getPageDimensionsMm(config);
  return (
    <div className="no-print mx-auto mb-6 flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#D1D5DB] bg-white px-4 py-2.5 text-xs shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-bold uppercase tracking-[0.04em] text-[#111827]">
          Page Setup
        </span>

        <label className="inline-flex items-center gap-1.5 text-[#374151]">
          <span className="font-semibold">Size</span>
          <select
            aria-label="PDF page size"
            value={config.size}
            onChange={(e) => onChange({ ...config, size: e.target.value as PdfPageSizeId })}
            className="rounded-[4px] border border-[#D1D5DB] bg-white px-2 py-1 text-xs font-semibold text-[#111827] focus:border-[#015EEA] focus:outline-none"
          >
            {(Object.keys(PDF_PAGE_SIZES) as PdfPageSizeId[]).map((k) => (
              <option key={k} value={k}>
                {PDF_PAGE_SIZES[k].label} ({PDF_PAGE_SIZES[k].desc})
              </option>
            ))}
          </select>
        </label>

        <div
          role="group"
          aria-label="Page orientation"
          className="inline-flex rounded-[4px] border border-[#D1D5DB] bg-[#F9FAFB] p-0.5"
        >
          {(["portrait", "landscape"] as PdfOrientation[]).map((ori) => (
            <button
              key={ori}
              type="button"
              onClick={() => onChange({ ...config, orientation: ori })}
              className={`cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors ${
                config.orientation === ori
                  ? "bg-[#111827] text-white"
                  : "text-[#374151] hover:bg-white"
              }`}
            >
              {ori}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-1.5 text-[#374151]">
          <span className="font-semibold">Margin</span>
          <select
            aria-label="PDF page margin"
            value={config.margin}
            onChange={(e) => onChange({ ...config, margin: e.target.value as PdfMarginPreset })}
            className="rounded-[4px] border border-[#D1D5DB] bg-white px-2 py-1 text-xs font-semibold text-[#111827] focus:border-[#015EEA] focus:outline-none"
          >
            {(Object.keys(PDF_MARGIN_MM) as PdfMarginPreset[]).map((k) => (
              <option key={k} value={k}>
                {PDF_MARGIN_MM[k].label}
              </option>
            ))}
          </select>
        </label>

        <label className="inline-flex items-center gap-1.5 text-[#374151]">
          <span className="font-semibold">Zoom</span>
          <select
            aria-label="PDF preview zoom"
            value={String(config.zoom)}
            onChange={(e) => onChange({ ...config, zoom: Number(e.target.value) })}
            className="rounded-[4px] border border-[#D1D5DB] bg-white px-2 py-1 text-xs font-semibold text-[#111827] focus:border-[#015EEA] focus:outline-none"
          >
            <option value="0.75">75%</option>
            <option value="0.85">85%</option>
            <option value="1">100%</option>
          </select>
        </label>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-[#4B5563] tabular-nums">
        <span className="rounded-[3px] border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 font-semibold text-[#111827]">
          {totalPages} {totalPages === 1 ? "page" : "pages"}
        </span>
        <span>
          {dims.widthMm} × {dims.heightMm} mm · {config.orientation}
        </span>
      </div>
    </div>
  );
}

/**
 * Dynamic @page stylesheet injected while in Printed PDF View so browser Print matches
 * the user-selected paper size, orientation, and margin preset.
 */
export function PdfDynamicPrintStyle({ config }: { config: PdfPageConfig }) {
  const marginMm = PDF_MARGIN_MM[config.margin].mm;
  const css = `@media print { @page { size: ${config.size} ${config.orientation}; margin: ${marginMm}mm; } }`;
  return <style>{css}</style>;
}

/**
 * Renders one segregated physical paper sheet (default A4: 210 x 297 mm) with optional
 * running EPC double-rule header and single-rule footer displaying Page X of Y.
 */
export function PdfPageSheet({
  pageNumber,
  totalPages,
  config,
  headerLeft,
  headerRight,
  footerLeft,
  isCover = false,
  sheetLabel,
  children,
}: {
  pageNumber: number;
  totalPages: number;
  config: PdfPageConfig;
  headerLeft: string;
  headerRight: string;
  footerLeft: string;
  isCover?: boolean;
  sheetLabel?: string;
  children: ReactNode;
}) {
  const { widthMm, heightMm } = getPageDimensionsMm(config);
  const marginMm = PDF_MARGIN_MM[config.margin].mm;
  const isLast = pageNumber === totalPages;

  return (
    <div className="mx-auto flex w-full flex-col items-center print:block">
      {/* Subtle desk label above each segregated page */}
      <div
        className="no-print mb-1.5 flex w-full items-center justify-between px-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] text-[#6B7280] tabular-nums"
        style={{ maxWidth: `calc(${widthMm}mm * ${config.zoom})` }}
      >
        <span>
          Page {pageNumber} of {totalPages}
          {sheetLabel ? ` · ${sheetLabel}` : ""}
        </span>
        <span>
          {config.size} {config.orientation} ({widthMm} × {heightMm} mm)
        </span>
      </div>

      {/* Physical Sheet Container */}
      <article
        className={`relative flex flex-col justify-between overflow-hidden border border-[#CBD5E1] bg-white shadow-[0_10px_28px_-10px_rgba(17,24,39,0.22)] print:m-0 print:min-h-0 print:w-full print:max-w-none print:overflow-visible print:border-0 print:p-0 print:shadow-none ${
          isLast ? "" : "print:break-after-page"
        }`}
        style={{
          width: `min(100%, ${widthMm}mm)`,
          minHeight: `${heightMm}mm`,
          padding: `${marginMm}mm`,
          zoom: config.zoom !== 1 ? config.zoom : undefined,
        }}
      >
        {/* Running Header (skipped on cover sheet) */}
        {!isCover && (
          <header className="mb-5 flex items-baseline justify-between gap-4 border-b-[3px] border-double border-[#111827] pb-1.5 text-[9.5px] font-bold uppercase tracking-[0.03em]">
            <span className="truncate text-[#111827]">{headerLeft}</span>
            <span className="shrink-0 text-[#015EEA]">{headerRight}</span>
          </header>
        )}

        {/* Sheet Body */}
        <div className="flex-1">{children}</div>

        {/* Running Footer (skipped on cover sheet) */}
        {!isCover && (
          <footer className="mt-6 flex items-baseline justify-between gap-4 border-t border-[#D1D5DB] pt-1.5 text-[9.5px] text-[#4B5563]">
            <span className="truncate">{footerLeft}</span>
            <span className="shrink-0 font-bold text-[#111827] tabular-nums">
              Page {pageNumber} of {totalPages}
            </span>
          </footer>
        )}
      </article>
    </div>
  );
}
