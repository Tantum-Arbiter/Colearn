import { AppState, Platform } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useBackgroundMusic } from '@/hooks/use-background-music';
import { backgroundMusic } from '@/services/background-music';

jest.mock('@/services/background-music', () => ({
  backgroundMusic: {
    initialize: jest.fn(async () => undefined),
    getIsLoaded: jest.fn(() => true),
    getIsPlaying: jest.fn(() => true),
    getVolume: jest.fn(() => 0.18),
    getIsMuted: jest.fn(() => false),
    onStateChange: jest.fn(() => () => undefined),
    onVolumeChange: jest.fn(() => () => undefined),
    appLeft: jest.fn(async () => undefined),
    appReturned: jest.fn(async () => undefined),
  },
}));

const remove = jest.fn();
const platform = Platform.OS;
let change: (state: string) => void;

describe.each(['ios', 'android'] as const)('useBackgroundMusic on %s', (os) => {
  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = os;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      change = listener as typeof change;

      return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });

  afterEach(() => {
    Platform.OS = platform;
  });

  it('silences the music when the app leaves the screen and brings it back on return', () => {
    const view = renderHook(() => useBackgroundMusic());

    act(() => change('background'));
    const whileAway = [backgroundMusic.appLeft, backgroundMusic.appReturned].map((call) => (call as jest.Mock).mock.calls.length);
    act(() => change('active'));

    expect(whileAway).toEqual([1, 0]);
    expect(backgroundMusic.appReturned).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('plays on under a passing system panel, which does not close the app', () => {
    const view = renderHook(() => useBackgroundMusic());

    act(() => change('inactive'));

    expect(backgroundMusic.appLeft).not.toHaveBeenCalled();
    view.unmount();
  });

  it('stops listening when it is taken down', () => {
    renderHook(() => useBackgroundMusic()).unmount();

    expect(remove).toHaveBeenCalled();
  });
});
