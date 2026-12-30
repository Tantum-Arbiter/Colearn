import { useEffect, useState } from 'react';
import { runOnJS, runOnUI } from 'react-native-reanimated';

function onceDrawn(run: () => void): void {
  runOnUI(() => {
    'worklet';
    requestAnimationFrame(() => {
      runOnJS(run)();
    });
  })();
}

export function useBuiltInSteps(steps: number, gradual: boolean): number {
  const [built, setBuilt] = useState(gradual ? 1 : steps);
  if (!gradual && built < steps) setBuilt(steps);
  const waiting = gradual && built < steps;

  useEffect(() => {
    if (!waiting) return undefined;
    let wanted = true;
    onceDrawn(() => {
      if (wanted) setBuilt(built + 1);
    });
    return () => {
      wanted = false;
    };
  }, [waiting, built]);

  return gradual ? built : steps;
}
