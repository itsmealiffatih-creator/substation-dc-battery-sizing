import { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import capturesJson from "./captures.json";

export const SITE_URL = "substation-dc-battery-sizing.vercel.app";
export const AUTHOR_NAME = "Muhammad Alif Fatih Rahman";
export const APP_TITLE = "Substation DC Battery Sizing";

export const FONT_DISPLAY = '"Google Sans", "Open Sans", system-ui, Arial, sans-serif';
export const FONT_BODY = '"Open Sans", "Google Sans", system-ui, Arial, sans-serif';

export const PALETTE = {
  light: {
    bg: "#fbfcfe",
    surface: "#ffffff",
    elevated: "#f3f6fb",
    ink: "#0f172a",
    inkStrong: "#061124",
    muted: "#475569",
    line: "#dbe3ef",
    lineStrong: "#b9c7db",
    pass: "#047857",
    passSoft: "#ecfdf5",
    amber: "#a15206",
    amberSoft: "#fff8eb",
    danger: "#b91c1c",
    dangerSoft: "#fef2f2",
  },
  dark: {
    bg: "#0a0f18",
    surface: "#111927",
    elevated: "#182336",
    ink: "#f1f5f9",
    inkStrong: "#ffffff",
    muted: "#a6b4c8",
    line: "#223047",
    lineStrong: "#374c6e",
    pass: "#34d399",
    passSoft: "rgba(52, 211, 153, 0.14)",
    amber: "#fbbf24",
    amberSoft: "rgba(251, 191, 36, 0.14)",
    danger: "#f87171",
    dangerSoft: "rgba(248, 113, 113, 0.14)",
  },
} as const;

export const CAPTURES = capturesJson as {
  baseUrl: string;
  capturedAt: string | null;
  available: {
    overview: boolean;
    calculator: boolean;
    output: boolean;
    voltageCard: boolean;
  };
};

let fontsPromise: Promise<void> | null = null;
let fontsResolved = false;

function loadOnce(): Promise<void> {
  if (fontsPromise) return fontsPromise;
  fontsPromise = (async () => {
    if (typeof FontFace === "undefined" || typeof document === "undefined") return;
    const specs: Array<{ family: string; file: string; weight: string }> = [
      { family: "Google Sans", file: "fonts/google-sans-normal-latin.woff2", weight: "400 700" },
      { family: "Open Sans", file: "fonts/open-sans-normal-latin.woff2", weight: "400 700" },
    ];
    await Promise.allSettled(
      specs.map(async (s) => {
        const ff = new FontFace(s.family, `url(${staticFile(s.file)}) format("woff2")`, {
          weight: s.weight,
          style: "normal",
          display: "swap",
        });
        const loaded = await ff.load();
        (document.fonts as FontFaceSet & { add: (f: FontFace) => FontFaceSet }).add(loaded);
      })
    );
    await document.fonts.ready;
  })().finally(() => {
    fontsResolved = true;
  });
  return fontsPromise;
}

export function useProjectFonts(): boolean {
  const [ready, setReady] = useState(fontsResolved);
  useEffect(() => {
    if (fontsResolved) return;
    const handle = delayRender("load-project-fonts");
    loadOnce()
      .catch(() => {})
      .finally(() => {
        setReady(true);
        continueRender(handle);
      });
  }, []);
  return ready;
}
