import { useState } from 'react';

export function useHeldWhile<T>(value: T, held: boolean): T {
  const [kept, setKept] = useState(() => value);
  if (!held && !Object.is(kept, value)) setKept(() => value);

  return held ? kept : value;
}
