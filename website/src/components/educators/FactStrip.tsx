'use client';

import Image from 'next/image';
import { useLanguage } from '@/i18n/LanguageContext';
import Wave from '@/components/Wave';

const GLOBE =
  'M12 3a9 9 0 100 18 9 9 0 000-18zM3.6 9h16.8M3.6 15h16.8M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9M12 3C9.5 5.5 8.2 8.5 8.2 12s1.3 6.5 3.8 9';
const NOTE = 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zm10-2a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z';
const SHIELD = 'M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3zm-3.5 9l2.5 2.5 4.5-5';

export default function FactStrip() {
  const { t } = useLanguage();

  const facts = [
    { value: t.educators.fact1Value, label: t.educators.fact1Label, icon: GLOBE, tone: 'text-[#6C8CF0]', place: 'lg:left-[calc(492*var(--v))]' },
    { value: t.educators.fact2Value, label: t.educators.fact2Label, icon: NOTE, tone: 'text-[#F5B93B]', place: 'lg:left-[calc(825*var(--v))]' },
    { value: t.educators.fact3Value, label: t.educators.fact3Label, icon: SHIELD, tone: 'text-[#F5B93B]', place: 'lg:left-[calc(1117*var(--v))]' },
  ];

  return (
    <section className="relative overflow-hidden bg-[#F3EEFB] py-10 lg:h-[calc(127*var(--v))] lg:bg-poster-cream lg:p-0">
      <Image src="/art/educators/facts.webp" alt="" fill sizes="(min-width: 1024px) 100vw, 1px" className="hidden object-fill lg:block" />
      <Wave edge="top" shape="tide" className="hidden text-poster-cream lg:block" tall="lg:h-[calc(18*var(--v))]" />
      <Wave edge="bottom" shape="swell" className="hidden text-poster-cream lg:block" tall="lg:h-[calc(18*var(--v))]" />
      <ul className="relative mx-auto flex max-w-2xl flex-col gap-6 px-6 sm:flex-row sm:justify-between lg:static lg:mx-0 lg:block lg:max-w-none lg:p-0">
        {facts.map((fact, index) => (
          <li
            key={fact.label}
            className={`group flex items-center gap-4 lg:absolute lg:top-[calc(36*var(--v))] lg:gap-[calc(22*var(--v))] ${fact.place}`}
          >
            {index > 0 && (
              <span
                className="absolute hidden bg-poster-navy/15 lg:left-[calc(-50*var(--v))] lg:top-[calc(4*var(--v))] lg:block lg:h-[calc(48*var(--v))] lg:w-px"
                aria-hidden="true"
              />
            )}
            <svg
              className={`h-11 w-11 flex-shrink-0 group-hover:animate-wiggle lg:h-[calc(48*var(--v))] lg:w-[calc(48*var(--v))] ${fact.tone}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d={fact.icon} />
            </svg>
            <p>
              <span className="block font-rounded text-3xl font-bold text-[#14125B] lg:text-[length:calc(29*var(--v))] lg:leading-[1.1]">
                {fact.value}
              </span>
              <span className="block text-poster-body lg:text-[length:calc(15*var(--v))] lg:leading-[1.5]">{fact.label}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
