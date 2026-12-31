/**
 * Tests for the splash's sky. It is the home page's sky a moment early: the
 * splash lifts away over the home page, so anything one has and the other
 * lacks would pop in as it goes.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { render, type RenderResult } from '@testing-library/react-native';
import { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { STAR_DRIFT } from '@/constants/splash-sky';
import { SplashSky } from '@/components/splash/splash-sky';
import { NightSky } from '@/components/home/night-sky';

jest.mock('@/hooks/use-ambient-animation', () => ({ useSettledAfterTransition: (active: boolean) => active }));
jest.mock('@/hooks/use-reduced-motion', () => ({ useReducedMotion: () => true }));

const WIDTH = 402;
const HEIGHT = 874;

function byTestId(view: RenderResult, testID: string) {
  return view.UNSAFE_queryAllByProps({ testID }).filter((node) => node.props.style !== undefined);
}

function flat(view: RenderResult, testID: string) {
  return StyleSheet.flatten(byTestId(view, testID)[0].props.style);
}

function renderSplash(timeOfDay: 'night' | 'day' = 'night') {
  return render(<SplashSky width={WIDTH} height={HEIGHT} timeOfDay={timeOfDay} playing={false} reduceMotion />);
}

describe('SplashSky', () => {
  it.each(['night', 'day'] as const)('should stand the same painted planet at its foot as the home page`s %s sky does', (timeOfDay) => {
    const splash = renderSplash(timeOfDay);
    const home = render(<NightSky width={WIDTH} height={HEIGHT} timeOfDay={timeOfDay} />);

    expect(flat(splash, 'splash-horizon')).toEqual(flat(home, 'home-horizon'));
    expect(flat(splash, 'splash-horizon-planet')).toEqual(flat(home, 'home-horizon-planet'));
    expect(byTestId(splash, 'splash-horizon-planet')[0].props.source).toBe(byTestId(home, 'home-horizon-planet')[0].props.source);
  });

  it('should stand the planet over its drifting stars', () => {
    const view = renderSplash();
    const names = ['star-field', 'splash-horizon'];

    const order = view.UNSAFE_root
      .findAll((node) => names.includes(node.props.testID as string))
      .map((node) => node.props.testID as string)
      .filter((name, index, all) => all.indexOf(name) === index);

    expect(order).toEqual(names);
  });

  it('should already have its stars where the home page has them on a quick opening, with nothing streaking past', () => {
    (useAnimatedStyle as unknown as jest.Mock).mockImplementation((worklet: () => unknown) => worklet());
    (useSharedValue as unknown as jest.Mock).mockImplementation((initial: number = 0) => React.useRef({ value: initial }).current);
    const sky = (playing: boolean, quick: boolean) => (
      <SplashSky width={WIDTH} height={HEIGHT} timeOfDay="night" playing={playing} reduceMotion={false} quick={quick} />
    );
    const drawn = (quick: boolean) => {
      const view = render(sky(false, false));
      view.rerender(sky(false, quick));
      const before = rises(view);
      view.rerender(sky(true, quick));

      return { view, before };
    };
    function rises(view: RenderResult) {
      return view.UNSAFE_root
        .findAll((node) => Array.isArray(StyleSheet.flatten(node.props.style)?.transform))
        .flatMap((node) => StyleSheet.flatten(node.props.style).transform as { translateY?: number }[])
        .flatMap(({ translateY }) => (translateY === undefined ? [] : [translateY]));
    }

    const quick = drawn(true);
    const full = drawn(false);
    (useAnimatedStyle as unknown as jest.Mock).mockImplementation(() => ({}));
    (useSharedValue as unknown as jest.Mock).mockImplementation((initial: number = 0) => ({ value: initial }));

    expect(full.before).toContain(STAR_DRIFT.risePx);
    expect(quick.before).not.toContain(STAR_DRIFT.risePx);
    expect(byTestId(quick.view, 'star-field').length).toBeGreaterThan(0);
    expect(byTestId(quick.view, 'splash-shooting-star')).toHaveLength(0);
    expect(byTestId(full.view, 'splash-shooting-star').length).toBeGreaterThan(0);
  });
});
