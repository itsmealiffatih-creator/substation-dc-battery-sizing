import type { ChemistryId } from "./types";

/**
 * Exact IEEE Std 485-2020 Table 1: Cell Size Correction Factors for Temperature (25 C / 77 F baseline).
 * Tuple format: [electrolyteTempC, correctionFactorTf]
 */
export const IEEE485_TABLE1_TEMP_C: ReadonlyArray<[number, number]> = [
  [-6.7, 1.64], // 20 F
  [-3.9, 1.52], // 25 F
  [-1.1, 1.43], // 30 F
  [1.7, 1.35],  // 35 F
  [4.4, 1.30],  // 40 F
  [7.2, 1.25],  // 45 F
  [10.0, 1.19], // 50 F
  [12.8, 1.15], // 55 F
  [15.6, 1.11], // 60 F
  [18.3, 1.08], // 65 F
  [21.1, 1.04], // 70 F
  [23.9, 1.01], // 75 F
  [25.0, 1.00], // 77 F
];

/**
 * Representative IEEE Std 1115 / IEC 60623 Ni-Cd Pocket-Plate Capacity Derating Divisor T_t(tempC, durationMin).
 * Reference temperature = 20 C (T_t = 1.00 at >= refTempC).
 * NOTE: Generic representative curves — always confirm final T_t against project OEM datasheet.
 */
export const REP_NICD_TT: Record<"low" | "med" | "high", Record<number, Record<number, number>>> = {
  low: {
    [-20]: { 1: 0.34, 15: 0.44, 60: 0.56, 300: 0.72, 600: 0.76 },
    [-10]: { 1: 0.48, 15: 0.58, 60: 0.69, 300: 0.81, 600: 0.84 },
    [0]:   { 1: 0.66, 15: 0.74, 60: 0.82, 300: 0.89, 600: 0.91 },
    [10]:  { 1: 0.85, 15: 0.89, 60: 0.93, 300: 0.96, 600: 0.97 },
    [20]:  { 1: 1.00, 15: 1.00, 60: 1.00, 300: 1.00, 600: 1.00 },
  },
  med: {
    [-20]: { 1: 0.40, 15: 0.50, 60: 0.62, 300: 0.75, 600: 0.79 },
    [-10]: { 1: 0.56, 15: 0.65, 60: 0.74, 300: 0.83, 600: 0.86 },
    [0]:   { 1: 0.72, 15: 0.79, 60: 0.85, 300: 0.90, 600: 0.92 },
    [10]:  { 1: 0.88, 15: 0.91, 60: 0.94, 300: 0.96, 600: 0.97 },
    [20]:  { 1: 1.00, 15: 1.00, 60: 1.00, 300: 1.00, 600: 1.00 },
  },
  high: {
    [-20]: { 1: 0.48, 15: 0.58, 60: 0.68, 300: 0.78, 600: 0.82 },
    [-10]: { 1: 0.64, 15: 0.72, 60: 0.79, 300: 0.86, 600: 0.88 },
    [0]:   { 1: 0.79, 15: 0.84, 60: 0.89, 300: 0.92, 600: 0.94 },
    [10]:  { 1: 0.91, 15: 0.93, 60: 0.96, 300: 0.97, 600: 0.98 },
    [20]:  { 1: 1.00, 15: 1.00, 60: 1.00, 300: 1.00, 600: 1.00 },
  },
};

export interface ChemistrySpec {
  label: string;
  family: "lead_acid" | "nicd";
  nicdRate?: "low" | "med" | "high";
  standardId: "ieee485" | "ieee1115";
  standardLabel: string;
  vNom: number;
  vOc: number;
  vFloat: number;
  vBoost: number;
  vEodDefault: number;
  kEffCharger: number;
  defaultAging: number;
  refTempC: number;
  ratedBasis: string;
  iGasFloatMaAh: number;
  iGasBoostMaAh: number;
  curveGroup: string;
  tempLifeWarnC: number;
}

export const CHEM_DB: Record<ChemistryId, ChemistrySpec> = {
  lead_acid_vla: {
    label: "Lead-Acid VLA (Tubular OPzS)",
    family: "lead_acid",
    standardId: "ieee485",
    standardLabel: "IEEE Std 485-2020",
    vNom: 2.0,
    vOc: 2.06,
    vFloat: 2.23,
    vBoost: 2.35,
    vEodDefault: 1.80,
    kEffCharger: 1.10,
    defaultAging: 1.25,
    refTempC: 25.0,
    ratedBasis: "C10",
    iGasFloatMaAh: 5.0,
    iGasBoostMaAh: 20.0,
    curveGroup: "vla_tubular",
    tempLifeWarnC: 25.0,
  },
  lead_acid_vla_plante: {
    label: "Lead-Acid VLA (Planté High-Performance)",
    family: "lead_acid",
    standardId: "ieee485",
    standardLabel: "IEEE Std 485-2020",
    vNom: 2.0,
    vOc: 2.06,
    vFloat: 2.25,
    vBoost: 2.35,
    vEodDefault: 1.80,
    kEffCharger: 1.10,
    defaultAging: 1.25,
    refTempC: 25.0,
    ratedBasis: "C10",
    iGasFloatMaAh: 5.0,
    iGasBoostMaAh: 20.0,
    curveGroup: "vla_plante",
    tempLifeWarnC: 25.0,
  },
  lead_acid_vrla: {
    label: "Lead-Acid VRLA (AGM)",
    family: "lead_acid",
    standardId: "ieee485",
    standardLabel: "IEEE Std 485-2020",
    vNom: 2.0,
    vOc: 2.12,
    vFloat: 2.27,
    vBoost: 2.35,
    vEodDefault: 1.80,
    kEffCharger: 1.10,
    defaultAging: 1.25,
    refTempC: 25.0,
    ratedBasis: "C10",
    iGasFloatMaAh: 1.0,
    iGasBoostMaAh: 8.0,
    curveGroup: "vrla_agm",
    tempLifeWarnC: 25.0,
  },
  lead_acid_vrla_gel: {
    label: "Lead-Acid VRLA (Gel OPzV)",
    family: "lead_acid",
    standardId: "ieee485",
    standardLabel: "IEEE Std 485-2020",
    vNom: 2.0,
    vOc: 2.10,
    vFloat: 2.25,
    vBoost: 2.35,
    vEodDefault: 1.80,
    kEffCharger: 1.10,
    defaultAging: 1.25,
    refTempC: 25.0,
    ratedBasis: "C10",
    iGasFloatMaAh: 1.0,
    iGasBoostMaAh: 8.0,
    curveGroup: "vrla_gel",
    tempLifeWarnC: 25.0,
  },
  nicd_low: {
    label: "Nickel-Cadmium (Ni-Cd Low-Rate KPL / SBL)",
    family: "nicd",
    nicdRate: "low",
    standardId: "ieee1115",
    standardLabel: "IEEE Std 1115-2014",
    vNom: 1.2,
    vOc: 1.29,
    vFloat: 1.42,
    vBoost: 1.55,
    vEodDefault: 1.05,
    kEffCharger: 1.20,
    defaultAging: 1.25,
    refTempC: 20.0,
    ratedBasis: "C5",
    iGasFloatMaAh: 2.0,
    iGasBoostMaAh: 5.0,
    curveGroup: "nicd_low",
    tempLifeWarnC: 35.0,
  },
  nicd_med: {
    label: "Nickel-Cadmium (Ni-Cd Medium-Rate KPM / SBM)",
    family: "nicd",
    nicdRate: "med",
    standardId: "ieee1115",
    standardLabel: "IEEE Std 1115-2014",
    vNom: 1.2,
    vOc: 1.29,
    vFloat: 1.42,
    vBoost: 1.55,
    vEodDefault: 1.05,
    kEffCharger: 1.20,
    defaultAging: 1.25,
    refTempC: 20.0,
    ratedBasis: "C5",
    iGasFloatMaAh: 2.0,
    iGasBoostMaAh: 5.0,
    curveGroup: "nicd_med",
    tempLifeWarnC: 35.0,
  },
  nicd_high: {
    label: "Nickel-Cadmium (Ni-Cd High-Rate KPH / SBH)",
    family: "nicd",
    nicdRate: "high",
    standardId: "ieee1115",
    standardLabel: "IEEE Std 1115-2014",
    vNom: 1.2,
    vOc: 1.29,
    vFloat: 1.42,
    vBoost: 1.55,
    vEodDefault: 1.05,
    kEffCharger: 1.20,
    defaultAging: 1.25,
    refTempC: 20.0,
    ratedBasis: "C5",
    iGasFloatMaAh: 2.0,
    iGasBoostMaAh: 5.0,
    curveGroup: "nicd_high",
    tempLifeWarnC: 35.0,
  },
};

export const STD_AH_SIZES: ReadonlyArray<number> = [
  15, 20, 25, 30, 40, 50, 65, 80, 100, 125, 150, 180, 200, 250, 300, 350,
  400, 500, 600, 750, 800, 1000, 1200, 1500, 1800, 2000, 2500, 3000,
];

export const STD_CHARGER_A: ReadonlyArray<number> = [
  10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, 200, 250, 300, 400, 500,
];

export const IEC62485_IGAS_REFERENCE: ReadonlyArray<{
  chemistry: string;
  floatMaAh: number;
  boostMaAh: number;
  ratedBasis: string;
  notes: string;
}> = [
  {
    chemistry: "Vented Lead-Acid (OPzS / Planté)",
    floatMaAh: 5.0,
    boostMaAh: 20.0,
    ratedBasis: "C10",
    notes: "High boost gassing; acid-resistant room & high-level exhaust required.",
  },
  {
    chemistry: "VRLA Lead-Acid (AGM / Gel OPzV)",
    floatMaAh: 1.0,
    boostMaAh: 8.0,
    ratedBasis: "C10",
    notes: "Gas-recombination reduces float evolution; boost governed by 8 mA/Ah.",
  },
  {
    chemistry: "Vented Ni-Cd (Pocket Plate L / M / H)",
    floatMaAh: 2.0,
    boostMaAh: 5.0,
    ratedBasis: "C5",
    notes: "Commissioning charge may reach 100 mA/Ah — isolate room or interlock exhaust.",
  },
];

export const DISCHARGE_DURATION_COLUMNS_MIN: ReadonlyArray<{ label: string; minutes: number; group: "Hours" | "Minutes" | "Seconds" }> = [
  { label: "10 h", minutes: 600, group: "Hours" },
  { label: "8 h", minutes: 480, group: "Hours" },
  { label: "5 h", minutes: 300, group: "Hours" },
  { label: "3 h", minutes: 180, group: "Hours" },
  { label: "2 h", minutes: 120, group: "Hours" },
  { label: "1.5 h", minutes: 90, group: "Hours" },
  { label: "1 h", minutes: 60, group: "Hours" },
  { label: "30 m", minutes: 30, group: "Minutes" },
  { label: "20 m", minutes: 20, group: "Minutes" },
  { label: "15 m", minutes: 15, group: "Minutes" },
  { label: "10 m", minutes: 10, group: "Minutes" },
  { label: "5 m", minutes: 5, group: "Minutes" },
  { label: "1 m", minutes: 1, group: "Minutes" },
  { label: "30 s", minutes: 0.5, group: "Seconds" },
  { label: "5 s", minutes: 5 / 60, group: "Seconds" },
  { label: "1 s", minutes: 1 / 60, group: "Seconds" },
];

/**
 * Conservative IEEE 946 1-minute screening K_T(1 min) factors by chemistry at reference EODV
 * (1.75 Vpc Lead-Acid / 1.00 Vpc Ni-Cd) used ONLY when neither OEM R_cell (mΩ) nor OEM I_1min
 * is available. Never hardcode a single 0.67 factor across chemistries (Audit C1).
 * Verify final fault current against certified OEM cell internal resistance R_cell.
 */
export const SCREENING_KT_1MIN_REF: Record<ChemistryId, number> = {
  lead_acid_vla: 0.56,
  lead_acid_vla_plante: 0.38,
  lead_acid_vrla: 0.42,
  lead_acid_vrla_gel: 0.50,
  nicd_low: 0.55,
  nicd_med: 0.33,
  nicd_high: 0.22,
};
