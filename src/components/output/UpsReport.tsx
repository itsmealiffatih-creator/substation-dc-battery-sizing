import { upsBasis, upsOutputs, type UpsResult } from "@/lib/engine/ups";
import { MathSym } from "@/components/ui/MathSym";

export function UpsReport({ result }: { result: UpsResult }) {
  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-5 print:rounded-none print:border-0 print:p-0 [.pdf-strict_&]:rounded-none [.pdf-strict_&]:border-0 [.pdf-strict_&]:p-0">
      <h3 className="mb-3 font-display text-sm font-bold text-ink print:mb-1 print:text-xs [.pdf-strict_&]:mb-1 [.pdf-strict_&]:text-xs">
        IEEE 1184 UPS &amp; inverter sizing
      </h3>
      <table className="latex-table latex-table-compact text-xs [.pdf-strict_&]:text-[10px]">
        <thead>
          <tr>
            <th className="text-left">Parameter</th>
            <th className="text-left">Calculation</th>
            <th className="text-right">Result</th>
          </tr>
        </thead>
        <tbody>
          {upsOutputs.map(([key, label, unit, tex]) => {
            const isControlling = key === "inverterKva" || key === "eodAmps";
            return (
              <tr key={key} className={isControlling ? "lt-controlling" : undefined}>
                <td className={isControlling ? "font-display" : "font-secondary"}>{label}</td>
                <td>
                  <MathSym tex={tex} />
                </td>
                <td
                  className={`text-right font-mono font-semibold tabular-nums ${
                    isControlling ? "text-accent-bright" : ""
                  }`}
                >
                  {result[key].toFixed(2)} {unit}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2.5 font-secondary text-xs leading-relaxed text-ink-muted print:mt-1.5 print:text-[10px] print:text-[#111317] [.pdf-strict_&]:mt-1.5 [.pdf-strict_&]:text-[10px] [.pdf-strict_&]:text-[#111317]">
        {upsBasis}
      </p>
    </section>
  );
}
