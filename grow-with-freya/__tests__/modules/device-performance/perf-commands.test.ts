import { onPerfCommand, sendPerfCommand } from '@/modules/device-performance/src/commands';

describe('perf commands', () => {
  it('reaches the handler with its argument', () => {
    const handler = jest.fn();
    const stop = onPerfCommand('open', handler);

    expect(sendPerfCommand('open', 'stories')).toBe(true);

    expect(handler).toHaveBeenCalledWith('stories');
    stop();
  });

  it('says so when nothing is listening', () => {
    expect(sendPerfCommand('reader-next')).toBe(false);
  });

  it('counts a step the screen turned down as not happening', () => {
    const stop = onPerfCommand('reader-next', () => false);

    expect(sendPerfCommand('reader-next')).toBe(false);
    stop();
  });

  it('stops reaching a handler that has gone', () => {
    const handler = jest.fn();
    onPerfCommand('open', handler)();

    expect(sendPerfCommand('open')).toBe(false);
    expect(handler).not.toHaveBeenCalled();
  });

  it('keeps the newer handler when the older one is cleaned up late', () => {
    const newer = jest.fn();
    const stopOlder = onPerfCommand('open', jest.fn());
    const stopNewer = onPerfCommand('open', newer);

    stopOlder();

    expect(sendPerfCommand('open')).toBe(true);
    expect(newer).toHaveBeenCalledTimes(1);
    stopNewer();
  });
});
