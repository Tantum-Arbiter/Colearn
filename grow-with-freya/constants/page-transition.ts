import type { VoyagePhase } from '@/constants/island-voyage';

export const PAGE_TRANSITION_DURATION_MS = 800;
export const SLIDE_AFTER_SECTION_SWITCH_MS = 80;

export const PREWARMED_PAGES = ['stories', 'account'] as const;
export const PIECEMEAL_PAGES = PREWARMED_PAGES;
export const INSTANT_PAGES = ['island'] as const;
const NONE_WHILE_AWAY = [] as const;

export function prewarmedDuring(phase: VoyagePhase): readonly string[] {
  return phase === 'home' ? PREWARMED_PAGES : NONE_WHILE_AWAY;
}
