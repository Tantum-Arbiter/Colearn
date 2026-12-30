import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Budgets } from './budgets.ts';

export interface AppConfig {
  name: string;
  ios?: { id: string; scheme: string };
  android?: { id: string; scheme: string };
  seed?: string;
  scenarios: string[];
  budgets: Budgets;
}

export function withAppId(app: AppConfig, id: string): AppConfig {
  if (!/^[A-Za-z][\w-]*(\.[A-Za-z][\w-]*)+$/.test(id)) throw new Error(`"${id}" is not an app id.`);

  return { ...app, ...(app.ios && { ios: { ...app.ios, id } }), ...(app.android && { android: { ...app.android, id } }) };
}

export interface Device {
  id: string;
  name: string;
  platform: 'ios' | 'android';
  ready: boolean;
  simulator: boolean;
}

export interface Target {
  launch: (query: string) => Promise<void>;
  fetch: (sessionId: string, destination: string) => Promise<string | null>;
}

export type Run = (command: string, args: string[]) => Promise<{ ok: boolean; stdout: string; stderr: string }>;

const COMMAND_TIMEOUT_MS = 90_000;

export const runCommand: Run = (command, args) =>
  new Promise((resolve) => {
    execFile(command, args, { timeout: COMMAND_TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) =>
      resolve({ ok: !error, stdout, stderr: stderr || (error?.message ?? '') })
    );
  });

async function must(run: Run, device: Device, command: string, args: string[]): Promise<void> {
  const { ok, stderr } = await run(command, args);
  if (!ok) throw new Error(`Could not start the app on ${device.name}. ${stderr.trim()}`);
}

async function attempt(run: Run, command: string, args: string[]): Promise<string | null> {
  const { ok, stderr } = await run(command, args);

  return ok ? null : stderr.trim() || `${command} failed`;
}

async function fetchFromSimulator(run: Run, device: Device, id: string, source: string, destination: string): Promise<string | null> {
  const container = await run('xcrun', ['simctl', 'get_app_container', device.id, id, 'data']);
  if (!container.ok) return container.stderr.trim() || 'the simulator has no such app';

  return attempt(run, 'cp', [`${container.stdout.trim()}/${source}`, destination]);
}

export function iosTarget(device: Device, app: AppConfig, run: Run = runCommand): Target {
  const { ios } = app;
  if (!ios) throw new Error(`${app.name} has no iOS settings.`);

  return {
    launch: (query) =>
      must(run, device, 'xcrun', ['devicectl', 'device', 'process', 'launch', '--device', device.id, '--terminate-existing',
        '--payload-url', `${ios.scheme}://?${query}`, ios.id]),
    fetch: (sessionId, destination) => {
      const source = `Documents/perf/${sessionId}.jsonl`;
      if (device.simulator) return fetchFromSimulator(run, device, ios.id, source, destination);

      return attempt(run, 'xcrun', ['devicectl', 'device', 'copy', 'from', '--device', device.id, '--domain-type', 'appDataContainer',
        '--domain-identifier', ios.id, '--source', source, '--destination', destination]);
    },
  };
}

export function androidTarget(device: Device, app: AppConfig, run: Run = runCommand): Target {
  const { android } = app;
  if (!android) throw new Error(`${app.name} has no Android settings.`);

  return {
    launch: async (query) => {
      await must(run, device, 'adb', ['-s', device.id, 'shell', 'am', 'force-stop', android.id]);
      await must(run, device, 'adb', ['-s', device.id, 'shell',
        `am start -W -a android.intent.action.VIEW -d '${android.scheme}://?${query}' ${android.id}`]);
    },
    fetch: (sessionId, destination) =>
      attempt(run, 'adb', ['-s', device.id, 'pull', `/sdcard/Android/data/${android.id}/files/perf/${sessionId}.jsonl`, destination]),
  };
}

export function targetFor(device: Device, app: AppConfig): Target {
  return device.platform === 'ios' ? iosTarget(device, app) : androidTarget(device, app);
}

export function parseAdbDevices(listed: string): Device[] {
  return listed
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [id, state] = line.split(/\s+/);
      const model = /model:(\S+)/.exec(line)?.[1]?.replace(/_/g, ' ');

      return { id, name: model ?? id, platform: 'android' as const, ready: state === 'device', simulator: id.startsWith('emulator-') };
    });
}

interface AppleDevice {
  hardwareProperties?: { udid?: string; reality?: string };
  deviceProperties?: { name?: string };
  connectionProperties?: { tunnelState?: string; pairingState?: string };
}

export function parseAppleDevices(json: string): Device[] {
  let listed: AppleDevice[] | undefined;
  try {
    listed = (JSON.parse(json) as { result?: { devices?: AppleDevice[] } }).result?.devices;
  } catch {
    return [];
  }

  return (listed ?? []).flatMap(({ hardwareProperties, deviceProperties, connectionProperties }) => {
    const id = hardwareProperties?.udid;
    if (!id) return [];

    return [{
      id,
      name: deviceProperties?.name ?? id,
      platform: 'ios' as const,
      ready: connectionProperties?.tunnelState !== 'unavailable',
      simulator: hardwareProperties?.reality === 'simulated',
    }];
  });
}

export async function listDevices(run: Run = runCommand): Promise<Device[]> {
  const folder = mkdtempSync(path.join(tmpdir(), 'perf-devices-'));
  const file = path.join(folder, 'devices.json');
  try {
    const [apple, adb] = await Promise.all([
      run('xcrun', ['devicectl', 'list', 'devices', '--json-output', file]),
      run('adb', ['devices', '-l']),
    ]);

    return [...(apple.ok ? parseAppleDevices(readFileSync(file, 'utf8')) : []), ...(adb.ok ? parseAdbDevices(adb.stdout) : [])];
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const plain = (name: string): string => name.toLowerCase().replace(/[’‘]/g, "'");

export function chooseDevice(devices: Device[], wanted?: string): Device {
  const exact = devices.filter((device) => wanted && (device.id === wanted || plain(device.name) === plain(wanted)));
  const partial = devices.filter((device) => (wanted ? plain(device.name).includes(plain(wanted)) : device.ready));
  const matches = exact.length ? exact : partial;

  if (matches.length === 0) throw new Error(wanted ? `No device is called "${wanted}".` : 'No device is available.');
  if (matches.length > 1) throw new Error(`There is more than one match, so name one: ${matches.map((device) => device.name).join(', ')}`);
  if (!matches[0].ready) throw new Error(`${matches[0].name} is not available. Unlock it, and connect it by cable or the same Wi-Fi.`);

  return matches[0];
}
