import type { SampleRecord, Session, StartRecord, ThermalState } from './session.ts';

export const HEAT: readonly ThermalState[] = ['unknown', 'nominal', 'fair', 'serious', 'critical'];

const MINUTE_MS = 60_000;
const WARM_UP_SHARE = 0.25;
const SHORTEST_FOR_GROWTH_MS = 10 * MINUTE_MS;
const SHORTEST_FOR_BATTERY_MS = 20 * MINUTE_MS;

export interface Figures {
  seconds: number;
  frameP50Ms: number | null;
  frameP95Ms: number | null;
  frameP99Ms: number | null;
  frameWorstMs: number | null;
  hitchMsPerSecond: number | null;
  jsBlockedMsPerSecond: number;
  jsWorstBlockMs: number;
  cpuMeanPercent: number | null;
  cpuP95Percent: number | null;
  memoryPeakMB: number | null;
}

export interface OverallFigures extends Figures {
  launchMs: number | null;
  memoryGrowthMBPer10Min: number | null;
  batteryPercentPerHour: number | null;
  thermal: { worst: ThermalState; reachedAtMs: number };
}

export interface Summary {
  start: StartRecord;
  overall: OverallFigures;
  screens: Record<string, Figures>;
  problems: string[];
  finished: boolean;
}

const round = (value: number): number => Math.round(value * 10) / 10 + 0;
const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);
const known = (values: (number | null)[]): number[] => values.filter((value) => value !== null);
const highest = (values: number[]): number | null => (values.length ? round(values.reduce((top, value) => Math.max(top, value))) : null);

function percentile(counts: Map<number, number>, share: number): number | null {
  const total = sum([...counts.values()]);
  if (total === 0) return null;

  let seen = 0;
  for (const value of [...counts.keys()].sort((a, b) => a - b)) {
    seen += counts.get(value) ?? 0;
    if (seen >= Math.ceil(total * share)) return round(value);
  }

  return null;
}

function tally(values: number[]): Map<number, number> {
  const counts = new Map<number, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));

  return counts;
}

function figures(samples: SampleRecord[]): Figures {
  const seconds = sum(samples.map((sample) => sample.spanMs)) / 1000;
  const measured = samples.flatMap((sample) => (sample.frames?.count ? [{ ...sample.frames, spanMs: sample.spanMs }] : []));
  const measuredSeconds = sum(measured.map((frames) => frames.spanMs)) / 1000;
  const cpu = known(samples.map((sample) => sample.cpuPercent));

  const histogram = new Map<number, number>();
  measured.forEach((frames) =>
    Object.entries(frames.histogram).forEach(([ms, count]) => histogram.set(Number(ms), (histogram.get(Number(ms)) ?? 0) + count))
  );

  return {
    seconds: round(seconds),
    frameP50Ms: percentile(histogram, 0.5),
    frameP95Ms: percentile(histogram, 0.95),
    frameP99Ms: percentile(histogram, 0.99),
    frameWorstMs: highest(measured.map((frames) => frames.worstMs)),
    hitchMsPerSecond: measuredSeconds > 0 ? round(sum(measured.map((frames) => frames.hitchMs)) / measuredSeconds) : null,
    jsBlockedMsPerSecond: seconds > 0 ? round(sum(samples.map((sample) => sample.js.blockedMs)) / seconds) : 0,
    jsWorstBlockMs: highest(samples.map((sample) => sample.js.worstMs)) ?? 0,
    cpuMeanPercent: cpu.length ? round(sum(cpu) / cpu.length) : null,
    cpuP95Percent: percentile(tally(cpu), 0.95),
    memoryPeakMB: highest(known(samples.map((sample) => sample.memoryMB))),
  };
}

function memoryGrowth(samples: SampleRecord[]): number | null {
  const length = samples[samples.length - 1]?.t ?? 0;
  if (length < SHORTEST_FOR_GROWTH_MS) return null;

  const settled = samples.flatMap((sample) =>
    sample.t >= length * WARM_UP_SHARE && sample.memoryMB !== null ? [{ t: sample.t, memoryMB: sample.memoryMB }] : []
  );
  if (settled.length < 2) return null;

  const meanTime = sum(settled.map((point) => point.t)) / settled.length;
  const meanMemory = sum(settled.map((point) => point.memoryMB)) / settled.length;
  const spread = sum(settled.map((point) => (point.t - meanTime) ** 2));
  const together = sum(settled.map((point) => (point.t - meanTime) * (point.memoryMB - meanMemory)));

  return round((together / spread) * 10 * MINUTE_MS);
}

function batteryUse(samples: SampleRecord[]): number | null {
  const first = samples[0];
  const last = samples[samples.length - 1];
  if (!first || !last || last.t - first.t < SHORTEST_FOR_BATTERY_MS) return null;
  if (samples.some((sample) => sample.charging !== false)) return null;
  if (first.batteryPercent === null || last.batteryPercent === null) return null;

  return round((first.batteryPercent - last.batteryPercent) / ((last.t - first.t) / (60 * MINUTE_MS)));
}

function hottest(samples: SampleRecord[]): OverallFigures['thermal'] {
  return samples.reduce<OverallFigures['thermal']>(
    (worst, sample) => (HEAT.indexOf(sample.thermal) > HEAT.indexOf(worst.worst) ? { worst: sample.thermal, reachedAtMs: sample.t } : worst),
    { worst: 'unknown', reachedAtMs: 0 }
  );
}

function problemsWith({ start, samples, events, end }: Session): string[] {
  const missed = new Set(events.filter((event) => event.name.startsWith('command-')).map((event) => event.detail));
  const unread = events.filter((event) => event.name === 'sample-failed').length;
  const startHeat = samples[0]?.thermal ?? 'unknown';

  return [
    ...(start.release ? [] : ['This was a debug build, which runs far slower than what families install.']),
    ...(start.device?.simulator ? ['This ran on a simulator, which has the Mac\'s speed and no heat or battery.'] : []),
    ...(end ? [] : ['The run did not finish: the app crashed, was closed or ran out of memory.']),
    ...(end?.reason === 'cancelled' ? ['The run was cancelled, usually because the app left the screen.'] : []),
    ...(samples.length ? [] : ['There are no samples in this run.']),
    ...(unread ? [`${unread} readings failed.`] : []),
    ...(HEAT.indexOf(startHeat) > HEAT.indexOf('nominal') ? [`The device was already warm (${startHeat}) when the run began.`] : []),
    ...(samples.some((sample) => sample.lowPowerMode) ? ['Low Power Mode was on, which slows the device down.'] : []),
    ...[...missed].map((detail) => `A step did not happen: ${detail}.`),
  ];
}

export function summarise(session: Session): Summary {
  const { start, samples } = session;
  const names = [...new Set(samples.map((sample) => sample.screen))];

  return {
    start,
    overall: {
      ...figures(samples),
      launchMs: start.launchMs,
      memoryGrowthMBPer10Min: memoryGrowth(samples),
      batteryPercentPerHour: batteryUse(samples),
      thermal: hottest(samples),
    },
    screens: Object.fromEntries(names.map((name) => [name, figures(samples.filter((sample) => sample.screen === name))])),
    problems: problemsWith(session),
    finished: session.end?.reason === 'completed' && samples.length > 0,
  };
}
