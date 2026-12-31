export type Crossing = 'turn' | 'slide' | 'fade';

export type ShowcaseFrame = {
  id: string;
  book: 'lantern' | 'fox' | null;
};

export const SHOWCASE = {
  pageMs: 2000,
  breakMs: 4200,
  slideMs: 950,
} as const;

export const SHOWCASE_FRAMES: readonly ShowcaseFrame[] = [
  { id: 'lantern-9', book: 'lantern' },
  { id: 'lantern-10', book: 'lantern' },
  { id: 'lantern-11', book: 'lantern' },
  { id: 'break-a', book: null },
  { id: 'fox-1', book: 'fox' },
  { id: 'fox-2', book: 'fox' },
  { id: 'fox-3', book: 'fox' },
  { id: 'break-b', book: null },
];

export function crossing(from: ShowcaseFrame, to: ShowcaseFrame, still: boolean): Crossing {
  if (still) return 'fade';
  return from.book && from.book === to.book ? 'turn' : 'slide';
}

export function restFor(frame: ShowcaseFrame): number {
  return frame.book ? SHOWCASE.pageMs : SHOWCASE.breakMs;
}
