import { cpuPercent, frameStats, lagTracker } from './stats';
import type { NativePerformance, PerfEndReason } from './types';

const RECORD_VERSION = 1;
const JS_TICK_MS = 100;
const DEFAULT_SAMPLE_EVERY_MS = 2000;

export interface PerfRun {
  sessionId: string;
  scenario: string;
  minutes: number;
  release: boolean;
  launchMs: number | null;
  launchKind?: string | null;
}

export interface PerfRecorder {
  start: (run: PerfRun) => Promise<boolean>;
  stop: (reason: PerfEndReason) => Promise<void>;
  setScreen: (screen: string) => void;
  event: (name: string, detail: string) => void;
}

interface Session {
  id: string;
  startedAt: number;
  spanFrom: number;
  cpu: { at: number; timeMs: number | null };
  lag: ReturnType<typeof lagTracker>;
  sampleTimer?: ReturnType<typeof setInterval>;
  jsTimer?: ReturnType<typeof setInterval>;
  queue: Promise<void>;
}

export function createPerfRecorder(
  native: NativePerformance,
  { sampleEveryMs = DEFAULT_SAMPLE_EVERY_MS }: { sampleEveryMs?: number } = {}
): PerfRecorder {
  let session: Session | null = null;
  let busy = false;
  let screen = 'unknown';

  const write = (to: Session, record: object) => {
    to.queue = to.queue
      .then(() => native.appendLine(to.id, JSON.stringify(record)))
      .catch(() => undefined);
  };

  const read = async (from: Session, t: number, spanMs: number, covered: string, js: object): Promise<object> => {
    try {
      const [sample, frames] = await Promise.all([native.sample(), native.drainFrames()]);
      const { cpuTimeMs, ...readings } = sample;
      const percent = cpuPercent(from.cpu.timeMs, cpuTimeMs, t - from.cpu.at);
      from.cpu = { at: t, timeMs: cpuTimeMs };

      return { type: 'sample', t, spanMs, screen: covered, cpuPercent: percent, ...readings, frames: frameStats(frames), js };
    } catch (error) {
      return { type: 'event', t, name: 'sample-failed', detail: error instanceof Error ? error.message : String(error) };
    }
  };

  const takeSample = (from: Session) => {
    const now = Date.now();
    const spanMs = now - from.spanFrom;
    if (spanMs <= 0) return;
    from.spanFrom = now;

    const reading = read(from, now - from.startedAt, spanMs, screen, from.lag.drain());
    from.queue = from.queue
      .then(async () => native.appendLine(from.id, JSON.stringify(await reading)))
      .catch(() => undefined);
  };

  const sampleRegularly = (from: Session) => {
    clearInterval(from.sampleTimer);
    from.sampleTimer = setInterval(() => takeSample(from), sampleEveryMs);
  };

  return {
    async start(run) {
      if (busy) return false;
      busy = true;

      const device = await native.device().catch(() => null);
      await native.setKeepAwake(true).catch(() => undefined);
      await native.startFrames().catch(() => undefined);
      const baseline = await native.sample().catch(() => null);

      const startedAt = Date.now();
      const opened: Session = {
        id: run.sessionId,
        startedAt,
        spanFrom: startedAt,
        cpu: { at: 0, timeMs: baseline?.cpuTimeMs ?? null },
        lag: lagTracker(JS_TICK_MS, startedAt),
        queue: Promise.resolve(),
      };
      write(opened, {
        type: 'start', version: RECORD_VERSION, ...run, startedAt: new Date(startedAt).toISOString(), device,
      });
      opened.jsTimer = setInterval(() => opened.lag.tick(Date.now()), JS_TICK_MS);
      sampleRegularly(opened);
      session = opened;

      return true;
    },

    async stop(reason) {
      const closing = session;
      if (!closing) return;
      session = null;

      clearInterval(closing.sampleTimer);
      clearInterval(closing.jsTimer);
      takeSample(closing);
      write(closing, { type: 'end', t: Date.now() - closing.startedAt, reason });
      await closing.queue;
      await native.stopFrames().catch(() => undefined);
      await native.setKeepAwake(false).catch(() => undefined);
      busy = false;
    },

    setScreen(next) {
      if (next === screen) return;
      if (session) {
        takeSample(session);
        sampleRegularly(session);
      }
      screen = next;
    },

    event(name, detail) {
      if (session) write(session, { type: 'event', t: Date.now() - session.startedAt, name, detail });
    },
  };
}
