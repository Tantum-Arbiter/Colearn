import type { BudgetLine } from './budgets.ts';
import type { ComparisonLine } from './compare.ts';
import type { Figures, Summary } from './summary.ts';

const show = (value: number | string | null, unit = ''): string => (value === null ? 'not measured' : `${value}${unit}`);

function table(rows: string[][]): string {
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => row[column].length)));

  return rows.map((row) => '  ' + row.map((cell, column) => cell.padEnd(widths[column])).join('  ').trimEnd()).join('\n');
}

export function printSummary({ start, overall, screens, problems }: Summary): string {
  const device = start.device;
  const screenRow = (name: string, figures: Figures) => [
    name, show(figures.seconds, 's'), show(figures.hitchMsPerSecond), show(figures.frameP99Ms), show(figures.frameWorstMs),
    show(figures.jsBlockedMsPerSecond), show(figures.jsWorstBlockMs), show(figures.cpuMeanPercent, '%'), show(figures.memoryPeakMB),
  ];

  return [
    `${start.scenario}, ${start.minutes} min, ${device ? `${device.model} on ${device.platform} ${device.osVersion}, app ${device.appVersion} (${device.appBuild})` : 'unknown device'}`,
    '',
    table([
      ['screen', 'time', 'hitch ms/s', 'frame p99', 'worst frame', 'JS blocked ms/s', 'worst JS block', 'CPU', 'peak MB'],
      ...Object.entries(screens).map(([name, figures]) => screenRow(name, figures)),
      screenRow('all', overall),
    ]),
    '',
    table([
      ['launch to home', `${show(overall.launchMs, ' ms')}${start.launchKind ? ` (${start.launchKind})` : ''}`],
      ['memory growth', show(overall.memoryGrowthMBPer10Min, ' MB per 10 min')],
      ['battery', show(overall.batteryPercentPerHour, '% per hour')],
      ['hottest', `${overall.thermal.worst} at ${Math.round(overall.thermal.reachedAtMs / 60_000)} min`],
    ]),
    ...(problems.length ? ['', 'Do not trust this run without reading these:', ...problems.map((problem) => `  - ${problem}`)] : []),
  ].join('\n');
}

export function printBudgets(lines: BudgetLine[]): string {
  return table(lines.map(({ metric, measured, limit, state }) => [state.toUpperCase(), metric, show(measured), `limit ${limit}`]));
}

export function printComparison(lines: ComparisonLine[]): string {
  return table([['metric', 'before', 'after', ''], ...lines.map(({ metric, before, after, verdict }) => [metric, show(before), show(after), verdict])]);
}
