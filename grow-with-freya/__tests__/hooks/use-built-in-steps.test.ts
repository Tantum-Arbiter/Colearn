import { act, renderHook } from '@testing-library/react-native';
import { runOnUI } from 'react-native-reanimated';
import { useBuiltInSteps } from '@/hooks/use-built-in-steps';

function building(steps: number, gradual: boolean) {
  const drawn: number[] = [];
  const view = renderHook(
    (props: { steps: number; gradual: boolean }) => {
      const built = useBuiltInSteps(props.steps, props.gradual);
      drawn.push(built);
      return built;
    },
    { initialProps: { steps, gradual } }
  );
  return { ...view, drawn };
}

function nextFrame() {
  act(() => { jest.advanceTimersByTime(17); });
}

describe('useBuiltInSteps', () => {
  beforeEach(() => jest.useFakeTimers());

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('starts with the first step alone and adds one more each frame, then stops', () => {
    const { result, drawn } = building(3, true);
    expect(drawn[0]).toBe(1);
    expect(result.current).toBe(1);

    nextFrame();
    expect(result.current).toBe(2);
    nextFrame();
    expect(result.current).toBe(3);
    expect(jest.getTimerCount()).toBe(0);
    nextFrame();
    expect(result.current).toBe(3);
  });

  it('has everything on the first draw when there is nothing to hide the building', () => {
    const { drawn } = building(3, false);

    expect(new Set(drawn)).toEqual(new Set([3]));
    expect(jest.getTimerCount()).toBe(0);
  });

  it('finishes at once, on that very draw, when the cover is taken away early', () => {
    const { rerender, drawn } = building(5, true);
    nextFrame();
    drawn.length = 0;

    rerender({ steps: 5, gradual: false });

    nextFrame();
    expect(new Set(drawn)).toEqual(new Set([5]));
  });

  it.each([true, false])('takes nothing down when the cover comes back, first built under it: %p', (first) => {
    const { rerender, drawn } = building(4, first);
    rerender({ steps: 4, gradual: false });
    drawn.length = 0;

    rerender({ steps: 4, gradual: true });
    nextFrame();

    expect(new Set(drawn)).toEqual(new Set([4]));
  });

  it('has one step whole from the start', () => {
    const { result } = building(1, true);

    expect(result.current).toBe(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('adds nothing once it is gone', () => {
    const { unmount, drawn } = building(3, true);
    unmount();
    const before = drawn.length;

    nextFrame();

    expect(drawn).toHaveLength(before);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('waits for each step to be drawn by the screen, not for a frame of its own', () => {
    const onScreen = jest.mocked(runOnUI);
    onScreen.mockClear();
    building(3, true);

    expect(onScreen).toHaveBeenCalledTimes(1);
    nextFrame();
    expect(onScreen).toHaveBeenCalledTimes(2);
    nextFrame();
    expect(onScreen).toHaveBeenCalledTimes(2);
  });
});
