export type StandardId = "ieee1115" | "ieee485";

export type ChemistryId =
  | "nicd_low"
  | "nicd_med"
  | "nicd_high"
  | "lead_acid_vla"
  | "lead_acid_vla_plante"
  | "lead_acid_vrla"
  | "lead_acid_vrla_gel";

export type SystemArrangement = "1x100" | "2x100_same_room" | "2x100_separate_rooms";

export type InterpolationMode = "linear_ieee1115" | "loglog";

export type CurveMode = "cell_amps" | "kt_factor" | "rt_amps_per_plate";

export type LoadSection = "primary" | "secondary" | "others";

export type PeriodCategory = "momentary" | "non_continuous" | "continuous";

export type ChargerMode = "oem_02c5" | "ieee946" | "compare_both";

export type ChargerBasis = "full_capacity" | "discharged_ah";

export type ComplianceStatus = "PASS" | "WARN" | "FAIL";

export type ProjectPurpose = "Preliminary" | "IFR" | "IFA" | "IFC" | "Bid";

export interface ProjectMeta {
  companyName: string;
  companyLogoDataUrl?: string;
  clientName?: string;
  contractorName?: string;
  projectName: string;
  projectCode: string;
  substationVoltageKv: string;
  documentNo: string;
  revision: string;
  purpose: ProjectPurpose;
  preparedBy: string;
  checkedBy: string;
  approvedBy: string;
  date: string;
  introductionPurpose?: string;
  methodologySteps?: string[];
  networkConfigItems?: string[];
  loadSpecNote?: string;
  scenarioNotes: string;
  references: string[];
}

export interface DesignCriteria {
  standard: StandardId;
  chemistry: ChemistryId;
  nominalVoltageV: number;
  vMinPct: number;
  vMaxPct: number;
  arrangement: SystemArrangement;
  parallelStrings: number;
  autonomyHours: number;
  designMargin: number;
  agingFactor: number;
  minTempC: number;
  refTempC: number;
  interpolationMode: InterpolationMode;
  oemTempDivisorOverride?: number;
}

export interface DutyPeriod {
  id: string;
  code: string;
  label: string;
  category: PeriodCategory;
  durationMin: number;
}

export interface RandomLoad {
  enabled: boolean;
  label: string;
  amps: number;
  durationMin: number;
}

export interface LoadItem {
  id: string;
  description: string;
  inputMode: "watts" | "amps";
  unitWatts: number;
  directAmps: number;
  voltageV: number;
  qtyPerBayByPeriod: Record<string, number>;
  sourceRef?: string;
}

export interface BayGroup {
  id: string;
  section: LoadSection;
  code: string;
  name: string;
  bayQty: number;
  applyBayQtyToAllPeriods: boolean;
  items: LoadItem[];
}

export interface OemCellModel {
  model: string;
  ratedAh: number;
  rIntMohm: number;
  catalogScAmps?: number;
  pointsMinToAmps: Record<string, number>;
}

export interface BatteryDataConfig {
  curveMode: CurveMode;
  sourceLabel: string;
  isTemplateData: boolean;
  eodvVpc: number;
  floatVpc: number;
  boostVpc: number;
  ocvVpc: number;
  spareCellsPerBank: number;
  seriesCellsOverride?: number;
  models?: OemCellModel[];
  selectedModelName?: string;
  factorPoints?: Record<string, number>;
  ahPerPosPlate?: number;
  standardAhCatalog?: number[];
  plateCatalog?: number[];
}

export interface ChargerAndCableConfig {
  cableDropMode: "percent" | "geometry";
  cableDropPct: number;
  cableLength1WayM: number;
  cableAreaMm2: number;
  cableRunsPerLeg: number;
  cableTempC: number;
  chargerMode: ChargerMode;
  kEff: number;
  rechargeHours: number;
  chargerBasis: ChargerBasis;
  chargerMarginPct: number;
  chargerRedundancy: "1x100" | "2x100" | "n_plus_1";
}

export interface OptionalModulesConfig {
  ups?: import("./ups").UpsConfig;
  dcShortCircuit: {
    enabled: boolean;
    batteryTimeConstantMs: number;
    cableInductanceUh: number;
    chargerLimitPct: number;
    conductorResistivityOhmM: number;
  };
  h2Ventilation: {
    enabled: boolean;
    roomVolumeM3: number;
    h2LimitPct: number;
    iGasFloatMaAh?: number;
    iGasBoostMaAh?: number;
  };
  dcArcFlash: {
    enabled: boolean;
    clearingTimeS: number;
    workingDistanceCm: number;
  };
}

export interface BatteryProject {
  schemaVersion: "1.0.0";
  id: string;
  updatedAt: string;
  isTemplateCopy: boolean;
  meta: ProjectMeta;
  criteria: DesignCriteria;
  periods: DutyPeriod[];
  randomLoad?: RandomLoad;
  bayGroups: BayGroup[];
  batteryData: BatteryDataConfig;
  chargerAndCable: ChargerAndCableConfig;
  optionalModules: OptionalModulesConfig;
}

// --- Calculation Outputs ------------------------------------------------------

export interface ComputedLoadItem {
  id: string;
  description: string;
  inputMode: "watts" | "amps";
  unitWatts: number;
  voltageV: number;
  unitAmps: number;
  qtyPerBayByPeriod: Record<string, number>;
  periodAmpsTotal: Record<string, number>;
  sourceRef?: string;
}

export interface ComputedBayGroup {
  id: string;
  section: LoadSection;
  code: string;
  name: string;
  bayQty: number;
  applyBayQtyToAllPeriods: boolean;
  items: ComputedLoadItem[];
  subtotalByPeriod: Record<string, number>;
}

export interface ComputedPeriod {
  id: string;
  index: number;
  code: string;
  label: string;
  category: PeriodCategory;
  durationRawMin: number;
  durationEffMin: number;
  wasClampedToOneMin: boolean;
  amps: number;
  rawAh: number;
}

export interface KtLookupRow {
  durationMin: number;
  t1Min: number;
  t2Min: number | null;
  i1Amps: number | null;
  i2Amps: number | null;
  kt1: number | null;
  kt2: number | null;
  factor: number;
  wasClamped: boolean;
  mode: InterpolationMode;
  kind: "kt_factor" | "rt_amps_per_plate" | "cell_amps";
}

export interface MatrixRow {
  section: number;
  period: number;
  periodCode: string;
  label: string;
  aP: number;
  aPrev: number;
  deltaA: number;
  durationMin: number;
  tPSMin: number;
  ratingFactor: number;
  ttDivisor: number;
  contribution: number;
}

export interface SectionResult {
  section: number;
  endTimeMin: number;
  rows: MatrixRow[];
  subtotal: number;
  isControlling: boolean;
}

export interface OemModelEvaluation {
  model: string;
  ratedAh: number;
  rIntMohm: number;
  catalogScAmps?: number;
  requiredValue: number;
  requiredStrings: number;
  utilizationPct: number;
  status: ComplianceStatus;
}

export interface CellWindowResult {
  vMinBus: number;
  vMaxBus: number;
  cableDropPct: number;
  cableDropV: number;
  cableDropSource: "percent" | "geometry";
  vMinBattReq: number;
  nCellsMin: number;
  nCellsMaxFloat: number;
  nCellsMaxBoost: number;
  nSeries: number;
  nSparePerBank: number;
  nOrderPerBank: number;
  nBanks: number;
  nOrderTotal: number;
  vEodBank: number;
  vLoadEod: number;
  vFloatBank: number;
  vBoostBank: number;
  eodFail: boolean;
  floatExceedsMax: boolean;
  boostExceedsMax: boolean;
  needDropperDiodes: boolean;
  dropperVReq: number;
  dropperDiodesEst: number;
  status: ComplianceStatus;
  statusMessage: string;
}

export interface ChargerResult {
  iContA: number;
  cBankAh: number;
  ahDischarged: number;
  mode: ChargerMode;
  oem02C5: {
    iBattA: number;
    iTotalA: number;
    iDesignA: number;
    selectedFrameA: number;
  };
  ieee946: {
    kEff: number;
    rechargeHours: number;
    basis: ChargerBasis;
    ahBasis: number;
    iBattA: number;
    iTotalA: number;
    iDesignA: number;
    selectedFrameA: number;
  };
  governingMethod: string;
  governingReqA: number;
  governingDesignA: number;
  selectedFrameA: number;
  redundancy: string;
  rippleLimitPct: string;
}

export interface DcShortCircuitResult {
  method: "analytical_ieee946" | "screening_10x_i1min";
  vOcBankV: number;
  rCellMohm: number;
  rBattOhm: number;
  rCableOhm: number;
  lBattUh: number;
  lCableUh: number;
  tBattMs: number;
  t1Ms: number;
  tPeakMs: number;
  iBattScA: number;
  iChargerScA: number;
  iBfTotalA: number;
  catalogScAmps?: number;
  status: ComplianceStatus;
  statusMessage: string;
}

export interface VentilationResult {
  nBanksInRoom: number;
  nTotalCells: number;
  iGasFloatMaAh: number;
  iGasBoostMaAh: number;
  qIecFloatM3h: number;
  qIecBoostM3h: number;
  iecLouverFreeAreaCm2: number;
  ieeeH2RateCfm: number;
  ieeeH2RateM3h: number;
  qIeeeCfm: number;
  qIeeeM3h: number;
  h2LimitPct: number;
  qGoverningM3h: number;
  governingStd: string;
  roomVolumeM3: number;
  requiredAch: number | null;
}

export interface ArcFlashResult {
  vOcBankV: number;
  iBfTotalA: number;
  iArcA: number;
  clearingTimeS: number;
  workingDistanceCm: number;
  ieOpenCalCm2: number;
  ieBoxCalCm2: number;
  afbOpenCm: number;
  afbBoxCm: number;
  ppeCategoryNote: string;
  status: ComplianceStatus;
}

export interface AuditFlag {
  id: string;
  severity: "INFO" | "WARN" | "FAIL";
  step: number;
  code: string;
  message: string;
}

export interface CalculationResult {
  ups: import("./ups").UpsResult | null;
  standard: StandardId;
  standardLabel: string;
  chemistryLabel: string;
  family: "nicd" | "lead_acid";
  curveMode: CurveMode;
  unitLabel: string;
  bayGroups: ComputedBayGroup[];
  sectionTotals: Record<LoadSection, Record<string, number>>;
  periods: ComputedPeriod[];
  totalDurationMin: number;
  totalRawAh: number;
  peakAmps: number;
  continuousAmps: number;
  ktTable: KtLookupRow[];
  sections: SectionResult[];
  controllingSection: number;
  maxSectionSubtotal: number;
  randomLoadCalc: {
    label: string;
    amps: number;
    durationRawMin: number;
    durationEffMin: number;
    ratingFactor: number;
    ttDivisor: number;
    contribution: number;
  } | null;
  uncorrectedSize: number;
  tempFactorIeee485: number;
  designMargin: number;
  agingFactor: number;
  correctedRequiredSize: number;
  qRequiredAh: number;
  selectedModelName: string;
  selectedAhPerString: number;
  selectedAhTotal: number;
  selectedPosPlates?: number;
  posPlatesRequired?: number;
  utilizationPct: number;
  sizingStatus: ComplianceStatus;
  sizingStatusMessage: string;
  oemEvaluations: OemModelEvaluation[];
  cellWindow: CellWindowResult;
  charger: ChargerResult;
  dcShortCircuit: DcShortCircuitResult | null;
  ventilation: VentilationResult | null;
  arcFlash: ArcFlashResult | null;
  auditFlags: AuditFlag[];
  overallStatus: ComplianceStatus;
  generatedAt: string;
}
