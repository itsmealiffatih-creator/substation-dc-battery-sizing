import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
import { execFileSync } from "node:child_process";
import test from "node:test";
import next from "next";
import ExcelJS from "exceljs";
import { chromium } from "playwright-core";

const artifacts = resolve("tests/artifacts");
const executablePath = [
  process.env.CHROMIUM_EXECUTABLE_PATH, chromium.executablePath(),
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find(path => path && existsSync(path));

test("sample project, UPS visual layout, Excel and printed dossier", { timeout: 120000 }, async t => {
  assert.ok(executablePath, "Install Playwright Chromium or set CHROMIUM_EXECUTABLE_PATH");
  process.env.CHROMIUM_EXECUTABLE_PATH = executablePath;
  const app = next({ dev: false, hostname: "127.0.0.1" });
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => { server.closeAllConnections(); server.close(); await app.close(); });
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1360, height: 960 } });
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  await mkdir(artifacts, { recursive: true });
  await page.goto("http://127.0.0.1:" + server.address().port);
  await page.getByRole("button", { name: /Load 150 kV GIS Sample/ }).click();
  await page.waitForURL(/\/calculator\/[^/]+$/);
  await page.getByRole("tab", { name: /Optional/ }).click();
  await page.getByRole("checkbox", { name: /UPS/ }).check();
  const field = page.getByLabel("AC load (kW)", { exact: true });
  await field.fill("18");
  await field.press("Tab");
  await field.locator("xpath=ancestor::fieldset").screenshot({ path: resolve(artifacts,"calculator.png") });
  await page.getByRole("link", { name: "View Output", exact: true }).click();
  await page.waitForURL(/\/output\/[^/]+$/);
  await page.getByRole("button", { name: "Cell, Charger & Safety" }).click();
  const section = page.locator("section").filter({ has: page.getByRole("heading", { name: /IEEE 1184 UPS/ }) }).last();
  await section.getByText("22.00 kVA").waitFor();
  assert.equal(await section.locator(".katex").count(), 5);
  for (const width of [1360, 390]) {
    await page.setViewportSize({ width, height: 960 });
    assert.ok(await section.evaluate(el => {
      const box = el.getBoundingClientRect();
      return box.left >= 0 && box.right <= innerWidth + 1 &&
        el.scrollWidth <= el.clientWidth + 1 &&
        [...el.querySelectorAll("td")].every(td => td.scrollWidth <= td.clientWidth + 1);
    }), "UPS table must fit at " + width + " px");
    await section.screenshot({ path: resolve(artifacts,"output-" + width + ".png") });
  }
  await page.setViewportSize({ width: 1360, height: 960 });
  async function download(button, filename) {
    const pending = page.waitForEvent("download", { timeout: 60000 });
    await page.getByRole("button", { name: button }).click();
    const file = await pending;
    assert.ok(file.suggestedFilename().endsWith(filename.slice(filename.lastIndexOf("."))));
    const path = resolve(artifacts,filename);
    await file.saveAs(path);
    return path;
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(await download(/Export Excel/, "ups.xlsx"));
  const sheet = workbook.getWorksheet("09_UPS_Inverter");
  assert.equal(sheet.getCell("B4").value, 18);
  assert.equal(sheet.getCell("B14").formula, "1000*B13/B7");
  await page.getByRole("button", { name: "Printed PDF View" }).click();
  await page.getByRole("heading", { name: /IEEE 1184 UPS & inverter sizing/ }).last().waitFor();
  const pdf = await download(/Export PDF/, "ups.pdf");
  assert.equal((await readFile(pdf)).subarray(0,5).toString(), "%PDF-");
  execFileSync(process.env.PYTHON || "python", ["tests/e2e/check_pdf.py", pdf], { stdio: "inherit" });
  assert.deepEqual(errors, []);
});
