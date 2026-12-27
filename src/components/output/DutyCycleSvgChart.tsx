import type { ComputedPeriod } from "@/lib/engine/types";

const SVG_SANS = '"Open Sans", "Google Sans", Arial, sans-serif';

/**
 * Pure vector inline SVG Duty-Cycle Step Diagram (accent trace on the engineering grid).
 * Uses proportional visually-balanced column widths (compressed axis break) when a very long continuous
 * period sits beside 1-minute momentary spikes — matching the clarity of the source Excel `Chart - NEW`.
 */
export function DutyCycleSvgChart({ periods }: { periods: ComputedPeriod[] }) {
  if (periods.length === 0) return null;

  const width = 760;
  const height = 270;
  const padL = 64;
  const padR = 26;
  const padT = 26;
  const padB = 56;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxAmp = Math.max(...periods.map((p) => p.amps), 10);
  const yStep = maxAmp <= 40 ? 10 : maxAmp <= 100 ? 20 : maxAmp <= 200 ? 25 : maxAmp <= 400 ? 50 : 100;
  const yMax = Math.ceil((maxAmp * 1.15) / yStep) * yStep;

  // Use log-weighted visual widths so 1-min spikes remain wide enough to label beside 478-min continuous periods
  const rawWeights = periods.map((p) => Math.max(1.2, Math.log10(p.durationEffMin + 2) + 0.85));
  const totalWeight = rawWeights.reduce((a, b) => a + b, 0);
  const xStarts: number[] = [padL];
  const xWidths: number[] = [];
  for (let i = 0; i < periods.length; i++) {
    const w = (rawWeights[i] / totalWeight) * plotW;
    xWidths.push(w);
    xStarts.push(xStarts[i] + w);
  }

  const yOf = (a: number) => padT + plotH - (a / yMax) * plotH;

  // Step polyline path + shaded area path
  let stepD = `M ${xStarts[0]} ${yOf(0)}`;
  let areaD = `M ${xStarts[0]} ${yOf(0)}`;
  for (let i = 0; i < periods.length; i++) {
    const y = yOf(periods[i].amps);
    stepD += ` L ${xStarts[i]} ${y} L ${xStarts[i + 1]} ${y}`;
    areaD += ` L ${xStarts[i]} ${y} L ${xStarts[i + 1]} ${y}`;
  }
  stepD += ` L ${xStarts[periods.length]} ${yOf(0)}`;
  areaD += ` L ${xStarts[periods.length]} ${yOf(0)} Z`;

  const yTicks: number[] = [];
  for (let v = 0; v <= yMax; v += yStep) yTicks.push(v);

  let cumT = 0;
  const axisTimes: Array<{ x: number; label: string }> = [{ x: padL, label: "0" }];
  for (let i = 0; i < periods.length; i++) {
    cumT += periods[i].durationEffMin;
    axisTimes.push({ x: xStarts[i + 1], label: `${cumT.toFixed(0)} m` });
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="DC Battery Duty-Cycle Step Diagram showing current versus time"
      style={{ fontVariantNumeric: "lining-nums tabular-nums" }}
      className="h-auto w-full rounded-[var(--radius-control)] border border-line bg-surface [.pdf-strict_&]:rounded-none [.pdf-strict_&]:border-[#9ca3af] [.pdf-strict_&]:bg-[#ffffff] print:rounded-none print:border-[#9ca3af]"
    >
      {/* Horizontal Gridlines & Y Ticks */}
      {yTicks.map((v) => {
        const y = yOf(v);
        return (
          <g key={v}>
            <line
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke={v === 0 ? "var(--ink)" : "var(--border)"}
              strokeWidth={v === 0 ? 1.25 : 1}
            />
            <text
              x={padL - 8}
              y={y + 4}
              textAnchor="end"
              fontSize="10.5"
              fontFamily={SVG_SANS}
              fill="var(--ink-muted)"
            >
              {v}
            </text>
          </g>
        );
      })}

      {/* Y Axis Line & Title */}
      <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="var(--ink)" strokeWidth="1.25" />
      <text
        x={18}
        y={padT + plotH / 2}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fontFamily={SVG_SANS}
        fill="var(--ink)"
        transform={`rotate(-90 18 ${padT + plotH / 2})`}
      >
        Current (A)
      </text>

      {/* Shaded step area + restrained slate trace */}
      <path d={areaD} fill="var(--ink-muted)" fillOpacity="0.14" />
      <path d={stepD} fill="none" stroke="var(--ink)" strokeWidth="2.1" strokeLinejoin="miter" />

      {/* Period vertical dashed separators & labels */}
      {periods.map((p, i) => {
        const xMid = xStarts[i] + xWidths[i] / 2;
        const yTop = yOf(p.amps);
        const insideY = p.amps / yMax > 0.22 ? yTop + 18 : yTop - 22;
        const labelColor = p.amps / yMax > 0.22 ? "var(--ink-muted)" : "var(--ink)";
        return (
          <g key={p.id}>
            {i > 0 && (
              <line
                x1={xStarts[i]}
                y1={padT}
                x2={xStarts[i]}
                y2={padT + plotH}
                stroke="var(--border-strong)"
                strokeDasharray="3 3"
              />
            )}
            <text
              x={xMid}
              y={Math.max(padT + 12, Math.min(padT + plotH - 8, yTop - 7))}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="700"
              fontFamily={SVG_SANS}
              fill="var(--ink)"
            >
              {p.amps.toFixed(2)} A
            </text>
            <text
              x={xMid}
              y={Math.min(padT + plotH - 6, Math.max(padT + 26, insideY))}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fontFamily={SVG_SANS}
              fill={labelColor}
            >
              {p.code} ({p.durationEffMin} m)
            </text>
          </g>
        );
      })}

      {/* X Axis Time Markers */}
      {axisTimes.map((tk, idx) => (
        <g key={idx}>
          <line x1={tk.x} y1={padT + plotH} x2={tk.x} y2={padT + plotH + 5} stroke="var(--ink)" />
          <text
            x={tk.x}
            y={padT + plotH + 19}
            textAnchor={idx === 0 ? "start" : idx === axisTimes.length - 1 ? "end" : "middle"}
            fontSize="10"
            fontFamily={SVG_SANS}
            fill="var(--ink-muted)"
          >
            {tk.label}
          </text>
        </g>
      ))}
      <text
        x={padL + plotW / 2}
        y={height - 12}
        textAnchor="middle"
        fontSize="10.5"
        fontFamily={SVG_SANS}
        fill="var(--ink-muted)"
      >
        Cumulative Time (compressed log-spaced axis for momentary spike legibility)
      </text>
    </svg>
  );
}
