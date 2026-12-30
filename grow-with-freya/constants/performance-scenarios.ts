import type { PerfScenario, PerfStep } from '@/modules/device-performance';

export type PerformanceCommand = 'open' | 'depart' | 'come-back' | 'read' | 'reader-begin' | 'reader-next' | 'reader-close';

interface PerformanceStep extends PerfStep {
  command: PerformanceCommand;
}

interface PerformanceScenario extends PerfScenario {
  steps: readonly PerformanceStep[];
}

const PAGE_REST_MS = 5000;
const VOYAGE_MS = 12000;
const BOOK_OPENS_MS = 5000;
const INSTRUMENT_PICKED_MS = 3000;
const PAGE_READ_MS = 4000;
const READER_TURNS = 6;
const TOUR_STORY = 'snuggle-little-wombat';

const readABook: PerformanceStep[] = [
  { command: 'read', argument: TOUR_STORY, waitMs: BOOK_OPENS_MS },
  { command: 'reader-begin', waitMs: INSTRUMENT_PICKED_MS },
  ...Array.from({ length: READER_TURNS }, (): PerformanceStep => ({ command: 'reader-next', waitMs: PAGE_READ_MS })),
  { command: 'reader-close', waitMs: PAGE_REST_MS },
];

const seeThePages: PerformanceStep[] = [
  { command: 'open', argument: 'stories', waitMs: PAGE_REST_MS },
  { command: 'open', argument: 'main', waitMs: PAGE_REST_MS },
  { command: 'depart', waitMs: VOYAGE_MS },
  { command: 'come-back', waitMs: VOYAGE_MS },
];

export const PERFORMANCE_SCENARIOS: Record<string, PerformanceScenario> = {
  'app-tour': { steps: [...seeThePages, ...readABook] },
  'reader-loop': { steps: readABook },
  'home-idle': { steps: [] },
  'by-hand': { steps: [] },
};
