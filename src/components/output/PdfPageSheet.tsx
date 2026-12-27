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
    <div className="no-print mx-auto mb-6 flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 text-xs">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-display text-[11px] font-bold uppercase tracking-[0.09em] text-accent-bright">
          Page Setup
        </span>

        <label className="inline-flex items-center gap-1.5 font-display text-ink-muted">
          <span className="font-semibold">Size</span>
          <select
            aria-label="PDF page size"
            value={config.size}
            onChange={(e) => onChange({ ...config, size: e.target.value as PdfPageSizeId })}
            className="rounded-[var(--radius-control)] border border-border-strong bg-canvas px-2.5 py-1.5 font-display text-xs font-semibold text-ink focus:border-accent-bright focus:outline-none"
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
          className="inline-flex rounded-[var(--radius-control)] border border-line bg-surface-elevated p-0.5"
        >
          {(["portrait", "landscape"] as PdfOrientation[]).map((ori) => (
            <button
              key={ori}
              type="button"
              onClick={() => onChange({ ...config, orientation: ori })}
              className={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2.5 py-1 font-display text-[11px] font-semibold capitalize transition-colors btn-press ${
                config.orientation === ori
                  ? "bg-brand text-on-brand"
                  : "text-ink-muted hover:bg-surface hover:text-ink"
              }`}
            >
              {ori}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-1.5 font-display text-ink-muted">
          <span className="font-semibold">Margin</span>
          <select
            aria-label="PDF page margin"
            value={config.margin}
            onChange={(e) => onChange({ ...config, margin: e.target.value as PdfMarginPreset })}
            className="rounded-[var(--radius-control)] border border-border-strong bg-canvas px-2.5 py-1.5 font-display text-xs font-semibold text-ink focus:border-accent-bright focus:outline-none"
          >
            {(Object.keys(PDF_MARGIN_MM) as PdfMarginPreset[]).map((k) => (
              <option key={k} value={k}>
                {PDF_MARGIN_MM[k].label}
              </option>
            ))}
          </select>
        </label>

        <label className="inline-flex items-center gap-1.5 font-display text-ink-muted">
          <span className="font-semibold">Zoom</span>
          <select
            aria-label="PDF preview zoom"
            value={String(config.zoom)}
            onChange={(e) => onChange({ ...config, zoom: Number(e.target.value) })}
            className="rounded-[var(--radius-control)] border border-border-strong bg-canvas px-2.5 py-1.5 font-sans text-xs font-semibold text-ink tabular-nums focus:border-accent-bright focus:outline-none"
          >
            <option value="0.75">75%</option>
            <option value="0.85">85%</option>
            <option value="1">100%</option>
          </select>
        </label>
      </div>

      <div className="flex items-center gap-2 font-sans text-[11px] text-ink-muted tabular-nums">
        <span className="rounded-[var(--radius-pill)] border border-line bg-surface-elevated px-2.5 py-0.5 font-semibold text-ink">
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
 * Dynamic @page and classic publication-grade .pdf-strict stylesheet injected while in
 * Printed PDF View: enforces uniform Open Sans typography (zero monospace), full cell-bordered
 * engineering tables (0.75px #9ca3af gridlines + #f3f4f6 headers), and neutral dark headings
 * without colored left accent bars across all report sections including child components.
 */
export function PdfDynamicPrintStyle({ config }: { config: PdfPageConfig }) {
  const marginMm = PDF_MARGIN_MM[config.margin].mm;
  const css = `
.pdf-strict {
  font-family: 'Open Sans', 'Google Sans', Arial, sans-serif;
  font-variant-numeric: lining-nums tabular-nums;
}
.pdf-strict h1,
.pdf-strict h2,
.pdf-strict h3,
.pdf-strict h4,
.pdf-strict .tabular-nums,
.pdf-strict .font-mono,
.pdf-strict .sec-num {
  font-family: 'Open Sans', 'Google Sans', Arial, sans-serif;
  font-variant-numeric: lining-nums tabular-nums;
}
.pdf-strict .pdf-blue,
.pdf-strict .sec-num {
  color: #111317;
}
.pdf-strict table.latex-table,
.pdf-strict table.pdf-grid-table {
  width: 100%;
  border-collapse: collapse;
  border: 0.75px solid #9ca3af;
  background-color: #ffffff;
  font-family: 'Open Sans', 'Google Sans', Arial, sans-serif;
  font-variant-numeric: lining-nums tabular-nums;
}
.pdf-strict table.latex-table th,
.pdf-strict table.pdf-grid-table th {
  border: 0.75px solid #9ca3af;
  background-color: #f3f4f6;
  color: #111317;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  padding: 4.5px 6px;
  vertical-align: bottom;
}
.pdf-strict table.latex-table td,
.pdf-strict table.pdf-grid-table td {
  border: 0.75px solid #9ca3af;
  background-color: #ffffff;
  color: #111317;
  padding: 4px 6px;
  vertical-align: top;
}
.pdf-strict table.latex-table tbody tr:last-child td,
.pdf-strict table.pdf-grid-table tbody tr:last-child td {
  border-bottom: 0.75px solid #9ca3af;
}
.pdf-strict table.latex-table tr.lt-group td,
.pdf-strict table.pdf-grid-table tr.lt-group td {
  background-color: #e5e7eb;
  border: 0.75px solid #9ca3af;
  font-weight: 700;
  color: #111317;
}
.pdf-strict table.latex-table tr.lt-bay td,
.pdf-strict table.pdf-grid-table tr.lt-bay td {
  background-color: #f9fafb;
  border: 0.75px solid #9ca3af;
  font-weight: 700;
  color: #111317;
}
.pdf-strict table.latex-table tr.lt-subtotal td,
.pdf-strict table.pdf-grid-table tr.lt-subtotal td {
  background-color: #f3f4f6;
  border: 0.75px solid #9ca3af;
  font-weight: 700;
  color: #111317;
}
.pdf-strict table.latex-table tr.lt-controlling td,
.pdf-strict table.latex-table tr.lt-total td,
.pdf-strict table.pdf-grid-table tr.lt-controlling td,
.pdf-strict table.pdf-grid-table tr.lt-total td {
  background-color: #f3f4f6;
  border: 0.75px solid #6b7280;
  font-weight: 700;
  color: #111317;
}
.pdf-strict table.latex-table td.text-accent-bright,
.pdf-strict table.latex-table td .text-accent-bright {
  color: #111317;
}
.pdf-strict table.latex-table.latex-table-compact th,
.pdf-strict table.pdf-grid-table.latex-table-compact th {
  padding: 3.5px 5px;
}
.pdf-strict table.latex-table.latex-table-compact td,
.pdf-strict table.pdf-grid-table.latex-table-compact td {
  padding: 3px 5px;
}
.pdf-strict .pdf-warn-box {
  background-color: #fffbeb;
  border: 0.75px solid #d97706;
  color: #92400e;
}
.pdf-strict .pdf-fail-box {
  background-color: #fef2f2;
  border: 0.75px solid #dc2626;
  color: #991b1b;
}
@media print {
  @page { size: ${config.size} ${config.orientation}; margin: ${marginMm}mm; }
}
`;
  return <style>{css}</style>;
}

/**
 * Renders one segregated physical paper sheet (default A4: 210 x 297 mm) with optional
 * running EPC double-rule header and single-rule footer displaying Page X of Y.
 * Always locked to crisp light-mode engineering paper (#ffffff bg, #111317 ink).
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
        className="no-print mb-1.5 flex w-full items-center justify-between px-0.5 font-sans text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-muted tabular-nums"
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

      {/* Physical Sheet Container — strictly light engineering paper even in dark UI mode */}
      <article
        className={`pdf-strict relative flex flex-col justify-between overflow-hidden border border-[#c2cbd8] bg-[#ffffff] text-[#111317] shadow-[0_12px_32px_-14px_rgba(6,24,59,0.24)] print:m-0 print:min-h-0 print:w-full print:max-w-none print:overflow-visible print:border-0 print:p-0 print:shadow-none ${
          isLast ? "" : "print:break-after-page"
        }`}
        style={{
          width: `min(100%, ${widthMm}mm)`,
          minHeight: `${heightMm}mm`,
          padding: `${marginMm}mm`,
          zoom: config.zoom !== 1 ? config.zoom : undefined,
          colorScheme: "only light",
        }}
      >
        {/* Running Header (skipped on cover sheet; uses div so @media print header rule never hides it) */}
        {!isCover && (
          <div className="mb-5 flex items-baseline justify-between gap-4 border-b-[3px] border-double border-[#111317] pb-1.5 font-sans text-[9.5px] font-bold uppercase tracking-[0.03em]">
            <span className="truncate text-[#111317]">{headerLeft}</span>
            <span className="shrink-0 text-[#374151]">{headerRight}</span>
          </div>
        )}

        {/* Sheet Body */}
        <div className="flex-1">{children}</div>

        {/* Running Footer (skipped on cover sheet; uses div so @media print footer rule never hides it) */}
        {!isCover && (
          <div className="mt-6 flex items-baseline justify-between gap-4 border-t border-[#9ca3af] pt-1.5 font-sans text-[9.5px] text-[#374151]">
            <span className="truncate">{footerLeft}</span>
            <span className="shrink-0 font-sans font-bold text-[#111317] tabular-nums">
              Page {pageNumber} of {totalPages}
            </span>
          </div>
        )}
      </article>
    </div>
  );
}
