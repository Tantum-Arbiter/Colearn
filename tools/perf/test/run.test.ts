import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { performRun } from '../lib/run.ts';
import { finished, jsonl, sample, start } from './fixtures.ts';

const plan = { scenario: 'app-tour', minutes: 5, sessionId: 'a1', seed: 'e2e=1', destination: '/out/a1.jsonl' };

function world(files: string[]) {
  const launched: string[] = [];
  const waited: number[] = [];
  let read = -1;
  return {
    launched, waited,
    deps: {
      target: { launch: async (query: string) => { launched.push(query); }, fetch: async () => { read += 1; return read < files.length ? null : 'no such file'; } },
      sleep: async (ms: number) => { waited.push(ms); },
      readFile: () => files[Math.min(read, files.length - 1)],
      say: () => undefined,
    },
  };
}

describe('performRun', () => {
  it('seeds, starts again with the scenario, and leaves the device alone until the time is up', async () => {
    const { deps, launched, waited } = world([jsonl(finished([sample(2000)]))]);

    const session = await performRun(plan, deps);

    assert.deepEqual(launched, ['e2e=1', 'perf=app-tour&perfMinutes=5&perfId=a1']);
    assert.ok(waited[1] >= 5 * 60_000);
    assert.equal(session.end?.reason, 'completed');
  });

  it('waits for the closing line when the first copy is early', async () => {
    const early = jsonl([start(), sample(2000)]);
    const { deps } = world([early, early, jsonl(finished([sample(2000)]))]);

    assert.equal((await performRun(plan, deps)).end?.reason, 'completed');
  });

  it('returns what there is when the app died part way', async () => {
    const { deps } = world(Array.from({ length: 50 }, () => jsonl([start(), sample(2000)])));

    assert.equal((await performRun(plan, deps)).end, null);
  });

  it('explains itself when no recording ever appears', async () => {
    const { deps } = world([]);

    await assert.rejects(performRun(plan, deps), /EXPO_PUBLIC_E2E=1[\s\S]*no such file/);
  });
});
