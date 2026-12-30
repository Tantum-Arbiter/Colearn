import React, { memo, useEffect } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
  Easing,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import Svg, { Circle } from 'react-native-svg';
import { usePageShowing } from '@/contexts/page-showing-context';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { ScreenTimeDial } from './screen-time-dial';
import { ScreenTimeGuard } from './screen-time-guard';
import {
  SCREEN_TIME_RING,
  isScreenTimeExceeded,
  screenTimeGuardSize,
  screenTimeProgress,
} from '@/constants/screen-time-ring';

export interface ScreenTimeRingProps {
  usageSeconds: number;
  limitSeconds: number;
  tint?: string;
  onPress?: () => void;
  /** True while the glance is open. The ring steps aside for the orb that
   *  rises in its place -- left visible it sat beneath the choreography as a
   *  second red dot that never moved. */
  hidden?: boolean;
  /** Defaults to the home scene's ring. The nav bar draws a far larger one. */
  size?: number;
  /** How far the over-limit halo reaches past the dial. Overridable because a
   *  halo sized for the open home screen swamps its neighbours inside a bar. */
  haloScale?: number;
  /** The unspent part of the circle. Off where the dial is large enough that
   *  a full faint ring reads as something sitting behind the glyph. */
  showTrack?: boolean;
  /** A dark disc behind the dial, for a ring that sits on the globe rather
   *  than on the bar's own dark surface. It fades up with the guard mark, and
   *  is dropped once the limit is spent: that state is a solid red circle with
   *  its own halo, which needs no help standing off the globe, and the dark
   *  disc only muddied the glow. */
  backplate?: boolean;
  /** How strongly the arc and guard mark are drawn while under the limit. */
  arcOpacity?: number;
  testID?: string;
}

export const ScreenTimeRing = memo(function ScreenTimeRing({
  usageSeconds,
  limitSeconds,
  tint = '#FFFFFF',
  onPress,
  hidden = false,
  size = SCREEN_TIME_RING.size,
  haloScale = SCREEN_TIME_RING.haloScale,
  showTrack = true,
  backplate = false,
  arcOpacity = SCREEN_TIME_RING.arcOpacity,
  testID = 'screen-time-ring',
}: ScreenTimeRingProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  const presence = useSharedValue(hidden ? 0 : 1);
  const guardIn = useSharedValue(hidden ? 0 : 1);

  useEffect(() => {
    // Showing is not animated at all -- while `hidden` is false the style
    // reads a constant 1, so the ring is back in the very commit that hands
    // the corner over, and there is no in-flight animation for an unrelated
    // commit to clobber. Filmed on device: a 150ms fade-in here lost that
    // race once and left the ring at 47% opacity for seven seconds, until
    // the next commit that happened to touch it. Hiding still fades, under
    // the orb rising over it; the reset to 1 is what the next hide starts
    // from.
    presence.value = hidden
      ? withTiming(0, { duration: SCREEN_TIME_RING.presenceFade })
      : 1;
  }, [hidden, presence]);

  useEffect(() => {
    if (hidden) {
      cancelAnimation(guardIn);
      guardIn.value = 0;
      return;
    }

    if (reduceMotion) {
      guardIn.value = 1;
      return;
    }

    guardIn.value = withDelay(
      SCREEN_TIME_RING.guardFadeDelay,
      withTiming(1, {
        duration: SCREEN_TIME_RING.guardFade,
        easing: Easing.out(Easing.quad),
      })
    );
  }, [hidden, reduceMotion, guardIn]);

  const guardStyle = useAnimatedStyle(() => ({ opacity: guardIn.value }));

  const exceeded = isScreenTimeExceeded(usageSeconds, limitSeconds);
  const showing = usePageShowing();

  useEffect(() => {
    if (hidden || !exceeded || reduceMotion || !showing) {
      cancelAnimation(pulse);
      // instant while hidden: there is nothing on screen to see it settle,
      // and it has to be back at rest before the corner is handed back
      pulse.value = hidden ? 1 : withTiming(1, { duration: 200 });
      return;
    }

    pulse.value = withDelay(
      SCREEN_TIME_RING.pulseSettle,
      withRepeat(
        withSequence(
          withTiming(SCREEN_TIME_RING.pulseScale, {
            duration: SCREEN_TIME_RING.pulseDuration,
            easing: Easing.inOut(Easing.quad),
          }),
          withTiming(1, {
            duration: SCREEN_TIME_RING.pulseDuration,
            easing: Easing.inOut(Easing.quad),
          })
        ),
        -1,
        false
      )
    );

    return () => {
      cancelAnimation(pulse);
    };
  }, [hidden, exceeded, reduceMotion, showing, pulse]);

  const animatedStyle = useAnimatedStyle(
    () => ({
      opacity: hidden ? presence.value : 1,
      transform: [{ scale: pulse.value }],
    }),
    [hidden]
  );

  if (limitSeconds <= 0) {
    return null;
  }

  const stroke = SCREEN_TIME_RING.strokeWidth * (size / SCREEN_TIME_RING.size);
  const radius = (size - stroke) / 2;
  const centre = size / 2;
  const progress = screenTimeProgress(usageSeconds, limitSeconds);

  const label = t(exceeded ? 'home.screenTimeExceeded' : 'home.screenTimeRemaining');

  const dial = (
    // Keyed on `hidden` so each flip mounts a fresh view. An animated style
    // rebuilt on an existing view is applied asynchronously, so at the
    // handover commit the ring kept its faded-out opacity for a few frames
    // after the orb was already gone -- filmed as a hole exactly at the
    // swap. A newly mounted view evaluates its animated style during the
    // render itself, which is what makes the swap actually atomic.
    <Animated.View key={hidden ? 'stepping-aside' : 'holding-the-corner'} style={[styles.root, animatedStyle]}>
      {backplate && !exceeded ? (
        <Animated.View
          testID="screen-time-ring-backplate"
          pointerEvents="none"
          style={[
            styles.backplate,
            {
              width: size * SCREEN_TIME_RING.backplateScale,
              height: size * SCREEN_TIME_RING.backplateScale,
              borderRadius: (size * SCREEN_TIME_RING.backplateScale) / 2,
            },
            guardStyle,
          ]}
        />
      ) : null}
      {exceeded ? (
        <View
          style={[
            styles.halo,
            {
              width: size * haloScale,
              height: size * haloScale,
              borderRadius: (size * haloScale) / 2,
              backgroundColor: SCREEN_TIME_RING.exceededHalo,
            },
          ]}
        />
      ) : null}

      <Svg width={size} height={size}>
        {exceeded ? (
          <>
            <Circle
              cx={centre}
              cy={centre}
              r={radius}
              stroke={SCREEN_TIME_RING.exceededColour}
              strokeWidth={stroke}
              fill="none"
            />

            <Circle
              testID="screen-time-ring-fill"
              cx={centre}
              cy={centre}
              r={radius - stroke / 2}
              fill={SCREEN_TIME_RING.exceededColour}
            />
          </>
        ) : (
          <ScreenTimeDial
            cx={centre}
            cy={centre}
            tint={tint}
            progress={progress}
            radius={radius}
            strokeWidth={stroke}
            showTrack={showTrack}
            arcOpacity={arcOpacity}
            testID={testID}
          />
        )}
      </Svg>

      <Animated.View style={[styles.guard, guardStyle]} pointerEvents="none">
        <ScreenTimeGuard
          testID="screen-time-guard"
          size={screenTimeGuardSize(size)}
          colour={exceeded ? SCREEN_TIME_RING.exceededGuard : tint}
          opacity={exceeded ? 1 : arcOpacity}
        />
      </Animated.View>
    </Animated.View>
  );

  if (!onPress) {
    return (
      <View testID={testID} accessibilityRole="image" accessibilityLabel={label}>
        {dial}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t('home.screenTimeOpen')}
      hitSlop={SCREEN_TIME_RING.hitSlop}
      onPress={onPress}
      disabled={hidden}
    >
      {dial}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  backplate: {
    position: 'absolute',
    backgroundColor: SCREEN_TIME_RING.backplateColour,
    borderWidth: 1,
    borderColor: SCREEN_TIME_RING.backplateEdge,
  },
  halo: {
    position: 'absolute',
  },
  guard: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
