import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import {
  BrandHeader,
  ClosingEndCard,
  VoltageEnvelopeVector,
  fadeRange,
  slideUp,
} from "../components/MotionPrimitives";
import { FONT_BODY, FONT_DISPLAY, PALETTE, useProjectFonts } from "../theme";

/** Video 03 — Pure Vector Motion Graphics: Concept 1 + Concept 5 Voltage Envelope Hero (25s / 750f). */
export const Video03VoltageEnvelope: React.FC = () => {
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
        <Intro />
      </Sequence>
      <Sequence from={120} durationInFrames={360}>
        <HeroRuler />
      </Sequence>
      <Sequence from={480} durationInFrames={145}>
        <Takeaways />
      </Sequence>
      <Sequence from={625} durationInFrames={125}>
        <ClosingEndCard
          dark={false}
          headline="Every margin, limit, and charger frame — visible at a glance."
          subtitle="Try the 150 kV GIS sample preset directly in your browser."
        />
      </Sequence>
    </AbsoluteFill>
  );
};

const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.light;
  const out = interpolate(frame, [104, 119], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader label="Voltage Window Explained" />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", maxWidth: 1320 }}>
        <h1
          style={{
            opacity: fadeRange(frame, 4, 24),
            translate: `0px ${slideUp(frame, 4, 26, 20)}px`,
            fontFamily: FONT_DISPLAY,
            fontSize: 78,
            fontWeight: 700,
            lineHeight: 1.07,
            letterSpacing: "-0.03em",
            color: c.inkStrong,
            margin: 0,
          }}
        >
          Amp-hours are only half of DC battery sizing.
        </h1>
        <p
          style={{
            opacity: fadeRange(frame, 22, 40),
            fontSize: 30,
            color: c.muted,
            marginTop: 26,
            maxWidth: 1120,
            lineHeight: 1.4,
          }}
        >
          The bus voltage window from end-of-discharge to boost charge decides whether your relay panel stays inside limits.
        </p>
      </div>
    </div>
  );
};

const HeroRuler: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.light;
  const out = interpolate(frame, [344, 359], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader label="Live 150 kV GIS Example · 92 Cells" />
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <VoltageEnvelopeVector dark={false} startFrame={6} scale={1.15} />
      </div>
    </div>
  );
};

const Takeaways: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.light;
  const out = interpolate(frame, [130, 144], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cards = [
    { label: "Discharge Side", big: "+0.6 V", detail: "Load EOD holds 99.6 V at the furthest panel after 5.3 V cable drop." },
    { label: "Charge Side", big: "+17.0 V", detail: "Boost hits 138.0 V — flagged immediately so dropping diodes are checked." },
    { label: "Charger Frame", big: "100.0 A", detail: "+9.5 A (+10.5%) reserve over the governing 90.5 A OEM 0.2 × C5 criterion." },
  ];

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader label="Key Decisions Surfaced" />
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 28, alignItems: "center" }}>
        {cards.map((item, i) => {
          const st = 6 + i * 16;
          return (
            <div
              key={item.label}
              style={{
                opacity: fadeRange(frame, st, st + 18),
                translate: `0px ${slideUp(frame, st, 22, 18)}px`,
                borderRadius: 14,
                border: `1px solid ${c.lineStrong}`,
                backgroundColor: c.surface,
                padding: "36px 34px",
                height: 330,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 16, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: c.muted }}>
                {item.label}
              </div>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 66, fontWeight: 700, color: c.inkStrong, fontVariantNumeric: "lining-nums tabular-nums" }}>
                {item.big}
              </div>
              <div style={{ fontSize: 20, color: c.muted, lineHeight: 1.45 }}>
                {item.detail}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
