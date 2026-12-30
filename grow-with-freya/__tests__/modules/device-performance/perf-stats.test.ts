import { cpuPercent, frameStats, lagTracker } from '@/modules/device-performance/src/stats';

describe('frameStats', () => {
  it('counts frames into whole-millisecond buckets', () => {
    const stats = frameStats({ intervalsMs: [16.6, 16.7, 8.3, 50.2], hitchMs: 33.4 });

    expect(stats).toEqual({ count: 4, histogram: { '8': 1, '17': 2, '50': 1 }, hitchMs: 33.4, worstMs: 50.2 });
  });

  it('says there were no frames rather than inventing one', () => {
    expect(frameStats({ intervalsMs: [], hitchMs: 0 })).toEqual({ count: 0, histogram: {}, hitchMs: 0, worstMs: 0 });
  });

  it('reports nothing where the device cannot measure frames', () => {
    expect(frameStats(null)).toBeNull();
  });
});

describe('cpuPercent', () => {
  it.each([
    ['half a core', 1000, 2000, 2000, 50],
    ['two busy cores', 0, 4000, 2000, 200],
    ['an idle span', 500, 500, 1000, 0],
  ])('works out %s from processor time over the span', (_, before, after, spanMs, percent) => {
    expect(cpuPercent(before, after, spanMs)).toBe(percent);
  });

  it.each([
    ['no earlier reading', null, 100, 1000],
    ['no reading', 100, null, 1000],
    ['a span of nothing', 100, 200, 0],
    ['a counter that went backwards', 200, 100, 1000],
  ])('is null with %s', (_, before, after, spanMs) => {
    expect(cpuPercent(before, after, spanMs)).toBeNull();
  });
});

describe('lagTracker', () => {
  it('counts only time past the expected tick as blocked', () => {
    const underTest = lagTracker(100, 0);

    underTest.tick(100);
    underTest.tick(450);
    underTest.tick(550);

    expect(underTest.drain()).toEqual({ blockedMs: 250, worstMs: 250 });
  });

  it.each([
    ['one frame late, which is how timers normally fire', 117, 0],
    ['two frames late', 134, 0],
    ['just past two frames late', 135, 35],
  ])('judges a tick %s', (_, at, blockedMs) => {
    const underTest = lagTracker(100, 0);

    underTest.tick(at);

    expect(underTest.drain()).toEqual({ blockedMs, worstMs: blockedMs });
  });

  it('starts again after each drain', () => {
    const underTest = lagTracker(100, 0);
    underTest.tick(300);
    underTest.drain();

    underTest.tick(400);

    expect(underTest.drain()).toEqual({ blockedMs: 0, worstMs: 0 });
  });
});
