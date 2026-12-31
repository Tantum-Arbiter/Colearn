import React from 'react';
import { act, render, renderHook } from '@testing-library/react-native';
import { COLD_PAGE_FRAMES, EnhancedPageTransition } from '@/components/ui/enhanced-page-transition';
import { PagesAtRest, PageShowing, usePageShowing } from '@/contexts/page-showing-context';
import { PageWindowProvider } from '@/contexts/page-window-context';
import { PAGE_TRANSITION_DURATION_MS } from '@/constants/page-transition';
import { useAmbientLoop, useSettledAfterTransition } from '@/hooks/use-ambient-animation';

jest.mock('react-native-safe-area-context', () => {
  const { createContext } = require('react');
  return { SafeAreaInsetsContext: createContext(null), useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 20, left: 0 }) };
});

const seen: Record<string, boolean> = {};
const draws: Record<string, number> = {};
const Page = React.memo(function Page({ name }: { name: string }) {
  seen[name] = usePageShowing();
  draws[name] = (draws[name] ?? 0) + 1;
  return null;
});
const PAGES = { main: <Page name="main" />, stories: <Page name="stories" /> };

const app = (page: string, bookOpen = false, covered = false) => (
  <PageWindowProvider bookOpen={bookOpen} covered={covered}>
    <EnhancedPageTransition duration={PAGE_TRANSITION_DURATION_MS} currentPage={page} pages={PAGES} prewarm={['stories']} prewarmAfterMs={0} />
  </PageWindowProvider>
);

describe('whether a page is really showing', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    [seen, draws].forEach((record) => Object.keys(record).forEach((key) => delete record[key]));
  });
  afterEach(() => jest.useRealTimers());

  it('is true for anything drawn outside the pages', () => {
    expect(renderHook(() => usePageShowing()).result.current).toBe(true);
  });

  it('is true only for the page on screen, and moves with it', () => {
    const tree = render(app('main'));
    act(() => { jest.advanceTimersByTime(10); });
    expect(seen).toEqual({ main: true, stories: false });

    tree.rerender(app('stories'));
    act(() => { jest.advanceTimersByTime(PAGE_TRANSITION_DURATION_MS); });
    expect(seen).toEqual({ main: false, stories: true });
  });

  it('stays true for the page being left until it has slid right away', () => {
    const tree = render(app('main'));
    tree.rerender(app('stories'));
    act(() => { jest.advanceTimersByTime(PAGE_TRANSITION_DURATION_MS - 1); });
    expect(seen).toEqual({ main: true, stories: true });

    act(() => { jest.advanceTimersByTime(1); });
    expect(seen.main).toBe(true);
    act(() => { jest.advanceTimersByTime(16 * COLD_PAGE_FRAMES + 16); });
    expect(seen.main).toBe(false);
  });

  it('is true again for a page left and come back to within one slide', () => {
    const tree = render(app('main'));
    tree.rerender(app('stories'));
    act(() => { jest.advanceTimersByTime(PAGE_TRANSITION_DURATION_MS / 2); });
    tree.rerender(app('main'));
    act(() => { jest.advanceTimersByTime(PAGE_TRANSITION_DURATION_MS * 2); });

    expect(seen).toEqual({ main: true, stories: false });
  });

  it('stays true while a book opens, is false once it covers the page, and comes back only when the book has gone', () => {
    const tree = render(app('main'));

    tree.rerender(app('main', true, false));
    expect(seen.main).toBe(true);
    tree.rerender(app('main', true, true));
    expect(seen.main).toBe(false);
    tree.rerender(app('main', true, false));
    expect(seen.main).toBe(false);
    tree.rerender(app('main', false, false));
    expect(seen.main).toBe(true);
  });

  it('draws a page twice for a whole book: once to stop and once to start again', () => {
    const tree = render(app('main'));
    const before = draws.main;
    tree.rerender(app('main', true, false));
    tree.rerender(app('main', true, true));
    tree.rerender(app('main', true, false));
    tree.rerender(app('main', false, false));

    expect(draws.main - before).toBe(2);
  });

  it('lets a page rest for a second book as well', () => {
    const tree = render(app('main'));
    tree.rerender(app('main', true, true));
    tree.rerender(app('main', false, false));
    tree.rerender(app('main', true, true));

    expect(seen.main).toBe(false);
  });
});

describe('the animations of a page that is not showing', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const inside = (showing: boolean, atRest: boolean) =>
    function Inside({ children }: { children: React.ReactNode }) {
      return <PagesAtRest.Provider value={atRest}><PageShowing.Provider value={showing}>{children}</PageShowing.Provider></PagesAtRest.Provider>;
    };

  it.each([
    ['showing', true, false, true],
    ['off screen', false, false, false],
    ['behind a book', true, true, false],
  ])('a page %s', (_, showing, atRest, moves) => {
    const start = jest.fn();
    const value = { value: 0 } as never;
    const wrapper = inside(showing, atRest);
    const { result } = renderHook(() => {
      useAmbientLoop(true, value, start, 0, 100);
      return useSettledAfterTransition(true, 100);
    }, { wrapper });
    act(() => { jest.advanceTimersByTime(100); });

    expect(result.current).toBe(moves);
    expect(start).toHaveBeenCalledTimes(moves ? 1 : 0);
  });
});
