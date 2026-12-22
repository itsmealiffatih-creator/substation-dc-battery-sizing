import katex from "katex";
import type { BatteryProject, CalculationResult } from "./types";

export interface FormalStandardRow {
  code: string;
  title: string;
}

export interface FormalDefinitionRow {
  term: string;
  definition: string;
}

export interface SectionNarratives {
  sec02: string;
  sec03: string;
  sec04: string;
  sec05: string;
  sec06: string;
  sec06Chart: string;
  sec07: string;
  sec08: string;
  sec09: string;
  sec10: string;
}

export interface FormalReportContent {
  purposeParagraph: string;
  verificationClause: string;
  methodologySteps: string[];
  scenarioAssumption: string;
  definitions: FormalDefinitionRow[];
  standardsTable: FormalStandardRow[];
  networkConfigItems: string[];
  loadSpecNote: string;
  sectionNarratives: SectionNarratives;
}

function renderInlineTex(tex: string): string {
  return `<span class="inline-math">${katex.renderToString(tex, {
    displayMode: false,
    throwOnError: false,
    strict: false,
  })}</span>`;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatSubTex(sub: string): string {
  // Format multi-letter descriptive subscripts upright (\mathrm{...}), keep single math indices italic
  return sub
    .split(/([,\-+])/)
    .map((part) => {
      const p = part.trim();
      if (!p || /^[,\-+]$/.test(p)) return p;
      if (/^[0-9]+$/.test(p)) return p;
      if (/^[a-zA-Z]$/.test(p)) return p;
      return `\\mathrm{${p}}`;
    })
    .join("");
}

/**
 * Converts plain-text engineering math tokens such as T_{P,S}, V_{min,bus}, K_t, K_d,
 * I_cell, t_clear, IE_box, H₂ into genuine inline KaTeX mathematical notation.
 */
export function formatProseSubscriptsHtml(raw: string): string {
  const placeholders: string[] = [];
  const stash = (tex: string): string => {
    const idx = placeholders.length;
    placeholders.push(renderInlineTex(tex));
    return `@@MATH_${idx}@@`;
  };

  let s = raw;
  // 1) Braced subscripts like T_{P,S}, V_{min,bus}, H_{2,CFM}, I_{bf,total}, A_{P-1}
  s = s.replace(/\b([A-Za-z]{1,3})_\{([^}]+)\}/g, (_m, base: string, sub: string) => {
    const baseTex = base.length > 1 ? `\\mathrm{${base}}` : base;
    return stash(`${baseTex}_{${formatSubTex(sub)}}`);
  });
  // 2) Unbraced math variable tokens like K_t, K_d, K_a, T_f, T_t, I_cell, t_clear, N_series, IE_box, t_1
  s = s.replace(/\b(IE|[A-Za-z])_([A-Za-z0-9]{1,8})\b/g, (_m, base: string, sub: string) => {
    const baseTex = base === "IE" ? "\\mathrm{IE}" : base;
    return stash(`${baseTex}_{${formatSubTex(sub)}}`);
  });
  // 3) Common standalone math notation in prose
  s = s.replace(/\bI\s*=\s*P\s*\/\s*V\b/g, () => stash("I = P / V"));
  s = s.replace(/\bt\s*=\s*0\s*s\b/g, () => stash("t = 0\\,\\mathrm{s}"));
  s = s.replace(/\bH₂\b/g, () => stash("\\mathrm{H}_2"));
  s = s.replace(/\b\(Kt\)/g, () => `(${stash("K_t")})`);

  let out = escapeHtml(s);
  out = out.replace(/@@MATH_(\d+)@@/g, (_m, idx: string) => placeholders[Number(idx)] ?? "");
  return out;
}

const DEFAULT_METHODOLOGY = [
  "Identify Electrical Loads as per Tender Documents (Electrical Equipment, Single Line Diagrams, Protection & Control Schemes).",
  "Validate Load Burdens from Certified Vendor Catalogues, Technical Specifications, and Equipment Datasheets (I = P / V).",
  "Categorize Loads as per Contractual Duty Cycle Requirements (Instantaneous / Momentary Trip, Continuous Autonomy, and End-of-Autonomy Simultaneous Closing).",
  "Calculate on the basis of IEEE Std 1115 / IEEE Std 485 multi-section worksheet format to derive Battery Capacity Requirement, accounting for Temperature Derating, Capacity Rating Factor (Kt), Design Margin, Aging Factor, Cell Window, and Charger Sizing.",
];

/**
 * Generates formal EPC wording, structured sections, and grounded engineering narratives
 * shared across Page 3 Web Output, A4 Vector PDF Dossier, and Excel Tab 01 Cover & Basis.
 */
export function buildFormalReportContent(
  project: BatteryProject,
  result: CalculationResult
): FormalReportContent {
  const m = project.meta;
  const cw = result.cellWindow;
  const chg = result.charger;

  const purposeParagraph =
    m.introductionPurpose?.trim() ||
    `The purpose of this document is to verify the estimate and validate the requirement of Stationary Battery Capacity (Ah) and Battery Charger Rating (A) for ${m.projectName}. Loads within the calculation for DC-rated equipment serve as the engineering reference for verification of all DC electrical loads within the scope of the project in order to comply with contractual requirements for DC Supply Units and applicable Electrical Design Drawings.`;

  const verificationClause =
    "This calculation serves as the reference indicating minimum engineering requirements. The Contractor shall review, verify, and finalize all calculations in accordance with certified OEM vendor datasheets and latest field conditions prior to construction and commissioning.";

  const methodologySteps =
    m.methodologySteps && m.methodologySteps.length > 0 ? m.methodologySteps : DEFAULT_METHODOLOGY;

  const scenarioAssumption =
    m.scenarioNotes?.trim() ||
    `Initial condition (t = 0 s) initiates the momentary tripping load in Period 1, followed by continuous station control, protection, and auxiliary backup across the contractual ${project.criteria.autonomyHours}-hour duty cycle, concluding with the end-of-autonomy closing load.`;

  const definitions: FormalDefinitionRow[] = [
    {
      term: "PROJECT",
      definition: `Detail Engineering Design (DED) — ${m.projectName} (${m.substationVoltageKv || "Substation DC Auxiliary System"}).`,
    },
    {
      term: "COMPANY / OWNER",
      definition: `${m.clientName || "The Owner / Project Proponent"} — the party initiating and financing the design and construction of the facility, issuing general technical requirements and approving engineering deliverables (directly or through an authorized consultant).`,
    },
    {
      term: "CONTRACTOR",
      definition: `${m.contractorName || "The EPC Contractor"} — the party executing all or part of engineering, procurement, construction, commissioning, or management of the works. The term PURCHASER in applicable codes and standards carries the same meaning as CONTRACTOR.`,
    },
    {
      term: "VENDOR",
      definition:
        "The party manufacturing or supplying stationary battery banks, battery chargers, DC distribution switchboards, and associated engineering documentation (SAFT / FIAMM or approved equivalent) to fulfill requirements defined by COMPANY or CONTRACTOR.",
    },
  ];

  const standardsTable: FormalStandardRow[] = [];
  if (result.standard === "ieee1115") {
    standardsTable.push({
      code: "IEEE Std 1115-2014",
      title: "Recommended Practice for Sizing Nickel-Cadmium Batteries for Stationary Applications",
    });
    standardsTable.push({
      code: "IEC 60623",
      title: "Secondary Cells and Batteries Containing Alkaline or Other Non-Acid Electrolytes — Vented Nickel-Cadmium Prismatic Rechargeable Single Cells",
    });
  } else {
    standardsTable.push({
      code: "IEEE Std 485-2020",
      title: "Recommended Practice for Sizing Lead-Acid Batteries for Stationary Applications",
    });
    standardsTable.push({
      code: "IEC 60896-11 / -21 / -22",
      title: "Stationary Lead-Acid Batteries — Vented and Valve Regulated Types (General Requirements & Methods of Test)",
    });
  }
  standardsTable.push({
    code: "IEEE Std 946-2020",
    title: "Recommended Practice for the Design of DC Power Systems for Stationary Applications",
  });
  if (project.optionalModules.h2Ventilation.enabled) {
    standardsTable.push({
      code: "IEC 62485-2",
      title: "Safety Requirements for Secondary Batteries and Battery Installations — Part 2: Stationary Batteries (Ventilation & Hydrogen Dilution)",
    });
    standardsTable.push({
      code: "IEEE Std 1635 / ASHRAE 21",
      title: "Guide for the Ventilation and Thermal Management of Batteries for Stationary Applications",
    });
  }
  if (project.optionalModules.dcArcFlash.enabled) {
    standardsTable.push({
      code: "NFPA 70E (Annex D.5)",
      title: "Standard for Electrical Safety in the Workplace — Direct-Current Arc-Flash Incident Energy Screening",
    });
  }
  standardsTable.push({
    code: "IEC 60228",
    title: "Conductors of Insulated Cables (Copper Resistivity Basis for DC Feeder Voltage Drop)",
  });

  const existingLower = new Set(standardsTable.map((s) => s.code.toLowerCase()));
  for (const ref of m.references) {
    const clean = ref.trim();
    if (!clean) continue;
    const parts = clean.split(/\s+[—–-]\s+|\s*:\s*/);
    const code = parts[0].trim();
    if ([...existingLower].some((ex) => clean.toLowerCase().startsWith(ex.split(" ")[0] + " " + (ex.split(" ")[1] ?? "")))) {
      if (/^(IEEE|IEC|NFPA)/i.test(code)) continue;
    }
    standardsTable.push({
      code: parts.length > 1 ? code : "Project Ref.",
      title: parts.length > 1 ? parts.slice(1).join(" — ").trim() : clean,
    });
  }

  const networkConfigItems =
    m.networkConfigItems && m.networkConfigItems.length > 0
      ? m.networkConfigItems
      : project.bayGroups.map((b) => `${b.name} — ${b.bayQty} ${b.bayQty === 1 ? "Bay / Lot" : "Bays"}`);

  const loadSpecNote =
    m.loadSpecNote?.trim() ||
    "Specified under Section VI (Bay-by-Bay DC Load List) for all indicated primary, secondary, and auxiliary DC loads.";

  // Grounded, calculation-driven engineering narration for every section (zero generic filler)
  const firstPer = result.periods[0];
  const lastPer = result.periods[result.periods.length - 1];
  const totalAutonomyH = (result.totalDurationMin / 60).toFixed(2);
  const reservePct = Math.max(0, 100 - result.utilizationPct).toFixed(1);
  const interpLabel =
    project.criteria.interpolationMode === "linear_ieee1115"
      ? "IEEE Std 1115 Annex A linear interpolation"
      : "log-log (Peukert) interpolation";

  const safetyNotes: string[] = [];
  if (result.dcShortCircuit) {
    safetyNotes.push(
      `prospective bolted DC fault current reaches ${result.dcShortCircuit.iBfTotalA.toFixed(1)} A (${result.dcShortCircuit.iBattScA.toFixed(1)} A battery + ${result.dcShortCircuit.iChargerScA.toFixed(1)} A charger)`
    );
  }
  if (result.ventilation) {
    safetyNotes.push(
      `battery-room hydrogen exhaust is governed by ${result.ventilation.governingStd} at ${result.ventilation.qGoverningM3h.toFixed(2)} m³/h (requiring ≥ ${result.ventilation.iecLouverFreeAreaCm2.toFixed(1)} cm² net louver free area)`
    );
  }
  if (result.arcFlash) {
    safetyNotes.push(
      `enclosed-box DC arc-flash screening estimates ${result.arcFlash.ieBoxCalCm2.toFixed(3)} cal/cm² at ${result.arcFlash.workingDistanceCm} cm working distance (AFB ${result.arcFlash.afbBoxCm.toFixed(1)} cm)`
    );
  }

  const failCount = result.auditFlags.filter((f) => f.severity === "FAIL").length;
  const warnCount = result.auditFlags.filter((f) => f.severity === "WARN").length;
  const infoCount = result.auditFlags.filter((f) => f.severity === "INFO").length;

  const sectionNarratives: SectionNarratives = {
    sec02:
      "The contractual and technical terms defined below establish clear responsibility boundaries among the Owner, EPC Contractor, and OEM Vendor for engineering review, datasheet verification, procurement, and site commissioning of the substation DC auxiliary system.",
    sec03: `This calculation is governed by ${result.standardLabel} for cell capacity sizing and IEEE Std 946 for DC bus voltage limits, dropper-diode coordination, charger rating, and short-circuit verification. Where project-specific tender specifications or BOQ autonomy clauses impose stricter margins than international standards, the more conservative project requirement governs.`,
    sec04: `The design criteria below consolidate the substation feeder scope (${m.substationVoltageKv || "substation auxiliary DC"}), nominal ${project.criteria.nominalVoltageV} V DC operating window (${cw.vMinBus.toFixed(2)} V to ${cw.vMaxBus.toFixed(2)} V), bank redundancy (${project.criteria.arrangement.replaceAll("_", " ")}), ${Math.round((result.designMargin - 1) * 100)}% growth margin, ${Math.round((result.agingFactor - 1) * 100)}% end-of-life aging allowance, and ${project.criteria.minTempC} °C minimum ambient temperature basis.`,
    sec05: `All sizing quantities in this dossier are evaluated sequentially through the deterministic ${result.standardLabel} and IEEE Std 946 equation chain presented below. Each subsection states the physical basis of the computation, the exact governing formulas, and a complete variable legend with units so an independent checker can audit every intermediate number.`,
    sec06: `Station DC loads are grouped into ${result.bayGroups.length} functional bay and panel schedules across Primary HV switchgear, Secondary P&C/SAS panels, and Common Station Auxiliaries, converting every watt burden dynamically via I = P / V with uniform bay multiplication. Across the ${totalAutonomyH}-hour duty cycle (${result.periods.length} chronological periods), bus demand peaks at ${result.peakAmps.toFixed(2)} A during ${firstPer?.code ?? "Period 1"}, settles to ${result.continuousAmps.toFixed(2)} A continuous autonomy load, and concludes at ${lastPer?.amps.toFixed(2) ?? "0.00"} A in ${lastPer?.code ?? "the final period"}.`,
    sec06Chart: `The step diagram below illustrates the chronological current envelope (total raw energy ${result.totalRawAh.toFixed(2)} Ah across ${result.totalDurationMin.toFixed(0)} minutes). A compressed log-spaced horizontal axis is used so 1-minute switching spikes remain clearly readable alongside multi-hour continuous periods.`,
    sec07: `Manufacturer discharge performance is drawn from "${project.batteryData.sourceLabel}" at ${project.batteryData.eodvVpc.toFixed(2)} V/cell end-of-discharge voltage. For every unique cumulative duration T_{P,S} occurring in the multi-section duty matrix, the engine resolves the capacity rating factor via ${interpLabel} directly from the published cell-current table without unverified extrapolation.`,
    sec08: `The multi-section ${result.standardLabel} worksheet evaluates Sections S1 through S${result.sections.length} in strict chronological sequence. Section S${result.controllingSection} controls the bank size with an uncorrected requirement of ${result.maxSectionSubtotal.toFixed(2)} ${result.unitLabel}. Applying temperature correction, design margin (K_d = ${result.designMargin.toFixed(2)}), and aging factor (K_a = ${result.agingFactor.toFixed(2)}) gives a minimum required size of ${result.correctedRequiredSize.toFixed(2)} ${result.unitLabel}; the selected ${result.selectedModelName} (${result.curveMode === "rt_amps_per_plate" ? `${result.selectedPosPlates} pos. plates` : `${result.selectedAhTotal.toFixed(0)} Ah`}) operates at ${result.utilizationPct.toFixed(1)}% utilization (${reservePct}% spare capacity margin — ${result.sizingStatus}).`,
    sec09: `Maintaining at least ${cw.vMinBus.toFixed(2)} V at the DC load bus after a ${cw.cableDropPct.toFixed(1)}% discharge feeder drop requires ${cw.nSeries} electrically connected series cells per bank (delivering ${cw.vLoadEod.toFixed(2)} V at EOD); adding ${cw.nSparePerBank} loose warehouse spares per bank brings total procurement to ${cw.nOrderTotal} cells across ${cw.nBanks} bank(s). ${
      cw.needDropperDiodes
        ? `Because full-bank float (${cw.vFloatBank.toFixed(2)} V) and/or boost (${cw.vBoostBank.toFixed(2)} V) exceeds the ${cw.vMaxBus.toFixed(2)} V bus ceiling, approximately ${cw.dropperDiodesEst} series silicon dropper diode stages (0.70 V/stage with AC-fail bypass contactor) are required to hold load voltage within limits.`
        : `Both full-bank float (${cw.vFloatBank.toFixed(2)} V) and boost (${cw.vBoostBank.toFixed(2)} V) stay within the ${cw.vMaxBus.toFixed(2)} V bus ceiling, so voltage-dropper diodes are not required.`
    } Dual-mode charger sizing selects a ${chg.selectedFrameA} A commercial rectifier frame (${chg.redundancy}, governed by ${chg.governingMethod} at ${chg.governingDesignA.toFixed(2)} A design current).${
      safetyNotes.length > 0 ? ` Auxiliary safety verification confirms that ${safetyNotes.join("; ")}.` : ""
    }`,
    sec10: `Automated design-rule verification completed with ${failCount} blocking error(s), ${warnCount} engineering review warning(s), and ${infoCount} informational note(s). ${
      project.batteryData.isTemplateData
        ? "Because starter template battery curves are currently loaded, replace them with project-certified SAFT/FIAMM OEM curves (or load a verified series in Step 4) and resolve all review warnings prior to IFA/IFC approval."
        : "Verified OEM discharge data is active; review the flags below alongside final protective device coordination and site ventilation drawings prior to IFC sign-off."
    }`,
  };

  return {
    purposeParagraph,
    verificationClause,
    methodologySteps,
    scenarioAssumption,
    definitions,
    standardsTable,
    networkConfigItems,
    loadSpecNote,
    sectionNarratives,
  };
}
