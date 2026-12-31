'use client';

import Image from 'next/image';
import { useLanguage } from '@/i18n/LanguageContext';
import Reveal from '@/components/Reveal';
import SectionHeading from '@/components/SectionHeading';

export default function GrownUps() {
  const { t } = useLanguage();

  const promises = [
    t.grownUps.check1,
    t.grownUps.check2,
    t.grownUps.check3,
    t.grownUps.check4,
    t.grownUps.check5,
  ];

  return (
    <section
      id="grown-ups"
      className="relative bg-poster-cream pb-32 pt-12 sm:pb-40 sm:pt-16 lg:h-[calc(136*var(--u))] lg:p-0"
    >
      <div className="mx-auto grid max-w-2xl items-center gap-12 px-4 sm:px-6 lg:static lg:mx-0 lg:block lg:max-w-none lg:p-0">
        <Reveal className="order-last min-w-0 lg:absolute lg:left-[calc(110*var(--u))] lg:top-[calc(7*var(--u))] lg:w-[calc(238*var(--u))]">
          <div className="relative mx-auto max-w-md pb-4 pl-4 lg:max-w-none lg:p-0">
            <Image
              src="/art/together.webp"
              alt={t.grownUps.togetherAlt}
              width={900}
              height={941}
              sizes="(min-width: 1024px) 22vw, 88vw"
              className="aspect-[16/10] w-full rounded-[2rem] object-cover object-[50%_42%] shadow-card transition-transform duration-500 hover:rotate-1 hover:scale-[1.02] lg:aspect-[238/127] lg:rounded-[calc(19*var(--u))]"
            />
            <Image
              src="/art/owl.webp"
              alt={t.grownUps.owlAlt}
              width={560}
              height={379}
              sizes="(min-width: 1024px) 6vw, 140px"
              className="absolute -bottom-3 left-0 h-auto w-[34%] max-w-[9rem] animate-bob drop-shadow-xl lg:bottom-[calc(-7*var(--u))] lg:left-[calc(-6*var(--u))] lg:w-[calc(58*var(--u))] lg:max-w-none"
            />
          </div>
        </Reveal>

        <Reveal
          className="min-w-0 lg:absolute lg:left-[calc(410*var(--u))] lg:top-[calc(21*var(--u))] lg:w-[calc(300*var(--u))]"
          delay={100}
        >
          <SectionHeading
            eyebrow={t.grownUps.eyebrow}
            title={t.grownUps.title}
            intro={t.grownUps.intro}
            breakTitleAfter=","
            introClassName="lg:w-[calc(282*var(--u))]"
          />
        </Reveal>

        <Reveal
          className="min-w-0 lg:absolute lg:left-[calc(752*var(--u))] lg:top-[calc(13*var(--u))] lg:w-[calc(240*var(--u))]"
          delay={200}
        >
          <ul className="divide-y divide-poster-navy/10">
            {promises.map((promise) => (
              <li
                key={promise}
                className="group flex items-center gap-4 py-3.5 text-poster-navy lg:h-[calc(23.2*var(--u))] lg:gap-[calc(14*var(--u))] lg:py-0 lg:text-[length:calc(9.6*var(--u))]"
              >
                <svg
                  className="h-5 w-5 flex-shrink-0 text-[#2F7D6F] group-hover:animate-wiggle lg:h-[calc(12*var(--u))] lg:w-[calc(12*var(--u))]"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 10.5l4 4 8-9" />
                </svg>
                {promise}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
