import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import {
  AppScreenshotFrame,
  BrandHeader,
  ClosingEndCard,
  fadeRange,
  slideUp,
} from "../components/MotionPrimitives";
import { CAPTURES, FONT_BODY, FONT_DISPLAY, PALETTE, useProjectFonts } from "../theme";

const CHECKS = [
  { num: "01", title: "1-minute momentary load clamp", std: "IEEE 485 / 1115", note: "Prevents sub-minute spikes from under-sizing Section 1." },
  { num: "02", title: "Temperature factor floor (Tf ≥ 1.000)", std: "IEEE 485 Table 1", note: "Stops warm-room inputs from artificially shrinking Ah." },
  { num: "03", title: "EOD feeder cable voltage drop", std: "IEC 60228", note: "Checks furthest panel terminal voltage, not just the bank." },
  { num: "04", title: "Float & boost dropper diode check", std: "DC Bus Window", note: "Flags when charge voltage exceeds equipment Vmax." },
  { num: "05", title: "0.2 × C5 vs IEEE 946 charger sizing", std: "IEEE 946-2020", note: "Compares both criteria side-by-side and locks the governing frame." },
  { num: "06", title: "Battery room H2 airflow dilution", std: "IEC 62485-2", note: "Flags ventilation requirements alongside cell selection." },
];

/** Video 02 — 6 Silent Spreadsheet Checks (Hook → Verification → Reveal, 25s / 750f). */
export const Video02SpreadsheetTrap: React.FC = () => {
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
        <HookScene />
      </Sequence>
      <Sequence from={130} durationInFrames={290}>
        <ChecksGridScene />
      </Sequence>
      <Sequence from={420} durationInFrames={200}>
        <RevealScene />
      </Sequence>
      <Sequence from={620} durationInFrames={130}>
        <ClosingEndCard
          dark
          headline="Run every check once. Keep every tab consistent."
          subtitle="Verified against IEEE 485-2020 & IEEE 1115-2014 Annex A."
        />
      </Sequence>
    </AbsoluteFill>
  );
};

const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.dark;
  const out = interpolate(frame, [114, 129], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader dark label="Common Pitfall" />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", maxWidth: 1360 }}>
        <div
          style={{
            opacity: fadeRange(frame, 4, 20),
            fontFamily: FONT_DISPLAY,
            fontSize: 20,
            fontWeight: 700,
            color: c.amber,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            marginBottom: 20,
          }}
        >
          150 kV – 500 kV Auxiliary DC Design
        </div>
        <h1
          style={{
            opacity: fadeRange(frame, 6, 26),
            translate: `0px ${slideUp(frame, 6, 28, 22)}px`,
            fontFamily: FONT_DISPLAY,
            fontSize: 80,
            fontWeight: 700,
            lineHeight: 1.07,
            letterSpacing: "-0.03em",
            color: c.inkStrong,
            margin: 0,
          }}
        >
          One switching load changes mid-project. Six linked Excel tabs drift silently.
        </h1>
        <p
          style={{
            opacity: fadeRange(frame, 24, 42),
            fontSize: 28,
            color: c.muted,
            marginTop: 28,
            maxWidth: 1020,
            lineHeight: 1.45,
          }}
        >
          So I moved the recurring checks into one deterministic web tool with automated guardrails.
        </p>
      </div>
    </div>
  );
};

const ChecksGridScene: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.dark;
  const out = interpolate(frame, [274, 289], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader dark label="Automated Guardrails" />
      <div style={{ margin: "28px 0 32px", opacity: fadeRange(frame, 0, 14) }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 44, fontWeight: 700, color: c.inkStrong, letterSpacing: "-0.02em" }}>
          Six checks enforced on every calculation
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 22, flex: 1 }}>
        {CHECKS.map((chk, i) => {
          const start = 14 + i * 26;
          const o = fadeRange(frame, start, start + 18);
          const done = fadeRange(frame, start + 18, start + 30);
          return (
            <div
              key={chk.num}
              style={{
                opacity: o,
                translate: `0px ${slideUp(frame, start, 18, 18)}px`,
                borderRadius: 12,
                border: `1px solid ${c.lineStrong}`,
                backgroundColor: c.surface,
                padding: "26px 30px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: FONT_DISPLAY, fontSize: 15, fontWeight: 700, color: c.muted }}>
                  CHECK {chk.num} · {chk.std}
                </span>
                <span
                  style={{
                    fontFamily: FONT_DISPLAY,
                    fontSize: 14,
                    fontWeight: 700,
                    color: done > 0.5 ? c.pass : c.amber,
                    backgroundColor: done > 0.5 ? c.passSoft : c.amberSoft,
                    border: `1px solid ${done > 0.5 ? c.pass : c.amber}`,
                    borderRadius: 9999,
                    padding: "4px 14px",
                  }}
                >
                  {done > 0.5 ? "ENFORCED" : "CHECKING"}
                </span>
              </div>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 28, fontWeight: 700, color: c.inkStrong, marginTop: 12 }}>
                {chk.title}
              </div>
              <div style={{ fontSize: 18, color: c.muted, marginTop: 8, lineHeight: 1.4 }}>
                {chk.note}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const RevealScene: React.FC = () => {
  const frame = useCurrentFrame();
  const c = PALETTE.dark;
  const out = interpolate(frame, [184, 199], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", opacity: out }}>
      <BrandHeader dark label="Live Output" />
      <div style={{ margin: "22px 0 22px", opacity: fadeRange(frame, 0, 14) }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 38, fontWeight: 700, color: c.inkStrong }}>
          Instant pass/warn/fail checks — plus live-formula Excel &amp; A4 PDF
        </div>
        <div style={{ fontSize: 20, color: c.muted, marginTop: 6 }}>
          9-tab .xlsx workbook with zero hardcoded totals · Generic cell-bordered A4 engineering dossier.
        </div>
      </div>
      {CAPTURES.available.output ? (
        <AppScreenshotFrame dark src="captures/output.png" caption="Output & Report" panY={-160} height={680} />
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
          Substation DC Battery Sizing — Output Dashboard &amp; Live Formula Exports
        </div>
      )}
    </div>
  );
};
