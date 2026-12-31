'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';

const BOOK = 'M12 6.5c-1.7-1.3-3.8-2-6-2-1 0-2 .2-3 .5v13c1-.3 2-.5 3-.5 2.2 0 4.3.7 6 2m0-13c1.7-1.3 3.8-2 6-2 1 0 2 .2 3 .5v13c-1-.3-2-.5-3-.5-2.2 0-4.3.7-6 2m0-13v13';
const NOTE = 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zm10-2a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z';
const SPROUT = 'M12 21v-8m0 0c0-4-2.5-6.5-7-6.5 0 4 2.5 6.5 7 6.5zm0-2c0-4 2.5-6.5 7-6.5 0 4-2.5 6.5-7 6.5z';
const BARS = 'M5 20v-6m7 6V9m7 11V4';

const ISLAND_STOPS = [
  { left: 18, top: 38 },
  { left: 38, top: 55 },
  { left: 60, top: 70 },
  { left: 82, top: 78 },
];

const ARROW =
  'absolute top-[38%] z-10 hidden h-12 w-12 place-items-center rounded-full bg-white text-poster-navy shadow-card hover:scale-110 active:scale-95 sm:grid lg:top-[calc(128*var(--v))] lg:h-[calc(47*var(--v))] lg:w-[calc(47*var(--v))]';

function restOf(strip: HTMLElement, card: HTMLElement) {
  const centred = card.offsetLeft - strip.offsetLeft + card.offsetWidth / 2 - strip.clientWidth / 2;

  return Math.min(Math.max(centred, 0), strip.scrollWidth - strip.clientWidth);
}

export default function ProductCards() {
  const { t } = useLanguage();
  const [active, setActive] = useState(0);
  const row = useRef<HTMLUListElement>(null);

  const cards = [
    {
      title: t.educators.cardReadTitle,
      body: t.educators.cardReadBody,
      image: '/screens/reader.webp',
      alt: t.stories.readerAlt,
      fit: 'object-cover object-bottom',
      icon: BOOK,
      tone: 'text-[#D88A1F]',
    },
    {
      title: t.educators.cardMusicTitle,
      body: t.educators.cardMusicBody,
      image: '/screens/flute.webp',
      alt: t.music.fluteAlt,
      fit: 'object-cover',
      icon: NOTE,
      tone: 'text-[#E8742A]',
    },
    {
      title: t.educators.cardJourneyTitle,
      body: t.educators.cardJourneyBody,
      image: '/art/island.webp',
      alt: t.island.artAlt,
      fit: 'object-cover object-[50%_40%]',
      icon: SPROUT,
      tone: 'text-[#4E9A3E]',
    },
    {
      title: t.educators.cardProgressTitle,
      body: t.educators.cardProgressBody,
      image: '/screens/badges.webp',
      alt: t.educators.progressAlt,
      fit: 'object-cover',
      icon: BARS,
      tone: 'text-[#D88A1F]',
    },
  ];

  const show = (index: number) => {
    const next = (index + cards.length) % cards.length;
    setActive(next);
    const strip = row.current;
    const card = strip?.children[next] as HTMLElement | undefined;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (strip && card) strip.scrollTo({ left: restOf(strip, card), behavior });
  };

  const follow = () => {
    const strip = row.current;
    if (!strip || strip.scrollWidth <= strip.clientWidth) return;
    const nearest = Array.from(strip.children).reduce(
      (best, child, index) => {
        const card = child as HTMLElement;
        const distance = Math.abs(restOf(strip, card) - strip.scrollLeft);
        return distance < best.distance ? { index, distance } : best;
      },
      { index: 0, distance: Number.POSITIVE_INFINITY }
    );
    setActive(nearest.index);
  };

  return (
    <section
      id="inside"
      className="relative bg-poster-cream pb-10 pt-6 lg:h-[calc(345*var(--v))] lg:p-0"
    >
      <button
        type="button"
        onClick={() => show(active - 1)}
        aria-label={t.educators.previous}
        className={`${ARROW} left-2 lg:left-[calc(93*var(--v))]`}
      >
        <svg className="h-5 w-5 lg:h-[calc(18*var(--v))] lg:w-[calc(18*var(--v))]" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <button
        type="button"
        onClick={() => show(active + 1)}
        aria-label={t.educators.next}
        className={`${ARROW} right-2 lg:right-[calc(79*var(--v))]`}
      >
        <svg className="h-5 w-5 lg:h-[calc(18*var(--v))] lg:w-[calc(18*var(--v))]" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>

      <ul
        ref={row}
        onScroll={follow}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 pt-2 sm:px-16 lg:absolute lg:left-[calc(157*var(--v))] lg:top-[calc(13*var(--v))] lg:gap-[calc(16*var(--v))] lg:overflow-visible lg:p-0"
      >
        {cards.map((card, index) => (
          <li
            key={card.title}
            className={`w-[82%] flex-shrink-0 snap-center rounded-[1.6rem] bg-[#FFFBF3] p-3 shadow-soft transition-transform duration-300 hover:-translate-y-2 sm:w-[46%] lg:min-h-[calc(284*var(--v))] lg:w-[calc(357*var(--v))] lg:rounded-[calc(24*var(--v))] lg:p-[calc(12*var(--v))] ${
              active === index ? 'lg:-translate-y-[calc(5*var(--v))]' : ''
            }`}
          >
            <div className="relative aspect-[331/169] overflow-hidden rounded-[1.2rem] lg:rounded-[calc(19*var(--v))]">
              <Image
                src={card.image}
                alt={card.alt}
                fill
                sizes="(min-width: 1024px) 20vw, (min-width: 640px) 44vw, 80vw"
                className={card.fit}
              />
              {index === 2 &&
                ISLAND_STOPS.map((stop, order) => (
                  <span
                    key={stop.left}
                    className="absolute grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[#FFF3D6] bg-[#FFC145] font-rounded text-sm font-bold text-poster-navy shadow-soft lg:h-[calc(38*var(--v))] lg:w-[calc(38*var(--v))] lg:border-[length:calc(3*var(--v))] lg:text-[length:calc(18*var(--v))]"
                    style={{ left: `${stop.left}%`, top: `${stop.top}%` }}
                    aria-hidden="true"
                  >
                    {order + 1}
                  </span>
                ))}
            </div>
            <div className="mt-4 flex gap-3 px-1 pb-2 lg:mt-[calc(15*var(--v))] lg:gap-[calc(14*var(--v))] lg:px-[calc(9*var(--v))] lg:pb-0">
              <span
                className={`grid h-11 w-11 flex-shrink-0 place-items-center rounded-full bg-[#FBE4A8] lg:h-[calc(44*var(--v))] lg:w-[calc(44*var(--v))] ${card.tone}`}
              >
                <svg
                  className="h-6 w-6 lg:h-[calc(25*var(--v))] lg:w-[calc(25*var(--v))]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d={card.icon} />
                </svg>
              </span>
              <div className="min-w-0">
                <h2 className="font-rounded text-xl font-semibold text-poster-navy lg:text-[length:calc(20.5*var(--v))] lg:font-bold lg:leading-[1.2]">
                  {card.title}
                </h2>
                <p className="mt-1 text-poster-body lg:mt-[calc(4*var(--v))] lg:text-[length:calc(15*var(--v))] lg:leading-[1.4]">
                  {card.body}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-2 flex justify-center gap-3 lg:absolute lg:left-0 lg:right-0 lg:top-[calc(318*var(--v))] lg:mt-0 lg:gap-[calc(12*var(--v))]">
        {cards.map((card, index) => (
          <button
            key={card.title}
            type="button"
            onClick={() => show(index)}
            aria-label={card.title}
            aria-current={active === index}
            className={`h-3 w-3 rounded-full hover:scale-125 lg:h-[calc(12*var(--v))] lg:w-[calc(12*var(--v))] ${
              active === index ? 'bg-[#14125B]' : 'bg-[#D2CDD1]'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
