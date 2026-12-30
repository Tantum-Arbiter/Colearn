import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SkyGradient } from '@/components/ui/sky-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePageWindow } from '@/contexts/page-window-context';
import { skyFoot } from '@/constants/night-palette';
import { navClearance } from './nav-metrics';
import { SPACE_6 } from './tokens';

export const SHELF_FOOT_FADE = SPACE_6;

export function ShelfFoot() {
  const insets = useSafeAreaInsets();
  const { height } = usePageWindow();
  const clearance = navClearance(insets.bottom);
  const edge = height - clearance;
  const sky = useMemo(() => skyFoot(edge - SHELF_FOOT_FADE, edge, height), [edge, height]);

  return (
    <View testID="shelf-foot" pointerEvents="none" style={[styles.foot, { bottom: clearance }]}>
      <SkyGradient colors={sky.colours} locations={sky.locations} style={StyleSheet.absoluteFill} />
    </View>
  );
}

const styles = StyleSheet.create({
  foot: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: SHELF_FOOT_FADE,
  },
});
