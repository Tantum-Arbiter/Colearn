'use client';

import Image from 'next/image';
import { CSSProperties, useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { Crossing, SHOWCASE, SHOWCASE_FRAMES, crossing, restFor } from '@/utils/storyShowcase';
import {
  PAGE_TURN,
  cornerPose,
  easeInOutCubic,
  faceMix,
  foldState,
  landingShadow,
  leadProgress,
  liftShadow,
  sheetPoint,
  stripTint,
} from '@/utils/pageTurn';

const WIDTH = 1600;
const HEIGHT = 1103;
const HALF = WIDTH / 2;
const STRIP_COUNT = PAGE_TURN.curl.strips;
const STRIP_WIDTH = HALF / STRIP_COUNT;
const OVERLAP = HALF * PAGE_TURN.curl.overlap;
const CAST: [number, number][] = [
  [0, 0.6],
  [0.35, 0.18],
  [0.8, 0],
];

const STRIPS = Array.from({ length: STRIP_COUNT }, (_, index) => {
  const a = index * STRIP_WIDTH;
  const b = a + STRIP_WIDTH + (index === STRIP_COUNT - 1 ? 0 : OVERLAP);
  return { a, b, mid: (a + b) / 2 };
});

const CONTROLS = {
  radius: 40,
  buttons: [
    [64, 106],
    [1447, 106],
    [1535, 106],
    [64, 998],
    [1535, 998],
  ],
} as const;


function sheetOf(source: string, kept: Map<string, Promise<HTMLImageElement>>) {
  const known = kept.get(source);
  if (known) return known;
  const sheet = new window.Image();
  sheet.src = source;
  const ready = sheet.decode().then(() => sheet);
  kept.set(source, ready);
  return ready;
}

function castShade(ctx: CanvasRenderingContext2D, from: number, to: number) {
  const shade = ctx.createLinearGradient(from, 0, to, 0);
  CAST.forEach(([stop, alpha]) => shade.addColorStop(stop, `rgba(4, 9, 31, ${alpha})`));
  return shade;
}

function paintControls(ctx: CanvasRenderingContext2D, screen: HTMLImageElement) {
  const { radius, buttons } = CONTROLS;
  ctx.save();
  ctx.beginPath();
  buttons.forEach(([x, y]) => {
    ctx.moveTo(x + radius, y);
    ctx.arc(x, y, radius, 0, Math.PI * 2);
  });
  ctx.clip();
  ctx.drawImage(screen, 0, 0, screen.naturalWidth, screen.naturalHeight, 0, 0, WIDTH, HEIGHT);
  ctx.restore();
}

function paintTurn(
  canvas: HTMLCanvasElement,
  from: HTMLImageElement,
  to: HTMLImageElement,
  screen: HTMLImageElement,
  progress: number
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const sx = canvas.width / WIDTH;
  const sy = canvas.height / HEIGHT;
  const fromScale = from.naturalWidth / WIDTH;
  const toScale = to.naturalWidth / WIDTH;
  const fold = foldState(leadProgress(progress, 0.5), HALF);

  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.drawImage(from, 0, 0, HALF * fromScale, from.naturalHeight, 0, 0, HALF, HEIGHT);
  ctx.drawImage(to, HALF * toScale, 0, HALF * toScale, to.naturalHeight, HALF, 0, HALF, HEIGHT);

  const landing = landingShadow(progress);
  if (landing > 0) {
    ctx.globalAlpha = landing;
    ctx.fillStyle = castShade(ctx, HALF, 0);
    ctx.fillRect(0, 0, HALF, HEIGHT);
  }
  const lift = liftShadow(fold.phi, fold.bend, HALF);
  if (lift.opacity > 0) {
    const reach = HALF * PAGE_TURN.curl.castWidth;
    const start = HALF + lift.translateX;
    ctx.globalAlpha = lift.opacity;
    ctx.fillStyle = castShade(ctx, start, start + reach);
    ctx.fillRect(start, 0, Math.min(reach, WIDTH - start), HEIGHT);
  }
  ctx.globalAlpha = 1;

  STRIPS.forEach((strip) => {
    const pose = cornerPose(strip.a, strip.b, progress, HALF, HEIGHT);
    if (pose.scaleX === 0) return;
    const span = strip.b - strip.a;
    const theta = sheetPoint(strip.mid, fold.phi, fold.bend).theta;
    const back = faceMix(theta);
    const slant = Math.tan((pose.skewDegrees * Math.PI) / 180);
    const centre = HALF + strip.mid + pose.translateX;

    ctx.setTransform(sx * pose.scaleX, 0, sx * slant, sy, sx * centre, sy * (HEIGHT / 2));
    if (back < 1) {
      ctx.drawImage(
        from,
        (HALF + strip.a) * fromScale,
        0,
        span * fromScale,
        from.naturalHeight,
        -span / 2,
        -HEIGHT / 2,
        span,
        HEIGHT
      );
    }
    if (back > 0) {
      ctx.save();
      ctx.globalAlpha = back;
      ctx.transform(-1, 0, 0, 1, 0, 0);
      ctx.drawImage(
        to,
        (HALF - strip.b) * toScale,
        0,
        span * toScale,
        to.naturalHeight,
        -span / 2,
        -HEIGHT / 2,
        span,
        HEIGHT
      );
      ctx.restore();
    }
    ctx.fillStyle = stripTint(theta, pose.scaleX);
    ctx.fillRect(-span / 2, -HEIGHT / 2, Math.min(span, STRIP_WIDTH + 0.5), HEIGHT);
  });

  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  paintControls(ctx, screen);
}

const FRAMES = SHOWCASE_FRAMES;
const BREAK_LAYER = 'break';
const layerOf = (index: number) => (FRAMES[index].book ? FRAMES[index].id : BREAK_LAYER);
const PAGE_LAYERS = FRAMES.filter((frame) => frame.book).map((frame) => frame.id);

const POINTS = [
  { key: 'breakPoint1', icon: 'M4 6.5C4 5.7 4.7 5 5.5 5H11v14H5.5A1.5 1.5 0 014 17.5v-11zM20 6.5c0-.8-.7-1.5-1.5-1.5H13v14h5.5c.8 0 1.5-.7 1.5-1.5v-11z' },
  { key: 'breakPoint2', icon: 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z' },
  { key: 'breakPoint3', icon: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zm10-2a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z' },
] as const;

function GrowingTogether({ shown }: { shown: boolean }) {
  const { t } = useLanguage();
  const rise = (order: number): CSSProperties => ({ '--rise': order } as CSSProperties);

  return (
    <div
      data-break
      data-shown={shown}
      className="showcase-break absolute inset-0 flex flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_115%,#3b3ea8_0%,#1f2a78_42%,#0f1648_100%)] px-[7cqw] text-center text-white"
    >
      <span className="pointer-events-none absolute left-[12%] top-[16%] h-[1.1cqw] w-[1.1cqw] animate-twinkle rounded-full bg-[#FFE7A0]" aria-hidden="true" />
      <span className="pointer-events-none absolute right-[16%] top-[12%] h-[0.8cqw] w-[0.8cqw] animate-twinkle rounded-full bg-white [animation-delay:-1.2s]" aria-hidden="true" />
      <span className="pointer-events-none absolute right-[9%] top-[40%] h-[1cqw] w-[1cqw] animate-twinkle rounded-full bg-[#FFE7A0] [animation-delay:-2s]" aria-hidden="true" />
      <span className="pointer-events-none absolute bottom-[22%] left-[7%] h-[0.8cqw] w-[0.8cqw] animate-twinkle rounded-full bg-white [animation-delay:-0.6s]" aria-hidden="true" />
      <span
        data-break-rise
        style={rise(0)}
        className="grid h-[11cqw] w-[11cqw] place-items-center rounded-full bg-white/10 ring-1 ring-white/20"
        aria-hidden="true"
      >
        <Image src="/art/logo-mark.webp" alt="" width={32} height={32} className="h-[66%] w-[66%]" />
      </span>
      <p data-break-rise data-break-title style={rise(1)} className="mt-[3.4cqw] font-rounded text-[length:6.4cqw] font-bold leading-[1.08]">
        {t.hero.breakTitle}
        <span className="block text-poster-gold">{t.hero.breakTitleHighlight}</span>
      </p>
      <p data-break-rise style={rise(2)} className="mt-[2.6cqw] max-w-[78cqw] text-[length:3.1cqw] leading-[1.4] text-white/85">
        {t.hero.breakBody}
      </p>
      <ul data-break-rise style={rise(3)} className="mt-[3.6cqw] flex flex-wrap justify-center gap-[1.8cqw]">
        {POINTS.map((point) => (
          <li
            key={point.key}
            data-break-point
            className="flex items-center gap-[1.2cqw] rounded-full bg-white/10 px-[2.4cqw] py-[1.2cqw] font-rounded text-[length:2.7cqw] font-semibold ring-1 ring-white/15"
          >
            <svg
              className="h-[3.2cqw] w-[3.2cqw] flex-shrink-0 text-poster-gold"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={point.icon} />
            </svg>
            {t.hero[point.key]}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function StoryFlip({ label, sizes }: { label: string; sizes: string }) {
  const [index, setIndex] = useState(0);
  const [moving, setMoving] = useState<Crossing | 'none'>('none');
  const [waited, setWaited] = useState(0);
  const [still, setStill] = useState(false);
  const book = useRef<HTMLDivElement>(null);
  const leaf = useRef<HTMLCanvasElement>(null);
  const inSight = useRef(true);
  const images = useRef<Partial<Record<string, HTMLImageElement>>>({});
  const sheets = useRef(new Map<string, Promise<HTMLImageElement>>());

  const next = (index + 1) % FRAMES.length;
  const frame = FRAMES[index];
  const coming = FRAMES[next];
  const way = crossing(frame, coming, still);
  const here = layerOf(index);
  const there = layerOf(next);

  useEffect(() => {
    const element = book.current;
    if (!element) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setStill(true);
    const observer = new IntersectionObserver(([entry]) => {
      inSight.current = entry.isIntersecting;
    });
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (moving !== 'none') return;
    const ready = (layer: string) => {
      if (layer === BREAK_LAYER) return true;
      const image = images.current[layer];
      return Boolean(image?.complete && image.naturalWidth > 0);
    };
    if (way === 'turn') {
      [here, there].forEach((layer) => {
        sheetOf(`/screens/book-${layer}-page.webp`, sheets.current).catch(() => undefined);
      });
    }
    const timer = setTimeout(() => {
      if (inSight.current && ready(here) && ready(there)) setMoving(way);
      else setWaited((count) => count + 1);
    }, restFor(frame));

    return () => clearTimeout(timer);
  }, [index, moving, waited, way, here, there, frame]);

  useEffect(() => {
    if (moving === 'none') return;
    const land = () => {
      setIndex((current) => (current + 1) % FRAMES.length);
      setMoving('none');
    };
    if (moving === 'fade' || moving === 'slide') {
      const timer = setTimeout(land, moving === 'fade' ? PAGE_TURN.fadeMs : SHOWCASE.slideMs);
      return () => clearTimeout(timer);
    }

    const canvas = leaf.current;
    const element = book.current;
    const shown = images.current[here];
    if (!canvas || !element || !shown) {
      land();
      return;
    }
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(element.offsetWidth * density);
    canvas.height = Math.round(element.offsetHeight * density);

    let frameId = 0;
    let stopped = false;
    Promise.all([
      sheetOf(`/screens/book-${here}-page.webp`, sheets.current),
      sheetOf(`/screens/book-${there}-page.webp`, sheets.current),
      sheetOf(shown.currentSrc || shown.src, sheets.current),
    ])
      .then(([from, to, screen]) => {
        if (stopped) return;
        const started = performance.now();
        const step = (now: number) => {
          const elapsed = Math.min(1, (now - started) / PAGE_TURN.turnMs);
          paintTurn(canvas, from, to, screen, easeInOutCubic(elapsed));
          canvas.dataset.progress = elapsed.toFixed(2);
          if (elapsed < 1) frameId = requestAnimationFrame(step);
          else land();
        };
        paintTurn(canvas, from, to, screen, 0);
        frameId = requestAnimationFrame(step);
      })
      .catch(() => {
        if (!stopped) land();
      });

    return () => {
      stopped = true;
      cancelAnimationFrame(frameId);
    };
  }, [moving, here, there]);

  const place = (layer: string): { className: string; style?: CSSProperties } => {
    if (layer === here) {
      if (moving === 'slide') return { className: 'z-[2] showcase-slide-out' };
      if (moving === 'fade') return { className: 'z-[2]', style: { opacity: 0, transition: `opacity ${PAGE_TURN.fadeMs}ms linear` } };
      return { className: 'z-[2]' };
    }
    if (layer === there && moving !== 'none') {
      return { className: moving === 'slide' ? 'z-[3] showcase-slide-in' : 'z-[1]' };
    }
    if (layer === there) return { className: 'invisible z-[1]' };
    return { className: 'invisible z-0' };
  };

  const breakPlace = place(BREAK_LAYER);

  return (
    <div
      ref={book}
      role="img"
      aria-label={label}
      data-page={frame.id}
      data-moving={moving}
      data-motion={still ? 'fade' : 'turn'}
      className="relative aspect-[1600/1103] overflow-hidden bg-poster-frame"
      style={{ '--slide-ms': `${SHOWCASE.slideMs}ms` } as CSSProperties}
    >
      {PAGE_LAYERS.map((layer, order) => {
        const spot = place(layer);
        return (
          <Image
            key={layer}
            src={`/screens/book-${layer}.webp`}
            alt=""
            fill
            priority={order === 0}
            loading={order === 0 ? undefined : 'eager'}
            sizes={sizes}
            ref={(image) => {
              if (image) images.current[layer] = image;
            }}
            style={spot.style}
            className={`object-cover ${spot.className}`}
          />
        );
      })}
      <div className={`absolute inset-0 [container-type:size] ${breakPlace.className}`} style={breakPlace.style}>
        <GrowingTogether shown={here === BREAK_LAYER || (there === BREAK_LAYER && moving !== 'none')} />
      </div>

      {moving === 'turn' && (
        <canvas ref={leaf} data-turning data-strips={STRIP_COUNT} className="absolute inset-0 z-[4] h-full w-full" />
      )}
    </div>
  );
}
