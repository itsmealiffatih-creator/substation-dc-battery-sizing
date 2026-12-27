import katex from "katex";
import type { FormulaGroup } from "@/lib/engine/formulas";
import { formatProseSubscriptsHtml } from "@/lib/engine/reportText";
import { ReportSection, ReportSubsection } from "@/components/output/CollapsibleReport";

/**
 * Section V — Mathematical Formulation with section-by-section engineering explanations,
 * KaTeX display equations, and sharp-edged LaTeX booktabs variable nomenclature tables.
 */
export function LatexFormulaSection({
  groups,
  sectionIntro,
  sectionNumeral = "V.",
  sectionId = "sec-05",
  groupPrefix = "5",
}: {
  groups: FormulaGroup[];
  sectionIntro?: string;
  sectionNumeral?: string;
  sectionId?: string;
  groupPrefix?: string;
}) {
  return (
    <ReportSection id={sectionId} numeral={sectionNumeral} title="MATHEMATICAL FORMULATION">
      {sectionIntro && (
        <p className="mb-8 font-secondary text-sm leading-relaxed text-ink-muted [.pdf-strict_&]:mb-4 [.pdf-strict_&]:text-[11px] [.pdf-strict_&]:leading-relaxed [.pdf-strict_&]:text-[#111317]">
          {sectionIntro}
        </p>
      )}
      <div className="space-y-8">
        {groups.map((grp, gIdx) => {
          const num = `${groupPrefix}.${gIdx + 1}`;
          return (
            <ReportSubsection
              key={grp.number}
              id={`sub-${groupPrefix}-${gIdx + 1}`}
              className="border-t border-[#cbd5e1] pt-4 first:border-t-0 first:pt-0"
              title={
                <>
                  <span className="font-sans text-sm font-bold text-ink [.pdf-strict_&]:text-xs [.pdf-strict_&]:text-[#111317] tabular-nums">
                    {num}.
                  </span>
                  <span>{grp.title}</span>
                </>
              }
            >
              <p
                className="mb-4 font-secondary text-sm leading-relaxed text-ink-muted [.pdf-strict_&]:mb-2.5 [.pdf-strict_&]:text-[11px] [.pdf-strict_&]:leading-relaxed [.pdf-strict_&]:text-[#111317]"
                dangerouslySetInnerHTML={{ __html: formatProseSubscriptsHtml(grp.explanation) }}
              />

              <div className="mb-4 overflow-x-auto overflow-y-hidden border border-[#9ca3af] bg-canvas px-4 py-3 [.pdf-strict_&]:mb-2.5 [.pdf-strict_&]:border-x-0 [.pdf-strict_&]:border-y [.pdf-strict_&]:border-[#9ca3af] [.pdf-strict_&]:bg-[#ffffff]">
                {grp.equations.map((tex, idx) => {
                  const html = katex.renderToString(tex, {
                    displayMode: true,
                    throwOnError: false,
                    strict: false,
                  });
                  return (
                    <div
                      key={idx}
                      className="min-w-0 max-w-full overflow-x-auto overflow-y-hidden py-0.5 text-ink [.pdf-strict_&]:text-[#111317]"
                      dangerouslySetInnerHTML={{ __html: html }}
                    />
                  );
                })}
              </div>

              {grp.variables.length > 0 && (
                <div>
                  <div className="mb-2 font-sans text-xs font-bold uppercase tracking-[0.04em] text-ink [.pdf-strict_&]:mb-1 [.pdf-strict_&]:text-[10.5px] [.pdf-strict_&]:text-[#111317]">
                    Where:
                  </div>
                  <div className="latex-table-wrap">
                    <table className="latex-table latex-table-compact w-full border-collapse border border-[#9ca3af] font-sans tabular-nums [&_th]:border [&_th]:border-[#9ca3af] [&_th]:bg-surface-elevated [&_th]:text-ink [&_td]:border [&_td]:border-[#9ca3af] [.pdf-strict_&]:[&_th]:bg-[#f3f4f6] [.pdf-strict_&]:[&_th]:text-[#111317] [.pdf-strict_&]:[&_td]:text-[#111317]">
                      <thead>
                        <tr>
                          <th className="w-[22%] text-left">Symbol</th>
                          <th className="text-left">Variable Description</th>
                          <th className="w-[14%] text-right">Unit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {grp.variables.map((v, vIdx) => {
                          const symHtml = katex.renderToString(v.symbol, {
                            displayMode: false,
                            throwOnError: false,
                            strict: false,
                          });
                          return (
                            <tr key={`${num}-v${vIdx}`}>
                              <td
                                className="whitespace-nowrap font-medium text-ink [.pdf-strict_&]:text-[#111317]"
                                dangerouslySetInnerHTML={{ __html: symHtml }}
                              />
                              <td
                                className="font-secondary text-ink-muted [.pdf-strict_&]:text-[#111317]"
                                dangerouslySetInnerHTML={{ __html: formatProseSubscriptsHtml(v.description) }}
                              />
                              <td className="whitespace-nowrap text-right font-sans font-medium text-ink-muted [.pdf-strict_&]:text-[#374151] tabular-nums">
                                {v.unit}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </ReportSubsection>
          );
        })}
      </div>
    </ReportSection>
  );
}
