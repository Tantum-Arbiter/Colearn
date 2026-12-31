'use client';

import { useEffect, useRef, useState } from 'react';
import { watchSight } from '@/utils/watchSight';

export default function AppClip({
  name,
  label,
  className = '',
  active = true,
  once = false,
}: {
  name: string;
  label: string;
  className?: string;
  active?: boolean;
  once?: boolean;
}) {
  const [still, setStill] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStill(true);
      element.pause();
      return;
    }
    if (!active) {
      element.pause();
      return;
    }
    element.currentTime = 0;

    return watchSight(
      element,
      (visible) => {
        if (!visible) element.pause();
        else if (!(once && element.ended)) element.play().catch(() => undefined);
      },
      { threshold: 0.4 }
    );
  }, [active]);

  return (
    <video
      ref={video}
      data-clip={name}
      data-once={once}
      className={className}
      poster={`/screens/${name}-poster.webp`}
      aria-label={label}
      muted
      loop={!once}
      playsInline
      preload="metadata"
      controls={still && active}
    >
      <source src={`/screens/${name}.webm`} type="video/webm" />
      <source src={`/screens/${name}.mp4`} type="video/mp4" />
    </video>
  );
}
