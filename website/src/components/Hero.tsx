'use client';

import Image from 'next/image';
import { CSSProperties, useEffect } from 'react';
import { useArrival } from '@/utils/arrival';
import { useLanguage } from '@/i18n/LanguageContext';
import NightSkyCanvas from '@/components/NightSkyCanvas';
import StoreBadges from '@/components/StoreBadges';
import StoryFlip from '@/components/StoryFlip';
import Wave from '@/components/Wave';

const FIREFLIES = [
  { x: 42, y: 214, dx: 16, dy: -22 },
  { x: 86, y: 244, dx: -12, dy: -26 },
  { x: 132, y: 204, dx: 20, dy: -14 },
  { x: 172, y: 250, dx: 14, dy: -30 },
  { x: 60, y: 168, dx: -10, dy: -18 },
  { x: 150, y: 150, dx: 18, dy: 12 },
  { x: 84, y: 128, dx: -14, dy: 16 },
  { x: 1040, y: 216, dx: -18, dy: -24 },
  { x: 1076, y: 250, dx: 12, dy: -28 },
  { x: 1098, y: 188, dx: -16, dy: -12 },
  { x: 1058, y: 160, dx: 14, dy: -20 },
];

const SPARKLES = [
  { x: 180, y: 182, size: 7 },
  { x: 212, y: 212, size: 5 },
  { x: 236, y: 58, size: 6 },
  { x: 1010, y: 118, size: 6 },
  { x: 1088, y: 146, size: 5 },
];

export default function Hero() {
  const { t } = useLanguage();
  const { section: hero, ready } = useArrival<HTMLElement>();

  useEffect(() => {
    const section = hero.current;
    if (!section) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches) return;
    let frame = 0;
    const lean = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = section.getBoundingClientRect();
        section.style.setProperty('--lean-x', ((event.clientX - box.left) / box.width - 0.5).toFixed(3));
        section.style.setProperty('--lean-y', ((event.clientY - box.top) / box.height - 0.5).toFixed(3));
      });
    };
    const settle = () => {
      section.style.setProperty('--lean-x', '0');
      section.style.setProperty('--lean-y', '0');
    };
    section.addEventListener('pointermove', lean);
    section.addEventListener('pointerleave', settle);

    return () => {
      cancelAnimationFrame(frame);
      section.removeEventListener('pointermove', lean);
      section.removeEventListener('pointerleave', settle);
    };
  }, []);
  const titleLines = t.hero.title.split(/(?<=\.)\s+/);

  return (
    <section
      ref={hero}
      id="hero"
      data-arrival
      data-ready={ready}
      className="bg-poster-sky relative overflow-hidden bg-[#1F2A78] pb-36 sm:pb-44 lg:h-[calc(310*var(--u))] lg:pb-0"
    >
      <Image
        src="/art/mock/hero.webp"
        alt=""
        fill
        priority
        sizes="(min-width: 1024px) 100vw, 1px"
        className="hidden object-fill lg:block"
      />
      <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden="true">
        <span
          data-lantern-glow
          className="absolute left-[calc(57.5*var(--u))] top-[calc(40*var(--u))] h-[calc(120*var(--u))] w-[calc(120*var(--u))] animate-glow rounded-full bg-[radial-gradient(circle,rgba(255,214,120,0.5)_0%,rgba(255,190,90,0.2)_36%,rgba(255,190,90,0)_68%)] mix-blend-screen"
        />
        <Image
          data-lantern
          src="/art/mock/lantern.webp"
          alt=""
          width={154}
          height={246}
          priority
          sizes="9vw"
          className="absolute left-[calc(95*var(--u))] top-[calc(60*var(--u))] h-auto w-[calc(45*var(--u))] origin-[50%_4%] animate-sway"
        />
      </div>
      <div data-sky className="absolute inset-0">
        <NightSkyCanvas />
      </div>
      <div
        data-lean
        className="pointer-events-none absolute inset-0 hidden transition-transform duration-700 ease-out [transform:translate3d(calc(var(--lean-x,0)*-14px),calc(var(--lean-y,0)*-9px),0)] lg:block"
        aria-hidden="true"
      >
        {FIREFLIES.map((fly, index) => (
          <span
            key={`${fly.x}-${fly.y}`}
            data-firefly
            className="absolute h-[calc(2.6*var(--u))] w-[calc(2.6*var(--u))] animate-firefly rounded-full bg-[#FFEDB0] shadow-[0_0_calc(7*var(--u))_calc(2*var(--u))_rgba(255,214,110,0.7)]"
            style={
              {
                left: `${(fly.x / 1122) * 100}%`,
                top: `${(fly.y / 310) * 100}%`,
                '--fx': `calc(${fly.dx} * var(--u))`,
                '--fy': `calc(${fly.dy} * var(--u))`,
                animationDuration: `${7 + (index % 5) * 1.3}s`,
                animationDelay: `${-index * 1.7}s`,
              } as CSSProperties
            }
          />
        ))}
        {SPARKLES.map((spark, index) => (
          <svg
            key={`${spark.x}-${spark.y}`}
            viewBox="0 0 24 24"
            className="absolute animate-twinkle text-[#FFE7A0]"
            style={{
              left: `${(spark.x / 1122) * 100}%`,
              top: `${(spark.y / 310) * 100}%`,
              width: `calc(${spark.size} * var(--u))`,
              animationDelay: `${-index * 0.9}s`,
              animationDuration: `${3 + (index % 3) * 0.8}s`,
            }}
          >
            <path d="M12 0C12.8 7 17 11.2 24 12C17 12.8 12.8 17 12 24C11.2 17 7 12.8 0 12C7 11.2 11.2 7 12 0Z" fill="currentColor" />
          </svg>
        ))}
      </div>

      <div className="relative z-[5] mx-auto grid max-w-2xl items-center gap-10 px-4 pt-28 sm:px-6 sm:pt-32 lg:static lg:mx-0 lg:block lg:max-w-none lg:p-0">
        <div className="min-w-0 text-white lg:absolute lg:left-[calc(220*var(--u))] lg:top-[calc(58*var(--u))] lg:w-[calc(330*var(--u))]">
          <h1 data-rise style={{ '--rise': 0 } as CSSProperties} className="font-rounded text-[2.5rem] font-semibold leading-[1.05] drop-shadow-[0_3px_14px_rgba(10,20,80,0.6)] sm:text-5xl lg:text-[length:calc(35.4*var(--u))] lg:font-bold lg:leading-[0.86] lg:drop-shadow-none">
            {titleLines.map((line) => (
              <span key={line} className="block lg:whitespace-nowrap">
                {line}
              </span>
            ))}
            <span className="block text-balance text-poster-gold lg:w-[calc(250*var(--u))]">{t.hero.titleHighlight}</span>
          </h1>
          <p data-rise style={{ '--rise': 1 } as CSSProperties} className="mt-5 max-w-lg text-lg text-white/90 lg:mt-[calc(8*var(--u))] lg:w-[calc(300*var(--u))] lg:max-w-none lg:text-[length:calc(10.2*var(--u))] lg:leading-[1.33]">
            {t.hero.subtitle}
          </p>
          <div data-rise style={{ '--rise': 2 } as CSSProperties}>
            <StoreBadges tone="light" className="mt-7 lg:mt-[calc(7*var(--u))]" />
          </div>
          <p data-rise style={{ '--rise': 3 } as CSSProperties} className="mt-4 text-sm text-white/80 lg:mt-[calc(5*var(--u))] lg:text-[length:calc(8*var(--u))]">
            {t.hero.trial}
          </p>
        </div>

        <div className="pointer-events-none relative mx-auto w-full min-w-0 max-w-md transition-transform duration-700 ease-out lg:absolute lg:left-[calc(566*var(--u))] lg:top-[calc(60*var(--u))] lg:mx-0 lg:w-[calc(436*var(--u))] lg:max-w-none lg:[transform:translate3d(calc(var(--lean-x,0)*10px),calc(var(--lean-y,0)*6px),0)]">
          <div data-rise style={{ '--rise': 2 } as CSSProperties} className="flex items-end justify-center gap-3 lg:gap-[calc(12*var(--u))]">
            <div className="relative min-w-0 flex-1 animate-float rounded-[1.2rem] bg-[#0B1030] p-2 shadow-lift ring-1 ring-white/20 [--float-rotate:0deg] [animation-duration:7s] lg:rounded-[calc(17*var(--u))] lg:p-[calc(7*var(--u))]">
              <span
                className="absolute left-1 top-1/2 h-1 w-1 -translate-y-1/2 rounded-full bg-white/25 lg:left-[calc(2.5*var(--u))] lg:h-[calc(2.5*var(--u))] lg:w-[calc(2.5*var(--u))]"
                aria-hidden="true"
              />
              <div className="overflow-hidden rounded-[0.7rem] lg:rounded-[calc(10*var(--u))]">
                <StoryFlip label={t.hero.storyAlt} sizes="(min-width: 1024px) 30vw, 70vw" />
              </div>
            </div>
            <div className="w-[23%] flex-shrink-0 animate-float rounded-[1.1rem] bg-[#0B1030] p-1.5 shadow-lift ring-1 ring-white/20 [--float-rotate:3deg] [animation-delay:1.1s] lg:w-[calc(98*var(--u))] lg:rounded-[calc(15*var(--u))] lg:p-[calc(4*var(--u))]">
              <Image
                src="/screens/home.webp"
                alt={t.hero.phoneAlt}
                width={640}
                height={1391}
                priority
                sizes="(min-width: 1024px) 9vw, 22vw"
                className="h-auto w-full rounded-[0.8rem] lg:rounded-[calc(11.5*var(--u))]"
              />
            </div>
          </div>
          <Image
            src="/art/tile-stories.webp"
            alt=""
            width={128}
            height={128}
            loading="eager"
            sizes="(min-width: 1024px) 5vw, 60px"
            className="absolute -left-3 -top-6 h-auto w-[14%] animate-float rounded-2xl shadow-lift [--float-rotate:-12deg] [animation-delay:0.6s] lg:left-[calc(-40*var(--u))] lg:top-[calc(-14*var(--u))] lg:w-[calc(40*var(--u))] lg:rounded-[calc(9*var(--u))]"
          />
          <Image
            src="/art/tile-music.webp"
            alt=""
            width={128}
            height={128}
            loading="eager"
            sizes="(min-width: 1024px) 4vw, 52px"
            className="absolute -right-2 -top-8 h-auto w-[12%] animate-float rounded-2xl shadow-lift [--float-rotate:10deg] [animation-delay:1.6s] [animation-duration:6.2s] lg:left-[calc(338*var(--u))] lg:right-auto lg:top-[calc(-6*var(--u))] lg:w-[calc(34*var(--u))] lg:rounded-[calc(8*var(--u))]"
          />
          <Image
            src="/art/star.webp"
            alt=""
            width={30}
            height={29}
            loading="eager"
            className="absolute left-[38%] top-[-12%] h-auto w-[7%] animate-twinkle lg:left-[calc(120*var(--u))] lg:top-[calc(-21*var(--u))] lg:w-[calc(16*var(--u))]"
          />
          <span
            className="absolute hidden animate-float font-rounded text-poster-gold [--float-rotate:8deg] lg:left-[calc(250*var(--u))] lg:top-[calc(-27*var(--u))] lg:block lg:text-[length:calc(24*var(--u))] lg:leading-none"
            aria-hidden="true"
          >
            ♪
          </span>
        </div>
      </div>

      <Wave edge="bottom" shape="twin" className="text-poster-cream" tall="h-[48px] sm:h-[80px] lg:h-[calc(18*var(--u))]" />
    </section>
  );
}
