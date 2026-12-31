import { act, renderHook } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import { AppState } from 'react-native';
import { usePerformanceRun, type PerformanceRunOptions } from '@/hooks/use-performance-run';
import { nativePerformance } from '@/modules/device-performance';

jest.mock('expo-linking', () => ({
  getInitialURL: jest.fn(),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
}));

jest.mock('@/modules/device-performance', () => ({
  ...jest.requireActual('@/modules/device-performance'),
  nativePerformance: jest.fn(),
}));

jest.mock('@/services/launch-opening', () => ({ openingPlayed: () => 'quick' }));

jest.mock('expo', () => ({ requireOptionalNativeModule: () => null }));

const LINK = 'growwithfreya://?perf=app-tour&perfMinutes=1&perfId=run-1';

function fakeNative() {
  const records: Record<string, unknown>[] = [];

  return {
    records,
    native: {
      device: async () => ({ platform: 'ios' }),
      processAgeMs: jest.fn(() => 1850.4),
      sample: async () => ({ cpuTimeMs: 1, memoryMB: 200 }),
      startFrames: async () => undefined,
      drainFrames: async () => ({ intervalsMs: [], hitchMs: 0 }),
      stopFrames: async () => undefined,
      setKeepAwake: async () => undefined,
      appendLine: async (_: string, line: string) => { records.push(JSON.parse(line)); },
    },
  };
}

const actions = () => ({ open: jest.fn(() => true), depart: jest.fn(() => true), comeBack: jest.fn(() => true), read: jest.fn(() => true) });

function options(overrides: Partial<PerformanceRunOptions> = {}): PerformanceRunOptions {
  return { allowed: true, ready: true, screen: 'main', actions: actions(), ...overrides };
}

async function pass(ms: number) {
  await act(async () => { await jest.advanceTimersByTimeAsync(ms); });
}

describe('usePerformanceRun', () => {
  let appStateListener: (state: string) => void;

  beforeEach(() => {
    jest.useFakeTimers({ now: 0 });
    jest.clearAllMocks();
    (Linking.getInitialURL as jest.Mock).mockResolvedValue(LINK);
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      appStateListener = listener as typeof appStateListener;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });

  afterEach(() => jest.useRealTimers());

  it('runs the scenario the app was started with and closes the session when the time is up', async () => {
    const { native, records } = fakeNative();
    (nativePerformance as jest.Mock).mockReturnValue(native);
    const props = options();
    const view = renderHook((current: PerformanceRunOptions) => usePerformanceRun(current), { initialProps: props });

    await pass(60_000);

    expect(records[0]).toMatchObject({ type: 'start', sessionId: 'run-1', scenario: 'app-tour', minutes: 1, launchMs: 1850, launchKind: 'quick' });
    expect(props.actions.open).toHaveBeenCalledWith('stories');
    expect(records[records.length - 1]).toMatchObject({ type: 'end', reason: 'completed' });
    view.unmount();
  });

  it('waits for the first page before starting', async () => {
    const { native, records } = fakeNative();
    (nativePerformance as jest.Mock).mockReturnValue(native);
    const view = renderHook((current: PerformanceRunOptions) => usePerformanceRun(current), { initialProps: options({ ready: false }) });

    await pass(5000);
    expect(records).toHaveLength(0);

    view.rerender(options({ ready: true }));
    await pass(100);

    expect(records[0]).toMatchObject({ type: 'start' });
    view.unmount();
    await pass(0);
  });

  it('is off in a build that is not made for testing', async () => {
    const view = renderHook(() => usePerformanceRun(options({ allowed: false })));

    await pass(5000);

    expect(nativePerformance).not.toHaveBeenCalled();
    expect(Linking.getInitialURL).not.toHaveBeenCalled();
    expect(Linking.addEventListener).not.toHaveBeenCalled();
    view.unmount();
  });

  it.each([
    ['a build without the native module', LINK, null],
    ['a scenario it does not know', 'growwithfreya://?perf=nonsense&perfId=run-1', fakeNative().native],
    ['a link that asks for nothing', 'growwithfreya://?e2e=1', fakeNative().native],
  ])('does nothing for %s', async (_, link, native) => {
    (Linking.getInitialURL as jest.Mock).mockResolvedValue(link);
    (nativePerformance as jest.Mock).mockReturnValue(native);
    const props = options();
    const view = renderHook(() => usePerformanceRun(props));

    await pass(5000);

    expect(props.actions.open).not.toHaveBeenCalled();
    view.unmount();
  });

  it('cancels the run when the app leaves the screen, because the readings no longer mean anything', async () => {
    const { native, records } = fakeNative();
    (nativePerformance as jest.Mock).mockReturnValue(native);
    const view = renderHook(() => usePerformanceRun(options()));
    await pass(1000);

    await act(async () => { appStateListener('background'); });
    await pass(0);

    expect(records[records.length - 1]).toMatchObject({ type: 'end', reason: 'cancelled' });
    view.unmount();
  });

  it('never starts the scenario when the app left the screen while the session was opening', async () => {
    const { native, records } = fakeNative();
    (nativePerformance as jest.Mock).mockReturnValue({ ...native, device: () => new Promise((resolve) => { setTimeout(() => resolve({}), 50); }) });
    const props = options();
    const view = renderHook(() => usePerformanceRun(props));
    await pass(20);

    await act(async () => { appStateListener('background'); appStateListener('active'); });
    await pass(1000);

    expect(props.actions.open).not.toHaveBeenCalled();
    expect(records.map((record) => record.type)).toEqual(expect.arrayContaining(['start', 'end']));
    expect(records[records.length - 1]).toMatchObject({ reason: 'cancelled' });
    view.unmount();
  });

  it('keeps going when the screen or the callbacks change', async () => {
    const { native, records } = fakeNative();
    (nativePerformance as jest.Mock).mockReturnValue(native);
    const view = renderHook((current: PerformanceRunOptions) => usePerformanceRun(current), { initialProps: options() });
    await pass(1000);
    view.rerender(options({ screen: 'island' }));
    await pass(3000);

    const screens = records.filter((record) => record.type === 'sample').map((record) => record.screen);
    expect(screens).toEqual(['main', 'island']);
    expect(records.some((record) => record.type === 'end')).toBe(false);
    view.unmount();
    await pass(0);
  });

  it('records no launch time when the device cannot say how old the process is', async () => {
    const { native, records } = fakeNative();
    (nativePerformance as jest.Mock).mockReturnValue({ ...native, processAgeMs: () => null });
    const view = renderHook(() => usePerformanceRun(options()));

    await pass(100);

    expect(records[0]).toMatchObject({ type: 'start', launchMs: null });
    view.unmount();
    await pass(0);
  });
});
