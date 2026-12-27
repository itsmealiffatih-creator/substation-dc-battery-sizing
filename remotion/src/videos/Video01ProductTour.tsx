import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import {
  AppScreenshotFrame,
  BrandHeader,
  ClosingEndCard,
  VoltageEnvelopeVector,
  fadeRange,
  slideUp,
} from "../components/MotionPrimitives";
import { CAPTURES, FONT_BODY, FONT_DISPLAY, PALETTE, useProjectFonts } from "../theme";

/** Video 01 — Calm Editorial Product Tour (Light Paper, 25s / 750f). */
export const Video01ProductTour: React.FC = () => {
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
      <Sequence from={0} durationInFrames={135}>
        <OpeningTitle />
      </Sequence>
      <Sequence from={135} durationInFrames={165}>
        <ScreenChapter
          index="01"
          title="Overview & saved projects"
          desc="48 / 110 / 125 / 220 V DC auxiliary systems — stored locally in your browser."
          hasCapture={CAPTURES.available.overview}
          src="captures/overview.png"
          caption="Overview"
          panY={-90}
        />
      </Sequence>
      <Sequence from={300} durationInFrames={165}>
        <ScreenChapter
          index="02"
          title="Six-step IEEE sizing workflow"
          desc="19 OEM battery series (1,293 curves), EOD cable drop, charger sizing, and IEEE 1184 UPS."
          hasCapture={CAPTURES.available.calculator}
          src="captures/calculator.png"
          caption="Calculator"
          panY={-120}
        />
      </Sequence>
      <Sequence from={465} durationInFrames={165}>
        <VoltageChapter />
      </Sequence>
      <Sequence from={630} durationInFrames={120}>
        <ClosingEndCard
          dark={false}
          headline="Calm, auditable DC battery sizing from switching load to A4 dossier."
          subtitle="Built for early checks and design review preparation."
        />
      </Sequence>
    </AbsoluteFill>
  );
};

const OpeningTitle: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.light;
  const o1 = fadeRange(frame, 4, 22);
  const o2 = fadeRange(frame, 18, 36);
  const out = interpolate(frame, [118, 134], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader label="Walkthrough · 25s" />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", maxWidth: 1320 }}>
        <div
          style={{
            opacity: o1,
            fontFamily: FONT_DISPLAY,
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: c.muted,
            marginBottom: 20,
          }}
        >
          IEEE 1115 · IEEE 485 · IEEE 946 · IEEE 1184 · IEC 62485-2
        </div>
        <h1
          style={{
            opacity: o1,
            translate: `0px ${slideUp(frame, 4, 28, 22)}px`,
            fontFamily: FONT_DISPLAY,
            fontSize: 78,
            fontWeight: 700,
            lineHeight: 1.07,
            letterSpacing: "-0.03em",
            color: c.inkStrong,
            margin: 0,
          }}
        >
          Substation DC battery sizing, without fragile spreadsheets.
        </h1>
        <p
          style={{
            opacity: o2,
            translate: `0px ${slideUp(frame, 18, 20, 20)}px`,
            fontSize: 28,
            lineHeight: 1.45,
            color: c.muted,
            marginTop: 28,
            maxWidth: 1080,
          }}
        >
          A browser-based engineering tool that links stepped duty-cycle loads, cell voltage windows, charger margins, 9-tab Excel workbooks, and generic A4 PDF dossiers.
        </p>
      </div>
    </div>
  );
};

const ScreenChapter: React.FC<{
  index: string;
  title: string;
  desc: string;
  hasCapture: boolean;
  src: string;
  caption: string;
  panY: number;
}> = ({ index, title, desc, hasCapture, src, caption, panY }) => {
  const frame = useCurrentFrame();
  const c = PALETTE.light;
  const o = fadeRange(frame, 0, 14);
  const out = interpolate(frame, [148, 164], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader label={`Step ${index} / 03`} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", margin: "24px 0 22px", opacity: o }}>
        <div>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 38, fontWeight: 700, color: c.inkStrong, letterSpacing: "-0.02em" }}>
            {title}
          </div>
          <div style={{ fontSize: 21, color: c.muted, marginTop: 6 }}>{desc}</div>
        </div>
      </div>
      {hasCapture ? (
        <AppScreenshotFrame src={src} caption={caption} panY={panY} height={700} />
      ) : (
        <div
          style={{
            flex: 1,
            borderRadius: 14,
            border: `1px solid ${c.lineStrong}`,
            backgroundColor: c.surface,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: FONT_DISPLAY,
            fontSize: 30,
            color: c.muted,
          }}
        >
          {title} — {caption}
        </div>
      )}
    </div>
  );
};

const VoltageChapter: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.light;
  const out = interpolate(frame, [148, 164], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader label="Step 03 / 03" />
      <div style={{ margin: "22px 0 24px", opacity: fadeRange(frame, 0, 14) }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 38, fontWeight: 700, color: c.inkStrong, letterSpacing: "-0.02em" }}>
          Instant voltage window &amp; charger margin checks
        </div>
        <div style={{ fontSize: 21, color: c.muted, marginTop: 6 }}>
          Full-width envelope ruler paired with 4 diagnostic KPI cards, plus 9-tab live-formula Excel and A4 PDF export.
        </div>
      </div>
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <VoltageEnvelopeVector dark={false} startFrame={4} scale={1.12} />
      </div>
    </div>
  );
};
