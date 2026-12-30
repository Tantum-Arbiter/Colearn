import React from 'react';
import { StyleSheet } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { cancelAnimation, withRepeat } from 'react-native-reanimated';
import { StarBackground } from '@/components/ui/star-background';
import { PagesAtRest, PageShowing } from '@/contexts/page-showing-context';

const sky = (showing: boolean, atRest = false) => (
  <PagesAtRest.Provider value={atRest}><PageShowing.Provider value={showing}><StarBackground /></PageShowing.Provider></PagesAtRest.Provider>
);
const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

describe('StarBackground', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());

  it('twinkles once the page has slid in', () => {
    render(<StarBackground />);
    wait(599);
    expect(withRepeat).not.toHaveBeenCalled();
    wait(1);
    expect(withRepeat).toHaveBeenCalledTimes(1);
  });

  it('twinkles at once when it is not asked to wait', () => {
    render(<StarBackground deferAnimation={false} />);
    wait(0);

    expect(withRepeat).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['its page is off screen', false, false],
    ['a book covers it', true, true],
  ])('never starts while %s', (_, showing, atRest) => {
    render(sky(showing, atRest));
    wait(60_000);

    expect(withRepeat).not.toHaveBeenCalled();
  });

  it('stops when its page leaves, and when it is taken away', () => {
    const tree = render(sky(true));
    wait(600);
    (cancelAnimation as jest.Mock).mockClear();
    tree.rerender(sky(false));
    expect(cancelAnimation).toHaveBeenCalled();

    tree.rerender(sky(true));
    wait(600);
    (cancelAnimation as jest.Mock).mockClear();
    tree.unmount();
    expect(cancelAnimation).toHaveBeenCalled();
  });

  it('keeps the same fifteen stars when the page comes and goes', () => {
    const stars = (tree: ReturnType<typeof render>) => tree.UNSAFE_root
      .findAll((node: any) => StyleSheet.flatten(node.props.style)?.backgroundColor === '#FFFFFF')
      .map((node: any) => StyleSheet.flatten(node.props.style)).map(({ opacity }: any) => opacity);
    let step = 0;
    const random = jest.spyOn(Math, 'random').mockImplementation(() => (step = (step + 1) % 97) / 97);
    const tree = render(sky(true));
    const before = stars(tree);
    tree.rerender(sky(false));

    expect(new Set(before).size).toBe(15);
    expect(stars(tree)).toEqual(before);
    random.mockRestore();
  });
});
