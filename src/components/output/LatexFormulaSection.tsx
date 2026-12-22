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
        <p className="mb-8 text-sm leading-relaxed text-[#374151]">{sectionIntro}</p>
      )}
      <div className="space-y-10">
        {groups.map((grp, gIdx) => {
          const num = `${groupPrefix}.${gIdx + 1}`;
          return (
            <ReportSubsection
              key={grp.number}
              id={`sub-${groupPrefix}-${gIdx + 1}`}
              accentLeft
              title={
                <>
                  <span className="text-sm font-bold tabular-nums text-[#015EEA]">{num}.</span>
                  <span>{grp.title}</span>
                </>
              }
            >
              <p
                className="mb-4 text-sm leading-relaxed text-[#374151]"
                dangerouslySetInnerHTML={{ __html: formatProseSubscriptsHtml(grp.explanation) }}
              />

              <div className="mb-4 border-y border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3 overflow-x-auto overflow-y-hidden">
                {grp.equations.map((tex, idx) => {
                  const html = katex.renderToString(tex, {
                    displayMode: true,
                    throwOnError: false,
                    strict: false,
                  });
                  return (
                    <div
                      key={idx}
                      className="min-w-0 max-w-full overflow-x-auto overflow-y-hidden py-0.5"
                      dangerouslySetInnerHTML={{ __html: html }}
                    />
                  );
                })}
              </div>

              {grp.variables.length > 0 && (
                <div>
                  <div className="mb-2 text-xs font-bold uppercase tracking-[0.04em] text-[#4B5563]">
                    Where:
                  </div>
                  <div className="latex-table-wrap">
                    <table className="latex-table latex-table-compact">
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
                                className="whitespace-nowrap font-medium text-[#111827]"
                                dangerouslySetInnerHTML={{ __html: symHtml }}
                              />
                              <td
                                className="text-[#374151]"
                                dangerouslySetInnerHTML={{ __html: formatProseSubscriptsHtml(v.description) }}
                              />
                              <td className="whitespace-nowrap text-right font-medium text-[#4B5563]">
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
