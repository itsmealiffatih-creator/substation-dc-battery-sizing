import katex from "katex";
import type { FormulaGroup } from "@/lib/engine/formulas";
import { formatProseSubscriptsHtml } from "@/lib/engine/reportText";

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
    <section id={sectionId} className="scroll-mt-24">
      <h2 className="mb-3 border-b-[1.5px] border-[#111827] pb-2 text-xl font-bold uppercase tracking-tight text-[#111827]">
        <span className="sec-num">{sectionNumeral}</span>MATHEMATICAL FORMULATION
      </h2>
      {sectionIntro && (
        <p className="mb-5 text-sm leading-relaxed text-[#374151]">{sectionIntro}</p>
      )}
      <div className="space-y-7">
        {groups.map((grp, gIdx) => {
          const num = `${groupPrefix}.${gIdx + 1}`;
          return (
            <div
              key={grp.number}
              className="print-break-avoid border-l-[3px] border-l-[#015EEA] bg-white pl-4"
            >
              <div className="mb-2 flex items-baseline gap-2">
                <span className="text-sm font-bold tabular-nums text-[#015EEA]">{num}.</span>
                <h3 className="text-base font-bold text-[#111827]">{grp.title}</h3>
              </div>

              <p
                className="mb-3 text-sm leading-relaxed text-[#374151]"
                dangerouslySetInnerHTML={{ __html: formatProseSubscriptsHtml(grp.explanation) }}
              />

              <div className="mb-3 border-y border-[#E5E7EB] bg-[#FAFAFA] px-4 py-2 overflow-x-auto overflow-y-hidden">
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
                  <div className="mb-1.5 text-xs font-bold uppercase tracking-[0.04em] text-[#4B5563]">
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
            </div>
          );
        })}
      </div>
    </section>
  );
}
