'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import OwlAlert from '@/components/screen-time/OwlAlert';

type Beat = 'calm' | 'zoom' | 'red' | 'back' | 'owl';

const NEXT: Record<Exclude<Beat, 'owl'>, { then: Beat; after: number }> = {
  calm: { then: 'zoom', after: 1100 },
  zoom: { then: 'red', after: 1000 },
  red: { then: 'back', after: 1700 },
  back: { then: 'owl', after: 950 },
};
const CLOSE_UP = 2.3;
const FRAME = 'absolute inset-0 h-full w-full select-none';
const SIZES = '(min-width: 1024px) 23vw, 92vw';

export default function LimitJourney({ className = '' }: { className?: string }) {
  const { t } = useLanguage();
  const [beat, setBeat] = useState<Beat>('calm');
  const [still, setStill] = useState(false);
  const [seen, setSeen] = useState(false);
  const scene = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStill(true);
      setBeat('owl');
      return;
    }
    const element = scene.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { threshold: 0.35 }
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (still || !seen || beat === 'owl') return;
    const step = NEXT[beat];
    const timer = setTimeout(() => setBeat(step.then), step.after);

    return () => clearTimeout(timer);
  }, [beat, seen, still]);

  const again = useCallback(() => setBeat('calm'), []);

  const close = beat === 'zoom' || beat === 'red';
  const red = beat === 'red' || beat === 'back' || beat === 'owl';

  return (
    <div
      ref={scene}
      data-journey
      data-beat={beat}
      className={`relative ${className}`}
    >
      <div className="absolute inset-0 rounded-b-[2.2rem] [-webkit-mask-image:linear-gradient(to_bottom,transparent,black_16%)] [mask-image:linear-gradient(to_bottom,transparent,black_16%)] rounded-t-[1rem] bg-[#0B1030] px-2 pb-2 shadow-lift ring-1 ring-white/20 lg:rounded-b-[calc(26*var(--u))] lg:rounded-t-[calc(10*var(--u))] lg:px-[calc(5.5*var(--u))] lg:pb-[calc(5.5*var(--u))]">
        <div
          data-screen
          className="relative h-full overflow-hidden rounded-b-[1.75rem] bg-[#0A1A6B] lg:rounded-b-[calc(21*var(--u))]"
        >
          <div
            data-camera
            role="img"
            aria-label={t.screenTime.journeyLabel}
            className="journey-camera absolute inset-x-0 bottom-0 aspect-[1113/1560]"
            style={{ transform: `scale(${close ? CLOSE_UP : 1})` }}
          >
            <img
              src="/screens/limit-calm.webp"
              srcSet="/screens/limit-calm-small.webp 640w, /screens/limit-calm.webp 1113w"
              sizes={SIZES}
              alt=""
              loading="lazy"
              className={FRAME}
              draggable={false}
            />
            <img
              data-ring="red"
              src="/screens/limit-red.webp"
              srcSet="/screens/limit-red-small.webp 640w, /screens/limit-red.webp 1113w"
              sizes={SIZES}
              alt=""
              loading="lazy"
              className={`journey-red ${FRAME}`}
              style={{ opacity: red ? 1 : 0 }}
              draggable={false}
            />
            <span data-ring-spot className="absolute left-[50.22%] top-[93.97%] h-0 w-[12.4%] -translate-x-1/2 -translate-y-1/2 pb-[12.4%]" aria-hidden="true" />
            {beat === 'red' && (
              <span
                className="journey-pulse absolute left-[50.22%] top-[93.97%] h-0 w-[11%] rounded-full border-2 border-[#FF6B5E] pb-[11%]"
                aria-hidden="true"
              />
            )}
          </div>
          <div
            className="journey-dim pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(6,9,32,0.62),rgba(6,9,32,0.5)_62%,rgba(6,9,32,0)_86%)]"
            style={{ opacity: beat === 'owl' ? 1 : 0 }}
            aria-hidden="true"
          />
          <span
            className="pointer-events-none absolute bottom-1.5 left-1/2 h-1 w-[30%] -translate-x-1/2 rounded-full bg-white/45 lg:bottom-[calc(3*var(--u))] lg:h-[calc(2*var(--u))]"
            aria-hidden="true"
          />
        </div>
      </div>
      <OwlAlert
        hold={beat !== 'owl'}
        onAway={again}
        className="!absolute bottom-[15.5%] left-2 right-2 top-0 lg:left-[calc(5.5*var(--u))] lg:right-[calc(5.5*var(--u))]"
      />
    </div>
  );
}
