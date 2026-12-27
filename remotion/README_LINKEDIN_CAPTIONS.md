# 5 LinkedIn Introduction Videos (25 s, 1080p, 30 fps) — Companion Captions

All 5 videos are rendered remotely via Remotion on GitHub Actions (`1920×1080`, `30 fps`, `25.0 s`, H.264 `yuv420p`) in Alif's understated practitioner voice. Put the URL in the **first comment** (`https://substation-dc-battery-sizing.vercel.app`) rather than the post body.

---

## Video 01 — `01-Product-Tour-25s-1080p.mp4` (Calm Walkthrough)
**Caption:**
Whenever a substation switching load changes mid-project, keeping linked DC battery sizing tabs in Excel consistent takes more time than the math itself.

I built a small browser-based tool to keep early checks and design-review drafts in one place:
- Stepped duty-cycle sizing for Ni-Cd and Lead-Acid banks (IEEE 1115, IEEE 485, IEEE 946, IEEE 1184 UPS)
- Battery room H2 dilution checks aligned with IEC 62485-2
- Instant DC bus voltage envelope and charger margin visuals
- Export to a 9-tab live-formula Excel workbook (.xlsx) and a generic cell-bordered A4 PDF dossier

Here is a 25-second walkthrough. Link in the first comment — let me know if anything looks off or if a check is missing.

**Alt text:** 25-second light-theme walkthrough of the Substation DC Battery Sizing web app showing the overview screen, 6-step IEEE sizing workflow, voltage envelope ruler, and Excel/PDF export outputs.

---

## Video 02 — `02-Spreadsheet-Checks-25s-1080p.mp4` (6 Silent Spreadsheet Checks)
**Caption:**
On 150 kV to 500 kV auxiliary DC sizing, amp-hours are rarely where a spreadsheet quietly goes wrong.

It is usually one of six checks drifting out of sync after a revision:
1. Sub-minute momentary spikes missing the 1-minute clamp
2. Warm-room temperature factors dropping below 1.000
3. Feeder voltage drop missing at end-of-discharge
4. Float or boost voltage exceeding equipment Vmax without a dropper-diode flag
5. Charger rating checked against only one criterion instead of OEM 0.2 × C5 and IEEE 946
6. Room ventilation airflow (IEC 62485-2) left on a separate sheet

I encoded all six checks into one free browser tool with automated unit tests. 25-second overview below, link in the first comment.

**Alt text:** 25-second dark-theme motion graphic listing six automated DC battery sizing checks enforced on every calculation run, followed by the live output dashboard.

---

## Video 03 — `03-Voltage-Envelope-25s-1080p.mp4` (DC Bus Voltage Window Hero)
**Caption:**
Amp-hours are only half of DC battery sizing.

The operating voltage window from end-of-discharge to boost charge decides whether protection relays and DC auxiliaries actually stay inside limits.

On a 92-cell 110 V DC baseline with 5.0% EOD feeder drop:
- Load EOD sits at 99.6 V (+0.6 V above Vmin)
- Float hits 128.8 V (+7.8 V above Vmax)
- Boost hits 138.0 V (+17.0 V above Vmax — flagged to check dropping diodes or taps)
- Charger frame 100.0 A holds +9.5 A (+10.5%) margin above the governing 90.5 A OEM 0.2 × C5 criterion

Built this visual directly into the v2.0.0 dashboard. Link in the first comment.

**Alt text:** 25-second animated voltage envelope ruler showing allowable 99.0–121.0 V window, Load EOD 99.6 V, Bank EOD 104.9 V, Float 128.8 V, Boost 138.0 V, and charger sizing bar comparison.

---

## Video 04 — `04-IEEE-Benchmarks-25s-1080p.mp4` (Verification & Benchmarks)
**Caption:**
Before trusting any calculation app, check the error margin against published worked examples.

For Substation DC Battery Sizing v2.0.0, I added reproducible verification tests directly in the repo:
- IEEE Std 485-2020 Annex A Ex. 1: 1010.37 Ah vs 1010.4 Ah published (0.003% error; S4 and random load exact at 0.00 Ah)
- IEEE Std 1115-2014 Annex A (KM438P): all 11 Kt lookups within < 0.001; max float cells exact at 95
- 19 OEM discharge series / 1,293 curves / 17,702 data points audited for monotonicity and valid bounds
- 64/64 automated Vitest checks + Playwright E2E covering Excel formulas and A4 PDF generation

It is still a screening aid — OEM verification and formal engineering review remain the deliverable. Link and MIT repo in the first comment.

**Alt text:** 25-second verification summary presenting IEEE 485-2020 (0.003%), IEEE 1115-2014 (< 0.001), 1,293 OEM curves audited, and 64/64 automated tests.

---

## Video 05 — `05-Dark-Keynote-25s-1080p.mp4` (Executive / Recruiter Reel)
**Caption:**
One tool. From switching load to A4 engineering dossier.

I packaged my substation DC battery sizing workflow (IEEE 1115, IEEE 485, IEEE 946, IEEE 1184 UPS, and IEC 62485-2) into an open-source v2.0.0 web app with zero backend — nothing leaves your browser.

Outputs:
- Interactive dashboard & stepped 110 V DC duty-cycle chart
- 9-tab live-formula Excel workbook (.xlsx)
- Clean, cell-bordered A4 PDF calculation dossier
- MIT-licensed TypeScript codebase with 64/64 automated tests

25-second preview below. Link in the first comment.

**Alt text:** 25-second high-contrast dark showcase featuring the stepped 110 V DC 8-hour duty-cycle curve, 150 kV GIS summary metrics, live dashboard, and export deliverables.
