import React, { useCallback, useEffect, useMemo, useRef, useState, memo } from 'react';
import { View, StyleSheet, Text, Dimensions, PixelRatio } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  SharedValue,
} from 'react-native-reanimated';

import { getScreenDimensions } from '@/components/main-menu/constants';
import { PageBuildContext } from '@/contexts/page-build-context';
import { PageShowing } from '@/contexts/page-showing-context';
import { useHeldPageWindow } from '@/contexts/page-window-context';
import { crossesView, pageOffset, slideTravel, snapToPixel } from '@/constants/page-slide';
import { cloudGap } from '@/constants/earth';
import { NIGHT_VOID } from '@/constants/night-palette';
import { CloudRing, GapSky } from './cloud-ring';

export const COLD_PAGE_FRAMES = 2;
export const PAGE_BUILD_MAX_MS = 500;
const PIXEL_SCALE = PixelRatio.get();
const ALWAYS_MOUNTED = 'main';
const NO_PREWARM: readonly string[] = [];
const NONE_INSTANT: readonly string[] = [];
const NONE_PIECEMEAL: readonly string[] = [];

interface EnhancedPageTransitionProps {
  currentPage: string;
  pages: Record<string, React.ReactNode>;
  duration?: number;
  /** When false, page positions are set instantly (no slide animation). Default: true */
  animate?: boolean;
  /** Pages to mount, off screen, once the current page has been still for a moment, so sliding
   *  to one of them does not pay for mounting it mid-slide. They stay mounted thereafter. */
  prewarm?: readonly string[];
  prewarmAfterMs?: number;
  instant?: readonly string[];
  piecemeal?: readonly string[];
}

interface AnimatedPageProps {
  pageKey: string;
  pageComponent: React.ReactNode;
  isActive: boolean;
  showing: boolean;
  gradual: boolean;
  onWhole: (pageKey: string, whole: boolean) => void;
  animationValue: SharedValue<number>;
}

// Memoized page component to prevent unnecessary re-renders
const AnimatedPage: React.FC<AnimatedPageProps> = memo(function AnimatedPage({
  pageKey, pageComponent, isActive, showing, gradual, onWhole, animationValue,
}) {
  const build = useMemo(
    () => ({ gradual, onWhole: (whole: boolean) => onWhole(pageKey, whole) }),
    [gradual, onWhole, pageKey]
  );
  // Normal slide animation
  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: snapToPixel(animationValue.value, PIXEL_SCALE) }],
  }));

  return (
    <Animated.View
      key={pageKey}
      testID={`page-transition-page-${pageKey}`}
      style={[
        styles.page,
        slideStyle,
        { zIndex: isActive ? 1 : 0 },
      ]}
      pointerEvents={isActive ? 'auto' : 'none'}
    >
      <PageShowing.Provider value={showing}>
        <PageBuildContext.Provider value={build}>
          {pageComponent || (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'red' }}>
              <Text style={{ color: 'white', fontSize: 18 }}>Missing component for {pageKey}</Text>
            </View>
          )}
        </PageBuildContext.Provider>
      </PageShowing.Provider>
    </Animated.View>
  );
});

/**
 * EnhancedPageTransition provides vertical scroll transitions between any pages.
 * Where each page rests is `pageOffset` (constants/page-slide.ts).
 */
export const EnhancedPageTransition: React.FC<EnhancedPageTransitionProps> = ({
  currentPage,
  pages,
  duration = 600,
  animate = true,
  prewarm = NO_PREWARM,
  prewarmAfterMs = 1200,
  instant = NONE_INSTANT,
  piecemeal = NONE_PIECEMEAL,
}) => {
  // Get initial screen height and track changes
  const heldWindow = useHeldPageWindow();
  const [liveHeight, setScreenHeight] = React.useState(() => getScreenDimensions().height);
  const [liveWidth, setScreenWidth] = React.useState(() => getScreenDimensions().width);
  const screenHeight = heldWindow?.height ?? liveHeight;
  const screenWidth = heldWindow?.width ?? liveWidth;

  // Block touch input during page transitions so buttons can't be pressed mid-slide
  const [isTransitioning, setIsTransitioning] = useState(false);
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevPageRef = useRef(currentPage);
  const [slide, setSlide] = useState<{ from: string | null; to: string; recent: string | null }>({
    from: null,
    to: currentPage,
    recent: null,
  });
  if (slide.to !== currentPage) {
    setSlide({ from: slide.to, to: currentPage, recent: slide.recent === currentPage ? slide.from : slide.recent });
  }
  const [warmed, setWarmed] = useState<readonly string[]>(NO_PREWARM);
  const showing = [currentPage, slide.from, slide.recent];
  const opened = prewarm.filter((key) => !warmed.includes(key) && showing.includes(key));
  if (opened.length > 0) setWarmed([...warmed, ...opened]);
  const coldKey = prewarm.find((key) => !warmed.includes(key) && !showing.includes(key));

  const [waiting, setWaiting] = useState<string | null>(null);

  useEffect(() => {
    if (coldKey === undefined || waiting !== null) return undefined;
    const timer = setTimeout(() => setWarmed((current) => [...current, coldKey]), prewarmAfterMs);
    return () => clearTimeout(timer);
  }, [currentPage, coldKey, waiting, prewarmAfterMs]);

  const mounted = new Set(
    [ALWAYS_MOUNTED, currentPage, slide.from, slide.recent, ...warmed].filter((key): key is string => key !== null)
  );
  const committedMounted = useRef<ReadonlySet<string>>(mounted);
  const [firstPage] = useState(currentPage);
  const [hurried, setHurried] = useState<string | null>(null);
  const wholePages = useRef(new Set<string>());
  const onWhole = useCallback((pageKey: string, whole: boolean) => {
    if (whole) wholePages.current.add(pageKey);
    else wholePages.current.delete(pageKey);
  }, []);
  const buildsInPieces = (pageKey: string) => animate && piecemeal.includes(pageKey) && pageKey !== firstPage;

  // Update screen height when dimensions change (orientation changes)
  useEffect(() => {
    const updateDimensions = () => {
      const { width, height } = getScreenDimensions();
      setScreenHeight(height);
      setScreenWidth(width);
    };

    // Listen for dimension changes
    const subscription = Dimensions.addEventListener('change', updateDimensions);

    return () => subscription?.remove();
  }, []);

  const gap = cloudGap(screenWidth, screenHeight);
  const travel = slideTravel(screenWidth, screenHeight);
  const restingAt = (pageKey: string) => pageOffset(pageKey, currentPage, travel);
  const latestTravel = useRef(travel);
  const mainTranslateY = useSharedValue(restingAt('main'));
  const storiesTranslateY = useSharedValue(restingAt('stories'));
  const sensoryTranslateY = useSharedValue(restingAt('sensory'));
  const screenTimeTranslateY = useSharedValue(restingAt('screen_time'));
  const practiseTranslateY = useSharedValue(restingAt('practise'));
  const freeplayTranslateY = useSharedValue(restingAt('freeplay'));
  const accountTranslateY = useSharedValue(restingAt('account'));
  const islandTranslateY = useSharedValue(restingAt('island'));
  const gameTranslateY = useSharedValue(restingAt('game'));

  // Map page keys to their animation values
  const pageAnimations: Record<string, SharedValue<number>> = {
    main: mainTranslateY,
    stories: storiesTranslateY,
    sensory: sensoryTranslateY,
    'screen_time': screenTimeTranslateY,
    practise: practiseTranslateY,
    freeplay: freeplayTranslateY,
    account: accountTranslateY,
    island: islandTranslateY,
    game: gameTranslateY,
  };

  // Update animation values when screen height changes (orientation change)
  // Set values immediately without animation to prevent visual glitches
  useEffect(() => {
    latestTravel.current = travel;
    const inView = waiting !== null && slide.from !== null ? slide.from : currentPage;
    Object.entries(pageAnimations).forEach(([pageKey, value]) => {
      if (pageKey !== inView) value.value = pageOffset(pageKey, inView, travel);
    });
  }, [travel]);

  useEffect(() => {
    // Use bezier curve for smoother animation that doesn't "snap" at the end
    const animationConfig = {
      duration,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1), // Smooth ease-out curve
    };

    const noSlide = (page: string) => page === ALWAYS_MOUNTED || instant.includes(page);
    const slides = animate && !(noSlide(currentPage) && noSlide(prevPageRef.current));

    // Helper: set value with or without animation
    const set = (sv: SharedValue<number>, target: number) => {
      sv.value = slides && !crossesView(sv.value, target) ? withTiming(target, animationConfig) : target;
    };

    const finishAfter = (leaving: string, ms: number) => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = setTimeout(() => {
        setIsTransitioning(false);
        transitionTimerRef.current = null;
        setSlide((current) => ({
          ...current,
          from: current.from === leaving ? null : current.from,
          recent: leaving === ALWAYS_MOUNTED ? current.recent : leaving,
        }));
      }, ms);
    };

    const cameFrom = prevPageRef.current;
    const goingUp = () => buildsInPieces(currentPage) && !wholePages.current.has(currentPage);
    const waits = slides && cameFrom !== currentPage && goingUp();
    setWaiting(waits ? currentPage : null);
    // Block touch input while the slide animation is in progress
    if (prevPageRef.current !== currentPage) {
      const leaving = prevPageRef.current;
      if (slides) {
        setIsTransitioning(true);
      }
      finishAfter(leaving, slides ? duration + (waits ? PAGE_BUILD_MAX_MS : 0) : 0);
    }
    const arriving = prevPageRef.current !== currentPage;
    prevPageRef.current = currentPage;

    const slideAll = () => {
      Object.entries(pageAnimations).forEach(([pageKey, value]) => {
        set(value, pageOffset(pageKey, currentPage, latestTravel.current));
      });
    };

    if (!slides || !arriving || (committedMounted.current.has(currentPage) && !waits)) {
      slideAll();
      return undefined;
    }
    const askedAt = Date.now();
    let late = false;
    let frame = 0;
    let handle = requestAnimationFrame(function wait() {
      if (late || !goingUp()) {
        frame += 1;
      } else if (Date.now() - askedAt >= PAGE_BUILD_MAX_MS) {
        late = true;
        setHurried(currentPage);
      }
      if (frame >= COLD_PAGE_FRAMES) {
        slideAll();
        setWaiting(null);
        setIsTransitioning(true);
        finishAfter(cameFrom, duration);
        return;
      }
      handle = requestAnimationFrame(wait);
    });
    return () => cancelAnimationFrame(handle);
  }, [currentPage, duration, animate]);

  useEffect(() => {
    committedMounted.current = mounted;
  });

  return (
    <View testID="page-transition-backdrop" style={[styles.container, heldWindow && { flex: 0, width: heldWindow.width, height: heldWindow.height }]}>
      <GapSky testID="page-transition-gap-sky" mainOffset={mainTranslateY} width={screenWidth} height={screenHeight} gap={gap} />
      {Object.entries(pages).map(([pageKey, pageComponent]) => {
        // Only render pages that have animation values, and only the ones in play:
        // home, the page showing, the page it is sliding away from, and the last
        // one left so a bounce back is instant. Everything else is unmounted.
        if (!pageAnimations[pageKey] || !mounted.has(pageKey)) {
          return null;
        }

        const isActive = currentPage === pageKey;

        return (
          <AnimatedPage
            key={pageKey}
            pageKey={pageKey}
            pageComponent={pageComponent}
            isActive={isActive}
            showing={(isActive && waiting !== pageKey) || slide.from === pageKey}
            gradual={buildsInPieces(pageKey) && hurried !== pageKey}
            onWhole={onWhole}
            animationValue={pageAnimations[pageKey]}
          />
        );
      })}
      <CloudRing testID="page-transition-clouds" mainOffset={mainTranslateY} width={screenWidth} height={screenHeight} gap={gap} />
      {/* swallows touches while pages slide, without re-rendering the pages themselves */}
      <View
        testID="page-transition-touch-guard"
        style={styles.touchGuard}
        pointerEvents={isTransitioning ? 'auto' : 'none'}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: NIGHT_VOID,
  },
  page: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: -1 / PIXEL_SCALE,
  },
  touchGuard: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2,
  },
});
