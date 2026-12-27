import React from "react";
import { Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { APP_TITLE, AUTHOR_NAME, FONT_BODY, FONT_DISPLAY, PALETTE, SITE_URL } from "../theme";

export const smooth = Easing.bezier(0.22, 1, 0.36, 1);

export const fadeRange = (frame: number, start: number, end: number): number =>
  interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: smooth,
  });

export const slideUp = (frame: number, start: number, distance = 26, dur = 18): number =>
  interpolate(frame, [start, start + dur], [distance, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: smooth,
  });

export const BrandHeader: React.FC<{ dark?: boolean; label?: string }> = ({ dark = false, label }) => {
  const c = dark ? PALETTE.dark : PALETTE.light;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        width: "100%",
        paddingBottom: 22,
        borderBottom: `1px solid ${c.line}`,
        fontFamily: FONT_BODY,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Img
          src={staticFile(dark ? "img/logo-white.svg" : "img/logo.svg")}
          style={{ width: 38, height: 38 }}
        />
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span
            style={{
              fontFamily: FONT_DISPLAY,
              fontSize: 20,
              fontWeight: 700,
              color: c.inkStrong,
              letterSpacing: "-0.02em",
              lineHeight: 1.15,
            }}
          >
            {APP_TITLE}
          </span>
          <span style={{ fontSize: 13, fontWeight: 600, color: c.muted }}>
            {AUTHOR_NAME} · v2.0.0
          </span>
        </div>
      </div>
      {label ? (
        <span
          style={{
            fontFamily: FONT_DISPLAY,
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: c.muted,
            border: `1px solid ${c.line}`,
            borderRadius: 9999,
            padding: "6px 16px",
            backgroundColor: c.surface,
            fontVariantNumeric: "lining-nums tabular-nums",
          }}
        >
          {label}
        </span>
      ) : null}
    </div>
  );
};

export const AppScreenshotFrame: React.FC<{
  src: string;
  caption: string;
  dark?: boolean;
  startFrame?: number;
  zoomFrom?: number;
  zoomTo?: number;
  panY?: number;
  height?: number;
}> = ({ src, caption, dark = false, startFrame = 0, zoomFrom = 1.0, zoomTo = 1.04, panY = 0, height = 680 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = Math.max(0, frame - startFrame);
  const c = dark ? PALETTE.dark : PALETTE.light;
  const scale = interpolate(local, [0, 140], [zoomFrom, zoomTo], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const enter = spring({ frame: local, fps, config: { damping: 22, stiffness: 120 } });
  const opacity = fadeRange(local, 0, 14);
  const translateY = interpolate(enter, [0, 1], [28, 0]);
  const imgShiftY = interpolate(local, [0, 150], [0, panY], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        opacity,
        translate: `0px ${translateY}px`,
        borderRadius: 14,
        border: `1px solid ${c.lineStrong}`,
        backgroundColor: c.surface,
        overflow: "hidden",
        boxShadow: dark
          ? "0 24px 60px -24px rgba(0, 0, 0, 0.75)"
          : "0 24px 60px -28px rgba(15, 23, 42, 0.22)",
        width: "100%",
      }}
    >
      <div
        style={{
          height: 38,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 16px",
          backgroundColor: c.elevated,
          borderBottom: `1px solid ${c.line}`,
          fontFamily: FONT_BODY,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          {[0, 1, 2].map((d) => (
            <span
              key={d}
              style={{ width: 9, height: 9, borderRadius: 9999, backgroundColor: c.lineStrong }}
            />
          ))}
        </div>
        <span style={{ fontSize: 13, fontWeight: 600, color: c.muted }}>{SITE_URL}</span>
        <span style={{ fontSize: 12, fontWeight: 600, color: c.muted }}>{caption}</span>
      </div>
      <div style={{ height, overflow: "hidden", backgroundColor: c.bg, position: "relative" }}>
        <Img
          src={staticFile(src)}
          style={{
            width: "100%",
            height: "auto",
            minHeight: "100%",
            objectFit: "cover",
            objectPosition: "top center",
            scale,
            translate: `0px ${imgShiftY}px`,
            transformOrigin: "center top",
          }}
        />
      </div>
    </div>
  );
};

export const ClosingEndCard: React.FC<{
  dark?: boolean;
  headline?: string;
  subtitle?: string;
  tags?: string[];
}> = ({
  dark = false,
  headline = "Early DC battery checks, verifiable from switching load to A4 dossier.",
  subtitle = "Free, browser-based, MIT open source.",
  tags = ["IEEE 485-2020", "IEEE 1115-2014", "IEEE 946", "IEEE 1184", "IEC 62485-2"],
}) => {
  const frame = useCurrentFrame();
  const c = dark ? PALETTE.dark : PALETTE.light;
  const o1 = fadeRange(frame, 0, 16);
  const o2 = fadeRange(frame, 10, 26);
  const o3 = fadeRange(frame, 20, 36);

  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "0 120px",
        fontFamily: FONT_BODY,
      }}
    >
      <Img
        src={staticFile(dark ? "img/logo-white.svg" : "img/logo.svg")}
        style={{
          width: 76,
          height: 76,
          marginBottom: 28,
          opacity: o1,
          translate: `0px ${slideUp(frame, 0, 18, 18)}px`,
        }}
      />
      <div
        style={{
          opacity: o1,
          translate: `0px ${slideUp(frame, 2, 20, 20)}px`,
          fontFamily: FONT_DISPLAY,
          fontSize: 52,
          fontWeight: 700,
          lineHeight: 1.15,
          letterSpacing: "-0.025em",
          color: c.inkStrong,
          maxWidth: 1180,
        }}
      >
        {headline}
      </div>
      <div
        style={{
          opacity: o2,
          marginTop: 22,
          fontSize: 25,
          fontWeight: 500,
          color: c.muted,
        }}
      >
        {subtitle}
      </div>
      <div
        style={{
          opacity: o2,
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          justifyContent: "center",
          marginTop: 34,
        }}
      >
        {tags.map((t) => (
          <span
            key={t}
            style={{
              fontFamily: FONT_DISPLAY,
              fontSize: 16,
              fontWeight: 600,
              color: c.ink,
              border: `1px solid ${c.lineStrong}`,
              backgroundColor: c.surface,
              borderRadius: 9999,
              padding: "8px 18px",
              fontVariantNumeric: "lining-nums tabular-nums",
            }}
          >
            {t}
          </span>
        ))}
      </div>
      <div
        style={{
          opacity: o3,
          marginTop: 44,
          padding: "16px 34px",
          borderRadius: 9999,
          border: `1.5px solid ${c.inkStrong}`,
          backgroundColor: c.inkStrong,
          color: dark ? PALETTE.dark.bg : "#ffffff",
          fontFamily: FONT_DISPLAY,
          fontSize: 24,
          fontWeight: 700,
          letterSpacing: "-0.01em",
        }}
      >
        {SITE_URL}
      </div>
      <div
        style={{
          opacity: o3,
          marginTop: 20,
          fontSize: 18,
          fontWeight: 600,
          color: c.muted,
        }}
      >
        {AUTHOR_NAME} · MIT License
      </div>
    </div>
  );
};

/** Animated Concept 1 Voltage Ruler + Concept 5 KPI Cards (exact 150 kV GIS sample values). */
export const VoltageEnvelopeVector: React.FC<{ dark?: boolean; startFrame?: number; scale?: number }> = ({
  dark = false,
  startFrame = 0,
  scale = 1,
}) => {
  const frame = useCurrentFrame();
  const f = Math.max(0, frame - startFrame);
  const c = dark ? PALETTE.dark : PALETTE.light;

  const axisMin = 90;
  const axisMax = 145;
  const W = 1360;
  const H = 260;
  const padL = 54;
  const padR = 54;
  const axisY = 144;
  const bandTop = 64;
  const xOf = (v: number) => padL + ((v - axisMin) / (axisMax - axisMin)) * (W - padL - padR);

  const winReveal = fadeRange(f, 8, 28);
  const ovReveal = fadeRange(f, 22, 42);
  const mLoad = fadeRange(f, 34, 48);
  const mBank = fadeRange(f, 44, 58);
  const mFloat = fadeRange(f, 54, 68);
  const mBoost = fadeRange(f, 64, 78);
  const barP = fadeRange(f, 82, 118);

  const kpis = [
    { lbl: "Load EOD", val: "99.6 V", sub: "+0.6 V margin · PASS", color: c.pass, delay: 0 },
    { lbl: "Bank EOD", val: "104.9 V", sub: "5.3 V feeder loss", color: c.muted, delay: 6 },
    { lbl: "Float Charge", val: "128.8 V", sub: "+7.8 V over Vmax · WARN", color: c.amber, delay: 12 },
    { lbl: "Boost Charge", val: "138.0 V", sub: "+17.0 V over Vmax · WARN", color: c.danger, delay: 18 },
  ];

  const chargers = [
    { label: "IEEE 946 Minimum", val: 74.0, color: c.pass, op: 0.8 },
    { label: "OEM 0.2 × C5", val: 90.5, color: c.lineStrong, op: 1 },
    { label: "Selected Charger Frame", val: 100.0, color: c.inkStrong, op: 1, margin: true },
  ];

  const majorTicks = [90, 100, 110, 120, 130, 140, 145];

  return (
    <div
      style={{
        width: 1460,
        scale,
        borderRadius: 16,
        border: `1px solid ${c.lineStrong}`,
        backgroundColor: c.surface,
        padding: "30px 38px 34px",
        fontFamily: FONT_BODY,
        fontVariantNumeric: "lining-nums tabular-nums",
        boxShadow: dark
          ? "0 24px 60px -24px rgba(0,0,0,0.75)"
          : "0 24px 60px -28px rgba(15,23,42,0.16)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          paddingBottom: 18,
          borderBottom: `1px solid ${c.line}`,
          marginBottom: 22,
        }}
      >
        <div>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: 700, color: c.inkStrong }}>
            DC Bus Voltage Envelope &amp; Charger Adequacy
          </div>
          <div style={{ fontSize: 16, color: c.muted, marginTop: 4 }}>
            92 series cells · 5.0% feeder drop at EOD (5.3 V loss)
          </div>
        </div>
        <span
          style={{
            opacity: fadeRange(f, 60, 76),
            fontFamily: FONT_DISPLAY,
            fontSize: 15,
            fontWeight: 700,
            color: c.amber,
            border: `1px solid ${c.amber}`,
            backgroundColor: c.amberSoft,
            borderRadius: 9999,
            padding: "8px 18px",
          }}
        >
          WARN · Boost +17.0 V above Vmax
        </span>
      </div>

      {/* Concept 5 KPI cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 16 }}>
        {kpis.map((k) => (
          <div
            key={k.lbl}
            style={{
              opacity: fadeRange(f, k.delay, k.delay + 16),
              translate: `0px ${slideUp(f, k.delay, 16, 16)}px`,
              border: `1px solid ${c.line}`,
              borderRadius: 10,
              backgroundColor: c.elevated,
              padding: "16px 20px",
            }}
          >
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 15, fontWeight: 600, color: c.muted }}>
              {k.lbl}
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 32, fontWeight: 700, color: c.inkStrong, marginTop: 4 }}>
              {k.val}
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, color: k.color, marginTop: 6 }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Concept 1 Voltage Ruler SVG */}
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
        <defs>
          <pattern id={`ov-hatch-${dark ? "d" : "l"}`} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="10" height="10" fill={c.amber} fillOpacity="0.08" />
            <line x1="0" y1="0" x2="0" y2="10" stroke={c.amber} strokeOpacity="0.28" strokeWidth="2" />
          </pattern>
        </defs>

        <rect
          x={xOf(99)}
          y={bandTop}
          width={(xOf(121) - xOf(99)) * winReveal}
          height={axisY - bandTop}
          fill={c.pass}
          fillOpacity="0.09"
        />
        <line x1={xOf(99)} y1={bandTop} x2={xOf(99)} y2={axisY} stroke={c.pass} strokeWidth="2.5" opacity={winReveal} />
        <line x1={xOf(121)} y1={bandTop} x2={xOf(121)} y2={axisY} stroke={c.pass} strokeWidth="2.5" opacity={winReveal} />

        <rect
          x={xOf(121)}
          y={bandTop}
          width={(xOf(145) - xOf(121)) * ovReveal}
          height={axisY - bandTop}
          fill={`url(#ov-hatch-${dark ? "d" : "l"})`}
        />
        <text
          x={(xOf(121) + xOf(145)) / 2}
          y={bandTop - 12}
          textAnchor="middle"
          fontSize="16"
          fontWeight="700"
          fill={c.amber}
          opacity={ovReveal}
        >
          Over-Voltage Zone (&gt; 121.0 V)
        </text>

        <g opacity={winReveal}>
          <line x1={xOf(99)} y1={34} x2={xOf(121)} y2={34} stroke={c.muted} strokeWidth="1.6" />
          <line x1={xOf(99)} y1={27} x2={xOf(99)} y2={41} stroke={c.muted} strokeWidth="1.6" />
          <line x1={xOf(121)} y1={27} x2={xOf(121)} y2={41} stroke={c.muted} strokeWidth="1.6" />
          <text x={(xOf(99) + xOf(121)) / 2} y={20} textAnchor="middle" fontSize="16" fontWeight="600" fill={c.ink}>
            Allowable Equipment Window: 99.0 V – 121.0 V (Vmin – Vmax)
          </text>
        </g>

        <line x1={xOf(90)} y1={axisY} x2={xOf(145)} y2={axisY} stroke={c.lineStrong} strokeWidth="2" />
        {majorTicks.map((v) => (
          <g key={v}>
            <line x1={xOf(v)} y1={axisY} x2={xOf(v)} y2={axisY + 12} stroke={c.muted} strokeWidth="1.8" />
            <text x={xOf(v)} y={axisY + 32} textAnchor="middle" fontSize="15" fontWeight="600" fill={c.muted}>
              {v} V
            </text>
          </g>
        ))}

        {/* Bank EOD */}
        <g opacity={mBank}>
          <line x1={xOf(104.9)} y1={axisY} x2={xOf(104.9)} y2={106} stroke={c.inkStrong} strokeWidth="2.2" />
          <circle cx={xOf(104.9)} cy={axisY} r="7.5" fill={c.inkStrong} stroke={c.surface} strokeWidth="2" />
          <text x={xOf(104.9)} y={84} textAnchor="middle" fontSize="17" fontWeight="700" fill={c.inkStrong}>
            Bank EOD: 104.9 V
          </text>
          <text x={xOf(104.9)} y={102} textAnchor="middle" fontSize="14" fontWeight="500" fill={c.muted}>
            includes +5.3 V cable drop
          </text>
        </g>

        {/* Boost */}
        <g opacity={mBoost}>
          <line x1={xOf(138)} y1={axisY} x2={xOf(138)} y2={106} stroke={c.danger} strokeWidth="2.2" />
          <circle cx={xOf(138)} cy={axisY} r="7.5" fill={c.danger} stroke={c.surface} strokeWidth="2" />
          <text x={xOf(138)} y={84} textAnchor="middle" fontSize="17" fontWeight="700" fill={c.danger}>
            Boost: 138.0 V
          </text>
          <text x={xOf(138)} y={102} textAnchor="middle" fontSize="14" fontWeight="600" fill={c.danger}>
            +17.0 V above Vmax
          </text>
        </g>

        {/* Load EOD */}
        <g opacity={mLoad}>
          <line x1={xOf(99.6)} y1={axisY} x2={xOf(99.6)} y2={192} stroke={c.pass} strokeWidth="2.2" />
          <circle cx={xOf(99.6)} cy={axisY} r="7.5" fill={c.pass} stroke={c.surface} strokeWidth="2" />
          <text x={xOf(99.6)} y={214} textAnchor="middle" fontSize="17" fontWeight="700" fill={c.pass}>
            Load EOD: 99.6 V
          </text>
          <text x={xOf(99.6)} y={234} textAnchor="middle" fontSize="14" fontWeight="500" fill={c.pass}>
            +0.6 V margin above Vmin
          </text>
        </g>

        {/* Float */}
        <g opacity={mFloat}>
          <line x1={xOf(128.8)} y1={axisY} x2={xOf(128.8)} y2={192} stroke={c.amber} strokeWidth="2.2" />
          <circle cx={xOf(128.8)} cy={axisY} r="7.5" fill={c.amber} stroke={c.surface} strokeWidth="2" />
          <text x={xOf(128.8)} y={214} textAnchor="middle" fontSize="17" fontWeight="700" fill={c.amber}>
            Float: 128.8 V
          </text>
          <text x={xOf(128.8)} y={234} textAnchor="middle" fontSize="14" fontWeight="500" fill={c.amber}>
            +7.8 V above Vmax (check Vdrop diode)
          </text>
        </g>
      </svg>

      {/* Charger comparison */}
      <div style={{ borderTop: `1px solid ${c.line}`, marginTop: 14, paddingTop: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>
          <span style={{ fontFamily: FONT_DISPLAY, fontSize: 16, fontWeight: 700, color: c.inkStrong }}>
            Charger Sizing Comparison (A DC)
          </span>
          <span style={{ fontSize: 15, color: c.muted }}>Governing: OEM 0.2 × C5 (90.5 A)</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {chargers.map((ch) => (
            <div key={ch.label} style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <span style={{ width: 220, fontSize: 16, fontWeight: 600, color: c.muted }}>{ch.label}</span>
              <div style={{ flex: 1, height: 18, borderRadius: 9999, backgroundColor: c.elevated, overflow: "hidden" }}>
                <div
                  style={{
                    height: "100%",
                    width: `${ch.val * barP}%`,
                    borderRadius: 9999,
                    backgroundColor: ch.color,
                    opacity: ch.op,
                  }}
                />
              </div>
              <span style={{ width: 88, textAlign: "right", fontSize: 17, fontWeight: 700, color: c.inkStrong }}>
                {ch.val.toFixed(1)} A
              </span>
              {ch.margin ? (
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: c.inkStrong,
                    backgroundColor: c.elevated,
                    border: `1px solid ${c.line}`,
                    borderRadius: 9999,
                    padding: "4px 14px",
                  }}
                >
                  +9.5 A / +10.5% margin
                </span>
              ) : (
                <span style={{ width: 178 }} />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/** Animated 110 V DC Stepped Duty Cycle SVG (exact 150 kV GIS 8-hour profile). */
export const DutyCycleVector: React.FC<{ dark?: boolean; startFrame?: number }> = ({
  dark = true,
  startFrame = 0,
}) => {
  const frame = useCurrentFrame();
  const f = Math.max(0, frame - startFrame);
  const c = dark ? PALETTE.dark : PALETTE.light;
  const p = fadeRange(f, 0, 48);

  const W = 900;
  const H = 360;
  const padL = 78;
  const padR = 36;
  const padT = 38;
  const padB = 64;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const yOf = (a: number) => padT + plotH - (a / 140) * plotH;

  // Log-like visual compression matching the actual app's duty-cycle chart
  const x0 = padL;
  const x1 = padL + plotW * 0.25;
  const x2 = padL + plotW * 0.78;
  const x3 = padL + plotW;

  const y1 = yOf(114.79);
  const y2 = yOf(22.26);
  const y3 = yOf(39.03);
  const y0 = yOf(0);

  const poly = `M ${x0} ${y0} L ${x0} ${y1} L ${x1} ${y1} L ${x1} ${y2} L ${x2} ${y2} L ${x2} ${y3} L ${x3} ${y3} L ${x3} ${y0} Z`;
  const strokePath = `M ${x0} ${y0} L ${x0} ${y1} L ${x1} ${y1} L ${x1} ${y2} L ${x2} ${y2} L ${x2} ${y3} L ${x3} ${y3}`;

  return (
    <div
      style={{
        borderRadius: 14,
        border: `1px solid ${c.lineStrong}`,
        backgroundColor: c.surface,
        padding: 22,
        fontFamily: FONT_BODY,
        fontVariantNumeric: "lining-nums tabular-nums",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 700, color: c.inkStrong }}>
          110 V DC 8-Hour Stepped Duty Cycle
        </span>
        <span style={{ fontSize: 14, color: c.muted }}>Total raw energy: 179.93 Ah</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }}>
        {[0, 25, 50, 75, 100, 125].map((tick) => (
          <g key={tick}>
            <line x1={padL} y1={yOf(tick)} x2={W - padR} y2={yOf(tick)} stroke={c.line} strokeWidth="1.2" />
            <text x={padL - 12} y={yOf(tick) + 5} textAnchor="end" fontSize="14" fill={c.muted}>
              {tick}
            </text>
          </g>
        ))}
        <line x1={padL} y1={padT} x2={padL} y2={y0} stroke={c.lineStrong} strokeWidth="1.8" />
        <line x1={padL} y1={y0} x2={W - padR} y2={y0} stroke={c.lineStrong} strokeWidth="1.8" />
        <path d={poly} fill={c.inkStrong} fillOpacity={0.11 * p} />
        <path
          d={strokePath}
          fill="none"
          stroke={c.inkStrong}
          strokeWidth="3.5"
          strokeLinejoin="round"
          strokeDasharray="1600"
          strokeDashoffset={1600 * (1 - p)}
        />
        <g opacity={fadeRange(f, 18, 34)}>
          <text x={(x0 + x1) / 2} y={y1 - 12} textAnchor="middle" fontSize="17" fontWeight="700" fill={c.inkStrong}>
            114.79 A
          </text>
          <text x={(x0 + x1) / 2} y={y1 + 28} textAnchor="middle" fontSize="14" fontWeight="600" fill={c.muted}>
            A1 (1 m)
          </text>
        </g>
        <g opacity={fadeRange(f, 30, 46)}>
          <text x={(x1 + x2) / 2} y={y2 - 34} textAnchor="middle" fontSize="14" fontWeight="600" fill={c.muted}>
            A2 (478 m)
          </text>
          <text x={(x1 + x2) / 2} y={y2 - 12} textAnchor="middle" fontSize="17" fontWeight="700" fill={c.inkStrong}>
            22.26 A
          </text>
        </g>
        <g opacity={fadeRange(f, 40, 56)}>
          <text x={(x2 + x3) / 2} y={y3 - 12} textAnchor="middle" fontSize="17" fontWeight="700" fill={c.inkStrong}>
            39.03 A
          </text>
          <text x={(x2 + x3) / 2} y={y3 + 28} textAnchor="middle" fontSize="14" fontWeight="600" fill={c.muted}>
            A3 (1 m)
          </text>
        </g>
        <text x={x0} y={y0 + 26} textAnchor="middle" fontSize="14" fill={c.muted}>0</text>
        <text x={x1} y={y0 + 26} textAnchor="middle" fontSize="14" fill={c.muted}>1 m</text>
        <text x={x2} y={y0 + 26} textAnchor="middle" fontSize="14" fill={c.muted}>479 m</text>
        <text x={x3} y={y0 + 26} textAnchor="middle" fontSize="14" fill={c.muted}>480 m</text>
        <text x={(padL + W - padR) / 2} y={H - 12} textAnchor="middle" fontSize="14" fill={c.muted}>
          Cumulative Time (compressed axis for momentary spike legibility)
        </text>
      </svg>
    </div>
  );
};
