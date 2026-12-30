import type { ThermalState } from './session.ts';
import { HEAT, type OverallFigures, type Summary } from './summary.ts';

export type NumericMetric = Exclude<keyof OverallFigures, 'thermal' | 'seconds'>;
export type Budgets = Partial<Record<NumericMetric, number>> & { thermalWorst?: ThermalState };

export interface BudgetLine {
  metric: string;
  measured: number | string | null;
  limit: number | string;
  state: 'pass' | 'fail' | 'not-measured';
}

const ONLY_LONG_RUNS_MEASURE: readonly string[] = ['memoryGrowthMBPer10Min', 'batteryPercentPerHour'];

export function checkBudgets({ overall }: Summary, budgets: Budgets): BudgetLine[] {
  const { thermalWorst, ...limits } = budgets;
  const lines = (Object.entries(limits) as [NumericMetric, number][]).map(([metric, limit]): BudgetLine => {
    const measured = overall[metric];
    if (measured === null || measured === undefined) return { metric, measured: null, limit, state: 'not-measured' };

    return { metric, measured, limit, state: measured <= limit ? 'pass' : 'fail' };
  });
  if (!thermalWorst) return lines;

  const { worst } = overall.thermal;
  const state = worst === 'unknown' ? 'not-measured' : HEAT.indexOf(worst) <= HEAT.indexOf(thermalWorst) ? 'pass' : 'fail';

  return [...lines, { metric: 'thermalWorst', measured: worst, limit: thermalWorst, state }];
}

export function runPassed({ finished }: Summary, lines: BudgetLine[]): boolean {
  return finished && lines.every(({ metric, state }) =>
    state === 'pass' || (state === 'not-measured' && ONLY_LONG_RUNS_MEASURE.includes(metric))
  );
}
