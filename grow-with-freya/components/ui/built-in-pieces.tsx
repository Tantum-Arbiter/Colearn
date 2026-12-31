import React, { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { PageBuildContext } from '@/contexts/page-build-context';
import { useBuiltInSteps } from '@/hooks/use-built-in-steps';

const PiecesUp = createContext(Number.POSITIVE_INFINITY);

export function BuiltInPieces({ count, children }: { count: number; children: ReactNode }) {
  const { gradual, onWhole } = useContext(PageBuildContext);
  const [finished, setFinished] = useState(!gradual);
  const steps = count + 1;
  const built = useBuiltInSteps(steps, gradual && !finished);
  const whole = built >= steps;
  if (whole && !finished) setFinished(true);

  useEffect(() => {
    if (!whole) return undefined;
    onWhole(true);
    return () => onWhole(false);
  }, [whole, onWhole]);

  return <PiecesUp.Provider value={whole ? Number.POSITIVE_INFINITY : built - 1}>{children}</PiecesUp.Provider>;
}

export function Piece({ at, children }: { at: number; children: ReactNode }) {
  return useContext(PiecesUp) >= at ? <>{children}</> : null;
}
