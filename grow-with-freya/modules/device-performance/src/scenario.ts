import { sendPerfCommand } from './commands';
import type { PerfEndReason, PerfStep } from './types';

export interface PerfScenarioOptions {
  steps: readonly PerfStep[];
  durationMs: number;
  onEvent: (name: string, detail: string) => void;
}

export interface PerfScenarioRun {
  done: Promise<PerfEndReason>;
  cancel: () => void;
}

export function runPerfScenario({ steps, durationMs, onEvent }: PerfScenarioOptions): PerfScenarioRun {
  let finish: (reason: PerfEndReason) => void = () => undefined;
  let stepTimer: ReturnType<typeof setTimeout> | undefined;
  let position = 0;
  let round = 0;

  const done = new Promise<PerfEndReason>((resolve) => {
    finish = resolve;
  });

  const end = (reason: PerfEndReason) => {
    clearTimeout(stepTimer);
    clearTimeout(endTimer);
    finish(reason);
  };

  const send = (step: PerfStep) => {
    try {
      if (!sendPerfCommand(step.command, step.argument)) onEvent('command-missed', step.command);
    } catch (error) {
      onEvent('command-failed', `${step.command}: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const takeStep = () => {
    if (position === 0) onEvent('round', String(++round));
    const step = steps[position];
    position = (position + 1) % steps.length;
    send(step);
    stepTimer = setTimeout(takeStep, step.waitMs);
  };

  const endTimer = setTimeout(() => end('completed'), durationMs);
  if (steps.length > 0) takeStep();

  return { done, cancel: () => end('cancelled') };
}
