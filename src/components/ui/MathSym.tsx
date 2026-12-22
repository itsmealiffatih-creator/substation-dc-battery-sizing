import katex from "katex";

/**
 * Renders a LaTeX math symbol inline using KaTeX (e.g. "K_t", "V_{\\mathrm{EOD}}", "I_{\\mathrm{bf,total}}").
 */
export function renderMathSym(tex: string): string {
  return katex.renderToString(tex, {
    displayMode: false,
    throwOnError: false,
    strict: false,
  });
}

export function MathSym({ tex, className = "" }: { tex: string; className?: string }) {
  return (
    <span
      className={`inline-math ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: renderMathSym(tex) }}
    />
  );
}
