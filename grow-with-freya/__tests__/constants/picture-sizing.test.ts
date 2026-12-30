import { Platform } from 'react-native';

type Sizing = typeof import('@/constants/picture-sizing');

function sizingOn(os: 'ios' | 'android'): Sizing {
  const before = Platform.OS;
  let sizing: Sizing | undefined;
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
  jest.isolateModules(() => {
    const { Platform: isolated } = require('react-native');
    Object.defineProperty(isolated, 'OS', { configurable: true, get: () => os });
    sizing = require('@/constants/picture-sizing');
  });
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => before });

  return sizing as Sizing;
}

describe('how a picture is brought to size', () => {
  it.each([
    ['ios', { allowDownscaling: false }],
    ['android', {}],
  ] as const)('leaves a screen-filling picture to the graphics chip, except where Android already shrinks it off the main thread, on %s', (os, expected) => {
    expect(sizingOn(os).SCREEN_PICTURE).toEqual(expected);
  });
});
