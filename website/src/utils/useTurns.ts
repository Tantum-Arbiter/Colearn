'use client';

import { useEffect, useRef, useState } from 'react';

export function useTurns<T extends HTMLElement>(count: number, lingerMs: number) {
  const [showing, setShowing] = useState(0);
  const [held, setHeld] = useState(false);
  const stage = useRef<T>(null);
  const inSight = useRef(false);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      inSight.current = entry.isIntersecting;
    });
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (held || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      if (inSight.current) setShowing((current) => (current + 1) % count);
    }, lingerMs);

    return () => clearInterval(timer);
  }, [held, count, lingerMs]);

  return { showing, setShowing, setHeld, stage };
}
