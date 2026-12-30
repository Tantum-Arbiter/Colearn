import type { SampleRecord, SessionRecord, StartRecord } from '../lib/session.ts';

export function start(overrides: Partial<StartRecord> = {}): StartRecord {
  return {
    type: 'start', version: 1, sessionId: 's1', scenario: 'app-tour', minutes: 5, release: true, launchMs: 1800,
    startedAt: '2026-12-30T10:00:00.000Z',
    device: { platform: 'ios', model: 'iPhone12,1', osVersion: '26.5.2', totalMemoryMB: 3900, maxRefreshHz: 60, simulator: false, appVersion: '1.2.0', appBuild: '7' },
    ...overrides,
  };
}

export function sample(t: number, overrides: Partial<SampleRecord> = {}): SampleRecord {
  return {
    type: 'sample', t, spanMs: 2000, screen: 'main', cpuPercent: 40, memoryMB: 240, availableMemoryMB: 900,
    thermal: 'nominal', thermalRaw: 0, thermalHeadroom: null, batteryPercent: 80, batteryTemperatureC: null,
    charging: false, lowPowerMode: false,
    frames: { count: 120, histogram: { '17': 120 }, hitchMs: 0, worstMs: 17 }, js: { blockedMs: 0, worstMs: 0 },
    ...overrides,
  };
}

export function finished(samples: SampleRecord[], opening: Partial<StartRecord> = {}, extra: SessionRecord[] = []): SessionRecord[] {
  const last = samples[samples.length - 1]?.t ?? 0;
  return [start(opening), ...samples, ...extra, { type: 'end', t: last, reason: 'completed' }];
}

export function jsonl(records: SessionRecord[]): string {
  return records.map((record) => JSON.stringify(record)).join('\n') + '\n';
}
