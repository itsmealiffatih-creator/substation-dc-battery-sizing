import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const capturesDir = path.join(rootDir, "public", "captures");
const manifestPath = path.join(rootDir, "src", "captures.json");
const baseUrl = process.env.APP_URL || "https://substation-dc-battery-sizing.vercel.app";

fs.mkdirSync(capturesDir, { recursive: true });

const manifest = {
  baseUrl,
  capturedAt: new Date().toISOString(),
  available: {
    overview: false,
    calculator: false,
    output: false,
    voltageCard: false,
  },
};

async function waitStable(page) {
  await page.evaluate(async () => {
    await document.fonts?.ready;
  });
  await page.waitForTimeout(800);
}

async function run() {
  const executablePath = process.env.PLAYWRIGHT_CHROME || undefined;
  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      executablePath,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
      colorScheme: "light",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);

    // 1. Overview
    try {
      await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
      await waitStable(page);
      await page.screenshot({ path: path.join(capturesDir, "overview.png"), fullPage: false });
      manifest.available.overview = true;
      console.log("Captured overview.png");
    } catch (err) {
      console.warn("overview capture failed:", err.message);
    }

    // 2. Calculator (seed the 150 kV GIS sample cleanly into IndexedDB)
    try {
      const loadSampleBtn = page.getByRole("button", { name: /Load 150 kV GIS Sample/i });
      if ((await loadSampleBtn.count()) > 0) {
        await loadSampleBtn.click();
        await page.waitForURL(/\/calculator\/[^/]+$/, { timeout: 20000 });
      } else {
        await page.goto(`${baseUrl}/calculator/gis-150kv-sample`, { waitUntil: "networkidle" });
      }
      await waitStable(page);
      await page.screenshot({ path: path.join(capturesDir, "calculator.png"), fullPage: false });
      manifest.available.calculator = true;
      console.log("Captured calculator.png:", page.url());
    } catch (err) {
      console.warn("calculator capture failed:", err.message);
    }

    // 3. Output Dashboard & Voltage Envelope Card
    try {
      const viewOut = page.getByRole("link", { name: /^View Output$/i });
      if ((await viewOut.count()) > 0) {
        await viewOut.click();
        await page.waitForURL(/\/output\/[^/]+$/, { timeout: 20000 });
      } else {
        await page.goto(`${baseUrl}/output/gis-150kv-sample`, { waitUntil: "networkidle" });
      }
      await waitStable(page);
      // Scroll slightly past header for a clean dashboard overview crop too
      await page.screenshot({ path: path.join(capturesDir, "output.png"), fullPage: false });
      manifest.available.output = true;
      console.log("Captured output.png:", page.url());

      const heading = page.locator("h3", { hasText: "DC Bus Voltage Envelope" }).first();
      if ((await heading.count()) > 0) {
        const card = heading.locator("xpath=ancestor::div[contains(@class,'rounded-')][1]");
        await card.scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        await card.screenshot({ path: path.join(capturesDir, "voltage-card.png") });
        manifest.available.voltageCard = true;
        console.log("Captured voltage-card.png");
      }
    } catch (err) {
      console.warn("output capture failed:", err.message);
    }
  } finally {
    await browser?.close();
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Wrote captures manifest:", manifest.available);
}

run().catch((err) => {
  console.warn("capture-screenshots warning:", err.message);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
});
