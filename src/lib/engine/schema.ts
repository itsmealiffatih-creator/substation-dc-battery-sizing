import { UpsSchema } from "./ups";
import { z } from "zod";

const ChemistrySchema = z.enum([
  "nicd_low",
  "nicd_med",
  "nicd_high",
  "lead_acid_vla",
  "lead_acid_vla_plante",
  "lead_acid_vrla",
  "lead_acid_vrla_gel",
]);

const finitePositive = (msg?: string) =>
  msg ? z.number().finite().positive(msg) : z.number().finite().positive();

const finiteNonNegative = () => z.number().finite().min(0);

const positiveNumericKeyRecord = (label: string) =>
  z.record(z.string(), finitePositive()).refine(
    (rec) =>
      Object.keys(rec).every((k) => {
        const n = Number(k);
        return Number.isFinite(n) && n > 0;
      }),
    { message: `${label} duration keys must be finite positive numbers` }
  );

const DutyPeriodSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  label: z.string().min(1),
  category: z.enum(["momentary", "non_continuous", "continuous"]),
  durationMin: finitePositive("Duration must be > 0 min"),
});

const LoadItemSchema = z.object({
  id: z.string().min(1),
  description: z.string().min(1),
  inputMode: z.enum(["watts", "amps"]),
  unitWatts: finiteNonNegative(),
  directAmps: finiteNonNegative(),
  voltageV: finitePositive("Voltage must be > 0 V"),
  qtyPerBayByPeriod: z.record(z.string(), finiteNonNegative()),
  sourceRef: z.string().optional(),
});

const BayGroupSchema = z.object({
  id: z.string().min(1),
  section: z.enum(["primary", "secondary", "others"]),
  code: z.string().min(1),
  name: z.string().min(1),
  bayQty: z.number().finite().int().min(1),
  applyBayQtyToAllPeriods: z.boolean(),
  items: z.array(LoadItemSchema),
});

const OemCellModelSchema = z.object({
  model: z.string().min(1),
  ratedAh: finitePositive(),
  rIntMohm: finiteNonNegative(),
  catalogScAmps: finitePositive().optional(),
  pointsMinToAmps: positiveNumericKeyRecord("OEM curve"),
});

export const BatteryProjectSchema = z.object({
  schemaVersion: z.literal("1.0.0"),
  id: z.string().min(1),
  updatedAt: z.string().min(1),
  isTemplateCopy: z.boolean(),
  meta: z.object({
    companyName: z.string(),
    companyLogoDataUrl: z.string().max(700_000).optional(),
    clientName: z.string().optional(),
    contractorName: z.string().optional(),
    projectName: z.string().min(1, "Project name is required"),
    projectCode: z.string(),
    substationVoltageKv: z.string(),
    documentNo: z.string(),
    revision: z.string(),
    purpose: z.enum(["Preliminary", "IFR", "IFA", "IFC", "Bid"]),
    preparedBy: z.string(),
    checkedBy: z.string(),
    approvedBy: z.string(),
    date: z.string(),
    introductionPurpose: z.string().optional(),
    methodologySteps: z.array(z.string()).optional(),
    networkConfigItems: z.array(z.string()).optional(),
    loadSpecNote: z.string().optional(),
    scenarioNotes: z.string(),
    references: z.array(z.string()),
  }),
  criteria: z
    .object({
      standard: z.enum(["ieee1115", "ieee485"]),
      chemistry: ChemistrySchema,
      nominalVoltageV: finitePositive("Nominal DC voltage must be > 0 V"),
      vMinPct: z.number().finite().min(50).max(99),
      vMaxPct: z.number().finite().min(101).max(150),
      arrangement: z.enum(["1x100", "2x100_same_room", "2x100_separate_rooms"]),
      parallelStrings: z.number().finite().int().min(1).max(12),
      autonomyHours: finitePositive(),
      designMargin: z.number().finite().min(1.0).max(2.0),
      agingFactor: z.number().finite().min(1.0).max(2.0),
      minTempC: z.number().finite().min(-40).max(65),
      refTempC: z.number().finite().min(10).max(35),
      interpolationMode: z.enum(["linear_ieee1115", "loglog"]),
      oemTempDivisorOverride: z.number().finite().min(0.2).max(1.0).optional(),
    })
    .refine((c) => c.vMinPct < c.vMaxPct, {
      message: "Minimum DC bus voltage % must be strictly less than maximum %",
      path: ["vMinPct"],
    }),
  periods: z.array(DutyPeriodSchema).min(1, "At least one duty-cycle period is required"),
  randomLoad: z
    .object({
      enabled: z.boolean(),
      label: z.string(),
      amps: finiteNonNegative(),
      durationMin: finitePositive(),
    })
    .optional(),
  bayGroups: z.array(BayGroupSchema),
  batteryData: z.object({
    curveMode: z.enum(["cell_amps", "kt_factor", "rt_amps_per_plate"]),
    sourceLabel: z.string().min(1),
    isTemplateData: z.boolean(),
    eodvVpc: finitePositive(),
    floatVpc: finitePositive(),
    boostVpc: finitePositive(),
    ocvVpc: finitePositive(),
    spareCellsPerBank: z.number().finite().int().min(0),
    seriesCellsOverride: z.number().finite().int().positive().optional(),
    models: z.array(OemCellModelSchema).optional(),
    selectedModelName: z.string().optional(),
    factorPoints: positiveNumericKeyRecord("Factor curve").optional(),
    ahPerPosPlate: finitePositive().optional(),
    standardAhCatalog: z.array(finitePositive()).optional(),
    plateCatalog: z.array(z.number().finite().int().positive()).optional(),
  }),
  chargerAndCable: z.object({
    cableDropMode: z.enum(["percent", "geometry"]),
    cableDropPct: z.number().finite().min(0).max(25),
    cableLength1WayM: finiteNonNegative(),
    cableAreaMm2: finitePositive(),
    cableRunsPerLeg: z.number().finite().int().min(1),
    cableTempC: z.number().finite().min(0).max(90),
    chargerMode: z.enum(["oem_02c5", "ieee946", "compare_both"]),
    kEff: z.number().finite().min(1.0).max(2.0),
    rechargeHours: finitePositive(),
    chargerBasis: z.enum(["full_capacity", "discharged_ah"]),
    chargerMarginPct: z.number().finite().min(0).max(100),
    chargerRedundancy: z.enum(["1x100", "2x100", "n_plus_1"]),
  }),
  optionalModules: z.object({
    ups: UpsSchema.optional(),
    dcShortCircuit: z.object({
      enabled: z.boolean(),
      batteryTimeConstantMs: finiteNonNegative(),
      cableInductanceUh: finiteNonNegative(),
      chargerLimitPct: z.number().finite().min(100).max(300),
      conductorResistivityOhmM: finitePositive(),
    }),
    h2Ventilation: z.object({
      enabled: z.boolean(),
      roomVolumeM3: finiteNonNegative(),
      h2LimitPct: z.number().finite().min(0.1).max(2.0),
      iGasFloatMaAh: finitePositive().optional(),
      iGasBoostMaAh: finitePositive().optional(),
    }),
    dcArcFlash: z.object({
      enabled: z.boolean(),
      clearingTimeS: finitePositive(),
      workingDistanceCm: finitePositive(),
    }),
  }),
});

export type ValidatedBatteryProject = z.infer<typeof BatteryProjectSchema>;

/**
 * Validates that a discharge table (duration -> current A or R_T) is non-increasing
 * as duration grows, preventing transposed/corrupted OEM datasheet entries (Defect D6 guard).
 */
export function validateMonotonicDischargeCurve(
  points: Record<string, number>,
  mode: "cell_amps" | "rt_amps_per_plate" | "kt_factor"
): string[] {
  const errors: string[] = [];
  const entries = Object.entries(points)
    .map(([k, v]) => [Number(k), Number(v)] as [number, number])
    .filter(([k, v]) => Number.isFinite(k) && Number.isFinite(v) && k > 0 && v > 0)
    .sort((a, b) => a[0] - b[0]);

  if (entries.length === 0) {
    errors.push("Discharge curve has no valid positive (duration, value) points.");
    return errors;
  }

  for (let i = 1; i < entries.length; i++) {
    const [tPrev, vPrev] = entries[i - 1];
    const [tCurr, vCurr] = entries[i];
    if (mode === "kt_factor") {
      if (vCurr < vPrev - 1e-6) {
        errors.push(`Kt curve must be non-decreasing with duration (t=${tPrev}m: ${vPrev} -> t=${tCurr}m: ${vCurr}).`);
      }
    } else {
      if (vCurr > vPrev + 1e-6) {
        errors.push(
          `Discharge current curve must be non-increasing with duration (t=${tPrev}m: ${vPrev} A -> t=${tCurr}m: ${vCurr} A).`
        );
      }
    }
  }
  return errors;
}
