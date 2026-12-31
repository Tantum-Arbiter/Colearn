'use client';

import { useLanguage } from '@/i18n/LanguageContext';
import Reveal from '@/components/Reveal';
import SectionHeading from '@/components/SectionHeading';
import MoonlitHills from '@/components/scene/MoonlitHills';
import NightParticles from '@/components/scene/NightParticles';
import Wave from '@/components/Wave';
import LimitJourney from '@/components/screen-time/LimitJourney';
import UsageCard from '@/components/screen-time/UsageCard';

const TICK = 'M5 13l4 4L19 7';

export default function ScreenTime() {
  const { t } = useLanguage();
  const points = [t.screenTime.point1, t.screenTime.point2, t.screenTime.point3, t.screenTime.point4];
  const ages = [
    { id: 'under-2', age: t.screenTime.ageUnder2, limit: t.screenTime.limitUnder2, body: t.screenTime.under2Body, share: null },
    { id: '2-to-5', age: t.screenTime.age2to5, limit: t.screenTime.limit2to5, body: null, share: 50 },
    { id: '6-and-over', age: t.screenTime.age6, limit: t.screenTime.limit6, body: null, share: 100 },
  ];

  return (
    <section
      id="screen-time"
      className="bg-moonlit relative overflow-hidden bg-[#091c5a] pb-64 pt-28 sm:pb-80 sm:pt-36 lg:h-[calc(572*var(--u))] lg:p-0"
    >
      <NightParticles kind="sky" />
      <div className="absolute bottom-0 right-0 w-[220%] sm:w-[160%] lg:w-full" data-moonlit-strip>
        <MoonlitHills className="relative" />
        <NightParticles kind="meadow" />
      </div>
      <Wave edge="top" shape="roll" className="text-poster-lilac" />
      <Wave edge="bottom" shape="drift" className="text-poster-cream" />

      <div className="relative z-[4] mx-auto grid max-w-2xl gap-12 px-4 sm:px-6 lg:static lg:mx-0 lg:block lg:max-w-none lg:p-0">
        <Reveal className="min-w-0 lg:absolute lg:left-[calc(108*var(--u))] lg:top-[calc(46*var(--u))] lg:w-[calc(300*var(--u))]">
          <SectionHeading
            eyebrow={t.screenTime.eyebrow}
            title={t.screenTime.title}
            intro={t.screenTime.intro}
            tone="night"
            titleClassName="lg:text-[length:calc(20*var(--u))]"
            introClassName="lg:w-[calc(290*var(--u))]"
          />
          <ul className="mt-7 space-y-3 lg:mt-[calc(11*var(--u))] lg:space-y-[calc(5.5*var(--u))]">
            {points.map((point) => (
              <li
                key={point}
                className="flex items-start gap-3 text-white/95 lg:gap-[calc(7*var(--u))] lg:text-[length:calc(9.2*var(--u))] lg:leading-[1.25]"
              >
                <svg
                  className="mt-1 h-5 w-5 flex-shrink-0 text-poster-gold lg:mt-[calc(1*var(--u))] lg:h-[calc(9.5*var(--u))] lg:w-[calc(9.5*var(--u))]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d={TICK} />
                </svg>
                {point}
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal
          className="min-w-0 lg:absolute lg:left-[calc(418*var(--u))] lg:top-[calc(42*var(--u))] lg:w-[calc(598*var(--u))]"
          delay={120}
        >
          <div className="relative grid gap-8 lg:block" data-usage-row>
            <UsageCard className="min-w-0 lg:w-[calc(330*var(--u))]" />
            <LimitJourney className="mx-auto h-[35rem] w-full max-w-[23rem] min-w-0 max-[359px]:h-[41rem] lg:absolute lg:right-0 lg:top-[calc(-20*var(--u))] lg:mx-0 lg:h-[calc(272*var(--u))] lg:w-[calc(262*var(--u))] lg:max-w-none" />
          </div>
          <p className="mt-2 text-xs text-white/60 lg:mt-[calc(5*var(--u))] lg:text-[length:calc(6.8*var(--u))]">{t.usage.example}</p>
        </Reveal>

        <Reveal
          className="min-w-0 lg:absolute lg:left-[calc(108*var(--u))] lg:top-[calc(286*var(--u))] lg:w-[calc(826*var(--u))]"
          delay={180}
        >
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 lg:gap-x-[calc(14*var(--u))]">
            <p className="font-rounded text-sm font-bold uppercase tracking-[0.18em] text-poster-gold lg:text-[length:calc(7.6*var(--u))]">
              {t.screenTime.limitsTitle}
            </p>
            <p className="text-sm text-white/75 lg:text-[length:calc(7.8*var(--u))]" data-ages-note>
              {t.screenTime.note}
            </p>
          </div>
          <ul className="mt-3 grid gap-3 lg:mt-[calc(7*var(--u))] lg:grid-cols-[1.75fr_1fr_1fr] lg:gap-[calc(12*var(--u))]" data-ages>
            {ages.map((step) => (
              <li
                key={step.id}
                data-age={step.id}
                className="rounded-2xl bg-white/10 px-5 py-4 ring-1 ring-white/15 backdrop-blur-sm lg:flex lg:min-h-[calc(62*var(--u))] lg:flex-col lg:rounded-[calc(12*var(--u))] lg:px-[calc(15*var(--u))] lg:py-[calc(12*var(--u))]"
              >
                <p className="font-rounded text-sm font-semibold uppercase tracking-[0.12em] text-poster-gold lg:text-[length:calc(7*var(--u))] lg:leading-none">
                  {step.age}
                </p>
                <p className="mt-1 font-rounded text-2xl font-semibold text-white lg:mt-[calc(4*var(--u))] lg:text-[length:calc(14*var(--u))] lg:font-bold lg:leading-none">
                  {step.limit}
                </p>
                {step.body ? (
                  <p className="mt-2 text-sm text-white/80 lg:mt-[calc(7*var(--u))] lg:text-[length:calc(7.8*var(--u))] lg:leading-[1.35]">{step.body}</p>
                ) : (
                  <span
                    className="mt-3 block h-1.5 overflow-hidden rounded-full bg-white/15 lg:mt-auto lg:h-[calc(4.5*var(--u))]"
                    aria-hidden="true"
                  >
                    <span className="block h-full rounded-full bg-poster-gold" style={{ width: `${step.share}%` }} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
