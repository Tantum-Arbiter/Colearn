export type ThermalState = 'nominal' | 'fair' | 'serious' | 'critical' | 'unknown';

export interface StartRecord {
  type: 'start';
  version: 1;
  sessionId: string;
  scenario: string;
  minutes: number;
  release: boolean;
  launchMs: number | null;
  launchKind?: string | null;
  startedAt: string;
  device: {
    platform: 'ios' | 'android';
    model: string;
    osVersion: string;
    totalMemoryMB: number;
    maxRefreshHz: number;
    simulator: boolean;
    appVersion: string;
    appBuild: string;
  } | null;
}

export interface SampleRecord {
  type: 'sample';
  t: number;
  spanMs: number;
  screen: string;
  cpuPercent: number | null;
  memoryMB: number | null;
  availableMemoryMB: number | null;
  thermal: ThermalState;
  thermalRaw: number | null;
  thermalHeadroom: number | null;
  batteryPercent: number | null;
  batteryTemperatureC: number | null;
  charging: boolean | null;
  lowPowerMode: boolean | null;
  frames: { count: number; histogram: Record<string, number>; hitchMs: number; worstMs: number } | null;
  js: { blockedMs: number; worstMs: number };
}

export interface EventRecord {
  type: 'event';
  t: number;
  name: string;
  detail: string;
}

export interface EndRecord {
  type: 'end';
  t: number;
  reason: 'completed' | 'cancelled';
}

export type SessionRecord = StartRecord | SampleRecord | EventRecord | EndRecord;

export interface Session {
  start: StartRecord;
  samples: SampleRecord[];
  events: EventRecord[];
  end: EndRecord | null;
}

const FORMAT_VERSION = 1;

function readLine(line: string, isLast: boolean, number: number): SessionRecord | null {
  try {
    return JSON.parse(line) as SessionRecord;
  } catch {
    if (isLast) return null;
    throw new Error(`Line ${number} is not valid JSON.`);
  }
}

export function parseSession(text: string): Session {
  const lines = text.split('\n').filter((line) => line.trim() !== '');
  const records = lines
    .map((line, index) => readLine(line, index === lines.length - 1, index + 1))
    .filter((record): record is SessionRecord => record !== null);

  const start = records[0];
  if (start?.type !== 'start') throw new Error('This is not a performance session: it has no start record.');
  if (start.version !== FORMAT_VERSION) throw new Error(`This tool reads format ${FORMAT_VERSION}, not ${String(start.version)}.`);

  return {
    start,
    samples: records.filter((record) => record.type === 'sample'),
    events: records.filter((record) => record.type === 'event'),
    end: records.find((record) => record.type === 'end') ?? null,
  };
}
