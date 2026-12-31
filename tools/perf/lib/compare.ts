import type { NumericMetric } from './budgets.ts';
import type { Summary } from './summary.ts';

export interface ComparisonLine {
  metric: NumericMetric;
  before: number | null;
  after: number | null;
  verdict: 'better' | 'same' | 'worse' | 'not-measured';
}

const NOISE_SHARE = 0.1;

const SMALLEST_REAL_CHANGE: Record<NumericMetric, number> = {
  launchMs: 150,
  frameP50Ms: 2,
  frameP95Ms: 2,
  frameP99Ms: 5,
  frameWorstMs: 50,
  hitchMsPerSecond: 1,
  jsBlockedMsPerSecond: 5,
  jsWorstBlockMs: 50,
  cpuMeanPercent: 5,
  cpuP95Percent: 10,
  memoryPeakMB: 15,
  memoryGrowthMBPer10Min: 5,
  batteryPercentPerHour: 2,
};

function middle(values: (number | null)[]): number | null {
  const sorted = values.filter((value) => value !== null).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const half = Math.floor(sorted.length / 2);

  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

function conditions({ start }: Summary): string {
  return [start.device?.model, start.device?.osVersion, start.scenario, `${start.minutes} min`, start.release ? 'release' : 'debug',
    start.device?.simulator ? 'simulator' : 'real device'].join(', ');
}

export function compareRuns(before: Summary[], after: Summary[]): ComparisonLine[] {
  const unfinished = [...before, ...after].filter((run) => !run.finished).map((run) => run.start.sessionId);
  if (unfinished.length) throw new Error(`These runs did not finish, so their figures cover less: ${unfinished.join(', ')}`);

  const kinds = [...new Set([...before, ...after].map(conditions))];
  if (kinds.length !== 1) throw new Error(`These runs are not alike, so comparing them would mislead: ${kinds.join(' / ')}`);

  const launchKinds = new Set([...before, ...after].map((run) => run.start.launchKind ?? null));

  return (Object.keys(SMALLEST_REAL_CHANGE) as NumericMetric[]).map((metric) => {
    if (metric === 'launchMs' && launchKinds.size !== 1) return { metric, before: null, after: null, verdict: 'not-measured' };

    const was = middle(before.map((run) => run.overall[metric]));
    const is = middle(after.map((run) => run.overall[metric]));
    if (was === null || is === null) return { metric, before: was, after: is, verdict: 'not-measured' };

    const change = is - was;
    const noise = Math.max(SMALLEST_REAL_CHANGE[metric], Math.abs(was) * NOISE_SHARE);

    return { metric, before: was, after: is, verdict: Math.abs(change) <= noise ? 'same' : change > 0 ? 'worse' : 'better' };
  });
}
