import { getOemSeriesById } from "./oemCatalog";
import type { BatteryProject, BayGroup, LoadItem, OemCellModel } from "./types";

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

// --- Editable OEM Starter Battery Presets (Explicitly Flagged as TEMPLATE) ---

export interface OemBatteryPreset {
  id: string;
  label: string;
  standard: "ieee1115" | "ieee485";
  curveMode: "cell_amps" | "kt_factor" | "rt_amps_per_plate";
  sourceLabel: string;
  eodvVpc: number;
  floatVpc: number;
  boostVpc: number;
  ocvVpc: number;
  models?: OemCellModel[];
  factorPoints?: Record<string, number>;
  ahPerPosPlate?: number;
}

export const OEM_BATTERY_PRESETS: OemBatteryPreset[] = [
  {
    id: "saft-sbm300-114",
    label: "SAFT SBM300 Ni-Cd @ 1.14 Vpc (SUB150 Sample)",
    standard: "ieee1115",
    curveMode: "cell_amps",
    sourceLabel: "TEMPLATE — SAFT SBM300 @ 1.14 Vpc (Verify OEM Datasheet)",
    eodvVpc: 1.14,
    floatVpc: 1.40,
    boostVpc: 1.50,
    ocvVpc: 1.29,
    models: [
      {
        model: "SBM300",
        ratedAh: 300,
        rIntMohm: 0.65,
        catalogScAmps: 4500,
        pointsMinToAmps: {
          "0.0167": 593,
          "0.0833": 576,
          "0.5": 498,
          "1": 449,
          "5": 321,
          "10": 258,
          "15": 224,
          "20": 207,
          "30": 181,
          "60": 149,
          "90": 127,
          "120": 110,
          "180": 85.2,
          "300": 56.5,
          "480": 35.9,
          "600": 28.9,
        },
      },
    ],
  },
  {
    id: "saft-sbm-family-105",
    label: "Ni-Cd Pocket Plate KPM/SBM Family @ 1.05 Vpc (150–400 Ah)",
    standard: "ieee1115",
    curveMode: "cell_amps",
    sourceLabel: "TEMPLATE — Generic Ni-Cd KPM/SBM @ 1.05 Vpc (Verify OEM Datasheet)",
    eodvVpc: 1.05,
    floatVpc: 1.42,
    boostVpc: 1.55,
    ocvVpc: 1.29,
    models: [
      { model: "KPM-150", ratedAh: 150, rIntMohm: 1.10, pointsMinToAmps: { "1": 380, "15": 230, "60": 120, "180": 48, "300": 29.5, "480": 19.0, "600": 15.8 } },
      { model: "KPM-250", ratedAh: 250, rIntMohm: 0.70, pointsMinToAmps: { "1": 640, "15": 385, "60": 200, "180": 80, "300": 49.0, "480": 32.0, "600": 26.3 } },
      { model: "KPM-300", ratedAh: 300, rIntMohm: 0.60, pointsMinToAmps: { "1": 773, "15": 406, "60": 224, "180": 98.1, "300": 60.0, "480": 37.8, "600": 30.4 } },
      { model: "KPM-400", ratedAh: 400, rIntMohm: 0.48, pointsMinToAmps: { "1": 1030, "15": 540, "60": 300, "180": 130, "300": 80.0, "480": 51.0, "600": 41.5 } },
    ],
  },
  {
    id: "opzs-tubular-kt-180",
    label: "Lead-Acid VLA Tubular OPzS C10 @ 1.80 Vpc (Kt Factor)",
    standard: "ieee485",
    curveMode: "kt_factor",
    sourceLabel: "TEMPLATE — Generic OPzS C10 Kt @ 1.80 Vpc (Verify OEM Datasheet)",
    eodvVpc: 1.80,
    floatVpc: 2.23,
    boostVpc: 2.35,
    ocvVpc: 2.06,
    factorPoints: {
      "1": 0.66,
      "5": 0.79,
      "15": 1.04,
      "30": 1.38,
      "60": 1.98,
      "180": 3.98,
      "300": 5.85,
      "480": 8.38,
      "600": 10.00,
    },
  },
  {
    id: "vrla-agm-kt-180",
    label: "Lead-Acid VRLA AGM C10 @ 1.80 Vpc (Kt Factor)",
    standard: "ieee485",
    curveMode: "kt_factor",
    sourceLabel: "TEMPLATE — Generic VRLA AGM C10 Kt @ 1.80 Vpc (Verify OEM Datasheet)",
    eodvVpc: 1.80,
    floatVpc: 2.27,
    boostVpc: 2.35,
    ocvVpc: 2.12,
    factorPoints: {
      "1": 0.50,
      "5": 0.63,
      "15": 0.88,
      "30": 1.25,
      "60": 1.92,
      "180": 3.98,
      "300": 5.88,
      "480": 8.40,
      "600": 10.00,
    },
  },
];

// --- Editable Substation Bay Templates (Explicitly Badged TEMPLATE) ---------

export interface BayPresetDef {
  key: string;
  section: "primary" | "secondary" | "others";
  code: string;
  name: string;
  defaultBayQty: number;
  buildItems: (v: number, p1: string, p2: string, p3: string) => LoadItem[];
}

function makeItem(
  desc: string,
  watts: number,
  voltageV: number,
  q1: number,
  q2: number,
  q3: number,
  p1: string,
  p2: string,
  p3: string,
  sourceRef = "TEMPLATE — Verify OEM Datasheet"
): LoadItem {
  return {
    id: uid("li"),
    description: desc,
    inputMode: "watts",
    unitWatts: watts,
    directAmps: 0,
    voltageV,
    qtyPerBayByPeriod: { [p1]: q1, [p2]: q2, [p3]: q3 },
    sourceRef,
  };
}

export const BAY_PRESETS: BayPresetDef[] = [
  {
    key: "gis-incomer",
    section: "primary",
    code: "1.1.1",
    name: "150 kV GIS Incomer Bay",
    defaultBayQty: 2,
    buildItems: (v, p1, p2, p3) => [
      makeItem("CB Close Coil (KK1)", 312, v, 0, 0, 0, p1, p2, p3),
      makeItem("CB Trip Coil 1 (KK3 — 87B/50BF)", 312, v, 1, 0, 0, p1, p2, p3),
      makeItem("CB Trip Coil 2 (KK4 — 87B/50BF)", 312, v, 1, 0, 0, p1, p2, p3),
      makeItem("CB Close-Spring Motor", 750, v, 0, 0, 0, p1, p2, p3),
      makeItem("Disconnector Drive Motor (Q1/Q2/Q9)", 200, v, 0, 0, 0, p1, p2, p3),
      makeItem("High-Speed Earthing Switch Motor (Q8)", 200, v, 0, 0, 0, p1, p2, p3),
      makeItem("Other Permanent LCC Loads (3RH / Indicators)", 19, v, 1, 1, 1, p1, p2, p3),
    ],
  },
  {
    key: "gis-tx-feeder",
    section: "primary",
    code: "1.1.2",
    name: "150 kV Transformer Feeder Bay",
    defaultBayQty: 3,
    buildItems: (v, p1, p2, p3) => [
      makeItem("CB Close Coil (KK1)", 312, v, 0, 0, 0, p1, p2, p3),
      makeItem("CB Trip Coil 1 (KK3)", 312, v, 1, 0, 0, p1, p2, p3),
      makeItem("CB Trip Coil 2 (KK4)", 312, v, 1, 0, 0, p1, p2, p3),
      makeItem("CB Close-Spring Motor", 750, v, 0, 0, 0, p1, p2, p3),
      makeItem("Disconnector Drive Motor", 200, v, 0, 0, 0, p1, p2, p3),
      makeItem("Other Permanent LCC Loads", 19, v, 1, 1, 1, p1, p2, p3),
    ],
  },
  {
    key: "gis-line-feeder",
    section: "primary",
    code: "1.1.3",
    name: "150 kV Line / Cable Feeder Bay",
    defaultBayQty: 2,
    buildItems: (v, p1, p2, p3) => [
      makeItem("CB Close Coil", 312, v, 0, 0, 0, p1, p2, p3),
      makeItem("CB Trip Coil 1", 312, v, 1, 0, 0, p1, p2, p3),
      makeItem("CB Trip Coil 2", 312, v, 1, 0, 0, p1, p2, p3),
      makeItem("CB Close-Spring Motor", 750, v, 0, 0, 0, p1, p2, p3),
      makeItem("Other Permanent LCC Loads", 19, v, 1, 1, 1, p1, p2, p3),
    ],
  },
  {
    key: "gis-coupler",
    section: "primary",
    code: "1.1.4",
    name: "150 kV Bus Coupler Bay",
    defaultBayQty: 1,
    buildItems: (v, p1, p2, p3) => [
      makeItem("CB Trip Coil 1", 312, v, 1, 0, 0, p1, p2, p3),
      makeItem("CB Trip Coil 2", 312, v, 1, 0, 0, p1, p2, p3),
      makeItem("Other Permanent LCC Loads", 19, v, 1, 1, 1, p1, p2, p3),
    ],
  },
  {
    key: "gis-bus-section",
    section: "primary",
    code: "1.1.5",
    name: "150 kV Bus Section Bay",
    defaultBayQty: 1,
    buildItems: (v, p1, p2, p3) => [
      makeItem("CB Trip Coil 1", 312, v, 1, 0, 0, p1, p2, p3),
      makeItem("CB Trip Coil 2", 312, v, 1, 0, 0, p1, p2, p3),
      makeItem("Other Permanent LCC Loads", 19, v, 1, 1, 1, p1, p2, p3),
    ],
  },
  {
    key: "gis-bus-vt",
    section: "primary",
    code: "1.1.6",
    name: "150 kV Bus VT & ES Bay",
    defaultBayQty: 2,
    buildItems: (v, p1, p2, p3) => [
      makeItem("ES / VT Supervision Trip Coil 1", 312, v, 1, 0, 0, p1, p2, p3),
      makeItem("ES / VT Supervision Trip Coil 2", 312, v, 1, 0, 0, p1, p2, p3),
      makeItem("Permanent VT Monitoring Loads", 19, v, 1, 1, 1, p1, p2, p3),
    ],
  },
  {
    key: "pc-panel",
    section: "secondary",
    code: "2.1.1",
    name: "Protection & Control Panel (Main 1/2 + BCU)",
    defaultBayQty: 2,
    buildItems: (v, p1, p2, p3) => [
      makeItem("Relay & Control IEDs (Continuous)", 83, v, 1, 1, 1, p1, p2, p3),
      makeItem("Lockout Relays 7PA22 (Trip Peak)", 48, v, 1, 0, 0, p1, p2, p3),
    ],
  },
  {
    key: "busbar-prot",
    section: "secondary",
    code: "2.1.5",
    name: "150 kV Busbar Protection Panel (87B/50BF)",
    defaultBayQty: 1,
    buildItems: (v, p1, p2, p3) => [
      makeItem("Busbar Protection Relay (7SS85 / BCU)", 45, v, 1, 1, 1, p1, p2, p3),
      makeItem("Lockout Relay (Trip Peak)", 48, v, 1, 0, 0, p1, p2, p3),
    ],
  },
  {
    key: "common-aux",
    section: "others",
    code: "3.1",
    name: "Common Station Auxiliaries & SAS",
    defaultBayQty: 1,
    buildItems: (v, p1, p2, p3) => [
      makeItem("Station Auxiliary Panel (Common)", 12, v, 1, 1, 1, p1, p2, p3),
      makeItem("Ethernet Switches (PRP/HSR SAS)", 700, v, 1, 1, 1, p1, p2, p3),
      makeItem("DFR Panel (3 units x 20 W)", 20, v, 3, 3, 3, p1, p2, p3),
      makeItem("Energy Meter Panel", 176, v, 1, 1, 1, p1, p2, p3),
    ],
  },
];

export function instantiateBayPreset(preset: BayPresetDef, voltageV: number, periodIds: string[]): BayGroup {
  const [p1 = "A1", p2 = "A2", p3 = "A3"] = periodIds;
  return {
    id: uid("bay"),
    section: preset.section,
    code: preset.code,
    name: preset.name,
    bayQty: preset.defaultBayQty,
    applyBayQtyToAllPeriods: true,
    items: preset.buildItems(voltageV, p1, p2, p3),
  };
}

// --- SUB150 150 kV GIS Corrected Baseline Sample Project -----------------------

export function createGis150SampleProject(customId?: string): BatteryProject {
  const today = new Date().toISOString().slice(0, 10);
  const p1 = "A1";
  const p2 = "A2";
  const p3 = "A3";
  const v = 110;

  return {
    schemaVersion: "1.0.0",
    id: customId ?? `gis-150kv-sample-${Date.now().toString(36)}`,
    updatedAt: new Date().toISOString(),
    isTemplateCopy: true,
    meta: {
      companyName: "Muhammad Alif Fatih Rahman | Electrical Engineer",
      clientName: "Sample Utility / Data Center Owner",
      contractorName: "Substation EPC Contractor",
      projectName: "150 kV GIS Substation (150 kV GIS Reference Substation)",
      projectCode: "SUB150",
      substationVoltageKv: "150 kV GIS",
      documentNo: "SUB150-E-CAL-DC-001",
      revision: "Rev A",
      purpose: "IFR",
      preparedBy: "Muhammad Alif Fatih Rahman",
      checkedBy: "Licensed Checker Engineer",
      approvedBy: "Project Engineering Manager",
      date: today,
      introductionPurpose:
        "The purpose of this document is to verify the estimate and validate the requirement of Stationary Battery Capacity (Ah) and Battery Charger Rating (A) for the 150 kV GIS Substation (150 kV GIS Reference Substation). Loads within the calculation for DC-rated equipment serve as the engineering reference for verifying all DC electrical loads within project scope to comply with contractual requirements for DC Supply Units and applicable Electrical Design Drawings.",
      methodologySteps: [
        "Identify Electrical Loads as per Tender Documents (Electrical Equipment, Single Line Diagrams, Protection & Control Schemes).",
        "Validate Load Burdens from Certified Vendor Catalogues, Technical Specifications, and Equipment Datasheets (I = P / V).",
        "Categorize Loads as per Contractual Duty Cycle Requirements (Instantaneous / Momentary Trip, Continuous Autonomy, and End-of-Autonomy Simultaneous Closing).",
        "Calculate on the basis of IEEE Std 1115 / IEEE Std 485 multi-section worksheet format to derive Battery Capacity Requirement, accounting for Temperature Derating, Capacity Rating Factor (Kt), Design Margin, Aging Factor, Cell Window, and Charger Sizing.",
      ],
      networkConfigItems: [
        "500/150 kV IBT Incomer Bay — 4 Bays",
        "500/150 kV Line Feeder Bay — 4 Bays",
        "150 kV Bus Section Bay — 1 Bay",
        "150 kV Bus Coupler Bay — 1 Bay",
        "150 kV Bus Voltage Transformer (VT) Bay — 2 Bays",
        "150 kV Control, Protection, Busbar Protection (87B/50BF) & Common SAS / Auxiliary Panels",
      ],
      loadSpecNote:
        "Specified under Section VI (Bay-by-Bay DC Load List) and Appendix for all connected primary, secondary, and common auxiliary DC loads.",
      scenarioNotes:
        "The assumed scenario begins with initial condition (t = 0 s) where 50BF / 87B Relay operates on Busbar 1 and all 12 connected bays trip simultaneously during Period A1 (1 min). The IED, GIS LCC permanent, SAS, partial discharge, DGA, and metering auxiliary loads are continuous throughout Period A2 (478 min) for a contractual 8-hour total backup time per BOQ 17.1 — DC Supply Units. At the end of autonomy (Period A3, 1 min), simultaneous circuit-breaker closing occurs (explicitly modeled as group 1.1.6 with uniform bay-count multiplication).",
      references: [
        "IEEE Std 1115-2014 — Sizing Nickel-Cadmium Batteries for Stationary Applications",
        "IEEE Std 946 — Design of DC Auxiliary Power Systems for Generating Stations",
        "IEC 62485-2 — Safety Requirements for Secondary Batteries and Battery Installations",
        "BOQ 17.1 — DC Supply Units (8-hour autonomy basis)",
        "Typical 150 kV GIS Protection, Control & Auxiliary DC Load Baseline",
      ],
    },
    criteria: {
      standard: "ieee1115",
      chemistry: "nicd_med",
      nominalVoltageV: 110,
      vMinPct: 90,
      vMaxPct: 110,
      arrangement: "2x100_same_room",
      parallelStrings: 1,
      autonomyHours: 8,
      designMargin: 1.10,
      agingFactor: 1.25,
      minTempC: 25,
      refTempC: 20,
      interpolationMode: "linear_ieee1115",
    },
    periods: [
      { id: p1, code: "A1", label: "Initial 87B/50BF All-Bay Trip + Relays", category: "momentary", durationMin: 1 },
      { id: p2, code: "A2", label: "Continuous PAC / GIS / SAS / Aux Loads", category: "continuous", durationMin: 478 },
      { id: p3, code: "A3", label: "End-of-Autonomy Simultaneous CB Close", category: "momentary", durationMin: 1 },
    ],
    randomLoad: {
      enabled: false,
      label: "Random Auxiliary CB Close / Emergency Pump",
      amps: 0,
      durationMin: 1,
    },
    bayGroups: [
      // Section 1: Primary / HV Switchgear Equipment (12 Bays total — Defect D3 fixed!)
      {
        id: "bay-111",
        section: "primary",
        code: "1.1.1",
        name: "500/150 kV IBT Incomer Bay",
        bayQty: 4,
        applyBayQtyToAllPeriods: true,
        items: [
          makeItem("CB Trip Coil 1 (87B / 50BF)", 312, v, 1, 0, 0, p1, p2, p3, "GIS Ref F81"),
          makeItem("CB Trip Coil 2 (87B / 50BF)", 312, v, 1, 0, 0, p1, p2, p3, "GIS Ref F82"),
          makeItem("Disconnector Drive Motor (Gang)", 200, v, 0, 0, 0, p1, p2, p3, "GIS Ref F84"),
          makeItem("High-Speed Earthing Switch Motor", 200, v, 0, 0, 0, p1, p2, p3, "GIS Ref F85"),
          makeItem("Other Permanent LCC Loads", 19, v, 1, 1, 1, p1, p2, p3, "GIS Ref G78"),
        ],
      },
      {
        id: "bay-112",
        section: "primary",
        code: "1.1.2",
        name: "500/150 kV Line Feeder Bay",
        bayQty: 4,
        applyBayQtyToAllPeriods: true,
        items: [
          makeItem("CB Trip Coil 1 (87B / 50BF)", 312, v, 1, 0, 0, p1, p2, p3, "GIS Ref F19"),
          makeItem("CB Trip Coil 2 (87B / 50BF)", 312, v, 1, 0, 0, p1, p2, p3, "GIS Ref F20"),
          makeItem("Disconnector Drive Motor (Gang)", 200, v, 0, 0, 0, p1, p2, p3, "GIS Ref F22"),
          makeItem("Other Permanent LCC Loads", 19, v, 1, 1, 1, p1, p2, p3, "GIS Ref G16"),
        ],
      },
      {
        id: "bay-113",
        section: "primary",
        code: "1.1.3",
        name: "150 kV Bus Section Bay",
        bayQty: 1,
        applyBayQtyToAllPeriods: true,
        items: [
          makeItem("CB Trip Coil 1 (87B / 50BF)", 312, v, 1, 0, 0, p1, p2, p3),
          makeItem("CB Trip Coil 2 (87B / 50BF)", 312, v, 1, 0, 0, p1, p2, p3),
          makeItem("Other Permanent LCC Loads", 19, v, 1, 1, 1, p1, p2, p3),
        ],
      },
      {
        id: "bay-114",
        section: "primary",
        code: "1.1.4",
        name: "150 kV Bus Coupler Bay",
        bayQty: 1,
        applyBayQtyToAllPeriods: true,
        items: [
          makeItem("CB Trip Coil 1 (87B / 50BF)", 312, v, 1, 0, 0, p1, p2, p3),
          makeItem("CB Trip Coil 2 (87B / 50BF)", 312, v, 1, 0, 0, p1, p2, p3),
          makeItem("Other Permanent LCC Loads", 19, v, 1, 1, 1, p1, p2, p3),
        ],
      },
      {
        id: "bay-115",
        section: "primary",
        code: "1.1.5",
        name: "150 kV Bus VT Bay",
        bayQty: 2,
        applyBayQtyToAllPeriods: true,
        items: [
          makeItem("VT / ES Protection Trip Coil 1", 312, v, 1, 0, 0, p1, p2, p3),
          makeItem("VT / ES Protection Trip Coil 2", 312, v, 1, 0, 0, p1, p2, p3),
          makeItem("Other Permanent LCC Loads", 19, v, 1, 1, 1, p1, p2, p3),
        ],
      },
      {
        id: "bay-116",
        section: "primary",
        code: "1.1.6",
        name: "Simultaneous CB Re-Close Event (Period A3)",
        bayQty: 1,
        applyBayQtyToAllPeriods: true,
        items: [
          makeItem("CB Close Coil (2 CBs closing simultaneously)", 312, v, 0, 0, 2, p1, p2, p3, "Corrected D3"),
          makeItem("CB Close-Spring Motor (2 CBs recharging)", 750, v, 0, 0, 2, p1, p2, p3, "Corrected D3"),
        ],
      },
      // Section 2: Secondary Equipment / P&C Panels
      {
        id: "bay-211",
        section: "secondary",
        code: "2.1.1",
        name: "500/150 kV IBT Incomer RCP Panel",
        bayQty: 1,
        applyBayQtyToAllPeriods: true,
        items: [
          makeItem("Relay & Control Panel (4 bays x 83 W)", 83, v, 4, 4, 4, p1, p2, p3, "RCP Ref G18"),
          makeItem("Lockout Relays 7PA22 (6 units x 48 W)", 48, v, 6, 0, 0, p1, p2, p3, "RCP Ref I15"),
        ],
      },
      {
        id: "bay-212",
        section: "secondary",
        code: "2.1.2",
        name: "500/150 kV Line Feeder RCP Panel",
        bayQty: 1,
        applyBayQtyToAllPeriods: true,
        items: [
          makeItem("Relay & Control Panel Main 1 (4 bays x 69 W)", 69, v, 4, 4, 4, p1, p2, p3, "RCP Ref E51"),
          makeItem("Lockout Relays 7PA22 (6 units x 48 W)", 48, v, 6, 0, 0, p1, p2, p3, "RCP Ref I48"),
        ],
      },
      {
        id: "bay-213",
        section: "secondary",
        code: "2.1.3",
        name: "150 kV Bus Section RCP Panel",
        bayQty: 1,
        applyBayQtyToAllPeriods: true,
        items: [
          makeItem("Relay & Control Panel Main 1", 40, v, 1, 1, 1, p1, p2, p3, "RCP Ref E63"),
          makeItem("Lockout Relay 7PA22", 48, v, 1, 0, 0, p1, p2, p3, "RCP Ref I62"),
        ],
      },
      {
        id: "bay-214",
        section: "secondary",
        code: "2.1.4",
        name: "150 kV Bus Coupler RCP Panel",
        bayQty: 1,
        applyBayQtyToAllPeriods: true,
        items: [
          makeItem("Relay & Control Panel Main 1", 45, v, 1, 1, 1, p1, p2, p3),
          makeItem("Lockout Relay 7PA22", 48, v, 1, 0, 0, p1, p2, p3),
        ],
      },
      {
        id: "bay-215",
        section: "secondary",
        code: "2.1.5",
        name: "150 kV Busbar Protection Panel",
        bayQty: 1,
        applyBayQtyToAllPeriods: true,
        items: [
          makeItem("Relay & Control Panel Main 1", 45, v, 1, 1, 1, p1, p2, p3),
          makeItem("Lockout Relay 7PA22", 48, v, 1, 0, 0, p1, p2, p3),
        ],
      },
      // Section 3: Others / Common Auxiliaries
      {
        id: "bay-301",
        section: "others",
        code: "3.1",
        name: "Common Station Auxiliaries & Monitoring",
        bayQty: 1,
        applyBayQtyToAllPeriods: true,
        items: [
          makeItem("Station Auxiliary Panel (Common)", 12, v, 1, 1, 1, p1, p2, p3, "RCP Ref E69"),
          makeItem("150 kV DFR Panel (3 sets x 20 W)", 20, v, 3, 3, 3, p1, p2, p3, "RCP Ref E75"),
          makeItem("Motorized MCCB DC Control Supply (3 sets)", 750, v, 3, 0, 0, p1, p2, p3, "RCP Ref E108"),
          makeItem("Ethernet Switches (25 units combined)", 700, v, 1, 1, 1, p1, p2, p3, "RCP Ref E65"),
          makeItem("Partial Discharge Monitoring Panel", 115, v, 1, 1, 1, p1, p2, p3, "RCP Ref G96"),
          makeItem("DGA Monitoring Panel (3 sets x 140 W)", 140, v, 1, 3, 1, p1, p2, p3, "RCP Ref E88"),
          makeItem("150 kV Energy Meter Panel", 176, v, 1, 1, 1, p1, p2, p3, "RCP Ref E79"),
        ],
      },
    ],
    batteryData: {
      curveMode: "cell_amps",
      sourceLabel: "TEMPLATE — SAFT SBM300 @ 1.14 Vpc (Verify OEM Datasheet)",
      isTemplateData: true,
      eodvVpc: 1.14,
      floatVpc: 1.40,
      boostVpc: 1.50,
      ocvVpc: 1.29,
      spareCellsPerBank: 5,
      models: OEM_BATTERY_PRESETS[0].models!.map((m) => ({ ...m, pointsMinToAmps: { ...m.pointsMinToAmps } })),
      selectedModelName: "SBM300",
    },
    chargerAndCable: {
      cableDropMode: "percent",
      cableDropPct: 5,
      cableLength1WayM: 30,
      cableAreaMm2: 70,
      cableRunsPerLeg: 2,
      cableTempC: 30,
      chargerMode: "compare_both",
      kEff: 1.20,
      rechargeHours: 8,
      chargerBasis: "full_capacity",
      chargerMarginPct: 10,
      chargerRedundancy: "2x100",
    },
    optionalModules: {
      dcShortCircuit: {
        enabled: true,
        batteryTimeConstantMs: 2.2,
        cableInductanceUh: 167,
        chargerLimitPct: 120,
        conductorResistivityOhmM: 1.68e-8,
      },
      h2Ventilation: {
        enabled: true,
        roomVolumeM3: 60,
        h2LimitPct: 1.0,
      },
      dcArcFlash: {
        enabled: true,
        clearingTimeS: 0.10,
        workingDistanceCm: 45.5,
      },
    },
  };
}

export function createBlankProject(name = "New Substation DC Battery Calculation"): BatteryProject {
  const today = new Date().toISOString().slice(0, 10);
  const p1 = "A1";
  const p2 = "A2";
  const p3 = "A3";
  const saftSbm = getOemSeriesById("saft_sbm_float");
  const saftModels = saftSbm?.eodvTables["1.05"]
    ? saftSbm.eodvTables["1.05"].map((m) => ({ ...m, pointsMinToAmps: { ...m.pointsMinToAmps } }))
    : OEM_BATTERY_PRESETS[1].models!.map((m) => ({ ...m, pointsMinToAmps: { ...m.pointsMinToAmps } }));

  return {
    schemaVersion: "1.0.0",
    id: `proj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    updatedAt: new Date().toISOString(),
    isTemplateCopy: false,
    meta: {
      companyName: "Muhammad Alif Fatih Rahman | Electrical Engineer",
      clientName: "Substation Owner / Utility",
      contractorName: "EPC Contractor",
      projectName: name,
      projectCode: "SUB01",
      substationVoltageKv: "150 kV GIS",
      documentNo: "SUB01-E-CAL-DC-001",
      revision: "Rev A",
      purpose: "Preliminary",
      preparedBy: "",
      checkedBy: "",
      approvedBy: "",
      date: today,
      introductionPurpose:
        "The purpose of this document is to verify the estimate and validate the requirement of Stationary Battery Capacity (Ah) and Battery Charger Rating (A) for the substation DC auxiliary system in compliance with contractual specifications and IEEE standards.",
      methodologySteps: [
        "Identify Electrical Loads as per Tender Documents (Electrical Equipment, Single Line Diagrams, Protection & Control Schemes).",
        "Validate Load Burdens from Certified Vendor Catalogues, Specifications, and Equipment Datasheets (I = P / V).",
        "Categorize Loads as per Contractual Duty Cycle Requirements (Instantaneous Trip, Continuous Autonomy, and End-of-Autonomy Closing).",
        "Calculate on the basis of IEEE Std 1115 / IEEE Std 485 worksheet format to derive Battery Capacity Requirement, Cell Window, and Charger Sizing.",
      ],
      networkConfigItems: [
        "150 kV Incomer / Transformer Bay — 2 Bays",
        "Common Station Auxiliaries, Protection & SAS Panels — 1 Lot",
      ],
      loadSpecNote:
        "Specified under Section VI (Bay-by-Bay DC Load List) for all connected DC auxiliary equipment.",
      scenarioNotes:
        "Initial 1-min fault trip (A1), continuous station control/SAS autonomy period (A2), and final 1-min circuit-breaker re-close peak (A3).",
      references: ["IEEE Std 1115-2014", "IEEE Std 946", "IEC 62485-2"],
    },
    criteria: {
      standard: "ieee1115",
      chemistry: "nicd_med",
      nominalVoltageV: 110,
      vMinPct: 85,
      vMaxPct: 110,
      arrangement: "2x100_same_room",
      parallelStrings: 1,
      autonomyHours: 8,
      designMargin: 1.15,
      agingFactor: 1.25,
      minTempC: 25,
      refTempC: 20,
      interpolationMode: "linear_ieee1115",
    },
    periods: [
      { id: p1, code: "A1", label: "Initial 87B/50BF Trip", category: "momentary", durationMin: 1 },
      { id: p2, code: "A2", label: "Continuous Control & SAS", category: "continuous", durationMin: 478 },
      { id: p3, code: "A3", label: "End-of-Autonomy Close", category: "momentary", durationMin: 1 },
    ],
    randomLoad: {
      enabled: false,
      label: "Random Auxiliary Load",
      amps: 0,
      durationMin: 1,
    },
    bayGroups: [instantiateBayPreset(BAY_PRESETS[0], 110, [p1, p2, p3]), instantiateBayPreset(BAY_PRESETS[6], 110, [p1, p2, p3])],
    batteryData: {
      curveMode: "cell_amps",
      sourceLabel: saftSbm
        ? `${saftSbm.series} @ 1.05 Vpc — ${saftSbm.sourceDoc}`
        : OEM_BATTERY_PRESETS[1].sourceLabel,
      isTemplateData: !saftSbm,
      eodvVpc: 1.05,
      floatVpc: 1.42,
      boostVpc: 1.55,
      ocvVpc: 1.29,
      spareCellsPerBank: 5,
      models: saftModels,
    },
    chargerAndCable: {
      cableDropMode: "percent",
      cableDropPct: 3,
      cableLength1WayM: 50,
      cableAreaMm2: 70,
      cableRunsPerLeg: 1,
      cableTempC: 30,
      chargerMode: "compare_both",
      kEff: 1.20,
      rechargeHours: 8,
      chargerBasis: "full_capacity",
      chargerMarginPct: 10,
      chargerRedundancy: "2x100",
    },
    optionalModules: {
      dcShortCircuit: {
        enabled: true,
        batteryTimeConstantMs: 2.2,
        cableInductanceUh: 100,
        chargerLimitPct: 120,
        conductorResistivityOhmM: 1.68e-8,
      },
      h2Ventilation: {
        enabled: true,
        roomVolumeM3: 45,
        h2LimitPct: 1.0,
      },
      dcArcFlash: {
        enabled: true,
        clearingTimeS: 0.10,
        workingDistanceCm: 45.5,
      },
    },
  };
}
