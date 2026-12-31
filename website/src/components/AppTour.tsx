'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import Reveal from '@/components/Reveal';
import SectionHeading from '@/components/SectionHeading';
import Wave from '@/components/Wave';
import AppClip from '@/components/AppClip';

const LINGER = 4500;
const CLIP = 'screen-time-alert';

export default function AppTour() {
  const { t } = useLanguage();
  const [showing, setShowing] = useState(0);
  const [held, setHeld] = useState(false);
  const tour = useRef<HTMLElement>(null);
  const inSight = useRef(false);

  const screens = [
    { id: 'home', title: t.tour.homeTitle, body: t.tour.homeBody, image: '/screens/tour-home.webp', clip: false },
    { id: 'library', title: t.tour.libraryTitle, body: t.tour.libraryBody, image: '/screens/tour-library.webp', clip: false },
    { id: 'book', title: t.tour.bookTitle, body: t.tour.bookBody, image: '/screens/tour-book.webp', clip: false },
    { id: 'badges', title: t.tour.badgesTitle, body: t.tour.badgesBody, image: '/screens/tour-badges.webp', clip: false },
    { id: 'gate', title: t.tour.gateTitle, body: t.tour.gateBody, image: '/screens/tour-gate.webp', clip: false },
    {
      id: 'screen-time',
      title: t.tour.screenTimeTitle,
      body: t.tour.screenTimeBody,
      image: `/screens/${CLIP}-poster.webp`,
      clip: true,
    },
  ];
  const count = screens.length;
  const rests = screens[showing].clip;

  useEffect(() => {
    const element = tour.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      inSight.current = entry.isIntersecting;
    });
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (held || rests || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      if (inSight.current) setShowing((current) => (current + 1) % count);
    }, LINGER);

    return () => clearInterval(timer);
  }, [held, count, rests, showing]);

  return (
    <section
      ref={tour}
      id="inside"
      className="relative overflow-hidden bg-poster-lilac lg:overflow-visible pb-28 pt-24 sm:pt-32 lg:h-[calc(350*var(--u))] lg:p-0"
    >
      <Wave edge="top" shape="swell" className="text-poster-cream" />

      <div className="relative mx-auto grid max-w-2xl gap-10 px-4 sm:px-6 lg:static lg:mx-0 lg:block lg:max-w-none lg:p-0">
        <Reveal className="min-w-0 lg:absolute lg:left-[calc(107*var(--u))] lg:top-[calc(26*var(--u))] lg:w-[calc(440*var(--u))]">
          <SectionHeading eyebrow={t.tour.eyebrow} title={t.tour.title} intro={t.tour.intro} />
          <ul
            className="mt-8 space-y-2 lg:mt-[calc(14*var(--u))] lg:space-y-[calc(3*var(--u))]"
            onMouseEnter={() => setHeld(true)}
            onMouseLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
          >
            {screens.map((screen, index) => (
              <li key={screen.id}>
                <button
                  type="button"
                  onClick={() => setShowing(index)}
                  aria-pressed={showing === index}
                  className={`flex w-full items-center gap-4 rounded-2xl px-4 py-3 text-left transition-colors duration-300 lg:h-[calc(35*var(--u))] lg:gap-[calc(12*var(--u))] lg:rounded-[calc(12*var(--u))] lg:px-[calc(12*var(--u))] lg:py-0 ${
                    showing === index ? 'bg-white shadow-soft' : 'hover:bg-white/60'
                  }`}
                >
                  <span
                    className={`grid h-9 w-9 flex-shrink-0 place-items-center rounded-full font-rounded text-sm font-bold transition-colors duration-300 lg:h-[calc(21*var(--u))] lg:w-[calc(21*var(--u))] lg:text-[length:calc(10*var(--u))] ${
                      showing === index ? 'bg-[#FFC145] text-poster-navy' : 'bg-poster-navy/10 text-poster-navy'
                    }`}
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-rounded text-lg font-semibold text-poster-navy lg:text-[length:calc(11.6*var(--u))] lg:font-bold lg:leading-[1.2]">
                      {screen.title}
                    </span>
                    <span className="block text-sm text-poster-body lg:text-[length:calc(9.2*var(--u))] lg:leading-[1.3]">
                      {screen.body}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal
          className="order-first min-w-0 lg:absolute lg:left-[calc(664*var(--u))] lg:top-[calc(16*var(--u))] lg:w-[calc(310*var(--u))]"
          delay={120}
        >
          <div className="relative mx-auto w-[70%] max-w-xs lg:mx-0 lg:w-[calc(200*var(--u))] lg:max-w-none">
            <div className="animate-float rounded-[1.4rem] bg-[#0B1030] p-2 shadow-lift ring-1 ring-white/20 [--float-rotate:0deg] [animation-duration:7s] lg:rounded-[calc(17*var(--u))] lg:p-[calc(7*var(--u))]">
              <div
                className="relative aspect-[900/1306] overflow-hidden rounded-[0.9rem] bg-poster-frame lg:rounded-[calc(10*var(--u))]"
                data-screen={screens[showing].id}
              >
                {screens.map((screen, index) => (
                  <Image
                    key={screen.id}
                    src={screen.image}
                    alt={`${screen.title}: ${screen.body}`}
                    fill
                    sizes="(min-width: 1024px) 18vw, 60vw"
                    className={`object-cover transition-all duration-700 ${
                      showing === index ? 'scale-100 opacity-100' : 'scale-[1.04] opacity-0'
                    }`}
                  />
                ))}
                <AppClip
                  name={CLIP}
                  label={t.screenTime.clipLabel}
                  active={screens[showing].clip}
                  once
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                    screens[showing].clip ? 'opacity-100' : 'pointer-events-none opacity-0'
                  }`}
                />
              </div>
            </div>
            <div className="absolute -right-[22%] bottom-[4%] w-[38%] animate-float rounded-[1rem] bg-[#0B1030] p-1.5 shadow-lift ring-1 ring-white/20 [--float-rotate:4deg] [animation-delay:1.4s] lg:bottom-[calc(10*var(--u))] lg:right-[calc(-104*var(--u))] lg:w-[calc(92*var(--u))] lg:rounded-[calc(14*var(--u))] lg:p-[calc(4*var(--u))]">
              <Image
                src="/screens/library-phone.webp"
                alt=""
                width={640}
                height={1391}
                sizes="(min-width: 1024px) 9vw, 24vw"
                className="h-auto w-full rounded-[0.7rem] lg:rounded-[calc(10.5*var(--u))]"
              />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
