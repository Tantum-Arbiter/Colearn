import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { checkBudgets, runPassed } from './lib/budgets.ts';
import { compareRuns } from './lib/compare.ts';
import { chooseDevice, listDevices, targetFor, withAppId, type AppConfig } from './lib/devices.ts';
import { printBudgets, printComparison, printSummary } from './lib/print.ts';
import { performRun } from './lib/run.ts';
import { parseSession, type Session } from './lib/session.ts';
import { summarise } from './lib/summary.ts';

const HERE = import.meta.dirname;
const HELP = `node tools/perf/perf.ts <command>

  devices                                     list what can be tested
  run --device <name> [--scenario app-tour] [--minutes 5] [--repeat 1] [--rest 60] [--app early-roots]
      [--id <bundle id>]                      when the test app was installed under an id of its own
  pull --device <name> --session <id>         copy a finished session off a device
  report <session.jsonl>                      figures, problems and budgets
  compare --before a.jsonl [--before b.jsonl] --after c.jsonl [--after d.jsonl]

run and report exit with 1 when a budget is missed.`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    app: { type: 'string', default: 'early-roots' },
    id: { type: 'string' },
    device: { type: 'string' },
    scenario: { type: 'string', default: 'app-tour' },
    minutes: { type: 'string', default: '5' },
    repeat: { type: 'string', default: '1' },
    rest: { type: 'string', default: '60' },
    session: { type: 'string' },
    before: { type: 'string', multiple: true, default: [] },
    after: { type: 'string', multiple: true, default: [] },
  },
});

const loadApp = (): AppConfig => {
  if (!/^[a-z0-9-]+$/.test(values.app)) throw new Error(`"${values.app}" is not an app name.`);

  const app = JSON.parse(readFileSync(path.join(HERE, 'apps', `${values.app}.json`), 'utf8')) as AppConfig;

  return values.id ? withAppId(app, values.id) : app;
};
const load = (file: string): Session => parseSession(readFileSync(file, 'utf8'));
const positive = (name: string, text: string): number => {
  const value = Number(text);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`--${name} must be a number above zero.`);

  return value;
};

function report(session: Session, app: AppConfig): boolean {
  const summary = summarise(session);
  const budgets = checkBudgets(summary, app.budgets);
  console.log(`\n${printSummary(summary)}\n\n${printBudgets(budgets)}\n`);

  return runPassed(summary, budgets);
}

function resultFile(app: string, sessionId: string): string {
  const folder = path.join(HERE, 'results', app);
  mkdirSync(folder, { recursive: true });

  return path.join(folder, `${sessionId}.jsonl`);
}

async function run(): Promise<boolean> {
  const app = loadApp();
  if (!app.scenarios.includes(values.scenario)) throw new Error(`Scenarios for ${app.name}: ${app.scenarios.join(', ')}`);
  const minutes = positive('minutes', values.minutes);
  const device = chooseDevice(await listDevices(), values.device);
  const target = targetFor(device, app);
  const stamp = new Date().toISOString().replace(/[-:]|\..*$/g, '');
  const slug = device.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);

  let passed = true;
  const repeats = Math.round(positive('repeat', values.repeat));
  for (let round = 1; round <= repeats; round += 1) {
    const sessionId = `${slug}-${values.scenario}-${stamp}-${round}`.slice(0, 64);
    const destination = resultFile(values.app, sessionId);
    const session = await performRun(
      { scenario: values.scenario, minutes, sessionId, seed: app.seed, destination },
      { target, sleep: (ms) => sleep(ms), readFile: (file) => readFileSync(file, 'utf8'), say: console.log }
    );
    passed = report(session, app) && passed;
    console.log(`Saved to ${path.relative(process.cwd(), destination)}`);
    if (round < repeats) await sleep(positive('rest', values.rest) * 1000);
  }

  return passed;
}

async function pull(): Promise<boolean> {
  if (!values.session || !/^[A-Za-z0-9_-]{1,64}$/.test(values.session)) throw new Error('--session needs the id of a session.');
  const app = loadApp();
  const destination = resultFile(values.app, values.session);
  const target = targetFor(chooseDevice(await listDevices(), values.device), app);
  const trouble = await target.fetch(values.session, destination);
  if (trouble) throw new Error(`That session could not be copied. ${trouble}`);
  console.log(`Saved to ${path.relative(process.cwd(), destination)}`);

  return report(load(destination), app);
}

async function main(): Promise<boolean> {
  const [command, file] = positionals;
  switch (command) {
    case 'devices':
      (await listDevices()).forEach((device) => console.log(`${device.ready ? 'ready ' : 'away  '} ${device.platform.padEnd(8)} ${device.name}${device.simulator ? ' (simulator)' : ''}  ${device.id}`));
      return true;
    case 'run':
      return run();
    case 'pull':
      return pull();
    case 'report':
      if (!file) throw new Error('Which session file?');
      return report(load(file), loadApp());
    case 'compare': {
      if (!values.before.length || !values.after.length) throw new Error('compare needs --before and --after.');
      const before = values.before.map((name) => summarise(load(name)));
      const after = values.after.map((name) => summarise(load(name)));
      const lines = compareRuns(before, after);
      [...before, ...after].forEach((run) => run.problems.forEach((problem) => console.log(`${run.start.sessionId}: ${problem}`)));
      console.log(printComparison(lines));
      return lines.every((line) => line.verdict !== 'worse');
    }
    default:
      console.log(HELP);
      return command === undefined;
  }
}

main().then(
  (passed) => { process.exitCode = passed ? 0 : 1; },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
);
