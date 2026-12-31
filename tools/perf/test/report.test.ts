import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseSession } from '../lib/session.ts';
import { summarise } from '../lib/summary.ts';
import { checkBudgets, runPassed } from '../lib/budgets.ts';
import { compareRuns } from '../lib/compare.ts';
import { finished, jsonl, sample, start } from './fixtures.ts';

const everyTwoSeconds = (count: number, make: (index: number) => Parameters<typeof sample>[1] = () => ({})) =>
  Array.from({ length: count }, (_, index) => sample((index + 1) * 2000, make(index)));

describe('parseSession', () => {
  it('reads every record', () => {
    assert.equal(parseSession(jsonl(finished(everyTwoSeconds(3)))).samples.length, 3);
  });

  it('keeps what was written when the last line was cut off', () => {
    const text = jsonl([start(), sample(2000)]) + '{"type":"sam';

    const underTest = parseSession(text);

    assert.equal(underTest.samples.length, 1);
    assert.equal(underTest.end, null);
  });

  for (const [name, text] of [
    ['an empty file', ''],
    ['a file with no start', jsonl([sample(2000)])],
    ['a newer format', jsonl([start({ version: 2 as never })])],
    ['a broken line in the middle', `${JSON.stringify(start())}\n{oops\n${JSON.stringify(sample(1))}\n`],
  ]) {
    it(`refuses ${name}`, () => {
      assert.throws(() => parseSession(text));
    });
  }
});

describe('summarise', () => {
  it('takes percentiles across every frame, not across samples', () => {
    const session = parseSession(jsonl(finished([
      sample(2000, { frames: { count: 95, histogram: { '17': 95 }, hitchMs: 0, worstMs: 17 } }),
      sample(4000, { frames: { count: 5, histogram: { '50': 4, '120': 1 }, hitchMs: 235, worstMs: 120 } }),
    ])));

    const { overall } = summarise(session);

    assert.equal(overall.frameP50Ms, 17);
    assert.equal(overall.frameP95Ms, 17);
    assert.equal(overall.frameP99Ms, 50);
    assert.equal(overall.frameWorstMs, 120);
    assert.equal(overall.hitchMsPerSecond, 58.8);
  });

  it('separates the screens, so a bad one cannot hide behind a good one', () => {
    const session = parseSession(jsonl(finished([
      sample(2000, { screen: 'main' }),
      sample(4000, { screen: 'island', frames: { count: 60, histogram: { '33': 60 }, hitchMs: 100, worstMs: 33 }, js: { blockedMs: 300, worstMs: 200 } }),
    ])));

    const { screens } = summarise(session);

    assert.equal(screens.main.hitchMsPerSecond, 0);
    assert.equal(screens.island.hitchMsPerSecond, 50);
    assert.equal(screens.island.jsBlockedMsPerSecond, 150);
    assert.equal(screens.island.jsWorstBlockMs, 200);
  });

  it('finds memory that climbs through a long run', () => {
    const session = parseSession(jsonl(finished(everyTwoSeconds(600, (index) => ({ memoryMB: 200 + index * 0.1 })))));

    assert.equal(summarise(session).overall.memoryGrowthMBPer10Min, 30);
  });

  it('does not call caches filling at the start a leak', () => {
    const session = parseSession(jsonl(finished(everyTwoSeconds(600, (index) => ({ memoryMB: 200 + Math.min(index, 100) })))));

    assert.equal(summarise(session).overall.memoryGrowthMBPer10Min, 0);
  });

  it('says nothing about growth or battery when the run is too short to tell', () => {
    const { overall } = summarise(parseSession(jsonl(finished(everyTwoSeconds(90)))));

    assert.equal(overall.memoryGrowthMBPer10Min, null);
    assert.equal(overall.batteryPercentPerHour, null);
  });

  it('works out battery use from a long run on battery', () => {
    const session = parseSession(jsonl(finished(everyTwoSeconds(900, (index) => ({ batteryPercent: index < 450 ? 80 : 76 })))));

    assert.equal(summarise(session).overall.batteryPercentPerHour, 8);
  });

  it('gives no battery figure when the device was ever charging', () => {
    const session = parseSession(jsonl(finished(everyTwoSeconds(900, (index) => ({ charging: index === 5 })))));

    assert.equal(summarise(session).overall.batteryPercentPerHour, null);
  });

  it('keeps the hottest state reached and when it got there', () => {
    const session = parseSession(jsonl(finished([sample(2000), sample(4000, { thermal: 'serious' }), sample(6000, { thermal: 'fair' })])));

    assert.deepEqual(summarise(session).overall.thermal, { worst: 'serious', reachedAtMs: 4000 });
  });

  it('leaves out what a device could not measure', () => {
    const session = parseSession(jsonl(finished([sample(2000, { memoryMB: null, cpuPercent: null, frames: null })])));

    const { overall } = summarise(session);

    assert.equal(overall.memoryPeakMB, null);
    assert.equal(overall.cpuMeanPercent, null);
    assert.equal(overall.frameP95Ms, null);
    assert.equal(overall.hitchMsPerSecond, null);
  });
});

describe('what makes a run untrustworthy', () => {
  const problems = (records: Parameters<typeof jsonl>[0]) => summarise(parseSession(jsonl(records))).problems;

  it('has nothing to say about a clean run on a real device', () => {
    assert.deepEqual(problems(finished(everyTwoSeconds(3))), []);
  });

  for (const [name, records, expected] of [
    ['a debug build', finished([sample(2000)], { release: false }), /debug build/],
    ['a simulator', finished([sample(2000)], { device: { ...start().device!, simulator: true } }), /simulator/],
    ['a run that never finished', [start(), sample(2000)], /did not finish/],
    ['a cancelled run', [start(), sample(2000), { type: 'end', t: 2000, reason: 'cancelled' }], /cancelled/],
    ['a step nothing answered', finished([sample(2000)], {}, [{ type: 'event', t: 1, name: 'command-missed', detail: 'reader-next' }]), /reader-next/],
    ['low power mode', finished([sample(2000, { lowPowerMode: true })]), /Low Power Mode/],
    ['no samples at all', finished([]), /no samples/],
  ] as const) {
    it(`warns about ${name}`, () => {
      assert.match(problems([...records] as never).join('\n'), expected);
    });
  }
});

describe('checkBudgets', () => {
  const summary = summarise(parseSession(jsonl(finished([sample(2000, { memoryMB: 400, thermal: 'fair' })]))));

  it('passes a figure exactly on its limit and fails one past it', () => {
    assert.equal(checkBudgets(summary, { memoryPeakMB: 400 }).find((line) => line.metric === 'memoryPeakMB')?.state, 'pass');
    assert.equal(checkBudgets(summary, { memoryPeakMB: 399 }).find((line) => line.metric === 'memoryPeakMB')?.state, 'fail');
  });

  it('never passes a figure that was not measured', () => {
    assert.equal(checkBudgets(summary, { memoryGrowthMBPer10Min: 10 })[0].state, 'not-measured');
  });

  it('orders heat from cool to critical', () => {
    assert.equal(checkBudgets(summary, { thermalWorst: 'fair' })[0].state, 'pass');
    assert.equal(checkBudgets(summary, { thermalWorst: 'nominal' })[0].state, 'fail');
  });
});

describe('runPassed', () => {
  const passed = (records: Parameters<typeof jsonl>[0], budgets: Parameters<typeof checkBudgets>[1]) => {
    const summary = summarise(parseSession(jsonl(records)));
    return runPassed(summary, checkBudgets(summary, budgets));
  };

  it('passes a finished run inside its budgets', () => {
    assert.equal(passed(finished([sample(2000)]), { hitchMsPerSecond: 5 }), true);
  });

  it('lets a short run off the figures only a long run can give', () => {
    assert.equal(passed(finished([sample(2000)]), { hitchMsPerSecond: 5, memoryGrowthMBPer10Min: 10 }), true);
  });

  for (const [name, records] of [
    ['missed a budget', finished([sample(2000, { frames: { count: 10, histogram: { '100': 10 }, hitchMs: 800, worstMs: 100 } })])],
    ['could not time frames', finished([sample(2000, { frames: null })])],
    ['timed no frames at all', finished([sample(2000, { frames: { count: 0, histogram: {}, hitchMs: 0, worstMs: 0 } })])],
    ['has no samples', finished([])],
    ['never finished', [start(), sample(2000)]],
  ] as const) {
    it(`fails a run that ${name}`, () => {
      assert.equal(passed([...records], { hitchMsPerSecond: 5 }), false);
    });
  }
});

describe('compareRuns', () => {
  const run = (memoryMB: number, opening = {}) => summarise(parseSession(jsonl(finished([sample(2000, { memoryMB })], opening))));

  it('sets the middle run of each side against the other, so one odd run does not decide it', () => {
    const lines = compareRuns([run(200), run(202), run(900)], [run(260), run(261), run(100)]);

    const memory = lines.find((line) => line.metric === 'memoryPeakMB');
    assert.deepEqual([memory?.before, memory?.after, memory?.verdict], [202, 260, 'worse']);
  });

  it('calls a small wobble the same', () => {
    assert.equal(compareRuns([run(200)], [run(208)]).find((line) => line.metric === 'memoryPeakMB')?.verdict, 'same');
  });

  it('notices an improvement', () => {
    assert.equal(compareRuns([run(300)], [run(200)]).find((line) => line.metric === 'memoryPeakMB')?.verdict, 'better');
  });

  const launched = (launchMs: number, launchKind?: string) => run(200, { launchMs, ...(launchKind ? { launchKind } : {}) });
  const launchLine = (before: ReturnType<typeof run>[], after: ReturnType<typeof run>[]) =>
    compareRuns(before, after).find((line) => line.metric === 'launchMs');

  it('compares launches that opened the same way', () => {
    assert.equal(launchLine([launched(6200, 'full')], [launched(2300, 'full')])?.verdict, 'better');
  });

  for (const [name, before, after] of [
    ['one side opened with the full animation', [launched(6200, 'full')], [launched(2300, 'quick')]],
    ['one run of a side did', [launched(2300, 'quick')], [launched(6200, 'full'), launched(2300, 'quick')]],
    ['one side is too old to say', [launched(6200)], [launched(2300, 'quick')]],
  ] as const) {
    it(`gives no verdict on launch time when ${name}, but still compares the rest`, () => {
      assert.deepEqual(launchLine([...before], [...after]), { metric: 'launchMs', before: null, after: null, verdict: 'not-measured' });
      assert.equal(compareRuns([...before], [...after]).find((line) => line.metric === 'memoryPeakMB')?.verdict, 'same');
    });
  }

  for (const [name, opening] of [
    ['a different device', { device: { ...start().device!, model: 'iPhone18,1' } }],
    ['a different scenario', { scenario: 'reader-loop' }],
    ['a different length', { minutes: 30 }],
    ['a simulator of the same model', { device: { ...start().device!, simulator: true } }],
  ] as const) {
    it(`refuses to compare runs from ${name}`, () => {
      assert.throws(() => compareRuns([run(200)], [run(200, opening)]), /not alike/);
    });
  }

  for (const [name, records] of [
    ['crashed', [start(), sample(2000)]],
    ['has no samples', finished([])],
  ] as const) {
    it(`refuses a run that ${name}, which would look better for having done less`, () => {
      assert.throws(() => compareRuns([run(200)], [summarise(parseSession(jsonl([...records])))]), /did not finish/);
    });
  }
});

describe('a device that began the run warm', () => {
  it('is called out, because it had less far to go before slowing down', () => {
    const session = parseSession(jsonl(finished([sample(2000, { thermal: 'fair' })])));

    assert.match(summarise(session).problems.join('\n'), /already warm \(fair\)/);
  });
});
