import { z } from "zod";

// Steady-state, constant-power duty at the inverter terminals.
export const UpsSchema = z.object({
  enabled: z.boolean(),
  loadKw: z.number().finite().positive().max(1e6),
  powerFactor: z.number().finite().min(0.001).max(1),
  efficiency: z.number().finite().min(0.001).max(1),
  minDcV: z.number().finite().min(0.01).max(1e5),
  runtimeMin: z.number().finite().positive().max(525600),
  growthPct: z.number().finite().min(0).max(1000),
});
export type UpsConfig = z.infer<typeof UpsSchema>;
export const upsDefaults: UpsConfig = {
  enabled: false, loadKw: 10, powerFactor: 0.9, efficiency: 0.94,
  minDcV: 100, runtimeMin: 30, growthPct: 10,
};
export const upsInputs = [
  ["loadKw", "AC load (kW)"], ["powerFactor", "Load power factor"],
  ["efficiency", "Inverter efficiency (fraction)"], ["minDcV", "Minimum inverter input (V DC)"],
  ["runtimeMin", "Backup duration (min)"], ["growthPct", "Load growth (%)"],
] as const;

export function calculateUps(config?: UpsConfig) {
  if (!config?.enabled) return null;
  const input = UpsSchema.parse(config);
  const designKw = input.loadKw * (1 + input.growthPct / 100);
  const inverterKva = designKw / input.powerFactor;
  const dcKw = designKw / input.efficiency;
  const eodAmps = 1000 * dcKw / input.minDcV;
  const dcKwh = dcKw * input.runtimeMin / 60;
  return { designKw, inverterKva, dcKw, eodAmps, dcKwh };
}
export type UpsResult = NonNullable<ReturnType<typeof calculateUps>>;
export const upsOutputs = [
  ["designKw", "Design AC power", "kW", "P=P_L(1+g/100)"],
  ["inverterKva", "Minimum inverter rating", "kVA", "S=P/\\mathrm{PF}"],
  ["dcKw", "DC input power", "kW", "P_{dc}=P/\\eta"],
  ["eodAmps", "End-of-discharge input current", "A", "I_{end}=1000P_{dc}/V_{min}"],
  ["dcKwh", "DC energy for backup duty", "kWh", "E_{dc}=P_{dc}t/60"],
] as const;
export const upsBasis = "Dedicated UPS duty. Use the calculated DC power and runtime with the battery manufacturer's constant-power ratings. For a shared station bank, include the inverter duty once in the DC load list.";
