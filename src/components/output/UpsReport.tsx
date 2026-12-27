import { upsBasis, upsOutputs, type UpsResult } from "@/lib/engine/ups";
import { MathSym } from "@/components/ui/MathSym";

export function UpsReport({ result }: { result: UpsResult }) {
  return (
    <section className="border border-[#E5E7EB] bg-white p-4">
      <h3 className="mb-2 text-sm font-bold text-[#111827]">IEEE 1184 UPS &amp; inverter sizing</h3>
      <table className="latex-table latex-table-compact text-xs">
        <thead>
          <tr>
            <th className="text-left">Parameter</th>
            <th className="text-left">Calculation</th>
            <th className="text-right">Result</th>
          </tr>
        </thead>
        <tbody>
          {upsOutputs.map(([key, label, unit, tex]) => (
            <tr key={key} className={key === "inverterKva" || key === "eodAmps" ? "lt-controlling" : undefined}>
              <td>{label}</td>
              <td>
                <MathSym tex={tex} />
              </td>
              <td className="text-right font-semibold tabular-nums">
                {result[key].toFixed(2)} {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-[#4B5563]">{upsBasis}</p>
    </section>
  );
}
