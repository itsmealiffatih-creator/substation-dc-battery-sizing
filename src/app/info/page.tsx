import { OEM_SERIES_CATALOG } from "@/lib/engine/oemCatalog";
import { IEEE485_TABLE1_TEMP_C, IEC62485_IGAS_REFERENCE, REP_NICD_TT } from "@/lib/engine/tables";
import { MathSym } from "@/components/ui/MathSym";

const WORKFLOW_STAGES = [
  { n: "1", title: "Basis", sub: "Title & criteria" },
  { n: "2", title: "Ref Data", sub: "GIS / P&C catalog" },
  { n: "3", title: "Load List", sub: "Bay x A1/A2/A3" },
  { n: "4", title: "Duty Cycle", sub: "Step profile" },
  { n: "5", title: "OEM Data", sub: "Cell discharge A" },
  { n: "6", title: "Kt Calc", sub: "Annex A interp." },
  { n: "7", title: "Worksheet", sub: "Sections S1..SN" },
  { n: "8", title: "Cell / Chg", sub: "IEEE 946 & safety" },
];

const DEFECT_LOG = [
  { id: "D1", sheet: "IEEE Worksheet", defect: "Swapped chronological order (A2 → A1 → A3); pulled Kt(478 m) instead of Kt(480 m).", fix: "Engine evaluates strictly chronological P = 1..N across all sections S = 1..N." },
  { id: "D2", sheet: "Worksheet IEEE", defect: "Lead-Acid multiplied by Temp Factor = 0.94 (6% capacity credit above 25 °C).", fix: "Enforces IEEE 485 Cl. 6.3.1 clamp T_f ≥ 1.000 + thermal life-loss warning." },
  { id: "D3", sheet: "Battery Load - 150kV", defect: "Missing bay-count multiplier on Close totals (M20, M30); hardcoded 0.01 A.", fix: "All rows compute I = P / V dynamically; bay qty multiplies every period uniformly." },
  { id: "D4", sheet: "Batt110 (2)", defect: "Cable voltage drop applied to float voltage, masking 121.8 V > 121 V limit.", fix: "Applies cable drop exclusively to EOD discharge; checks float/boost & dropper diodes." },
  { id: "D5", sheet: "Specification 230", defect: "Referenced 316.67 Ah hidden tab while showing 300 Ah supplied (unflagged fail).", fix: "Single JSON calculation graph with hard PASS/FAIL gate on all views & exports." },
  { id: "D6", sheet: "Kt Rating Calc", defect: "Referenced duplicate OEM row E24 instead of E23; #REF! in hidden draft.", fix: "Single canonical sorted OEM array + monotonic curve validator + 0-error Excel QA." },
];

export default function InfoPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 md:py-14 lg:px-8">
      <header className="mb-10 border-b border-[#E5E7EB] pb-6">
        <h1 className="text-3xl font-black tracking-[-0.02em] text-[#111827] sm:text-4xl">
          Information &amp; calculation methodology
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[#374151]">
          Engineering reference documenting the 8-stage IEEE substation battery calculation pipeline,
          normative correction tables, legacy spreadsheet defect guards, and verification limits.
        </p>
      </header>

      <div className="space-y-12">
        {/* 01 — 8-Stage Visual Flowchart */}
        <section>
          <h2 className="mb-4 text-xl font-bold tracking-tight text-[#111827]">
            <span className="sec-num">01</span>8-stage calculation workflow
          </h2>
          <p className="mb-4 max-w-2xl text-sm text-[#374151]">
            Follows the exact sequence of the SUB150 150 kV GIS substation workbook, with all 15
            obsolete hidden drafts retired into a single deterministic calculation graph.
          </p>
          <div className="overflow-x-auto border-y-[1.5px] border-[#111827] bg-white p-4">
            <svg viewBox="0 0 880 96" className="h-auto w-full min-w-[720px]" role="img" aria-label="8-stage IEEE battery calculation pipeline">
              {WORKFLOW_STAGES.map((st, idx) => {
                const x = 6 + idx * 109;
                return (
                  <g key={st.n}>
                    <rect
                      x={x}
                      y={12}
                      width={96}
                      height={72}
                      rx={0}
                      fill={idx === 6 ? "#E6F0FD" : "#FFFFFF"}
                      stroke={idx === 6 ? "#015EEA" : "#111827"}
                      strokeWidth={idx === 6 ? 1.5 : 0.9}
                    />
                    <text x={x + 10} y={30} fontSize="10" fontWeight="700" fontFamily="Open Sans, Google Sans, Segoe UI, Arial, sans-serif" fill="#015EEA">
                      0{st.n}
                    </text>
                    <text x={x + 10} y={50} fontSize="12" fontWeight="700" fontFamily="Google Sans, Open Sans, Segoe UI, Arial, sans-serif" fill="#111827">
                      {st.title}
                    </text>
                    <text x={x + 10} y={68} fontSize="9.5" fontFamily="Open Sans, Google Sans, Segoe UI, Arial, sans-serif" fill="#4B5563">
                      {st.sub}
                    </text>
                    {idx < 7 && (
                      <line x1={x + 96} y1={48} x2={x + 109} y2={48} stroke="#015EEA" strokeWidth="1.5" />
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* 02 — IEEE 1115 vs IEEE 485 */}
        <section>
          <h2 className="mb-3 text-xl font-bold tracking-tight text-[#111827]">
            <span className="sec-num">02</span>IEEE 1115-2014 vs. IEEE 485-2020
          </h2>
          <p className="mb-4 max-w-3xl text-sm leading-relaxed text-[#374151]">
            Substation stationary DC systems rely on either vented nickel-cadmium (Ni-Cd) pocket-plate cells sized under IEEE Std 1115-2014 or lead-acid cells (tubular OPzS, Planté, or VRLA AGM/Gel) sized under IEEE Std 485-2020. The platform strictly locks chemistry to its governing standard so temperature factors and cell voltage windows are never mixed.
          </p>
          <div className="latex-table-wrap">
            <table className="latex-table min-w-[600px] text-left text-sm">
              <thead>
                <tr>
                  <th>Criterion</th>
                  <th>IEEE Std 1115-2014 (Ni-Cd)</th>
                  <th>IEEE Std 485-2020 (Lead-Acid)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="font-semibold text-[#111827]">Chemistry &amp; plates</td>
                  <td>Vented Ni-Cd pocket plate (L / M / H)</td>
                  <td>VLA (Tubular OPzS / Planté) &amp; VRLA (AGM / Gel)</td>
                </tr>
                <tr>
                  <td className="font-semibold text-[#111827]">Nominal voltage / cell</td>
                  <td>1.20 V (Float 1.40–1.42 V, Boost 1.50–1.55 V)</td>
                  <td>2.00 V (Float 2.23–2.27 V, Boost 2.35 V)</td>
                </tr>
                <tr>
                  <td className="font-semibold text-[#111827]">Temperature correction</td>
                  <td>Applied <strong>per period</strong> as divisor <MathSym tex="T_t(T, t) \le 1.00" /></td>
                  <td>Applied <strong>once at end</strong> via Table 1 <MathSym tex="T_f \ge 1.00" /></td>
                </tr>
                <tr>
                  <td className="font-semibold text-[#111827]">Typical rated basis</td>
                  <td><MathSym tex="C_5" /> @ 20 °C (IEC 60623) or 25 °C (IEEE)</td>
                  <td><MathSym tex="C_{10}" /> / <MathSym tex="C_8" /> @ 25 °C (77 °F)</td>
                </tr>
                <tr>
                  <td className="font-semibold text-[#111827]">Charger efficiency <MathSym tex="K_{\mathrm{eff}}" /></td>
                  <td>1.20 (or OEM <MathSym tex="0.2 \times C_5" /> rule)</td>
                  <td>1.10 (default recharge 8–10 h)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 03 — Normative Reference Tables */}
        <section className="space-y-6">
          <div>
            <h2 className="mb-2 text-xl font-bold tracking-tight text-[#111827]">
              <span className="sec-num">03</span>Normative reference tables
            </h2>
            <p className="max-w-3xl text-sm leading-relaxed text-[#374151]">
              Built-in lookup tables reproduce published temperature derating and hydrogen gassing constants from IEEE Std 485-2020, IEEE Std 1115-2014, and IEC 62485-2. Project-specific OEM temperature divisors can be supplied in Step 2 whenever certified manufacturer data deviates from generic curves.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-bold text-[#111827]">
                IEEE Std 485-2020 Table 1 — Temperature Factor <MathSym tex="T_f" /> (25 °C baseline)
              </h3>
              <div className="latex-table-wrap">
                <table className="latex-table latex-table-compact">
                  <thead>
                    <tr>
                      <th className="text-right">Temp (°C)</th>
                      <th className="text-right">Temp (°F)</th>
                      <th className="text-right"><MathSym tex="T_f" /></th>
                    </tr>
                  </thead>
                  <tbody>
                    {IEEE485_TABLE1_TEMP_C.map(([tc, tf]) => (
                      <tr key={tc} className={tc === 25 ? "lt-controlling" : ""}>
                        <td className="text-right">{tc.toFixed(1)}</td>
                        <td className="text-right">{((tc * 9) / 5 + 32).toFixed(0)}</td>
                        <td className="text-right font-semibold text-[#111827]">{tf.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <h3 className="mb-2 text-sm font-bold text-[#111827]">
                  Representative Ni-Cd <MathSym tex="T_t" /> Divisor — Medium-Rate KPM (20 °C ref)
                </h3>
                <div className="latex-table-wrap">
                  <table className="latex-table latex-table-compact">
                    <thead>
                      <tr>
                        <th className="text-right">Temp</th>
                        <th className="text-right">1 m</th>
                        <th className="text-right">15 m</th>
                        <th className="text-right">60 m</th>
                        <th className="text-right">300 m</th>
                        <th className="text-right">600 m</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[-20, -10, 0, 10, 20].map((t) => (
                        <tr key={t} className={t === 20 ? "lt-controlling" : ""}>
                          <td className="text-right">{t} °C</td>
                          <td className="text-right">{REP_NICD_TT.med[t][1].toFixed(2)}</td>
                          <td className="text-right">{REP_NICD_TT.med[t][15].toFixed(2)}</td>
                          <td className="text-right">{REP_NICD_TT.med[t][60].toFixed(2)}</td>
                          <td className="text-right">{REP_NICD_TT.med[t][300].toFixed(2)}</td>
                          <td className="text-right">{REP_NICD_TT.med[t][600].toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-sm font-bold text-[#111827]">
                  IEC 62485-2 — Standard Gassing Current <MathSym tex="I_{\mathrm{gas}}" /> (mA/Ah)
                </h3>
                <div className="latex-table-wrap">
                  <table className="latex-table latex-table-compact">
                    <thead>
                      <tr>
                        <th className="text-left">Chemistry</th>
                        <th className="text-right">Float</th>
                        <th className="text-right">Boost</th>
                        <th className="text-center">Basis</th>
                      </tr>
                    </thead>
                    <tbody>
                      {IEC62485_IGAS_REFERENCE.map((row) => (
                        <tr key={row.chemistry}>
                          <td className="text-[#111827]">{row.chemistry}</td>
                          <td className="text-right">{row.floatMaAh.toFixed(1)}</td>
                          <td className="text-right">{row.boostMaAh.toFixed(1)}</td>
                          <td className="text-center">{row.ratedBasis}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 04 — Legacy Workbook Defect Audit */}
        <section>
          <h2 className="mb-3 text-xl font-bold tracking-tight text-[#111827]">
            <span className="sec-num">04</span>Source workbook defects caught &amp; prevented
          </h2>
          <p className="mb-4 max-w-3xl text-sm leading-relaxed text-[#374151]">
            During reverse-engineering of legacy substation calculation spreadsheets, six recurring sizing and spreadsheet-linking defects were identified. Each failure mode is structurally eliminated in the deterministic calculation engine below.
          </p>
          <div className="latex-table-wrap">
            <table className="latex-table latex-table-compact min-w-[640px] text-left">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Workbook Sheet</th>
                  <th>Defect Found</th>
                  <th>Platform Guardrail</th>
                </tr>
              </thead>
              <tbody>
                {DEFECT_LOG.map((d) => (
                  <tr key={d.id}>
                    <td className="font-bold text-[#015EEA]">{d.id}</td>
                    <td className="font-semibold text-[#111827]">{d.sheet}</td>
                    <td>{d.defect}</td>
                    <td className="text-[#111827]">{d.fix}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 05 — Verified Official OEM Datasheet Catalog */}
        <section>
          <h2 className="mb-3 text-xl font-bold tracking-tight text-[#111827]">
            <span className="sec-num">05</span>Verified official OEM datasheet library (SAFT &amp; FIAMM)
          </h2>
          <p className="mb-4 max-w-3xl text-sm leading-relaxed text-[#374151]">
            All built-in manufacturer discharge curves are extracted verbatim from published official
            SAFT (Nickel-Cadmium) and FIAMM (Lead-Acid) engineering manuals and validated for strict
            monotonicity and C5/C10 capacity coherence (zero fabricated points). FIAMM 2021 General
            Catalogue p. 17 (FGL series) was intentionally excluded due to a verified publisher misprint
            in the source table.
          </p>
          <div className="latex-table-wrap">
            <table className="latex-table latex-table-compact min-w-[660px] text-left">
              <thead>
                <tr>
                  <th>OEM</th>
                  <th>Battery Series &amp; Class</th>
                  <th>Standard</th>
                  <th>EODV Tables (Vpc)</th>
                  <th className="text-right">Curves</th>
                </tr>
              </thead>
              <tbody>
                {OEM_SERIES_CATALOG.map((s) => {
                  const eodvs = Object.keys(s.eodvTables).sort((a, b) => Number(b) - Number(a));
                  const count = Object.values(s.eodvTables).reduce((a, b) => a + b.length, 0);
                  return (
                    <tr key={s.id}>
                      <td className="whitespace-nowrap font-bold text-[#015EEA]">{s.manufacturer}</td>
                      <td className="text-[#111827]">{s.series}</td>
                      <td className="whitespace-nowrap text-[#374151]">
                        {s.standard === "ieee1115" ? "IEEE 1115" : "IEEE 485"}
                      </td>
                      <td className="text-[#374151]">{eodvs.join(" · ")}</td>
                      <td className="text-right font-semibold text-[#111827]">{count}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* 06 — Verification & Engineering Disclaimer */}
        <section className="abstract">
          <h2 className="mb-2 text-lg font-bold text-[#111827]">
            <span className="sec-num">06</span>Verification scope &amp; engineering disclaimer
          </h2>
          <p className="max-w-3xl text-sm leading-relaxed text-[#374151]">
            The calculation engine is parity-tested against the Lead Electrical Engineer Python
            verification engine (<code>ieee_battery_calc.py</code>, tolerance ≤ 0.05%) and exported
            Excel workbooks undergo forced full-recalculation formula audits. All starter bay loads
            and OEM battery curves are labeled <strong>TEMPLATE</strong> and must be replaced with
            certified project-specific OEM datasheets prior to IFA/IFC issue. This tool supports
            engineering calculation and checking and does <strong>not</strong> replace licensed PE /
            LEW sign-off or verified commercial studies (ETAP, DIgSILENT PowerFactory, SKM,
            EasyPower, CDEGS) — particularly for final DC protective device coordination and
            NFPA 70E arc-flash PPE labeling.
          </p>
        </section>

        {/* 07 — Privacy & Attribution */}
        <section className="text-xs leading-relaxed text-[#6B7280]">
          <p className="font-semibold text-[#111827]">
            <span className="sec-num">07</span>Local data privacy &amp; attribution
          </p>
          <p className="mt-1 max-w-3xl">
            Projects are saved locally inside your browser (IndexedDB with localStorage fallback) —
            no project data is transmitted to a remote database. Use <strong>Export JSON</strong> on
            Page 1 or Page 2 to back up or share projects. Designed and aligned to{" "}
            <a
              href="https://engineer-portofolio-v2.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#015EEA] underline-offset-2 hover:underline"
            >
              Muhammad Alif Fatih Rahman | Electrical Engineer
            </a>
            . Standards referenced: IEEE Std 1115-2014, IEEE Std 485-2020, IEEE Std 946, IEC 60623,
            IEC 60896, IEC 62485-2, IEEE Std 1635 / ASHRAE 21, and NFPA 70E Annex D.5.
          </p>
        </section>
      </div>
    </div>
  );
}
