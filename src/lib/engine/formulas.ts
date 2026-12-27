import { upsBasis, upsOutputs } from "./ups";
import type { BatteryProject } from "./types";

export interface FormulaVariable {
  /** LaTeX math expression rendered inline via KaTeX */
  symbol: string;
  /** Engineering definition of the variable */
  description: string;
  /** Physical unit (or "—" for dimensionless) */
  unit: string;
}

export interface FormulaGroup {
  number: string;
  title: string;
  /** Engineering explanation of what the subsection computes and why */
  explanation: string;
  /** Display-mode LaTeX equations */
  equations: string[];
  /** Complete nomenclature describing every symbol used in equations[] */
  variables: FormulaVariable[];
}

/**
 * Active LaTeX Formula Registry for Section V (Web Output & A4 PDF Dossier).
 * Every subsection pairs an engineering explanation, KaTeX display formulas,
 * and a complete variable-by-variable nomenclature table with units.
 */
export function buildActiveLatexFormulas(project: BatteryProject): FormulaGroup[] {
  const groups: FormulaGroup[] = [];
  const isNicd = project.criteria.standard === "ieee1115";
  const curveMode = project.batteryData.curveMode;
  const interpMode = project.criteria.interpolationMode;

  // 5.1 Equipment load current & period totals
  groups.push({
    number: "5.1",
    title: "Equipment Load Current & Period Totals",
    explanation:
      "Each connected DC load burden is converted from rated active power to steady DC current at its operating bus voltage (or taken directly when vendor data is stated in amperes). Bay-level equipment currents are multiplied uniformly by the number of identical bays and active operating quantities in each chronological period k. To satisfy IEEE 1115 and IEEE 485 momentary-load rules, any period shorter than 1 minute is conservatively clamped to 1.0 minute before computing the cumulative duration T_{P,S} spanning from period P through section S.",
    equations: [
      String.raw`I_i = \frac{P_i}{V_i} \quad (\text{or } I_i = I_{\mathrm{direct},i})`,
      String.raw`I_{A_k} = \sum_{b} N_{\mathrm{bay},b}^{*} \sum_{i \in b} q_{i,k} \cdot I_i \qquad (k = 1, 2, \dots, N)`,
      String.raw`M_i^{\mathrm{eff}} = \max\!\left(1,\, M_i\right), \qquad T_{P,S} = \sum_{j=P}^{S} M_j^{\mathrm{eff}} \qquad (1 \le P \le S \le N)`,
    ],
    variables: [
      { symbol: String.raw`I_i`, description: "Single-unit DC load current of equipment item i", unit: "A" },
      { symbol: String.raw`P_i`, description: "Rated DC active power burden of equipment item i from datasheet", unit: "W" },
      { symbol: String.raw`V_i`, description: "Nominal DC operating voltage applied to equipment item i", unit: "V DC" },
      { symbol: String.raw`I_{\mathrm{direct},i}`, description: "Direct current rating when vendor load data is specified in amperes", unit: "A" },
      { symbol: String.raw`I_{A_k}`, description: "Total substation DC bus current during chronological duty-cycle period k", unit: "A" },
      { symbol: String.raw`N_{\mathrm{bay},b}^{*}`, description: "Effective bay multiplier for bay group b (bay count when uniform across periods, or 1 for common/lump-sum groups)", unit: "bays" },
      { symbol: String.raw`q_{i,k}`, description: "Quantity of equipment item i simultaneously energized per bay during period k", unit: "nos." },
      { symbol: String.raw`N`, description: "Total number of sequential periods in the station DC duty cycle", unit: "—" },
      { symbol: String.raw`M_i`, description: "Raw engineering duration assigned to duty-cycle period i", unit: "min" },
      { symbol: String.raw`M_i^{\mathrm{eff}}`, description: "Effective IEEE period duration clamped to a minimum of 1.0 min for momentary switching loads", unit: "min" },
      { symbol: String.raw`T_{P,S}`, description: "Cumulative discharge duration from the start of period P to the end of section S", unit: "min" },
    ],
  });

  // 5.2 Capacity rating factor & interpolation
  const eq12: string[] = [];
  const vars12: FormulaVariable[] = [];
  let exp12 = "";

  if (curveMode === "cell_amps") {
    eq12.push(String.raw`K_t(t_j) = \frac{C_{\mathrm{rated}}}{I_{\mathrm{cell}}(t_j)}`);
    vars12.push(
      { symbol: String.raw`K_t(t_j)`, description: "Capacity rating factor at tabulated OEM discharge duration t_j (rated Ah per discharge ampere)", unit: "Ah/A" },
      { symbol: String.raw`C_{\mathrm{rated}}`, description: "Manufacturer nominal cell capacity at reference rate (C5 for Ni-Cd, C10/C8 for Lead-Acid)", unit: "Ah" },
      { symbol: String.raw`I_{\mathrm{cell}}(t_j)`, description: "Published OEM allowable constant discharge current for duration t_j down to the selected EODV", unit: "A" }
    );
  }

  if (interpMode === "linear_ieee1115") {
    if (curveMode === "rt_amps_per_plate") {
      eq12.push(
        String.raw`R_T(t) = R_{T,2} - \left(R_{T,2} - R_{T,1}\right) \cdot \frac{t_2 - t}{t_2 - t_1} \qquad (t_1 < t < t_2)`
      );
      exp12 =
        "The positive-plate capacity rating factor R_T expresses the allowable amperes supplied by one positive plate down to the design end-of-discharge cell voltage. When a cumulative section duration t falls between two published manufacturer timestamps t_1 and t_2, linear interpolation determines the intermediate rating factor.";
      vars12.push(
        { symbol: String.raw`R_T(t)`, description: "Interpolated positive-plate discharge rate at target duration t", unit: "A/plate" },
        { symbol: String.raw`R_{T,1},\, R_{T,2}`, description: "Published OEM positive-plate discharge rates at bracketing durations t_1 and t_2", unit: "A/plate" },
        { symbol: String.raw`t`, description: "Target cumulative discharge duration requiring lookup", unit: "min" },
        { symbol: String.raw`t_1,\, t_2`, description: "Lower and upper bracketing durations in the manufacturer discharge table (t_1 < t < t_2)", unit: "min" }
      );
    } else {
      eq12.push(
        String.raw`K_t(t) = K_{t2} - \left(K_{t2} - K_{t1}\right) \cdot \frac{t_2 - t}{t_2 - t_1} \qquad (t_1 < t < t_2)`
      );
      exp12 =
        "Manufacturer discharge tables specify allowable cell current I_cell at discrete durations down to the selected end-of-discharge voltage (EODV). Dividing rated cell capacity by I_cell produces the capacity rating factor K_t (Ah/A), which increases with discharge duration. For any intermediate duration t between tabulated points t_1 and t_2, IEEE Std 1115 Annex A linear interpolation is applied directly between K_t1 and K_t2.";
      vars12.push(
        { symbol: String.raw`K_t(t)`, description: "Interpolated capacity rating factor at target cumulative duration t", unit: "Ah/A" },
        { symbol: String.raw`K_{t1},\, K_{t2}`, description: "Capacity rating factors evaluated at bracketing datasheet durations t_1 and t_2", unit: "Ah/A" },
        { symbol: String.raw`t`, description: "Target cumulative discharge duration requiring lookup", unit: "min" },
        { symbol: String.raw`t_1,\, t_2`, description: "Lower and upper bracketing durations in the OEM discharge table (t_1 < t < t_2)", unit: "min" }
      );
    }
  } else {
    if (curveMode === "rt_amps_per_plate") {
      eq12.push(
        String.raw`R_T^{\mathrm{log}}(t) = \exp\!\left[\ln R_{T,1} + \frac{\ln t - \ln t_1}{\ln t_2 - \ln t_1}\left(\ln R_{T,2} - \ln R_{T,1}\right)\right]`
      );
      exp12 =
        "Because battery discharge rate versus time follows a power-law (Peukert) relationship, log-log interpolation is used across wide duration spans on convex R_T curves to prevent overestimating available plate current between published OEM timestamps.";
      vars12.push(
        { symbol: String.raw`R_T^{\mathrm{log}}(t)`, description: "Log-log interpolated positive-plate discharge rate at duration t", unit: "A/plate" },
        { symbol: String.raw`R_{T,1},\, R_{T,2}`, description: "Published OEM positive-plate discharge rates at bracketing durations t_1 and t_2", unit: "A/plate" },
        { symbol: String.raw`t`, description: "Target cumulative discharge duration requiring lookup", unit: "min" },
        { symbol: String.raw`t_1,\, t_2`, description: "Lower and upper bracketing timestamps in the OEM table", unit: "min" }
      );
    } else {
      eq12.push(
        String.raw`K_t^{\mathrm{log}}(t) = \exp\!\left[\ln K_{t1} + \frac{\ln t - \ln t_1}{\ln t_2 - \ln t_1}\left(\ln K_{t2} - \ln K_{t1}\right)\right]`
      );
      exp12 =
        "Because electrochemical discharge curves follow a Peukert power law, log-log interpolation computes the capacity rating factor K_t along a straight line in log(t)–log(K_t) coordinates between the nearest OEM datasheet points t_1 and t_2.";
      vars12.push(
        { symbol: String.raw`K_t^{\mathrm{log}}(t)`, description: "Log-log interpolated capacity rating factor at target duration t", unit: "Ah/A" },
        { symbol: String.raw`K_{t1},\, K_{t2}`, description: "Capacity rating factors at bracketing datasheet durations t_1 and t_2", unit: "Ah/A" },
        { symbol: String.raw`t`, description: "Target cumulative discharge duration requiring lookup", unit: "min" },
        { symbol: String.raw`t_1,\, t_2`, description: "Lower and upper bracketing timestamps in the OEM table", unit: "min" }
      );
    }
  }

  groups.push({
    number: "5.2",
    title: interpMode === "linear_ieee1115" ? "Capacity Rating Factor (IEEE 1115 Annex A)" : "Capacity Rating Factor (Log-Log)",
    explanation: exp12,
    equations: eq12,
    variables: vars12,
  });

  // 5.3 Multi-section sizing matrix
  if (isNicd) {
    const vars13: FormulaVariable[] = [
      { symbol: String.raw`F_S`, description: "Uncorrected cell capacity required to carry sections 1 through S chronologically", unit: "Ah" },
      { symbol: String.raw`A_P,\, A_{P-1}`, description: "Duty-cycle bus current in period P and immediately preceding period P−1 (with A_0 = 0)", unit: "A" },
      { symbol: String.raw`K_t(T_{P,S})`, description: "Capacity rating factor evaluated at cumulative duration T_{P,S} from period P to section S", unit: "Ah/A" },
      { symbol: String.raw`T_t(T_{\min},\, T_{P,S})`, description: "IEEE 1115 per-period temperature derating divisor at minimum electrolyte temperature T_min and duration T_{P,S} (≤ 1.00)", unit: "—" },
      { symbol: String.raw`T_{\min}`, description: "Minimum design battery-room / electrolyte operating temperature", unit: "°C" },
      { symbol: String.raw`F_{\mathrm{uncorr}}`, description: "Governing uncorrected battery size equal to the maximum section subtotal across S = 1…N", unit: "Ah" },
    ];
    if (project.randomLoad?.enabled) {
      vars13.push(
        { symbol: String.raw`A_{\mathrm{rand}}`, description: "Unscheduled random DC load current added outside the fixed chronological sequence", unit: "A" },
        { symbol: String.raw`M_{\mathrm{rand}}`, description: "Effective duration of the unscheduled random load (clamped ≥ 1 min)", unit: "min" }
      );
    }
    vars13.push(
      { symbol: String.raw`Q_{\mathrm{req}}`, description: "Final corrected required battery capacity after applying design margin and end-of-life aging", unit: "Ah" },
      { symbol: String.raw`K_d`, description: "Design margin multiplier accounting for unforeseen load growth (typically 1.10–1.15)", unit: "—" },
      { symbol: String.raw`K_a`, description: "End-of-life aging factor guaranteeing full duty-cycle performance at 80% rated capacity (1.25)", unit: "—" },
      { symbol: String.raw`C_{\mathrm{rated}}`, description: "Selected commercial cell nominal capacity per string", unit: "Ah" },
      { symbol: String.raw`N_{\mathrm{str}}`, description: "Number of parallel strings connected within each battery bank", unit: "strings" }
    );

    groups.push({
      number: "5.3",
      title: "Multi-Section Battery Sizing Matrix (IEEE Std 1115-2014)",
      explanation:
        "IEEE Std 1115-2014 applies superposition of incremental current steps (A_P − A_{P−1}) across every candidate end-of-discharge section S = 1…N in strictly chronological order. Unlike lead-acid sizing, nickel-cadmium temperature derating T_t is duration-dependent and applied per period inside the summation as a divisor (≤ 1.00). The largest section subtotal establishes the uncorrected capacity F_uncorr, which is then multiplied by the design margin K_d and aging factor K_a to establish the minimum required capacity Q_req.",
      equations: [
        String.raw`F_S = \sum_{P=1}^{S} \frac{\left(A_P - A_{P-1}\right) \cdot K_t\!\left(T_{P,S}\right)}{T_t\!\left(T_{\min},\, T_{P,S}\right)}, \qquad A_0 = 0`,
        project.randomLoad?.enabled
          ? String.raw`F_{\mathrm{uncorr}} = \max_{S=1 \dots N}(F_S) + \frac{A_{\mathrm{rand}} \cdot K_t(M_{\mathrm{rand}})}{T_t(T_{\min},\, M_{\mathrm{rand}})}`
          : String.raw`F_{\mathrm{uncorr}} = \max_{S=1 \dots N}\!\left(F_S\right)`,
        String.raw`Q_{\mathrm{req}} = F_{\mathrm{uncorr}} \cdot K_d \cdot K_a, \qquad C_{\mathrm{rated}} \cdot N_{\mathrm{str}} \ge Q_{\mathrm{req}}`,
      ],
      variables: vars13,
    });
  } else {
    const isRt = curveMode === "rt_amps_per_plate";
    const vars13: FormulaVariable[] = [
      { symbol: String.raw`F_S`, description: isRt ? "Uncorrected positive plates required for chronological section S" : "Uncorrected cell capacity required for chronological section S", unit: isRt ? "pos. plates" : "Ah" },
      { symbol: String.raw`A_P,\, A_{P-1}`, description: "Duty-cycle bus current in period P and immediately preceding period P−1 (with A_0 = 0)", unit: "A" },
      {
        symbol: isRt ? String.raw`R_T(T_{P,S})` : String.raw`K_T(T_{P,S})`,
        description: isRt
          ? "OEM positive-plate discharge rate evaluated at cumulative duration T_{P,S}"
          : "OEM capacity rating factor evaluated at cumulative duration T_{P,S}",
        unit: isRt ? "A/plate" : "Ah/A",
      },
      { symbol: String.raw`F_{\mathrm{uncorr}}`, description: "Governing uncorrected battery size (maximum over all S = 1…N plus any random load)", unit: isRt ? "pos. plates" : "Ah" },
    ];
    if (project.randomLoad?.enabled) {
      vars13.push({ symbol: String.raw`F_{\mathrm{rand}}`, description: "Incremental battery size addition for unscheduled random load per IEEE 485 Cl. 6.2.2", unit: isRt ? "pos. plates" : "Ah" });
    }
    vars13.push(
      {
        symbol: isRt ? String.raw`N_{\mathrm{pos,req}}` : String.raw`Q_{\mathrm{req}}`,
        description: isRt ? "Final corrected number of positive plates required per cell" : "Final corrected required battery capacity",
        unit: isRt ? "pos. plates" : "Ah",
      },
      { symbol: String.raw`T_f`, description: "IEEE 485 Table 1 temperature correction factor clamped to ≥ 1.00 (no elevated-temperature capacity credit)", unit: "—" },
      { symbol: String.raw`T_f^{\mathrm{Table\,1}}(T_{\min})`, description: "Interpolated IEEE 485-2020 Table 1 factor at minimum electrolyte temperature T_min (25 °C reference)", unit: "—" },
      { symbol: String.raw`K_d`, description: "Design margin multiplier for future load growth (typically 1.10–1.15)", unit: "—" },
      { symbol: String.raw`K_a`, description: "Aging factor compensating for end-of-life capacity degradation to 80% (1.25)", unit: "—" }
    );

    groups.push({
      number: "5.3",
      title: "Multi-Section Battery Sizing Matrix (IEEE Std 485-2020)",
      explanation:
        "IEEE Std 485-2020 evaluates every chronological section S = 1…N by summing each incremental step change (A_P − A_{P−1}) weighted by the rating factor at cumulative duration T_{P,S}. The maximum section subtotal plus any unscheduled random load establishes the uncorrected size F_uncorr. A single overall temperature correction factor T_f from Table 1 (strictly clamped to ≥ 1.00 per Clause 6.3.1 so high ambient temperature never undersizes the bank), design margin K_d, and aging factor K_a then yield the required battery size.",
      equations: [
        isRt
          ? String.raw`F_S = \sum_{P=1}^{S} \frac{A_P - A_{P-1}}{R_T\!\left(T_{P,S}\right)}, \qquad A_0 = 0`
          : String.raw`F_S = \sum_{P=1}^{S} \left(A_P - A_{P-1}\right) \cdot K_T\!\left(T_{P,S}\right), \qquad A_0 = 0`,
        project.randomLoad?.enabled
          ? String.raw`F_{\mathrm{uncorr}} = \max_{S=1 \dots N}(F_S) + F_{\mathrm{rand}}`
          : String.raw`F_{\mathrm{uncorr}} = \max_{S=1 \dots N}\!\left(F_S\right)`,
        isRt
          ? String.raw`N_{\mathrm{pos,req}} = F_{\mathrm{uncorr}} \cdot T_f \cdot K_d \cdot K_a, \qquad T_f = \max\!\left(1.00,\, T_f^{\mathrm{Table\,1}}(T_{\min})\right)`
          : String.raw`Q_{\mathrm{req}} = F_{\mathrm{uncorr}} \cdot T_f \cdot K_d \cdot K_a, \qquad T_f = \max\!\left(1.00,\, T_f^{\mathrm{Table\,1}}(T_{\min})\right)`,
      ],
      variables: vars13,
    });
  }

  // 5.4 Cell count, voltage window & spares
  const isPctDrop = project.chargerAndCable.cableDropMode === "percent";
  groups.push({
    number: "5.4",
    title: "Cell Count, Voltage Window & Spare Allocation (IEEE Std 946)",
    explanation:
      "The minimum number of electrically connected series cells N_series is rounded up so the DC load bus remains at or above V_{min,bus} at end-of-discharge after subtracting the discharge feeder cable drop. Loose warehouse spare cells N_spare are added solely to the procurement order count and never included in float, boost, or short-circuit voltage math. Whenever full-bank float or boost voltage exceeds V_{max,bus}, the engine sizes silicon voltage-dropper diode stages (at a conservative 0.70 V forward drop per stage) to protect connected P&C relays.",
    equations: [
      String.raw`V_{\min,\mathrm{bus}} = V_n \cdot \left(1 - \delta_{\min}\right), \qquad V_{\max,\mathrm{bus}} = V_n \cdot \left(1 + \delta_{\max}\right)`,
      isPctDrop
        ? String.raw`N_{\mathrm{series}} = \left\lceil \frac{V_{\min,\mathrm{bus}} / \left(1 - d_{\mathrm{cable}}\right)}{V_{\mathrm{EOD}}} \right\rceil, \qquad N_{\mathrm{order,bank}} = N_{\mathrm{series}} + N_{\mathrm{spare}}`
        : String.raw`N_{\mathrm{series}} = \left\lceil \frac{V_{\min,\mathrm{bus}} + \Delta V_{\mathrm{cable}}}{V_{\mathrm{EOD}}} \right\rceil, \qquad N_{\mathrm{order,bank}} = N_{\mathrm{series}} + N_{\mathrm{spare}}`,
      isPctDrop
        ? String.raw`V_{\mathrm{load,EOD}} = N_{\mathrm{series}} V_{\mathrm{EOD}} \left(1 - d_{\mathrm{cable}}\right) \ge V_{\min,\mathrm{bus}}`
        : String.raw`V_{\mathrm{load,EOD}} = N_{\mathrm{series}} V_{\mathrm{EOD}} - \Delta V_{\mathrm{cable}} \ge V_{\min,\mathrm{bus}}`,
      String.raw`V_{\mathrm{float,bank}} = N_{\mathrm{series}} V_{\mathrm{float}}, \qquad V_{\mathrm{boost,bank}} = N_{\mathrm{series}} V_{\mathrm{boost}}`,
      String.raw`N_{\mathrm{diode}} = \left\lceil \frac{\max(0,\, V_{\mathrm{boost,bank}} - V_{\max,\mathrm{bus}},\, V_{\mathrm{float,bank}} - V_{\max,\mathrm{bus}})}{0.70} \right\rceil`,
    ],
    variables: [
      { symbol: String.raw`V_n`, description: "Nominal DC system voltage of the substation auxiliary bus", unit: "V DC" },
      { symbol: String.raw`\delta_{\min},\, \delta_{\max}`, description: "Permissible lower and upper per-unit DC bus voltage tolerance fractions", unit: "p.u." },
      { symbol: String.raw`V_{\min,\mathrm{bus}},\, V_{\max,\mathrm{bus}}`, description: "Minimum and maximum allowable operating voltages at the DC load terminals", unit: "V DC" },
      { symbol: String.raw`N_{\mathrm{series}}`, description: "Number of series-connected cells electrically active in one battery string", unit: "cells" },
      isPctDrop
        ? { symbol: String.raw`d_{\mathrm{cable}}`, description: "Fractional DC feeder cable voltage drop allowance during discharge", unit: "p.u." }
        : { symbol: String.raw`\Delta V_{\mathrm{cable}}`, description: "Calculated 2-way DC feeder cable voltage drop at peak discharge current", unit: "V DC" },
      { symbol: String.raw`V_{\mathrm{EOD}}`, description: "Selected minimum end-of-discharge voltage per cell", unit: "V/cell" },
      { symbol: String.raw`N_{\mathrm{spare}}`, description: "Loose warehouse spare cells supplied per bank (excluded from electrical voltage math)", unit: "cells" },
      { symbol: String.raw`N_{\mathrm{order,bank}}`, description: "Total procurement cell quantity per bank including spares", unit: "cells" },
      { symbol: String.raw`V_{\mathrm{load,EOD}}`, description: "Verified voltage delivered to the DC load bus at end-of-discharge", unit: "V DC" },
      { symbol: String.raw`V_{\mathrm{float}},\, V_{\mathrm{boost}}`, description: "OEM recommended float and boost/equalize charging voltages per cell", unit: "V/cell" },
      { symbol: String.raw`V_{\mathrm{float,bank}},\, V_{\mathrm{boost,bank}}`, description: "Full-bank terminal voltages during float and boost/equalize charging", unit: "V DC" },
      { symbol: String.raw`N_{\mathrm{diode}}`, description: "Estimated series silicon dropper diode stages (0.70 V conservative forward drop each)", unit: "stages" },
    ],
  });

  // 5.5 Battery charger sizing
  const chgEq: string[] = [];
  const vars15: FormulaVariable[] = [];
  if (project.chargerAndCable.chargerMode === "oem_02c5" || project.chargerAndCable.chargerMode === "compare_both") {
    chgEq.push(
      isNicd
        ? String.raw`I_{\mathrm{batt}}^{\mathrm{OEM}} = 0.20 \cdot C_5 \cdot N_{\mathrm{str}}`
        : String.raw`I_{\mathrm{batt}}^{\mathrm{OEM}} = 0.20 \cdot C_{10} \cdot N_{\mathrm{str}}`
    );
    vars15.push(
      { symbol: String.raw`I_{\mathrm{batt}}^{\mathrm{OEM}}`, description: "OEM constant-current recharge allowance (0.20 C rate)", unit: "A" },
      { symbol: isNicd ? String.raw`C_5` : String.raw`C_{10}`, description: isNicd ? "Selected cell rated 5-hour capacity per string" : "Selected cell rated 10-hour capacity per string", unit: "Ah" },
      { symbol: String.raw`N_{\mathrm{str}}`, description: "Number of parallel battery strings served by the charger", unit: "strings" }
    );
  }
  if (project.chargerAndCable.chargerMode === "ieee946" || project.chargerAndCable.chargerMode === "compare_both") {
    chgEq.push(String.raw`I_{\mathrm{batt}}^{\mathrm{IEEE\,946}} = \frac{K_{\mathrm{eff}} \cdot C_{\mathrm{chg}}}{t_{\mathrm{recharge}}}`);
    vars15.push(
      { symbol: String.raw`I_{\mathrm{batt}}^{\mathrm{IEEE\,946}}`, description: "Battery recharge current determined by IEEE Std 946 recharge-time equation", unit: "A" },
      { symbol: String.raw`K_{\mathrm{eff}}`, description: "Recharge return-efficiency factor accounting for electrochemical losses (1.20 Ni-Cd, 1.10 Lead-Acid)", unit: "—" },
      { symbol: String.raw`C_{\mathrm{chg}}`, description: "Ampere-hours to be restored to the bank (either full rated capacity or discharged duty-cycle Ah)", unit: "Ah" },
      { symbol: String.raw`t_{\mathrm{recharge}}`, description: "Target recharge restoration time following a full autonomy discharge", unit: "h" }
    );
  }
  chgEq.push(
    String.raw`I_{\mathrm{chg,req}} = I_{\mathrm{cont}} + I_{\mathrm{batt}}, \qquad I_{\mathrm{chg,des}} = I_{\mathrm{chg,req}} \cdot \left(1 + m_{\mathrm{chg}}\right)`
  );
  vars15.push(
    { symbol: String.raw`I_{\mathrm{cont}}`, description: "Continuous steady-state substation DC load current during normal operation", unit: "A" },
    { symbol: String.raw`I_{\mathrm{batt}}`, description: "Governing battery recharge current selected from active charger sizing rule", unit: "A" },
    { symbol: String.raw`I_{\mathrm{chg,req}}`, description: "Unfactored minimum rectifier DC output current", unit: "A" },
    { symbol: String.raw`m_{\mathrm{chg}}`, description: "Charger design safety margin fraction (typically 0.10–0.15)", unit: "p.u." },
    { symbol: String.raw`I_{\mathrm{chg,des}}`, description: "Factored design charger current used to select the next standard commercial frame", unit: "A" }
  );

  groups.push({
    number: "5.5",
    title: "Battery Charger Sizing",
    explanation:
      "Each battery charger must continuously supply the steady station DC load while simultaneously recharging a fully discharged bank within the contractual restoration window. The engine evaluates the OEM 0.20 C recharge rule and/or the IEEE Std 946 recharge-efficiency equation, takes the governing recharge current, adds the continuous load I_cont, and applies the charger design margin m_chg before rounding up to the nearest standard commercial rectifier frame.",
    equations: chgEq,
    variables: vars15,
  });

  // 5.6 IEEE 946 DC short-circuit (conditional)
  if (project.optionalModules.dcShortCircuit.enabled) {
    groups.push({
      number: "5.6",
      title: "DC Short-Circuit Current (IEEE Std 946)",
      explanation:
        "Prospective bolted DC short-circuit current at the main DC switchboard is required to verify main MCCB/fuse DC interrupting ratings. When cell internal resistance R_cell is available from the OEM datasheet, total battery resistance R_b and two-way feeder resistance R_2 establish the analytical battery fault current I_b and L/R rise time constant T_1 (peak reached at approximately 5 T_1). Where R_cell is unavailable, IEEE 946 permits a 10 × I_{1min} terminal screening estimate. Adding the charger's current-limited fault contribution I_c gives total prospective bolted fault current I_{bf,total}.",
      equations: [
        String.raw`R_b = \frac{N_{\mathrm{series}} \cdot R_{\mathrm{cell}}}{N_{\mathrm{str}}}, \qquad R_2 = \rho \cdot \frac{2 L_{\mathrm{1-way}}}{n_{\mathrm{runs}} \cdot A_c}`,
        String.raw`L_b = T_{\mathrm{batt}} \cdot R_b, \qquad T_1 = \frac{L_b + L_{\mathrm{cable}}}{R_b + R_2}, \qquad t_{\mathrm{peak}} = 5 T_1`,
        String.raw`I_b = \frac{N_{\mathrm{series}} \cdot V_{\mathrm{oc}}}{R_b + R_2} \;\; \left(\text{or } 10 \cdot I_{1\min} \cdot N_{\mathrm{str}}\right), \qquad I_c = k_{\mathrm{lim}} \cdot I_{\mathrm{chg,sel}}, \qquad I_{\mathrm{bf,total}} = I_b + I_c`,
      ],
      variables: [
        { symbol: String.raw`R_b`, description: "Total equivalent internal resistance of the battery bank", unit: "Ω" },
        { symbol: String.raw`N_{\mathrm{series}},\, N_{\mathrm{str}}`, description: "Installed series cell count and number of parallel strings per bank", unit: "cells / str" },
        { symbol: String.raw`R_{\mathrm{cell}}`, description: "Internal resistance per individual cell (converted from OEM mΩ to Ω)", unit: "Ω/cell" },
        { symbol: String.raw`R_2`, description: "Two-way (positive + negative) DC feeder loop resistance from battery terminals to main board", unit: "Ω" },
        { symbol: String.raw`\rho`, description: "Conductor electrical resistivity at operating temperature (copper basis)", unit: "Ω·m" },
        { symbol: String.raw`L_{\mathrm{1-way}}`, description: "One-way cable route length between battery rack and DC switchboard", unit: "m" },
        { symbol: String.raw`n_{\mathrm{runs}},\, A_c`, description: "Parallel cable runs per polarity and cross-sectional conductor area", unit: "runs / m²" },
        { symbol: String.raw`L_b,\, L_{\mathrm{cable}}`, description: "Apparent battery inductance and feeder loop inductance", unit: "H" },
        { symbol: String.raw`T_{\mathrm{batt}}`, description: "Intrinsic battery cell electrical time constant (typically 3–5 ms)", unit: "s" },
        { symbol: String.raw`T_1,\, t_{\mathrm{peak}}`, description: "Combined circuit L/R time constant and time to reach peak DC fault current", unit: "s" },
        { symbol: String.raw`V_{\mathrm{oc}}`, description: "Fully charged cell open-circuit voltage prior to fault initiation", unit: "V/cell" },
        { symbol: String.raw`I_{1\min}`, description: "OEM 1-minute cell discharge current used when applying IEEE 946 screening (10 × I_{1min})", unit: "A" },
        { symbol: String.raw`I_b`, description: "Prospective battery bank short-circuit current contribution", unit: "A" },
        { symbol: String.raw`I_c,\, k_{\mathrm{lim}},\, I_{\mathrm{chg,sel}}`, description: "Charger fault contribution equal to current-limit multiplier k_lim times selected charger frame", unit: "A / p.u." },
        { symbol: String.raw`I_{\mathrm{bf,total}}`, description: "Total prospective bolted DC short-circuit current (battery + active charger)", unit: "A" },
      ],
    });
  }

  // 5.7 H2 Ventilation (conditional)
  if (project.optionalModules.h2Ventilation.enabled) {
    groups.push({
      number: `5.${groups.length + 1}`,
      title: "Battery Room Hydrogen Ventilation (IEC 62485-2 & IEEE Std 1635)",
      explanation:
        "During float and especially boost/equalize charging, water electrolysis releases hydrogen gas whose lower explosive limit (LEL) in air is 4.0% by volume. IEC 62485-2 enforces a 5× safety factor (0.8% H₂ ceiling) to establish minimum exhaust airflow Q_IEC and natural-ventilation louver free area A_min, while IEEE Std 1635 / ASHRAE 21 calculates volumetric hydrogen generation H_{2,CFM} against the project H₂ concentration limit. The larger of the two standards governs room HVAC exhaust and air-changes-per-hour (ACH).",
      equations: [
        String.raw`Q_{\mathrm{IEC}} = 0.05 \cdot n_{\mathrm{total}} \cdot I_{\mathrm{gas}} \cdot C_{\mathrm{rt}} \cdot 10^{-3}, \qquad A_{\min} = 28 \cdot Q_{\mathrm{IEC,boost}}`,
        String.raw`H_{2,\mathrm{CFM}} = 0.000269 \cdot n_{\mathrm{total}} \cdot I_{\mathrm{gassing}}, \qquad Q_{\mathrm{IEEE}} = \frac{H_{2,\mathrm{CFM}}}{C_{H_2,\max}} \cdot 1.69901`,
        String.raw`Q_{\mathrm{gov}} = \max\!\left(Q_{\mathrm{IEC,boost}},\, Q_{\mathrm{IEEE}}\right), \qquad \mathrm{ACH} = \frac{Q_{\mathrm{gov}}}{V_{\mathrm{room}}}`,
      ],
      variables: [
        { symbol: String.raw`Q_{\mathrm{IEC}}`, description: "Required ventilation exhaust airflow per IEC 62485-2 (maintaining H₂ ≤ 0.8% vol.)", unit: "m³/h" },
        { symbol: String.raw`n_{\mathrm{total}}`, description: "Total electrically connected cells housed inside the same battery room", unit: "cells" },
        { symbol: String.raw`I_{\mathrm{gas}}`, description: "IEC 62485-2 specific gassing current per rated Ah during float or boost charging", unit: "mA/Ah" },
        { symbol: String.raw`C_{\mathrm{rt}}`, description: "Rated cell capacity per string at standard reference basis", unit: "Ah" },
        { symbol: String.raw`A_{\min}`, description: "Minimum unobstructed free opening area required for each natural-ventilation inlet and exhaust louver", unit: "cm²" },
        { symbol: String.raw`Q_{\mathrm{IEC,boost}}`, description: "IEC 62485-2 exhaust airflow evaluated at worst-case boost/equalize gassing", unit: "m³/h" },
        { symbol: String.raw`H_{2,\mathrm{CFM}}`, description: "Volumetric hydrogen evolution rate at 25 °C per IEEE Std 1635", unit: "CFM" },
        { symbol: String.raw`I_{\mathrm{gassing}}`, description: "Total boost gassing current per cell (I_gas × C_rt × 10⁻³)", unit: "A" },
        { symbol: String.raw`Q_{\mathrm{IEEE}}`, description: "Required exhaust airflow per IEEE Std 1635 (1.69901 converts CFM to m³/h)", unit: "m³/h" },
        { symbol: String.raw`C_{H_2,\max}`, description: "Maximum permissible hydrogen concentration fraction in the room (e.g., 0.01 for 1.0% H₂)", unit: "p.u." },
        { symbol: String.raw`Q_{\mathrm{gov}}`, description: "Governing battery-room exhaust ventilation rate adopted for HVAC sizing", unit: "m³/h" },
        { symbol: String.raw`\mathrm{ACH},\, V_{\mathrm{room}}`, description: "Required air changes per hour and net free air volume of the battery room", unit: "h⁻¹ / m³" },
      ],
    });
  }

  // 5.8 DC Arc Flash (conditional)
  if (project.optionalModules.dcArcFlash.enabled) {
    groups.push({
      number: `5.${groups.length + 1}`,
      title: "DC Arc-Flash Screening (NFPA 70E Annex D.5)",
      explanation:
        "For DC systems up to 1000 V DC, NFPA 70E Annex D.5 applies the Doan maximum-power-transfer arc model, where peak arc power occurs when arcing current equals half the prospective bolted fault current. Open-air incident energy IE_open is multiplied by a conservative factor of 3 for enclosed switchboard/box geometries (IE_box) to screen personnel PPE requirements and establish the 1.2 cal/cm² second-degree-burn arc-flash boundary (AFB). Clearing time t_clear must be confirmed against actual DC protective device time-current curves.",
      equations: [
        String.raw`I_{\mathrm{arc}} = 0.5 \cdot I_{\mathrm{bf,total}}, \qquad \mathrm{IE}_{\mathrm{open}} = \frac{0.01 \cdot V_{\mathrm{oc,bank}} \cdot I_{\mathrm{arc}} \cdot t_{\mathrm{clear}}}{D_{\mathrm{cm}}^2}`,
        String.raw`\mathrm{IE}_{\mathrm{box}} = 3 \cdot \mathrm{IE}_{\mathrm{open}}, \qquad D_{\mathrm{AFB,open}} = \sqrt{\frac{0.01 \cdot V_{\mathrm{oc,bank}} \cdot I_{\mathrm{arc}} \cdot t_{\mathrm{clear}}}{1.2}}, \qquad D_{\mathrm{AFB,box}} = \sqrt{\frac{0.03 \cdot V_{\mathrm{oc,bank}} \cdot I_{\mathrm{arc}} \cdot t_{\mathrm{clear}}}{1.2}}`,
      ],
      variables: [
        { symbol: String.raw`I_{\mathrm{arc}}`, description: "Maximum-power-transfer DC arcing current (50% of bolted fault current)", unit: "A" },
        { symbol: String.raw`I_{\mathrm{bf,total}}`, description: "Total prospective bolted DC fault current at the work location", unit: "A" },
        { symbol: String.raw`V_{\mathrm{oc,bank}}`, description: "Fully charged open-circuit voltage of the installed series battery bank", unit: "V DC" },
        { symbol: String.raw`t_{\mathrm{clear}}`, description: "Protective device fault clearing duration (capped at 2.0 s if uncoordinated)", unit: "s" },
        { symbol: String.raw`D_{\mathrm{cm}}`, description: "Working distance from arc source to operator face/chest (typically 45.5 cm / 18 in)", unit: "cm" },
        { symbol: String.raw`\mathrm{IE}_{\mathrm{open}},\, \mathrm{IE}_{\mathrm{box}}`, description: "Estimated open-air and enclosed-box (3× multiplier) DC arc-flash incident energy", unit: "cal/cm²" },
        { symbol: String.raw`D_{\mathrm{AFB,open}},\, D_{\mathrm{AFB,box}}`, description: "Arc-flash boundary distance at the 1.2 cal/cm² onset-of-second-degree-burn threshold", unit: "cm" },
      ],
    });
  }

  if (project.optionalModules.ups?.enabled) {
    groups.push({
      number: `5.${groups.length + 1}`,
      title: "IEEE 1184 UPS and Inverter Sizing",
      explanation: upsBasis,
      equations: upsOutputs.map(([, , , tex]) => tex),
      variables: [
        { symbol: String.raw`P`, description: "Design real AC load including future growth allowance", unit: "kW" },
        { symbol: String.raw`P_L`, description: "Connected real AC load at the inverter output", unit: "kW" },
        { symbol: String.raw`g`, description: "Allowance for future AC load growth", unit: "%" },
        { symbol: String.raw`S`, description: "Minimum apparent power rating of the UPS inverter", unit: "kVA" },
        { symbol: String.raw`\mathrm{PF}`, description: "True power factor of the design AC load", unit: "p.u." },
        { symbol: String.raw`P_{dc}`, description: "Constant DC input power drawn by the inverter during battery operation", unit: "kW" },
        { symbol: String.raw`\eta`, description: "Inverter conversion efficiency at design load", unit: "p.u." },
        { symbol: String.raw`I_{end}`, description: "Maximum DC input current at end-of-discharge inverter voltage", unit: "A" },
        { symbol: String.raw`V_{\min}`, description: "Minimum voltage at the inverter DC input terminals", unit: "V DC" },
        { symbol: String.raw`E_{dc}`, description: "Total DC energy drawn across the UPS backup duty duration", unit: "kWh" },
        { symbol: String.raw`t`, description: "Required operating time on battery backup", unit: "min" },
      ],
    });
  }
  return groups;
}
