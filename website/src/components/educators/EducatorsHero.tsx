'use client';

import Image from 'next/image';
import { CSSProperties } from 'react';
import { useArrival } from '@/utils/arrival';
import { useLanguage } from '@/i18n/LanguageContext';
import Wave from '@/components/Wave';
import SceneLife from '@/components/scene/SceneLife';

const BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 font-rounded text-lg font-semibold hover:-translate-y-1 active:scale-95 lg:h-[calc(49*var(--v))] lg:gap-[calc(12*var(--v))] lg:p-0 lg:text-[length:calc(16.5*var(--v))]';

const LEAN = [0, 0.4] as const;

export default function EducatorsHero() {
  const { t } = useLanguage();
  const { section, ready } = useArrival<HTMLElement>();

  return (
    <section
      ref={section}
      data-arrival
      data-ready={ready}
      className="bg-poster-sky relative overflow-hidden bg-[#27327F] pb-32 pt-28 sm:pb-40 sm:pt-32 lg:h-[calc(415*var(--v))] lg:bg-none lg:p-0">
      <Image
        src="/art/educators/hero.webp"
        alt={t.educators.heroArtAlt}
        fill
        priority
        sizes="(min-width: 1024px) 100vw, 1px"
        className="hidden object-fill lg:block"
      />
      <SceneLife
        band={{ w: 1774, h: 415 }}
        unit="--v"
        className="hidden lg:block"
        items={[
          { kind: 'glow', x: 1440, y: 166, size: 120 },
          { kind: 'glow', x: 1215, y: 300, size: 170 },
          { kind: 'twinkle', x: 857.5, y: 126.5, size: 11 },
          { kind: 'twinkle', x: 936.5, y: 157.5, size: 10 },
          { kind: 'twinkle', x: 191.5, y: 176, size: 10 },
          { kind: 'twinkle', x: 168, y: 237, size: 9 },
          { kind: 'firefly', x: 1560, y: 310, dx: 16, dy: -22 },
          { kind: 'firefly', x: 1660, y: 260, dx: -14, dy: -18 },
          { kind: 'firefly', x: 1710, y: 340, dx: -10, dy: -24 },
          { kind: 'firefly', x: 1010, y: 340, dx: 14, dy: -20 },
          { kind: 'firefly', x: 130, y: 320, dx: 12, dy: -18 },
          { kind: 'firefly', x: 70, y: 260, dx: 10, dy: -14 },
        ]}
      />

      <div className="relative mx-auto max-w-2xl px-4 text-white sm:px-6 lg:static lg:mx-0 lg:max-w-none lg:p-0">
        <div className="lg:absolute lg:left-[calc(254*var(--v))] lg:top-[calc(91*var(--v))] lg:w-[calc(620*var(--v))]">
          <p data-rise style={{ '--rise': 0 } as CSSProperties} className="inline-flex items-center gap-2 rounded-full bg-[#2552C2] px-4 py-2 font-rounded text-sm font-semibold lg:h-[calc(33*var(--v))] lg:gap-[calc(9*var(--v))] lg:px-[calc(15*var(--v))] lg:py-0 lg:text-[length:calc(15*var(--v))]">
            <svg
              className="h-4 w-4 lg:h-[calc(17*var(--v))] lg:w-[calc(17*var(--v))]"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 4L1.5 9.5 12 15l8.5-4.45V16h2V9.5L12 4zM6 13.3v3.2c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-3.2L12 16.5 6 13.3z" />
            </svg>
            {t.educators.forEducators}
          </p>
          <h1 data-rise style={{ '--rise': 1 } as CSSProperties} className="mt-5 text-balance font-rounded text-[2.4rem] font-semibold leading-[1.06] sm:text-5xl lg:mt-[calc(8*var(--v))] lg:text-[length:calc(45.5*var(--v))] lg:font-bold lg:leading-[1.04]">
            {t.educators.heroTitle} <span className="text-poster-gold">{t.educators.heroTitleHighlight}</span>
          </h1>
          <p data-rise style={{ '--rise': 2 } as CSSProperties} className="mt-5 max-w-xl text-lg text-white/90 lg:mt-[calc(15*var(--v))] lg:w-[calc(545*var(--v))] lg:max-w-none lg:text-[length:calc(18.2*var(--v))] lg:leading-[1.52]">
            {t.educators.heroSubtitle}
          </p>
          <div data-rise style={{ '--rise': 3 } as CSSProperties} className="mt-8 flex flex-wrap gap-4 lg:mt-[calc(18*var(--v))] lg:flex-nowrap lg:gap-[calc(22*var(--v))]">
            <a href="#get-started" className={`${BUTTON} group bg-white text-poster-navy lg:w-[calc(249*var(--v))]`}>
              {t.educators.requestSchoolAccess}
              <svg
                className="h-5 w-5 transition-transform group-hover:translate-x-1.5 lg:h-[calc(17*var(--v))] lg:w-[calc(17*var(--v))]"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M5 12h14m-6-6l6 6-6 6" />
              </svg>
            </a>
            <a
              href="#inside"
              className={`${BUTTON} border-2 border-white text-white hover:bg-white/10 lg:w-[calc(261*var(--v))] lg:border-[length:calc(2*var(--v))]`}
            >
              <svg
                className="h-5 w-5 lg:h-[calc(18*var(--v))] lg:w-[calc(18*var(--v))]"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M7 4.5v15l13-7.5z" />
              </svg>
              {t.educators.seeInside}
            </a>
          </div>
        </div>

        <Image
          src="/art/educators/hero-art.webp"
          alt=""
          width={1190}
          height={710}
          sizes="(min-width: 1024px) 1px, 92vw"
          priority
          className="mx-auto mt-10 h-auto w-full max-w-md rounded-[2rem] [mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_78%)] lg:hidden"
        />
      </div>

      <Wave edge="bottom" shape="swell" className="text-poster-cream lg:hidden" />
      <Wave
        edge="bottom"
        shape="lean"
        className="hidden text-poster-cream lg:block"
        tall="lg:h-[calc(45*var(--v))]"
        span={LEAN}
      />
    </section>
  );
}
