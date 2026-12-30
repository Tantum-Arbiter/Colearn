import { createContext, useContext } from 'react';

export const PageShowing = createContext(true);
export const PagesAtRest = createContext(false);

export function usePageShowing(): boolean {
  const onScreen = useContext(PageShowing);
  const atRest = useContext(PagesAtRest);

  return onScreen && !atRest;
}
