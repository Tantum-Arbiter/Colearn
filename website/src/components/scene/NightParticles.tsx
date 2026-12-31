'use client';

import { useEffect, useRef } from 'react';
import {
  NIGHT,
  ParticleKind,
  Streak,
  curious,
  fireflyAt,
  makeFireflies,
  makeMotes,
  makeStars,
  moteAt,
  seeded,
  streakAt,
  twinkle,
} from '@/utils/nightParticles';
import { watchSight } from '@/utils/watchSight';

const MAX_DENSITY = 2;
const TURN = Math.PI * 2;

export default function NightParticles({ kind, className = '' }: { kind: ParticleKind; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const pen = element?.getContext('2d');
    if (!element || !pen) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const roll = seeded(kind === 'sky' ? 71 : 83);
    let width = 0;
    let height = 0;
    let stars = makeStars(1, 1);
    let flies = makeFireflies(1);
    const motes = makeMotes();
    let streak: Streak | null = null;
    let nextStreak = performance.now() + 2600 + roll() * 3000;
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    let frames = 0;
    let inSight = false;

    const dot = (x: number, y: number, radius: number, colour: string, alpha: number) => {
      const halo = pen.createRadialGradient(x, y, 0, x, y, radius);
      halo.addColorStop(0, `rgba(${colour},${alpha})`);
      halo.addColorStop(0.35, `rgba(${colour},${alpha * 0.45})`);
      halo.addColorStop(1, `rgba(${colour},0)`);
      pen.fillStyle = halo;
      pen.beginPath();
      pen.arc(x, y, radius, 0, TURN);
      pen.fill();
    };

    const draw = (now: number) => {
      const seconds = still ? 0 : now / 1000;
      pen.clearRect(0, 0, width, height);
      if (kind === 'sky') {
        for (const star of stars) {
          const x = star.x * width;
          const y = star.y * height;
          const alpha = still ? star.glow * 0.8 : twinkle(star, seconds);
          const colour = star.warm > 0.72 ? '255,232,176' : star.warm < 0.2 ? '196,214,255' : '255,255,255';
          dot(x, y, star.size * 2.6, colour, alpha * 0.55);
          pen.fillStyle = `rgba(${colour},${alpha})`;
          pen.beginPath();
          pen.arc(x, y, star.size * 0.62, 0, TURN);
          pen.fill();
          if (star.glint) {
            const arm = star.size * (3.4 + 2.2 * alpha);
            pen.strokeStyle = `rgba(${colour},${alpha * 0.7})`;
            pen.lineWidth = 0.7;
            pen.beginPath();
            pen.moveTo(x - arm, y);
            pen.lineTo(x + arm, y);
            pen.moveTo(x, y - arm);
            pen.lineTo(x, y + arm);
            pen.stroke();
          }
        }
        if (!still) {
          for (const mote of motes) {
            const at = moteAt(mote, seconds);
            dot(at.x * width, at.y * height, mote.size * 2.4, '255,236,190', at.alpha);
          }
          if (!streak && now > nextStreak) {
            streak = { born: now, x: (0.3 + roll() * 0.6) * width, y: (0.04 + roll() * 0.2) * height, reach: Math.min(width * 0.3, 380), lasts: NIGHT.streakLastsMs };
          }
          const shooting = streak && streakAt(streak, now);
          if (streak && !shooting) {
            streak = null;
            nextStreak = now + NIGHT.streakEveryMs[0] + roll() * (NIGHT.streakEveryMs[1] - NIGHT.streakEveryMs[0]);
          }
          if (shooting) {
            const line = pen.createLinearGradient(shooting.head[0], shooting.head[1], shooting.tail[0], shooting.tail[1]);
            line.addColorStop(0, `rgba(255,250,224,${shooting.alpha})`);
            line.addColorStop(1, 'rgba(255,250,224,0)');
            pen.strokeStyle = line;
            pen.lineWidth = 1.6;
            pen.lineCap = 'round';
            pen.beginPath();
            pen.moveTo(shooting.head[0], shooting.head[1]);
            pen.lineTo(shooting.tail[0], shooting.tail[1]);
            pen.stroke();
            dot(shooting.head[0], shooting.head[1], 5, '255,250,224', shooting.alpha);
          }
        }
      } else {
        for (const fly of flies) {
          const home = still ? { x: fly.x, y: fly.y, alpha: 0.85 } : fireflyAt(fly, seconds);
          const at = curious({ x: home.x * width, y: home.y * height }, still ? null : pointer);
          dot(at.x, at.y, fly.size * 5.5, '255,226,128', home.alpha * 0.5);
          dot(at.x, at.y, fly.size * 1.7, '255,246,196', home.alpha);
        }
      }
      frames += 1;
      element.dataset.frames = String(frames);
    };

    const loop = (now: number) => {
      frame = 0;
      if (!inSight || document.hidden) {
        element.dataset.running = 'false';
        return;
      }
      draw(now);
      frame = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (still || frame || !inSight) return;
      element.dataset.running = 'true';
      frame = requestAnimationFrame(loop);
    };

    const fit = () => {
      const box = element.getBoundingClientRect();
      const density = Math.min(window.devicePixelRatio || 1, MAX_DENSITY);
      width = Math.max(1, Math.round(box.width));
      height = Math.max(1, Math.round(box.height));
      element.width = Math.round(width * density);
      element.height = Math.round(height * density);
      pen.setTransform(density, 0, 0, density, 0, 0);
      stars = makeStars(width, height);
      flies = makeFireflies(width);
      element.dataset.count = String(kind === 'sky' ? stars.length : flies.length);
      if (still || !frame) draw(performance.now());
    };
    const sized = new ResizeObserver(fit);
    sized.observe(element);
    fit();

    const stopWatching = watchSight(element, (visible) => {
      inSight = visible;
      if (inSight) wake();
      else element.dataset.running = 'false';
    });
    const shown = () => wake();
    document.addEventListener('visibilitychange', shown);

    const host = element.closest('section');
    const follow = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const forget = () => {
      pointer = null;
    };
    if (kind === 'meadow' && !still && window.matchMedia('(pointer: fine)').matches) {
      host?.addEventListener('pointermove', follow);
      host?.addEventListener('pointerleave', forget);
    }

    return () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      stopWatching();
      document.removeEventListener('visibilitychange', shown);
      host?.removeEventListener('pointermove', follow);
      host?.removeEventListener('pointerleave', forget);
    };
  }, [kind]);

  return (
    <canvas
      ref={canvas}
      data-particles={kind}
      data-running="false"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      aria-hidden="true"
    />
  );
}
