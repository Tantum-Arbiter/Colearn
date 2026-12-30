import { createPerfRecorder } from '@/modules/device-performance/src/recorder';
import type { NativePerformance, NativeSample } from '@/modules/device-performance/src/types';

const SAMPLE: NativeSample = {
  cpuTimeMs: 1000,
  memoryMB: 240,
  availableMemoryMB: 900,
  thermal: 'nominal',
  thermalRaw: 0,
  thermalHeadroom: null,
  batteryPercent: 80,
  batteryTemperatureC: null,
  charging: false,
  lowPowerMode: false,
};

function fakeNative(overrides: Partial<NativePerformance> = {}) {
  const lines: { sessionId: string; record: Record<string, unknown> }[] = [];
  let cpuTimeMs = 1000;
  const native: NativePerformance = {
    device: async () => ({
      platform: 'ios', model: 'iPhone12,1', osVersion: '26.5.2', totalMemoryMB: 3900,
      maxRefreshHz: 60, simulator: false, appVersion: '1.2.0', appBuild: '7',
    }),
    processAgeMs: () => 0,
    sample: jest.fn(async () => ({ ...SAMPLE, cpuTimeMs: (cpuTimeMs += 1000) })),
    startFrames: jest.fn(async () => undefined),
    drainFrames: jest.fn(async () => ({ intervalsMs: [16.7, 33.4], hitchMs: 16.7 })),
    stopFrames: jest.fn(async () => undefined),
    setKeepAwake: jest.fn(async () => undefined),
    appendLine: jest.fn(async (sessionId: string, line: string) => {
      lines.push({ sessionId, record: JSON.parse(line) });
    }),
    ...overrides,
  };
  return { native, lines, records: (type: string) => lines.map((line) => line.record).filter((record) => record.type === type) };
}

const RUN = { sessionId: 'a1', scenario: 'app-tour', minutes: 5, release: true, launchMs: 1800 };

async function pass(ms: number) {
  await jest.advanceTimersByTimeAsync(ms);
}

describe('createPerfRecorder', () => {
  beforeEach(() => jest.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => jest.useRealTimers());

  it('opens the session with exactly these facts', async () => {
    const { native, records } = fakeNative();
    const underTest = createPerfRecorder(native);

    await underTest.start(RUN);

    expect(records('start')).toEqual([{
      type: 'start', version: 1, sessionId: 'a1', scenario: 'app-tour', minutes: 5, release: true, launchMs: 1800,
      startedAt: new Date(1_000_000).toISOString(), device: await native.device(),
    }]);
    await underTest.stop('completed');
  });

  it('writes one sample per interval, tagged with the screen it covers', async () => {
    const { native, records } = fakeNative();
    const underTest = createPerfRecorder(native, { sampleEveryMs: 2000 });
    underTest.setScreen('main');
    await underTest.start(RUN);

    await pass(2000);
    underTest.setScreen('island');
    await pass(2000);

    expect(records('sample')).toHaveLength(2);
    expect(records('sample')[0]).toMatchObject({
      t: 2000, spanMs: 2000, screen: 'main', cpuPercent: 50, memoryMB: 240, thermal: 'nominal',
      frames: { count: 2, histogram: { '17': 1, '33': 1 }, hitchMs: 16.7 }, js: { blockedMs: 0, worstMs: 0 },
    });
    expect(records('sample')[1]).toMatchObject({ t: 4000 });
    await underTest.stop('completed');
  });

  it('gives a sample to the screen that was showing when its span began', async () => {
    const { native, records } = fakeNative();
    const underTest = createPerfRecorder(native, { sampleEveryMs: 2000 });
    underTest.setScreen('main');
    await underTest.start(RUN);

    await pass(1000);
    underTest.setScreen('island');
    await pass(3000);

    const samples = records('sample');
    expect(samples.map((sample) => [sample.screen, sample.spanMs])).toEqual([['main', 1000], ['island', 2000]]);
    await underTest.stop('completed');
  });

  it('keeps every line in the order it happened when a sample is slow', async () => {
    let release: (value: NativeSample) => void = () => undefined;
    const slow = jest.fn()
      .mockResolvedValueOnce(SAMPLE)
      .mockImplementationOnce(() => new Promise<NativeSample>((resolve) => { release = resolve; }))
      .mockResolvedValue(SAMPLE);
    const { native, lines } = fakeNative({ sample: slow });
    const underTest = createPerfRecorder(native, { sampleEveryMs: 2000 });
    await underTest.start(RUN);

    await pass(2000);
    underTest.event('command-missed', 'reader-next');
    release(SAMPLE);
    await pass(0);

    expect(lines.map((line) => line.record.type)).toEqual(['start', 'sample', 'event']);
    await underTest.stop('completed');
  });

  it('records a failed reading as an event and carries on', async () => {
    const sample = jest.fn().mockResolvedValueOnce(SAMPLE).mockRejectedValueOnce(new Error('no reading')).mockResolvedValue(SAMPLE);
    const { native, records } = fakeNative({ sample });
    const underTest = createPerfRecorder(native, { sampleEveryMs: 2000 });
    await underTest.start(RUN);

    await pass(4000);

    expect(records('event')).toEqual([{ type: 'event', t: 2000, name: 'sample-failed', detail: 'no reading' }]);
    expect(records('sample')).toHaveLength(1);
    await underTest.stop('completed');
  });

  it('closes the session once, lets the screen sleep and stops measuring', async () => {
    const { native, records } = fakeNative();
    const underTest = createPerfRecorder(native, { sampleEveryMs: 2000 });
    await underTest.start(RUN);
    await pass(1000);

    await underTest.stop('completed');
    await underTest.stop('cancelled');
    await pass(10_000);

    expect(records('end')).toEqual([{ type: 'end', t: 1000, reason: 'completed' }]);
    expect(records('sample')).toHaveLength(1);
    expect(native.stopFrames).toHaveBeenCalledTimes(1);
    expect(native.setKeepAwake).toHaveBeenLastCalledWith(false);
  });

  it('writes the start line first even if the screen changes while it is starting', async () => {
    const { native, lines } = fakeNative({ device: () => new Promise((resolve) => { setTimeout(() => resolve({} as never), 50); }) });
    const underTest = createPerfRecorder(native, { sampleEveryMs: 2000 });

    const starting = underTest.start(RUN);
    await pass(20);
    underTest.setScreen('island');
    underTest.event('round', '1');
    await pass(30);
    await starting;
    await pass(2000);

    expect(lines.map((line) => [line.record.type, line.record.screen])).toEqual([['start', undefined], ['sample', 'island']]);
    await underTest.stop('completed');
  });

  it('refuses a second session while one is running', async () => {
    const { native, records } = fakeNative();
    const underTest = createPerfRecorder(native);
    await underTest.start(RUN);

    await expect(underTest.start({ ...RUN, sessionId: 'b2' })).resolves.toBe(false);

    expect(records('start')).toHaveLength(1);
    await underTest.stop('completed');
  });
});
