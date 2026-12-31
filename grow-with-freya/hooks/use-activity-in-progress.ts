import { useEffect } from 'react';
import { useAppStore } from '@/store/app-store';

const ACTIVITY_PAGES: readonly string[] = ['practise', 'freeplay', 'game'];

export interface OnScreen {
  page: string;
  readerOpen: boolean;
  bookMoving: boolean;
  storyCardResting: boolean;
}

export function isActivityInProgress({ page, readerOpen, bookMoving, storyCardResting }: OnScreen): boolean {
  if (readerOpen || ACTIVITY_PAGES.includes(page)) return true;
  return bookMoving && !storyCardResting;
}

export function useActivityInProgress(onScreen: OnScreen): void {
  const setActivityInProgress = useAppStore((state) => state.setActivityInProgress);
  const inProgress = isActivityInProgress(onScreen);

  useEffect(() => {
    setActivityInProgress(inProgress);
  }, [inProgress, setActivityInProgress]);
}
