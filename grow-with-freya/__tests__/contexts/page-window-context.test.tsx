import React from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { ORIENTATION_SETTLE_TIMEOUT_MS } from '@/hooks/use-story-orientation';
import { PageWindowProvider, usePageWindow } from '@/contexts/page-window-context';
import { EnhancedPageTransition } from '@/components/ui/enhanced-page-transition';

let mockInsets = { top: 48, right: 0, bottom: 34, left: 0 };

jest.mock('react-native-safe-area-context', () => {
  const { createContext, useContext } = require('react');
  const SafeAreaInsetsContext = createContext(null);
  return { SafeAreaInsetsContext, useSafeAreaInsets: () => useContext(SafeAreaInsetsContext) ?? { ...mockInsets } };
});

const UPRIGHT = { window: { width: 414, height: 896 }, insets: { top: 48, right: 0, bottom: 34, left: 0 } };
const TURNED = { window: { width: 896, height: 414 }, insets: { top: 0, right: 48, bottom: 21, left: 48 } };
const NO_INSETS = { top: 20, right: 0, bottom: 0, left: 0 };
const NO_NOTCH = { window: { width: 375, height: 667 }, insets: NO_INSETS };
const NO_NOTCH_TURNED = { window: { width: 667, height: 375 }, insets: { ...NO_INSETS, top: 0 } };
const TABLET = { window: { width: 834, height: 1194 }, insets: { top: 24, right: 0, bottom: 20, left: 0 } };
const MINI = { window: { width: 744, height: 1133 }, insets: { top: 24, right: 0, bottom: 20, left: 0 } };
const MINI_TURNED = { window: { width: 1133, height: 744 }, insets: { top: 24, right: 0, bottom: 20, left: 0 } };
const TABLET_TURNED = { window: { width: 1194, height: 834 }, insets: { top: 24, right: 0, bottom: 20, left: 0 } };

type Screen = typeof UPRIGHT;
const show = (screen: Screen) => {
  mockInsets = screen.insets;
  Object.defineProperty(document.documentElement, 'clientWidth', { value: screen.window.width, configurable: true });
  Object.defineProperty(document.documentElement, 'clientHeight', { value: screen.window.height, configurable: true });
  act(() => { window.dispatchEvent(new Event('resize')); });
};

let seen: Screen;
function Page() {
  const { useSafeAreaInsets } = require('react-native-safe-area-context');
  seen = { window: usePageWindow(), insets: useSafeAreaInsets() };
  return null;
}

const pages = (bookOpen: boolean) => <PageWindowProvider bookOpen={bookOpen}><Page /></PageWindowProvider>;

describe('the pages behind an open book', () => {
  afterAll(() => show({ window: { width: 0, height: 0 }, insets: UPRIGHT.insets }));

  it.each([
    ['a phone turned by the book keeps the pages upright', UPRIGHT, TURNED, true, UPRIGHT],
    ['a phone turned with no book open follows the turn', UPRIGHT, TURNED, false, TURNED],
    ['a tablet turned while reading follows the turn', TABLET, TABLET_TURNED, true, TABLET_TURNED],
    ['a phone with no notch keeps the pages upright too', NO_NOTCH, NO_NOTCH_TURNED, true, NO_NOTCH],
    ['a phone that has not turned yet is left as it is', UPRIGHT, UPRIGHT, true, UPRIGHT],
  ])('%s', (_, before, after, bookOpen, expected) => {
    show(before);
    const tree = render(pages(bookOpen));
    show(after);
    tree.rerender(pages(bookOpen));

    expect(seen).toEqual(expected);
  });

  it('holds from the moment the safe areas move, before the window has', () => {
    show(UPRIGHT);
    const tree = render(pages(true));
    show({ window: UPRIGHT.window, insets: TURNED.insets });
    tree.rerender(pages(true));

    expect(seen).toEqual(UPRIGHT);
  });

  it('keeps the upright safe areas when a phone with no notch loses its top one before the window turns', () => {
    show(NO_NOTCH);
    const tree = render(pages(true));
    show({ window: NO_NOTCH.window, insets: NO_NOTCH_TURNED.insets });
    tree.rerender(pages(true));
    show(NO_NOTCH_TURNED);
    tree.rerender(pages(true));

    expect(seen).toEqual(NO_NOTCH);
  });

  it('keeps holding after the book has closed until the phone is upright again', () => {
    show(UPRIGHT);
    const tree = render(pages(true));
    show(TURNED);
    tree.rerender(pages(true));
    tree.rerender(pages(false));
    expect(seen).toEqual(UPRIGHT);

    const upright = { window: { width: 414, height: 890 }, insets: UPRIGHT.insets };
    show(upright);
    tree.rerender(pages(false));
    expect(seen).toEqual(upright);

    show(TURNED);
    tree.rerender(pages(false));
    expect(seen).toEqual(TURNED);
  });

  it('follows a small iPad as it turns while a book is open', () => {
    const platform = Platform as { OS: string; isPad?: boolean };
    const before = { OS: platform.OS, isPad: platform.isPad };
    Object.assign(platform, { OS: 'ios', isPad: true });
    try {
      show(MINI);
      const tree = render(pages(true));
      show(MINI_TURNED);
      tree.rerender(pages(true));

      expect(seen).toEqual(MINI_TURNED);
    } finally {
      Object.assign(platform, before);
    }
  });

  it.each([
    ['sideways behind a book moving on a phone', TURNED, true, false, 0],
    ['upright behind a book moving on a phone', UPRIGHT, true, false, 1],
    ['sideways on a phone with no book', TURNED, false, false, 1],
    ['sideways behind a book moving on a tablet', TABLET_TURNED, true, false, 1],
    ['under a book that fills a tablet', TABLET_TURNED, true, true, 0],
    ['under a book that fills an upright tablet', TABLET, true, true, 0],
  ])('draws the pages or not: %s', (_, screen, bookOpen, covered, opacity) => {
    const app = () => <PageWindowProvider bookOpen={bookOpen} covered={covered}><Page /></PageWindowProvider>;
    show(Math.min(screen.window.width, screen.window.height) < 768 ? UPRIGHT : TABLET);
    const tree = render(app());
    show(screen);
    tree.rerender(app());
    const [stage] = tree.UNSAFE_root.findAll((n: any) => n.props.testID === 'page-window');

    expect(StyleSheet.flatten(stage.props.style)).toEqual({ flex: 1, opacity });
  });

  const SPLIT = { window: { width: 412, height: 380 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } };
  const CURVED = { window: { width: 412, height: 900 }, insets: { top: 40, right: 12, bottom: 24, left: 12 } };
  const opacityOf = (tree: ReturnType<typeof render>) =>
    (StyleSheet.flatten(tree.UNSAFE_root.findAll((n: any) => n.props.testID === 'page-window')[0].props.style) as { opacity: number }).opacity;

  it.each([
    ['a split-screen pane wider than it is tall', SPLIT],
    ['a curved screen with side insets when upright', CURVED],
  ])('never hides the pages on %s, where a book does not turn anything', (_, screen) => {
    show(screen);
    const tree = render(pages(true));
    expect(opacityOf(tree)).toBe(1);

    tree.rerender(pages(false));
    expect(opacityOf(tree)).toBe(1);
    expect(seen).toEqual(screen);
  });

  it('brings the pages back if a phone never turns upright after the book closes', () => {
    jest.useFakeTimers();
    try {
      show(UPRIGHT);
      const tree = render(pages(true));
      show(TURNED);
      tree.rerender(pages(true));
      act(() => { jest.advanceTimersByTime(60_000); });
      expect(opacityOf(tree)).toBe(0);

      tree.rerender(pages(false));
      act(() => { jest.advanceTimersByTime(ORIENTATION_SETTLE_TIMEOUT_MS - 1); });
      expect(opacityOf(tree)).toBe(0);
      act(() => { jest.advanceTimersByTime(1); });

      expect(opacityOf(tree)).toBe(1);
      expect(seen).toEqual(TURNED);
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps holding while the safe areas are still sideways after the window has turned back', () => {
    show(UPRIGHT);
    const tree = render(pages(true));
    show(TURNED);
    tree.rerender(pages(true));
    show({ window: UPRIGHT.window, insets: TURNED.insets });
    tree.rerender(pages(false));

    expect(seen).toEqual(UPRIGHT);
    expect(opacityOf(tree)).toBe(0);
  });

  it('holds for the next book after having had to let go of the last one', () => {
    jest.useFakeTimers();
    try {
      show(UPRIGHT);
      const tree = render(pages(true));
      show(TURNED);
      tree.rerender(pages(false));
      act(() => { jest.advanceTimersByTime(ORIENTATION_SETTLE_TIMEOUT_MS); });
      expect(seen).toEqual(TURNED);

      show(UPRIGHT);
      tree.rerender(pages(true));
      show(TURNED);
      tree.rerender(pages(false));

      expect(seen).toEqual(UPRIGHT);
      expect(opacityOf(tree)).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('follows a change of window where nothing holds it', () => {
    show(UPRIGHT);
    render(<Page />);
    show(TURNED);

    expect(seen.window).toEqual(TURNED.window);
  });

  it('does not draw the pages again when a book opens before the phone turns', () => {
    let draws = 0;
    const Counted = React.memo(function Counted() {
      usePageWindow();
      draws += 1;
      return null;
    });
    const counted = <Counted />;
    show(UPRIGHT);
    const tree = render(<PageWindowProvider bookOpen={false}>{counted}</PageWindowProvider>);
    tree.rerender(<PageWindowProvider bookOpen>{counted}</PageWindowProvider>);
    show(TURNED);
    tree.rerender(<PageWindowProvider bookOpen>{counted}</PageWindowProvider>);

    expect(draws).toBe(1);
  });

  it('follows the screen again once the book is closed and it is upright', () => {
    show(UPRIGHT);
    const tree = render(pages(true));
    show(TURNED);
    tree.rerender(pages(true));
    const upright = { window: { width: 414, height: 890 }, insets: { top: 50, right: 0, bottom: 34, left: 0 } };
    show(upright);
    tree.rerender(pages(false));

    expect(seen).toEqual(upright);
  });

  it('uses the plain window where nothing holds it', () => {
    show(TURNED);
    render(<Page />);

    expect(seen.window).toMatchObject(TURNED.window);
  });

  it('gives the pages a frame of the upright size, and lets it fill again afterwards', () => {
    const frame = (tree: ReturnType<typeof render>) =>
      StyleSheet.flatten(tree.UNSAFE_root.findAll((n: any) => n.props.testID === 'page-transition-backdrop')[0].props.style) as Record<string, unknown>;
    const app = (bookOpen = true) => <PageWindowProvider bookOpen={bookOpen}><EnhancedPageTransition currentPage="main" pages={{ main: <Text>home</Text> }} /></PageWindowProvider>;
    show(UPRIGHT);
    const tree = render(app(false));
    expect(frame(tree).flex).toBe(1);

    act(() => tree.rerender(app()));
    show(TURNED);
    act(() => tree.rerender(app()));
    expect(frame(tree)).toMatchObject({ flex: 0, width: 414, height: 896 });
    ['page-transition-gap-sky', 'page-transition-clouds'].forEach((testID) => {
      const [between] = tree.UNSAFE_root.findAll((n: any) => n.props.testID === testID && n.props.mainOffset !== undefined);
      expect(between.props).toMatchObject({ width: 414, height: 896 });
    });

    show(UPRIGHT);
    act(() => tree.rerender(app(false)));
    expect(frame(tree).flex).toBe(1);
  });
});
