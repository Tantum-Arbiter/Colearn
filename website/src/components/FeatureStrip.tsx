'use client';

import { useLanguage } from '@/i18n/LanguageContext';

const ICONS = {
  adverts: 'M12 3a9 9 0 100 18 9 9 0 000-18zM5.6 5.6l12.8 12.8',
  languages:
    'M12 3a9 9 0 100 18 9 9 0 000-18zM3.6 9h16.8M3.6 15h16.8M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9M12 3C9.5 5.5 8.2 8.5 8.2 12s1.3 6.5 3.8 9',
  shared: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20a6.5 6.5 0 0113 0M16.5 11.5a2.8 2.8 0 100-5.6M17.5 14.2a5.5 5.5 0 014 5.3',
  paced: 'M5 19C5 10 10 5 19 5c0 9-5 14-14 14zM5 19c3-5 6-8 10-10',
  offline: 'M2.5 9.5a13.5 13.5 0 0119 0M5.8 13a8.8 8.8 0 0112.4 0M9 16.3a4.3 4.3 0 016 0M12 19.5h.01',
} as const;

type Feature = keyof typeof ICONS;

const FEATURES: Feature[] = ['adverts', 'languages', 'shared', 'paced', 'offline'];

export default function FeatureStrip() {
  const { t } = useLanguage();

  return (
    <div className="relative z-20 -mt-14 px-4 sm:-mt-16 sm:px-6 lg:mt-0 lg:h-0 lg:px-0">
      <ul className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-6 gap-y-3 rounded-[2rem] bg-[#FEF7EE] px-6 py-4 shadow-card lg:absolute lg:left-[calc(136*var(--u))] lg:top-[calc(-17*var(--u))] lg:h-[calc(38*var(--u))] lg:w-[calc(850*var(--u))] lg:max-w-none lg:flex-nowrap lg:justify-start lg:gap-0 lg:rounded-full lg:p-0">
        {FEATURES.map((feature) => (
          <li
            key={feature}
            className="group flex items-center gap-2.5 font-rounded font-medium text-poster-navy lg:h-[calc(20*var(--u))] lg:flex-1 lg:justify-center lg:gap-[calc(9*var(--u))] lg:border-l lg:border-poster-navy/10 lg:text-[length:calc(9.8*var(--u))] lg:font-bold lg:first:border-l-0"
          >
            <svg
              className="h-6 w-6 flex-shrink-0 text-[#2A2C7C] group-hover:animate-wiggle lg:h-[calc(19*var(--u))] lg:w-[calc(19*var(--u))]"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d={ICONS[feature]} />
            </svg>
            {t.strip[feature]}
          </li>
        ))}
      </ul>
    </div>
  );
}
