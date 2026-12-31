import { renderHook } from '@testing-library/react-native';
import { isActivityInProgress, useActivityInProgress, type OnScreen } from '@/hooks/use-activity-in-progress';
import { useAppStore } from '@/store/app-store';

jest.unmock('@/store/app-store');

const AT_REST: OnScreen = { page: 'main', readerOpen: false, bookMoving: false, storyCardResting: false };

describe('isActivityInProgress', () => {
  it.each<[string, Partial<OnScreen>, boolean]>([
    ['the home page', { page: 'main' }, false],
    ['the library', { page: 'stories' }, false],
    ['the island', { page: 'island' }, false],
    ['the grown-ups page', { page: 'account' }, false],
    ['a song', { page: 'practise' }, true],
    ['free play', { page: 'freeplay' }, true],
    ['a game', { page: 'game' }, true],
    ['an open book over the library', { page: 'stories', readerOpen: true }, true],
    ['an open book over the home page', { page: 'main', readerOpen: true }, true],
    ['a book on its way in or out', { page: 'stories', bookMoving: true }, true],
    ['a story card at rest', { page: 'stories', bookMoving: true, storyCardResting: true }, false],
    ['a book still open as its card settles', { readerOpen: true, bookMoving: true, storyCardResting: true }, true],
  ])('%s', (_name, onScreen, expected) => {
    expect(isActivityInProgress({ ...AT_REST, ...onScreen })).toBe(expected);
  });
});

describe('useActivityInProgress', () => {
  beforeEach(() => {
    useAppStore.setState({ activityInProgress: false });
  });

  it('keeps the store in step as an activity starts and ends', () => {
    const { rerender } = renderHook((onScreen: OnScreen) => useActivityInProgress(onScreen), { initialProps: AT_REST });
    const seen = [useAppStore.getState().activityInProgress];

    rerender({ ...AT_REST, page: 'practise' });
    seen.push(useAppStore.getState().activityInProgress);
    rerender(AT_REST);
    seen.push(useAppStore.getState().activityInProgress);

    expect(seen).toEqual([false, true, false]);
  });

  it('is never saved to the phone', () => {
    const saved = useAppStore.persist.getOptions().partialize?.({ ...useAppStore.getState(), activityInProgress: true });

    expect(saved).not.toHaveProperty('activityInProgress');
  });
});
