'use client';

import AppClip from '@/components/AppClip';
import { useLanguage } from '@/i18n/LanguageContext';
import Reveal from '@/components/Reveal';
import SectionHeading from '@/components/SectionHeading';

const BOOK = 'M12 6.5c-1.7-1.3-3.8-2-6-2-1 0-2 .2-3 .5v13c1-.3 2-.5 3-.5 2.2 0 4.3.7 6 2m0-13c1.7-1.3 3.8-2 6-2 1 0 2 .2 3 .5v13c-1-.3-2-.5-3-.5-2.2 0-4.3.7-6 2m0-13v13';
const MIC = 'M12 15a3 3 0 003-3V6a3 3 0 10-6 0v6a3 3 0 003 3zm0 0v4m-4 0h8M6 11.5a6 6 0 0012 0';
const PLAY = 'M8 5.5v13l11-6.5z';

export default function Stories() {
  const { t } = useLanguage();

  const ways = [
    {
      title: t.stories.readTitle,
      body: t.stories.readBody,
      icon: BOOK,
      filled: false,
      card: 'bg-[#FDF3DD]',
      badge: 'bg-[#FBDF9B] text-[#C8891B]',
      tilt: 'hover:-rotate-2',
    },
    {
      title: t.stories.recordTitle,
      body: t.stories.recordBody,
      icon: MIC,
      filled: false,
      card: 'bg-[#F1E7F7]',
      badge: 'bg-[#E0C8F5] text-[#7B55C7]',
      tilt: 'hover:rotate-2',
    },
    {
      title: t.stories.playTitle,
      body: t.stories.playBody,
      icon: PLAY,
      filled: true,
      card: 'bg-[#E6F2E8]',
      badge: 'bg-[#C6E9DC] text-[#2E9E6F]',
      tilt: 'hover:-rotate-2',
    },
  ];

  return (
    <section
      id="stories"
      className="relative bg-poster-cream pb-24 pt-16 sm:pb-28 sm:pt-20 lg:h-[calc(232*var(--u))] lg:p-0"
    >
      <div className="mx-auto grid max-w-2xl items-center gap-12 px-4 sm:px-6 lg:static lg:mx-0 lg:block lg:max-w-none lg:p-0">
        <Reveal className="min-w-0 lg:absolute lg:left-[calc(107*var(--u))] lg:top-[calc(37*var(--u))] lg:w-[calc(196*var(--u))]">
          <SectionHeading
            eyebrow={t.stories.eyebrow}
            title={t.stories.title}
            intro={t.stories.intro}
            breakTitleAfter=","
            titleClassName="lg:text-[length:calc(24.2*var(--u))]"
            introClassName="lg:w-[calc(174*var(--u))]"
          />
        </Reveal>

        <Reveal
          className="min-w-0 lg:absolute lg:left-[calc(320*var(--u))] lg:top-[calc(32*var(--u))] lg:w-[calc(262*var(--u))]"
          delay={100}
        >
          <div className="rounded-[1.75rem] bg-poster-frame p-2.5 shadow-lift transition-transform duration-500 hover:-rotate-1 hover:scale-[1.02] lg:rounded-[calc(17*var(--u))] lg:p-[calc(5*var(--u))]">
            <AppClip
              name="reader-menu"
              label={t.stories.clipLabel}
              className="block aspect-[1210/834] w-full rounded-[1.2rem] bg-poster-frame object-cover lg:rounded-[calc(12*var(--u))]"
            />
          </div>
        </Reveal>

        <Reveal
          className="min-w-0 lg:absolute lg:left-[calc(612*var(--u))] lg:top-[calc(62*var(--u))] lg:w-[calc(416*var(--u))]"
          delay={200}
        >
          <ul className="grid gap-x-4 gap-y-10 pt-6 sm:grid-cols-3 lg:gap-[calc(12*var(--u))] lg:pt-0">
            {ways.map((way) => (
              <li
                key={way.title}
                className={`group relative rounded-3xl border-2 border-white/80 px-4 pb-6 pt-11 text-center shadow-soft transition-transform duration-300 hover:-translate-y-2 lg:h-[calc(99*var(--u))] lg:rounded-[calc(13*var(--u))] lg:border-[length:calc(1.5*var(--u))] lg:px-[calc(19*var(--u))] lg:pb-0 lg:pt-[calc(29*var(--u))] ${way.card} ${way.tilt}`}
              >
                <span
                  className={`absolute -top-6 left-1/2 grid h-12 w-12 -translate-x-1/2 place-items-center rounded-full shadow-soft group-hover:animate-wiggle lg:top-[calc(-11*var(--u))] lg:h-[calc(33*var(--u))] lg:w-[calc(33*var(--u))] ${way.badge}`}
                >
                  <svg
                    className="h-6 w-6 lg:h-[calc(19*var(--u))] lg:w-[calc(19*var(--u))]"
                    viewBox="0 0 24 24"
                    fill={way.filled ? 'currentColor' : 'none'}
                    stroke="currentColor"
                    strokeWidth={1.9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d={way.icon} />
                  </svg>
                </span>
                <h3 className="font-rounded text-lg font-semibold text-poster-navy lg:text-[length:calc(13.6*var(--u))] lg:font-bold lg:leading-tight">
                  {way.title}
                </h3>
                <p className="mt-2 text-sm text-poster-body lg:mt-[calc(6*var(--u))] lg:text-[length:calc(9*var(--u))] lg:leading-[1.42]">
                  {way.body}
                </p>
              </li>
            ))}
          </ul>
          <div
            className="mt-8 flex items-start gap-3 rounded-2xl bg-white/70 px-4 py-3 shadow-soft lg:mt-[calc(15*var(--u))] lg:gap-[calc(9*var(--u))] lg:rounded-[calc(11*var(--u))] lg:px-[calc(12*var(--u))] lg:py-[calc(8*var(--u))]"
            data-more-ways
          >
            <span
              className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-full bg-[#FFE7A6] text-[#8A5A00] lg:h-[calc(22*var(--u))] lg:w-[calc(22*var(--u))]"
              aria-hidden="true"
            >
              <svg
                className="h-5 w-5 lg:h-[calc(12*var(--u))] lg:w-[calc(12*var(--u))]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.4}
                strokeLinecap="round"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </span>
            <p className="min-w-0 text-sm text-poster-body lg:text-[length:calc(8.6*var(--u))] lg:leading-[1.4]">
              <strong className="block font-rounded text-base font-semibold text-poster-navy lg:text-[length:calc(10.4*var(--u))] lg:font-bold lg:leading-tight">
                {t.stories.moreTitle}
              </strong>
              {t.stories.moreBody}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
