import { renderHook } from '@testing-library/react-native';
import { useHeldWhile } from '@/hooks/use-held-while';

const underTest = (value: unknown, held: boolean) =>
  renderHook((props: { value: unknown; held: boolean }) => useHeldWhile(props.value, props.held), { initialProps: { value, held } });

describe('useHeldWhile', () => {
  it('follows the value while nothing holds it', () => {
    const { result, rerender } = underTest('one', false);
    rerender({ value: 'two', held: false });

    expect(result.current).toBe('two');
  });

  it('keeps the last value from before the hold, however often it changes, then catches up', () => {
    const { result, rerender } = underTest('one', false);
    rerender({ value: 'two', held: false });
    rerender({ value: 'three', held: true });
    rerender({ value: 'four', held: true });
    expect(result.current).toBe('two');

    rerender({ value: 'four', held: false });
    expect(result.current).toBe('four');
  });

  it('holds the first value when it starts out held', () => {
    const { result, rerender } = underTest('one', true);
    rerender({ value: 'two', held: true });

    expect(result.current).toBe('one');
  });

  it.each([undefined, null, 0, NaN])('settles on %p without rendering for ever', (value) => {
    const { result } = underTest(value, false);

    expect(result.current).toBe(value);
  });
});
