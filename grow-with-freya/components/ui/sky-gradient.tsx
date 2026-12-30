import React, { type ReactNode } from 'react';
import { View, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';

export interface SkyGradientProps {
  colors: readonly [ColorValue, ColorValue, ...ColorValue[]];
  locations?: readonly number[];
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children?: ReactNode;
}

export function SkyGradient({ colors, locations, style, testID, children }: SkyGradientProps) {
  const place = (index: number) => locations?.[index] ?? index / (colors.length - 1);
  const colorStops = colors.map((color, index) => ({ color, positions: [`${place(index) * 100}%`] }));

  return (
    <View testID={testID} style={[style, { experimental_backgroundImage: [{ type: 'linear-gradient', direction: 'to bottom', colorStops }] }]}>
      {children}
    </View>
  );
}
