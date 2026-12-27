import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outDir = path.join(rootDir, "out");
fs.mkdirSync(outDir, { recursive: true });

const compositions = [
  { id: "SubstationDC-01-ProductTour", file: "01-Product-Tour-25s-1080p", posterFrame: 520 },
  { id: "SubstationDC-02-SpreadsheetTrap", file: "02-Spreadsheet-Checks-25s-1080p", posterFrame: 310 },
  { id: "SubstationDC-03-VoltageEnvelope", file: "03-Voltage-Envelope-25s-1080p", posterFrame: 290 },
  { id: "SubstationDC-04-IeeeBenchmarks", file: "04-IEEE-Benchmarks-25s-1080p", posterFrame: 320 },
  { id: "SubstationDC-05-DarkKeynote", file: "05-Dark-Keynote-25s-1080p", posterFrame: 240 },
];

const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";

for (const c of compositions) {
  const mp4 = path.join(outDir, `${c.file}.mp4`);
  const png = path.join(outDir, `${c.file}-poster.png`);
  console.log(`\n=== Rendering ${c.id} -> ${mp4} ===`);
  execFileSync(
    npxBin,
    [
      "remotion",
      "render",
      "src/index.ts",
      c.id,
      mp4,
      "--codec=h264",
      "--pixel-format=yuv420p",
      "--crf=18",
      "--concurrency=2",
    ],
    { cwd: rootDir, stdio: "inherit" }
  );

  console.log(`=== Rendering poster ${c.id} @ frame ${c.posterFrame} -> ${png} ===`);
  execFileSync(
    npxBin,
    ["remotion", "still", "src/index.ts", c.id, png, `--frame=${c.posterFrame}`],
    { cwd: rootDir, stdio: "inherit" }
  );
}

console.log("\nAll 5 videos + 5 posters rendered cleanly in remotion/out/");
