import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { BrandHeader, ClosingEndCard, fadeRange, slideUp } from "../components/MotionPrimitives";
import { FONT_BODY, FONT_DISPLAY, PALETTE, useProjectFonts } from "../theme";

const METRICS = [
  {
    figure: "0.003%",
    title: "IEEE Std 485-2020 Annex A",
    sub: "1010.37 Ah computed vs 1010.4 Ah published (0.03 Ah difference; S4 and random load exact at 0.00 Ah).",
  },
  {
    figure: "< 0.001",
    title: "IEEE Std 1115-2014 Annex A",
    sub: "All 11 KM438P Kt curve lookups (0.083 m–180 m) match published tables; max float cells exact at 95.",
  },
  {
    figure: "1,293",
    title: "OEM Discharge Curves Audited",
    sub: "19 series and 17,702 data points tested for monotonicity, bounds, and zero NaN / Infinity outputs.",
  },
  {
    figure: "64 / 64",
    title: "Automated Verification Tests",
    sub: "Golden annexes, 49 Zod rejections, seeded invariants, 6-workbook Excel formula audits & E2E smoke.",
  },
];

/** Video 04 — Swiss Verification & IEEE Benchmark Sheet (Light Editorial, 25s / 750f). */
export const Video04IeeeBenchmarks: React.FC = () => {
  useProjectFonts();
  const c = PALETTE.light;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: c.bg,
        color: c.ink,
        fontFamily: FONT_BODY,
        padding: "46px 76px",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Sequence from={0} durationInFrames={120}>
        <TitleScene />
      </Sequence>
      <Sequence from={120} durationInFrames={310}>
        <MetricsMatrixScene />
      </Sequence>
      <Sequence from={430} durationInFrames={195}>
        <DeliverablesScene />
      </Sequence>
      <Sequence from={625} durationInFrames={125}>
        <ClosingEndCard
          dark={false}
          headline="Every calculation checked against published IEEE worked examples."
          subtitle="Open-source MIT repo with reproducible tests on GitHub."
        />
      </Sequence>
    </AbsoluteFill>
  );
};

const TitleScene: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.light;
  const out = interpolate(frame, [104, 119], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader label="Verification Report · v2.0.0" />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", maxWidth: 1320 }}>
        <div style={{ opacity: fadeRange(frame, 4, 18), fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: c.muted, marginBottom: 20 }}>
          Before relying on any engineering tool
        </div>
        <h1
          style={{
            opacity: fadeRange(frame, 6, 26),
            translate: `0px ${slideUp(frame, 6, 26, 20)}px`,
            fontFamily: FONT_DISPLAY,
            fontSize: 80,
            fontWeight: 700,
            lineHeight: 1.07,
            letterSpacing: "-0.03em",
            color: c.inkStrong,
            margin: 0,
          }}
        >
          Show the benchmark error margin, not just a screenshot.
        </h1>
      </div>
    </div>
  );
};

const MetricsMatrixScene: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.light;
  const out = interpolate(frame, [294, 309], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader label="Published Benchmarks" />
      <div style={{ margin: "26px 0 26px", fontFamily: FONT_DISPLAY, fontSize: 40, fontWeight: 700, color: c.inkStrong }}>
        Verified test results in v2.0.0
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 24, flex: 1 }}>
        {METRICS.map((m, i) => {
          const st = 8 + i * 32;
          return (
            <div
              key={m.title}
              style={{
                opacity: fadeRange(frame, st, st + 18),
                translate: `0px ${slideUp(frame, st, 22, 18)}px`,
                borderRadius: 12,
                border: `1px solid ${c.lineStrong}`,
                backgroundColor: c.surface,
                padding: "34px 36px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 700, color: c.muted }}>
                {m.title}
              </div>
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 78,
                  fontWeight: 700,
                  color: c.inkStrong,
                  letterSpacing: "-0.03em",
                  fontVariantNumeric: "lining-nums tabular-nums",
                  lineHeight: 1.0,
                }}
              >
                {m.figure}
              </div>
              <div style={{ fontSize: 19, color: c.muted, lineHeight: 1.45 }}>{m.sub}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const DeliverablesScene: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.light;
  const out = interpolate(frame, [180, 194], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const rows = [
    ["Output 01", "Interactive Web Dashboard", "Duty-cycle step chart, Voltage Envelope ruler, IEEE 1184 UPS panel, Light/Dark modes."],
    ["Output 02", "9-Tab Live-Formula Excel (.xlsx)", "Every total, rating factor, charger criterion & UPS tab wired via live ExcelJS formulas."],
    ["Output 03", "Generic A4 Engineering PDF Dossier", "Full cell-bordered tables, uniform typography, KaTeX derivations & formal sign-off block."],
    ["Output 04", "MIT Open-Source Codebase", "Reproducible Vitest golden tests & Playwright E2E checks directly on GitHub."],
  ];

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader label="Deliverables" />
      <div style={{ margin: "28px 0 26px", fontFamily: FONT_DISPLAY, fontSize: 40, fontWeight: 700, color: c.inkStrong }}>
        One input model. Four review-ready outputs.
      </div>
      <div style={{ border: `1px solid ${c.lineStrong}`, borderRadius: 10, overflow: "hidden", backgroundColor: c.surface }}>
        {rows.map(([id, title, desc], i) => {
          const st = 8 + i * 18;
          return (
            <div
              key={id}
              style={{
                opacity: fadeRange(frame, st, st + 16),
                display: "grid",
                gridTemplateColumns: "180px 440px 1fr",
                borderTop: i === 0 ? "none" : `1px solid ${c.lineStrong}`,
              }}
            >
              <div style={{ padding: "30px 26px", borderRight: `1px solid ${c.lineStrong}`, fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 700, color: c.muted, backgroundColor: c.elevated }}>
                {id}
              </div>
              <div style={{ padding: "30px 26px", borderRight: `1px solid ${c.lineStrong}`, fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 700, color: c.inkStrong }}>
                {title}
              </div>
              <div style={{ padding: "30px 26px", fontSize: 20, color: c.muted, lineHeight: 1.45 }}>
                {desc}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
