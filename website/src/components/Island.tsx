'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import Reveal from '@/components/Reveal';
import SectionHeading from '@/components/SectionHeading';

const TRAIL =
  'M640 480 C590 505 535 515 480 505 C425 495 370 460 320 480 C270 500 320 580 400 585 C450 588 495 592 540 600 C585 608 625 625 660 645 C692 663 722 678 745 695';

const STOPS = [
  { x: 640, y: 480, at: 0 },
  { x: 480, y: 505, at: 0.18 },
  { x: 320, y: 480, at: 0.37 },
  { x: 400, y: 585, at: 0.56 },
  { x: 540, y: 600, at: 0.72 },
  { x: 660, y: 645, at: 0.88 },
  { x: 745, y: 695, at: 1 },
];

const STAR = 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z';
const LEAF = 'M5 19C5 10 10 5 19 5c0 9-5 14-14 14zM5 19c3-5 6-8 10-10';
const CALENDAR = 'M7 3v3m10-3v3M4.5 9.5h15M6 5.5h12a1.5 1.5 0 011.5 1.5v11.5A1.5 1.5 0 0118 20H6a1.5 1.5 0 01-1.5-1.5V7A1.5 1.5 0 016 5.5z';

export default function Island() {
  const { t } = useLanguage();
  const painting = useRef<HTMLDivElement>(null);
  const [reached, setReached] = useState(STOPS.length);

  useEffect(() => {
    const element = painting.current;
    if (!element) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let waiting = false;
    const follow = () => {
      waiting = false;
      const box = element.getBoundingClientRect();
      const centre = box.top + box.height / 2;
      const travelled = (window.innerHeight * 0.95 - centre) / (window.innerHeight * 0.45);
      const progress = Math.min(1, Math.max(0, travelled));
      element.style.setProperty('--trail', progress.toFixed(3));
      setReached(STOPS.filter((stop) => progress >= stop.at - 0.01).length);
    };
    const onScroll = () => {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(follow);
    };
    const inSight = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
      } else {
        window.removeEventListener('scroll', onScroll);
      }
    });
    inSight.observe(element);
    follow();

    return () => {
      inSight.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const path = [
    { title: t.island.stopsTitle, body: t.island.stopsBody, icon: STAR, badge: 'text-star-deep', filled: true },
    { title: t.island.skillsTitle, body: t.island.skillsBody, icon: LEAF, badge: 'text-mint', filled: false },
    { title: t.island.paceTitle, body: t.island.paceBody, icon: CALENDAR, badge: 'text-amber-500', filled: false },
  ];

  return (
    <section
      id="island"
      className="relative bg-poster-cream pb-16 pt-20 sm:pb-20 sm:pt-24 lg:h-[calc(152*var(--u))] lg:p-0"
    >
      <div className="mx-auto grid max-w-2xl items-center gap-12 px-4 sm:px-6 lg:static lg:mx-0 lg:block lg:max-w-none lg:p-0">
        <Reveal className="min-w-0 lg:absolute lg:left-[calc(107*var(--u))] lg:top-[calc(4*var(--u))] lg:w-[calc(170*var(--u))]">
          <SectionHeading
            eyebrow={t.island.eyebrow}
            title={t.island.title}
            intro={t.island.body}
            titleClassName="lg:w-[calc(125*var(--u))] lg:text-[length:calc(22.4*var(--u))]"
          />
        </Reveal>

        <Reveal className="min-w-0 lg:absolute lg:left-[calc(291*var(--u))] lg:top-0 lg:w-[calc(426*var(--u))]" delay={100}>
          <div className="flex items-center gap-4 lg:items-start lg:gap-[calc(17*var(--u))]">
            <div className="w-24 flex-shrink-0 animate-bob rounded-[1.4rem] bg-poster-frame p-1.5 shadow-lift sm:w-32 sm:rounded-[1.7rem] lg:mt-[calc(1*var(--u))] lg:w-[calc(79*var(--u))] lg:rounded-[calc(13*var(--u))] lg:p-[calc(3.5*var(--u))]">
              <Image
                src="/screens/island.webp"
                alt={t.island.screenAlt}
                width={640}
                height={1391}
                sizes="(min-width: 1024px) 8vw, 128px"
                className="h-auto w-full rounded-[1.1rem] sm:rounded-[1.35rem] lg:aspect-[72/139] lg:rounded-[calc(10*var(--u))] lg:object-cover lg:object-top"
              />
            </div>
            <div
              ref={painting}
              data-trail
              className="relative aspect-[1122/700] min-w-0 flex-1 overflow-hidden rounded-[1.75rem] shadow-lift sm:rounded-[2.25rem] lg:aspect-[330/147] lg:rounded-[calc(17*var(--u))]"
            >
              <div className="absolute inset-x-0 top-[-36%] aspect-[1122/1402] lg:top-[-54%]">
                <Image
                  src="/art/island.webp"
                  alt={t.island.artAlt}
                  fill
                  sizes="(min-width: 1024px) 32vw, 70vw"
                  className="object-cover"
                />
                <svg viewBox="0 0 1122 1402" className="absolute inset-0 h-full w-full" aria-hidden="true">
                  <defs>
                    <mask id="trail-so-far" maskUnits="userSpaceOnUse" x="0" y="0" width="1122" height="1402">
                      <path
                        d={TRAIL}
                        pathLength={1}
                        fill="none"
                        stroke="#fff"
                        strokeWidth={70}
                        strokeLinecap="round"
                        className="trail-reveal"
                      />
                    </mask>
                  </defs>
                  <g mask="url(#trail-so-far)" fill="none" strokeLinecap="round">
                    <path d={TRAIL} stroke="#FFD166" strokeOpacity={0.22} strokeWidth={34} />
                    <path d={TRAIL} stroke="#FFF3D6" strokeWidth={11} strokeDasharray="1 27" />
                  </g>
                  {STOPS.map((stop, index) => (
                    <g key={stop.at} transform={`translate(${stop.x} ${stop.y})`}>
                      <g className={index < reached ? 'trail-stop trail-stop-on' : 'trail-stop'}>
                        <circle r={46} fill="#FFD166" fillOpacity={0.3} />
                        <circle r={34} fill="#FFC145" stroke="#FDFAF2" strokeWidth={6} />
                        <text
                          y={12}
                          textAnchor="middle"
                          fontSize={34}
                          fontWeight={600}
                          fill="#1E1B4B"
                          className="font-rounded"
                        >
                          {index + 1}
                        </text>
                      </g>
                    </g>
                  ))}
                </svg>
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal
          className="min-w-0 lg:absolute lg:left-[calc(771*var(--u))] lg:top-[calc(3*var(--u))] lg:w-[calc(300*var(--u))]"
          delay={200}
        >
          <h3 className="font-rounded text-xl font-semibold text-poster-navy lg:pl-[calc(4*var(--u))] lg:text-[length:calc(13.6*var(--u))] lg:leading-tight">
            {t.island.pathTitle}
          </h3>
          <ul className="relative mt-5 space-y-5 lg:mt-[calc(11*var(--u))] lg:space-y-[calc(13.5*var(--u))]">
            <span
              className="absolute hidden border-l border-dashed border-poster-navy/20 lg:bottom-[calc(14*var(--u))] lg:left-[calc(12.5*var(--u))] lg:top-[calc(14*var(--u))] lg:block"
              aria-hidden="true"
            />
            {path.map((step) => (
              <li key={step.title} className="group relative flex gap-3 lg:items-center lg:gap-[calc(17*var(--u))]">
                <span
                  className={`grid h-10 w-10 flex-shrink-0 place-items-center rounded-full bg-white shadow-soft group-hover:animate-wiggle lg:h-[calc(25*var(--u))] lg:w-[calc(25*var(--u))] ${step.badge}`}
                >
                  <svg
                    className="h-5 w-5 lg:h-[calc(14*var(--u))] lg:w-[calc(14*var(--u))]"
                    viewBox="0 0 24 24"
                    fill={step.filled ? 'currentColor' : 'none'}
                    stroke="currentColor"
                    strokeWidth={1.9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d={step.icon} />
                  </svg>
                </span>
                <div>
                  <p className="font-rounded font-semibold text-poster-navy lg:text-[length:calc(10*var(--u))] lg:leading-[1.25]">
                    {step.title}
                  </p>
                  <p className="text-sm text-poster-body lg:mt-[calc(2*var(--u))] lg:text-[length:calc(9*var(--u))] lg:leading-[1.3]">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
