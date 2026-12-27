import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import {
  AppScreenshotFrame,
  BrandHeader,
  ClosingEndCard,
  DutyCycleVector,
  fadeRange,
  slideUp,
} from "../components/MotionPrimitives";
import { CAPTURES, FONT_BODY, FONT_DISPLAY, PALETTE, useProjectFonts } from "../theme";

/** Video 05 — Dark Keynote Showcase (High-Contrast Executive Reel, 25s / 750f). */
export const Video05DarkKeynote: React.FC = () => {
  useProjectFonts();
  const c = PALETTE.dark;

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
      <Sequence from={0} durationInFrames={130}>
        <KeynoteOpener />
      </Sequence>
      <Sequence from={130} durationInFrames={220}>
        <DutyCycleScene />
      </Sequence>
      <Sequence from={350} durationInFrames={265}>
        <SplitAppScene />
      </Sequence>
      <Sequence from={615} durationInFrames={135}>
        <ClosingEndCard
          dark
          headline="One tool. From switching load to A4 dossier."
          subtitle="Built for HV/EHV substation engineers — open-source v2.0.0."
        />
      </Sequence>
    </AbsoluteFill>
  );
};

const KeynoteOpener: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.dark;
  const out = interpolate(frame, [114, 129], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader dark label="Version 2.0.0" />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center" }}>
        <div style={{ opacity: fadeRange(frame, 4, 20), fontFamily: FONT_DISPLAY, fontSize: 19, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: c.muted, marginBottom: 24 }}>
          Substation Auxiliary DC Engineering
        </div>
        <h1
          style={{
            opacity: fadeRange(frame, 8, 28),
            translate: `0px ${slideUp(frame, 8, 28, 22)}px`,
            fontFamily: FONT_DISPLAY,
            fontSize: 92,
            fontWeight: 700,
            lineHeight: 1.04,
            letterSpacing: "-0.035em",
            color: c.inkStrong,
            maxWidth: 1420,
            margin: 0,
          }}
        >
          One tool. From switching load to A4 dossier.
        </h1>
        <div style={{ opacity: fadeRange(frame, 30, 48), marginTop: 34, fontSize: 26, color: c.muted }}>
          Ni-Cd &amp; Lead-Acid · 48 / 110 / 125 / 220 V DC · IEEE 1115 / 485 / 946 / 1184
        </div>
      </div>
    </div>
  );
};

const DutyCycleScene: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.dark;
  const out = interpolate(frame, [204, 219], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const stats = [
    { label: "Required Size", value: "272.10 Ah" },
    { label: "Selected Bank", value: "300 Ah · 92 cells" },
    { label: "Governing Section", value: "S3 · 90.7% util" },
    { label: "Charger Frame", value: "100.0 A DC" },
  ];

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader dark label="150 kV GIS Reference Profile" />
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1.35fr 0.65fr", gap: 36, alignItems: "center" }}>
        <DutyCycleVector dark startFrame={8} />
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {stats.map((s, i) => {
            const st = 16 + i * 16;
            return (
              <div
                key={s.label}
                style={{
                  opacity: fadeRange(frame, st, st + 16),
                  translate: `0px ${slideUp(frame, st, 16, 16)}px`,
                  borderRadius: 12,
                  border: `1px solid ${c.lineStrong}`,
                  backgroundColor: c.surface,
                  padding: "20px 24px",
                }}
              >
                <div style={{ fontFamily: FONT_DISPLAY, fontSize: 15, fontWeight: 600, color: c.muted }}>{s.label}</div>
                <div style={{ fontFamily: FONT_DISPLAY, fontSize: 34, fontWeight: 700, color: c.inkStrong, marginTop: 4, fontVariantNumeric: "lining-nums tabular-nums" }}>
                  {s.value}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const SplitAppScene: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.dark;
  const out = interpolate(frame, [250, 264], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader dark label="Live Web App + Exports" />
      <div style={{ margin: "22px 0 22px", opacity: fadeRange(frame, 0, 14) }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 38, fontWeight: 700, color: c.inkStrong }}>
          Built for checking calculations — zero data leaves your browser
        </div>
      </div>
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1.45fr 0.55fr", gap: 28, alignItems: "center" }}>
        {CAPTURES.available.output ? (
          <AppScreenshotFrame dark src="captures/output.png" caption="Dashboard" panY={-120} height={630} />
        ) : (
          <div
            style={{
              height: 630,
              borderRadius: 14,
              border: `1px solid ${c.lineStrong}`,
              backgroundColor: c.surface,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONT_DISPLAY,
              fontSize: 28,
              color: c.muted,
            }}
          >
            Engineering Dashboard &amp; Live Checks
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {[
            ["9-Tab Excel (.xlsx)", "Live formulas across every sheet, including IEEE 1184 UPS."],
            ["A4 PDF Dossier (.pdf)", "Full cell-bordered tables, uniform font, clean monochrome layout."],
            ["1,293 OEM Curves", "19 series audited for monotonicity and zero NaN outputs."],
            ["64 / 64 Tests", "Golden IEEE 485 & 1115 annex benchmarks pass."],
          ].map(([t, d], i) => (
            <div
              key={t}
              style={{
                opacity: fadeRange(frame, 18 + i * 14, 34 + i * 14),
                borderRadius: 12,
                border: `1px solid ${c.lineStrong}`,
                backgroundColor: c.surface,
                padding: "20px 24px",
              }}
            >
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700, color: c.inkStrong }}>{t}</div>
              <div style={{ fontSize: 16, color: c.muted, marginTop: 6, lineHeight: 1.4 }}>{d}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
