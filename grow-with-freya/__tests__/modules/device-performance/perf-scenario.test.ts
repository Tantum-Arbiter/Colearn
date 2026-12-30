import { onPerfCommand } from '@/modules/device-performance/src/commands';
import { runPerfScenario } from '@/modules/device-performance/src/scenario';

describe('runPerfScenario', () => {
  beforeEach(() => jest.useFakeTimers({ now: 0 }));
  afterEach(() => jest.useRealTimers());

  it('waits after each step and goes round until the time is up', async () => {
    const opened: (string | undefined)[] = [];
    const stop = onPerfCommand('open', (page) => { opened.push(page); });
    const finished = jest.fn();

    void runPerfScenario({
      steps: [{ command: 'open', argument: 'stories', waitMs: 1000 }, { command: 'open', argument: 'main', waitMs: 1000 }],
      durationMs: 5000, onEvent: jest.fn(),
    }).done.then(finished);
    await jest.advanceTimersByTimeAsync(4999);

    expect(opened).toEqual(['stories', 'main', 'stories', 'main', 'stories']);
    expect(finished).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(1);

    expect(finished).toHaveBeenCalledWith('completed');
    stop();
  });

  it('reports each round and each command nothing answered', async () => {
    const onEvent = jest.fn();

    const run = runPerfScenario({ steps: [{ command: 'reader-next', waitMs: 1000 }], durationMs: 2000, onEvent });
    await jest.advanceTimersByTimeAsync(2000);
    await run.done;

    expect(onEvent.mock.calls).toEqual([
      ['round', '1'], ['command-missed', 'reader-next'],
      ['round', '2'], ['command-missed', 'reader-next'],
    ]);
  });

  it('just waits when the scenario has no steps, for a person to drive', async () => {
    const onEvent = jest.fn();
    const run = runPerfScenario({ steps: [], durationMs: 3000, onEvent });

    await jest.advanceTimersByTimeAsync(3000);

    await expect(run.done).resolves.toBe('completed');
    expect(onEvent).not.toHaveBeenCalled();
  });

  it('stops where it is when cancelled', async () => {
    const handler = jest.fn();
    const stop = onPerfCommand('open', handler);
    const run = runPerfScenario({ steps: [{ command: 'open', waitMs: 1000 }], durationMs: 60_000, onEvent: jest.fn() });
    await jest.advanceTimersByTimeAsync(500);

    run.cancel();
    await jest.advanceTimersByTimeAsync(5000);

    await expect(run.done).resolves.toBe('cancelled');
    expect(handler).toHaveBeenCalledTimes(1);
    stop();
  });

  it('records a step that threw and carries on', async () => {
    const stop = onPerfCommand('open', () => { throw new Error('gone'); });
    const onEvent = jest.fn();
    const run = runPerfScenario({ steps: [{ command: 'open', waitMs: 1000 }], durationMs: 1000, onEvent });

    await jest.advanceTimersByTimeAsync(1000);

    await expect(run.done).resolves.toBe('completed');
    expect(onEvent).toHaveBeenCalledWith('command-failed', 'open: gone');
    stop();
  });
});
