import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { SkyGradient, type SkyGradientProps } from '@/components/ui/sky-gradient';
import { CelestialBackground } from '@/components/child-ui/celestial-background';
import { NightSky } from '@/components/home/night-sky';
import { SettingsSkyBackdrop } from '@/components/account/settings-sky-backdrop';
import { GapSky } from '@/components/ui/cloud-ring';
import { PlanetCover } from '@/components/child-ui/planet-cover';
import { ShelfFoot } from '@/components/child-ui/shelf-foot';
import type { SharedValue } from 'react-native-reanimated';

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: () => {
    throw new Error('a full-screen sky must not be drawn in software');
  },
}));

function drawn(tree: ReturnType<typeof render>, testID: string) {
  const painted = tree.UNSAFE_root
    .findAll((node: any) => node.props.testID === testID)
    .map((node: any) => StyleSheet.flatten(node.props.style))
    .find((style: any) => style?.experimental_backgroundImage);
  return painted as { experimental_backgroundImage: { type: string; direction: string; colorStops: { color: string; positions: string[] }[] }[]; opacity?: number };
}

describe('SkyGradient', () => {
  it.each([
    ['two colours', ['#000', '#fff'], undefined, ['0%', '100%']],
    ['three colours, spread evenly', ['#000', '#888', '#fff'], undefined, ['0%', '50%', '100%']],
    ['its own places', ['#000', '#888', '#fff'], [0, 0.25, 0.9], ['0%', '25%', '90%']],
  ] as [string, SkyGradientProps['colors'], number[] | undefined, string[]][])('runs down the screen through %s', (_, colors, locations, positions) => {
    const tree = render(<SkyGradient testID="sky" colors={colors} locations={locations} />);
    const [gradient, ...others] = drawn(tree, 'sky').experimental_backgroundImage;

    expect(others).toHaveLength(0);
    expect(gradient.type).toBe('linear-gradient');
    expect(gradient.direction).toBe('to bottom');
    expect(gradient.colorStops).toEqual(colors.map((color, index) => ({ color, positions: [positions[index]] })));
  });

  it('keeps its own style and what stands in front of it', () => {
    const tree = render(<SkyGradient testID="sky" colors={['#000', '#fff']} style={{ opacity: 0.5 }}><Text>moon</Text></SkyGradient>);

    expect(drawn(tree, 'sky').opacity).toBe(0.5);
    expect(tree.UNSAFE_root.findAll((node: any) => node.props.children === 'moon').length).toBeGreaterThan(0);
  });
});

describe('the full-screen skies', () => {
  it.each([
    ['the library', <CelestialBackground key="library" />],
    ['the home', <NightSky key="home" width={390} height={844} timeOfDay="night" />],
    ['the settings', <SettingsSkyBackdrop key="settings" />],
    ['the sky between pages', <GapSky key="gap" mainOffset={{ value: 0 } as SharedValue<number>} width={390} height={844} gap={120} />],
    ['the veil behind the library title', <PlanetCover key="cover" height={300} />],
    ['the fade at the foot of the shelves', <ShelfFoot key="foot" />],
  ])('should never redraw %s in software when the screen turns', (_, sky) => {
    expect(() => render(sky)).not.toThrow();
  });
});
