import type { NativeFrames } from './types';

const TWO_FRAMES_MS = 34;

export interface FrameStats {
  count: number;
  histogram: Record<string, number>;
  hitchMs: number;
  worstMs: number;
}

export interface JsStats {
  blockedMs: number;
  worstMs: number;
}

export function frameStats(frames: NativeFrames | null): FrameStats | null {
  if (!frames) return null;

  const histogram: Record<string, number> = {};
  let worstMs = 0;
  for (const interval of frames.intervalsMs) {
    const bucket = String(Math.round(interval));
    histogram[bucket] = (histogram[bucket] ?? 0) + 1;
    worstMs = Math.max(worstMs, interval);
  }

  return { count: frames.intervalsMs.length, histogram, hitchMs: frames.hitchMs, worstMs };
}

export function cpuPercent(beforeMs: number | null, afterMs: number | null, spanMs: number): number | null {
  if (beforeMs === null || afterMs === null || spanMs <= 0 || afterMs < beforeMs) return null;

  return Math.round(((afterMs - beforeMs) / spanMs) * 1000) / 10;
}

export function lagTracker(everyMs: number, startedAt: number) {
  let last = startedAt;
  let blockedMs = 0;
  let worstMs = 0;

  return {
    tick(now: number): void {
      const late = now - last - everyMs;
      last = now;
      if (late <= TWO_FRAMES_MS) return;
      blockedMs += late;
      worstMs = Math.max(worstMs, late);
    },
    drain(): JsStats {
      const drained = { blockedMs, worstMs };
      blockedMs = 0;
      worstMs = 0;

      return drained;
    },
  };
}
