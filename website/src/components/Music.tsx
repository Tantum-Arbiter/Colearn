'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import Reveal from '@/components/Reveal';
import SectionHeading from '@/components/SectionHeading';
import Stars from '@/components/Stars';
import Wave from '@/components/Wave';
import { playChime } from '@/utils/chime';
import SceneLife from '@/components/scene/SceneLife';

const INSTRUMENTS = [
  { id: 'flute', note: 72 },
  { id: 'recorder', note: 74 },
  { id: 'ocarina', note: 76 },
  { id: 'clarinet', note: 67 },
  { id: 'saxophone', note: 64 },
  { id: 'trumpet', note: 79 },
] as const;

type Instrument = (typeof INSTRUMENTS)[number]['id'];

export default function Music() {
  const { t } = useLanguage();
  const [playing, setPlaying] = useState<Instrument | null>(null);

  const play = (instrument: Instrument, note: number) => {
    playChime(note);
    setPlaying(instrument);
  };

  return (
    <section
      id="music"
      className="bg-poster-dusk relative overflow-hidden bg-poster-cream py-28 [--above:#E8F4EC] sm:py-36 lg:h-[calc(200*var(--u))] lg:bg-[linear-gradient(to_bottom,#E8F4EC_50%,#FDF6ED_50%)] lg:p-0"
    >
      <Image src="/art/mock/music.webp" alt="" fill sizes="(min-width: 1024px) 100vw, 1px" className="hidden object-fill lg:block" />
      <SceneLife
        band={{ w: 1122, h: 200 }}
        unit="--u"
        className="hidden lg:block"
        items={[
          { kind: 'twinkle', x: 51.5, y: 42.5, size: 11 },
          { kind: 'twinkle', x: 1088.5, y: 77.5, size: 9 },
          { kind: 'twinkle', x: 1052, y: 116.5, size: 11 },
          { kind: 'twinkle', x: 85, y: 160, size: 6, tone: 'white' },
          { kind: 'twinkle', x: 1019.5, y: 145.5, size: 5, tone: 'white' },
          { kind: 'twinkle', x: 22, y: 112, size: 5, tone: 'white' },
        ]}
      />
      <Wave edge="top" shape="drift" className="text-poster-mint" />
      <Wave edge="bottom" shape="tide" className="text-poster-cream" />
      <Stars className="opacity-70 lg:hidden" />

      <div className="relative z-[4] mx-auto grid max-w-2xl items-center gap-12 px-4 sm:px-6 lg:static lg:mx-0 lg:block lg:max-w-none lg:p-0">
        <Reveal className="min-w-0 lg:absolute lg:left-[calc(116*var(--u))] lg:top-[calc(31*var(--u))] lg:w-[calc(238*var(--u))]">
          <SectionHeading
            eyebrow={t.music.eyebrow}
            title={t.music.title}
            intro={t.music.body}
            tone="night"
            titleClassName="lg:text-[length:calc(21.6*var(--u))]"
            introClassName="lg:w-[calc(215*var(--u))]"
          />
        </Reveal>

        <Reveal
          className="min-w-0 lg:absolute lg:left-[calc(372*var(--u))] lg:top-[calc(28*var(--u))] lg:w-[calc(305*var(--u))]"
          delay={100}
        >
          <div className="rounded-[1.75rem] bg-[#444D78] p-2.5 shadow-2xl ring-1 ring-white/15 transition-transform duration-500 hover:rotate-1 hover:scale-[1.02] lg:rounded-[calc(19*var(--u))] lg:p-[calc(6*var(--u))]">
            <Image
              src="/screens/flute.webp"
              alt={t.music.fluteAlt}
              width={1400}
              height={687}
              sizes="(min-width: 1024px) 28vw, 92vw"
              className="h-auto w-full rounded-[1.2rem] lg:aspect-[293/137] lg:rounded-[calc(13*var(--u))] lg:object-cover"
            />
          </div>
        </Reveal>

        <Reveal
          className="min-w-0 lg:absolute lg:left-[calc(727*var(--u))] lg:top-[calc(25*var(--u))] lg:w-[calc(263*var(--u))]"
          delay={200}
        >
          <ul className="grid grid-cols-3 gap-x-3 gap-y-6 lg:gap-x-[calc(17*var(--u))] lg:gap-y-[calc(1*var(--u))]">
            {INSTRUMENTS.map(({ id, note }) => (
              <li key={id} className="text-center">
                <button
                  type="button"
                  onClick={() => play(id, note)}
                  onAnimationEnd={() => setPlaying(null)}
                  className={`mx-auto block w-full max-w-[6.5rem] rounded-full hover:-translate-y-1.5 hover:scale-105 active:scale-90 lg:max-w-none ${
                    playing === id ? 'animate-wiggle' : ''
                  }`}
                >
                  <Image
                    src={`/art/medallions/${id}.webp`}
                    alt=""
                    width={320}
                    height={320}
                    sizes="(min-width: 1024px) 7vw, 104px"
                    className="mx-auto h-auto w-full drop-shadow-[0_6px_16px_rgba(255,209,102,0.35)] lg:w-[calc(64*var(--u))]"
                  />
                  <span className="mt-2 block font-rounded text-sm text-white/90 lg:mt-[calc(2*var(--u))] lg:text-[length:calc(9.2*var(--u))] lg:leading-[1.3]">
                    {t.music[id]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-center text-sm text-star/90 lg:sr-only">{t.music.tapHint}</p>
        </Reveal>
      </div>
    </section>
  );
}
