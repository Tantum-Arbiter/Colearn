import React, { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Dimensions, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { PagesAtRest } from '@/contexts/page-showing-context';
import { useHeldWhile } from '@/hooks/use-held-while';
import { ORIENTATION_SETTLE_TIMEOUT_MS, TABLET_SHORT_EDGE } from '@/hooks/use-story-orientation';

export interface PageWindow {
  width: number;
  height: number;
}

const PageWindowContext = createContext<PageWindow | null>(null);
const HeldContext = createContext(false);

function isPhoneWindow({ width, height }: PageWindow): boolean {
  const isPad = Platform.OS === 'ios' && Platform.isPad;

  return !isPad && Math.min(width, height) < TABLET_SHORT_EDGE;
}

interface PageWindowProviderProps {
  bookOpen: boolean;
  covered?: boolean;
  children: ReactNode;
}

export function PageWindowProvider({ bookOpen, covered = false, children }: PageWindowProviderProps) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [wasHeld, setWasHeld] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [wasAtRest, setWasAtRest] = useState(false);
  const atRest = covered || (wasAtRest && bookOpen);
  if (atRest !== wasAtRest) setWasAtRest(atRest);
  const holding = isPhoneWindow(window) && (bookOpen || (wasHeld && !releasing));
  const width = useHeldWhile(window.width, holding);
  const height = useHeldWhile(window.height, holding);
  const top = useHeldWhile(insets.top, holding);
  const right = useHeldWhile(insets.right, holding);
  const bottom = useHeldWhile(insets.bottom, holding);
  const left = useHeldWhile(insets.left, holding);
  const turned = width > height !== window.width > window.height || left !== insets.left || right !== insets.right;
  const held = holding && (bookOpen || turned);
  if (held !== wasHeld) setWasHeld(held);
  if (releasing && !held) setReleasing(false);

  useEffect(() => {
    if (bookOpen || !held) return undefined;
    const timer = setTimeout(() => setReleasing(true), ORIENTATION_SETTLE_TIMEOUT_MS);

    return () => clearTimeout(timer);
  }, [bookOpen, held]);

  const pageWindow = useMemo(() => ({ width, height }), [width, height]);
  const pageInsets = useMemo(() => ({ top, right, bottom, left }), [top, right, bottom, left]);

  return (
    <PagesAtRest.Provider value={atRest}>
    <HeldContext.Provider value={held}>
      <PageWindowContext.Provider value={pageWindow}>
        <SafeAreaInsetsContext.Provider value={pageInsets}>
          <View testID="page-window" collapsable={false} style={[styles.stage, { opacity: covered || (held && turned) ? 0 : 1 }]}>{children}</View>
        </SafeAreaInsetsContext.Provider>
      </PageWindowContext.Provider>
    </HeldContext.Provider>
    </PagesAtRest.Provider>
  );
}

export function useHeldPageWindow(): PageWindow | null {
  const pageWindow = useContext(PageWindowContext);
  const held = useContext(HeldContext);

  return held ? pageWindow : null;
}

const neverChanges = () => () => undefined;

function subscribeToWindow(onChange: () => void): () => void {
  const subscription = Dimensions.addEventListener('change', onChange);

  return () => subscription?.remove();
}

export function usePageWindow(): PageWindow {
  const pageWindow = useContext(PageWindowContext);
  const read = (dimension: keyof PageWindow) => () => (pageWindow ?? Dimensions.get('window'))[dimension];
  const subscribe = pageWindow ? neverChanges : subscribeToWindow;
  const width = useSyncExternalStore(subscribe, read('width'), read('width'));
  const height = useSyncExternalStore(subscribe, read('height'), read('height'));

  return { width, height };
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
  },
});
