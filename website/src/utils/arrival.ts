import { useEffect, useRef, useState } from 'react';

export type Arrival = 'false' | 'arriving' | 'true';

export const ARRIVAL = { patienceMs: 2500, arriveMs: 1450 } as const;

function settled(image: HTMLImageElement): Promise<unknown> {
  const drawn = () => image.decode().catch(() => undefined);
  if (image.complete) return drawn();
  return new Promise((resolve) => {
    image.addEventListener('load', resolve, { once: true });
    image.addEventListener('error', resolve, { once: true });
  }).then(drawn);
}

export function useArrival<Section extends HTMLElement>() {
  const section = useRef<Section>(null);
  const [ready, setReady] = useState<Arrival>('false');

  useEffect(() => {
    const first = section.current;
    const page = first?.parentElement;
    if (!first || !page) return;
    let live = true;
    let rest = 0;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const waits: Promise<unknown>[] = Array.from(page.querySelectorAll('img'))
      .filter((image) => image.getClientRects().length > 0 && image.getBoundingClientRect().top < window.innerHeight)
      .map(settled);
    waits.push(document.fonts.ready);

    const arrive = () => {
      if (!live) return;
      live = false;
      clearTimeout(patience);
      if (still) {
        setReady('true');
        return;
      }
      setReady('arriving');
      rest = window.setTimeout(() => setReady('true'), ARRIVAL.arriveMs);
    };
    const patience = window.setTimeout(arrive, ARRIVAL.patienceMs);
    Promise.all(waits).then(arrive);

    return () => {
      live = false;
      clearTimeout(patience);
      clearTimeout(rest);
    };
  }, []);

  return { section, ready };
}
