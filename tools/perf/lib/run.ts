import type { Target } from './devices.ts';
import { parseSession, type Session } from './session.ts';

export interface RunPlan {
  scenario: string;
  minutes: number;
  sessionId: string;
  seed?: string;
  destination: string;
}

export interface RunDependencies {
  target: Target;
  sleep: (ms: number) => Promise<void>;
  readFile: (file: string) => string;
  say: (line: string) => void;
}

const SEED_SETTLES_MS = 8000;
const APP_OPENS_MS = 15_000;
const CHECK_EVERY_MS = 5000;
const CHECKS = 12;

export async function performRun(plan: RunPlan, { target, sleep, readFile, say }: RunDependencies): Promise<Session> {
  if (plan.seed) {
    say('Putting the app into its starting state');
    await target.launch(plan.seed);
    await sleep(SEED_SETTLES_MS);
  }

  say(`Running ${plan.scenario} for ${plan.minutes} min. Leave the device alone until it is done.`);
  await target.launch(new URLSearchParams({
    perf: plan.scenario, perfMinutes: String(plan.minutes), perfId: plan.sessionId,
  }).toString());
  await sleep(plan.minutes * 60_000 + APP_OPENS_MS);

  let latest: Session | null = null;
  let trouble: string | null = null;
  for (let check = 0; check < CHECKS; check += 1) {
    trouble = await target.fetch(plan.sessionId, plan.destination);
    if (!trouble) {
      latest = parseSession(readFile(plan.destination));
      if (latest.end) return latest;
    }
    await sleep(CHECK_EVERY_MS);
  }
  if (latest) return latest;

  throw new Error(
    `No recording came back. Check that the installed app was built with EXPO_PUBLIC_E2E=1 and reached its home page. The last attempt said: ${trouble}`
  );
}
