'use client';

import { ReactNode, useEffect, useRef, useState } from 'react';

type Stage = 'still' | 'waiting' | 'shown';

export default function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage>('still');

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight * 0.9) return;

    setStage('waiting');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setStage('shown');
        observer.disconnect();
      },
      { rootMargin: '0px 0px -10% 0px' }
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal-${stage} ${className}`}
      style={delay && stage !== 'still' ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}
