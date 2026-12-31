'use client';

import Image from 'next/image';
import { useLanguage } from '@/i18n/LanguageContext';
import Reveal from '@/components/Reveal';
import SceneLife from '@/components/scene/SceneLife';

export default function Questions() {
  const { t } = useLanguage();

  const questions = [
    { question: t.faq.q1, answer: t.faq.a1 },
    { question: t.faq.q2, answer: t.faq.a2 },
    { question: t.faq.q3, answer: t.faq.a3 },
    { question: t.faq.q4, answer: t.faq.a4 },
    { question: t.faq.q5, answer: t.faq.a5 },
    { question: t.faq.q6, answer: t.faq.a6 },
    { question: t.faq.q7, answer: t.faq.a7 },
  ];

  return (
    <section
      id="faq"
      className="relative overflow-hidden bg-poster-cream pb-32 pt-16 sm:pb-40 sm:pt-20 lg:z-[1] lg:min-h-[calc(113*var(--u))] lg:overflow-visible lg:p-0"
    >
      <div className="pointer-events-none absolute bottom-[calc(-28*var(--u))] left-0 hidden h-[calc(122*var(--u))] w-full lg:block">
        <Image src="/art/mock/questions.webp" alt="" fill sizes="(min-width: 1024px) 100vw, 1px" className="object-fill" />
        <SceneLife
          band={{ w: 1122, h: 122 }}
          unit="--u"
          items={[
            { kind: 'twinkle', x: 244.5, y: 42, size: 9 },
            { kind: 'twinkle', x: 215.5, y: 60, size: 8 },
            { kind: 'twinkle', x: 275, y: 28, size: 6 },
            { kind: 'twinkle', x: 123, y: 15.5, size: 5 },
          ]}
        />
      </div>

      <div className="relative mx-auto grid max-w-2xl gap-10 px-4 sm:px-6 lg:static lg:mx-0 lg:block lg:max-w-none lg:p-0">
        <Reveal className="lg:absolute lg:left-[calc(309*var(--u))] lg:top-[calc(13*var(--u))] lg:w-[calc(150*var(--u))]">
          <h2 className="p-h2 font-rounded text-4xl font-semibold leading-[1.08] text-poster-navy">{t.faq.title}</h2>
          <p className="mt-3 text-poster-body lg:mt-[calc(6*var(--u))] lg:w-[calc(138*var(--u))] lg:text-[length:calc(9.5*var(--u))] lg:leading-[1.35]">
            {t.faq.intro}
          </p>
        </Reveal>

        <Reveal
          className="relative min-w-0 lg:ml-[calc(507*var(--u))] lg:w-[calc(383*var(--u))] lg:pb-[calc(2*var(--u))] lg:pt-[calc(1*var(--u))]"
          delay={120}
        >
          <div className="divide-y divide-poster-navy/10 border-y border-poster-navy/10 lg:border-t-0">
            {questions.map((item) => (
              <details key={item.question} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 font-rounded text-lg font-medium text-poster-navy hover:text-brand-deepBlue lg:h-[calc(14.6*var(--u))] lg:gap-[calc(10*var(--u))] lg:py-0 lg:text-[length:calc(9.2*var(--u))] lg:font-semibold [&::-webkit-details-marker]:hidden">
                  {item.question}
                  <svg
                    className="h-5 w-5 flex-shrink-0 text-[#2F7D6F] transition-transform group-open:rotate-180 lg:mr-[calc(2*var(--u))] lg:h-[calc(8.5*var(--u))] lg:w-[calc(8.5*var(--u))]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.6}
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </summary>
                <p className="max-w-2xl pb-5 text-poster-body lg:pb-[calc(6*var(--u))] lg:text-[length:calc(9*var(--u))] lg:leading-[1.4]">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
