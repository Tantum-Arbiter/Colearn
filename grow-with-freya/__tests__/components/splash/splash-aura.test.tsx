import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { useAnimatedStyle, useSharedValue, withRepeat, withSequence } from 'react-native-reanimated';
import { SplashAura } from '@/components/splash/splash-aura';
import { SPLASH_GLOW, SPLASH_MOTES } from '@/constants/splash-sky';

const animatedStyle = useAnimatedStyle as unknown as jest.Mock;
const sharedValue = useSharedValue as unknown as jest.Mock;

function draw(props: { playing: boolean; quick: boolean; reduceMotion?: boolean }) {
  const view = render(<SplashAura logoLeft={60} logoTop={300} logoSize={280} reduceMotion={false} {...props} />);
  const styles = view.UNSAFE_root.findAll((node) => node.props.style !== undefined).map((node) => StyleSheet.flatten(node.props.style));
  const glow = view.UNSAFE_queryAllByProps({ testID: 'splash-glow' }).filter((node) => node.props.style !== undefined)[0];

  return {
    glow: StyleSheet.flatten(glow.props.style).opacity,
    motes: styles.filter((style) => style?.backgroundColor === SPLASH_MOTES.colour).length,
  };
}

describe('SplashAura', () => {
  beforeEach(() => {
    animatedStyle.mockImplementation((worklet: () => unknown) => worklet());
    sharedValue.mockImplementation((initial: number = 0) => React.useRef({ value: initial }).current);
  });

  afterEach(() => {
    animatedStyle.mockImplementation(() => ({}));
    sharedValue.mockImplementation((initial: number = 0) => ({ value: initial }));
  });

  it('should start dark and send its motes up on the full opening', () => {
    expect(draw({ playing: false, quick: false }).glow).toBe(0);
    expect(draw({ playing: true, quick: false }).motes).toBeGreaterThan(0);
  });

  it.each([
    ['breathe without blooming again on a quick opening', false, true, 1],
    ['keep quite still on a quick opening when motion is reduced', true, true, 0],
  ])('should %s', (_does, reduceMotion, quick, breaths) => {
    jest.clearAllMocks();

    draw({ playing: true, quick, reduceMotion });

    expect(withSequence).not.toHaveBeenCalled();
    expect(withRepeat).toHaveBeenCalledTimes(breaths);
  });

  it('should already glow on a quick opening, with no motes', () => {
    expect(draw({ playing: false, quick: true }).glow).toBe(SPLASH_GLOW.restOpacity);
    expect(draw({ playing: true, quick: true }).motes).toBe(0);
  });
});
