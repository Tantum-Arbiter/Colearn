'use client';

import Image from 'next/image';
import { useLanguage } from '@/i18n/LanguageContext';
import Reveal from '@/components/Reveal';

const DEVICES = 'M4 5h11a1 1 0 011 1v9H3V6a1 1 0 011-1zm-2 13h14M17 9h3a1 1 0 011 1v8a1 1 0 01-1 1h-3a1 1 0 01-1-1v-8a1 1 0 011-1z';
const HEART = 'M12 20s-7-4.3-7-9.5A4 4 0 0112 8a4 4 0 017 2.5c0 5.2-7 9.5-7 9.5z';
const TALK = 'M4 5h10v7H8l-4 3V5zm6 9v2h6l4 3v-9h-4';
const LOCK = 'M7 11V8a5 5 0 0110 0v3m-11 0h12v9H6v-9zm6 3.5v2';
const DOWNLOAD = 'M12 4v10m0 0l-4-4m4 4l4-4M5 19h14';
const CLOCK = 'M12 21a9 9 0 100-18 9 9 0 000 18zm0-14v5l3 2';

export default function Reasons() {
  const { t } = useLanguage();

  const reasons = [
    { title: t.educators.reason1Title, body: t.educators.reason1Body, icon: DEVICES, tile: 'bg-[#F7E8B4] text-[#2E5FBF]' },
    { title: t.educators.reason2Title, body: t.educators.reason2Body, icon: HEART, tile: 'bg-[#E6D0F3] text-[#7B55C7]' },
    { title: t.educators.reason3Title, body: t.educators.reason3Body, icon: TALK, tile: 'bg-[#D7E8FC] text-[#2E6BD6]' },
    { title: t.educators.reason4Title, body: t.educators.reason4Body, icon: LOCK, tile: 'bg-[#D8F0E6] text-[#1F8A62]' },
    { title: t.educators.reason5Title, body: t.educators.reason5Body, icon: DOWNLOAD, tile: 'bg-[#E8DDF7] text-[#6A4BC0]' },
    { title: t.educators.reason6Title, body: t.educators.reason6Body, icon: CLOCK, tile: 'bg-[#FCE6E2] text-[#D9534F]' },
  ];

  return (
    <section className="relative bg-poster-cream px-4 py-16 sm:px-6 lg:h-[calc(176*var(--w))] lg:p-0">
      <Image src="/art/educators/reasons.webp" alt="" fill sizes="(min-width: 1024px) 100vw, 1px" className="hidden object-fill lg:block" />

      <Reveal className="relative mx-auto max-w-2xl text-center lg:absolute lg:left-0 lg:right-0 lg:top-[calc(3*var(--w))] lg:mx-0 lg:max-w-none">
        <h2 className="text-balance font-rounded text-3xl font-semibold text-poster-navy lg:text-[length:calc(23.5*var(--w))] lg:font-bold lg:leading-[1.15]">
          {t.educators.whyTitle} <span className="text-[#2563EB]">{t.educators.whyTitleHighlight}</span>
        </h2>
        <p className="mt-3 text-poster-body lg:mt-[calc(1*var(--w))] lg:text-[length:calc(9.6*var(--w))] lg:leading-[1.4]">
          {t.educators.whySubtitle}
        </p>
      </Reveal>

      <Reveal
        className="relative mx-auto mt-10 max-w-2xl lg:absolute lg:left-[calc(289*var(--w))] lg:top-[calc(47*var(--w))] lg:mx-0 lg:mt-0 lg:w-[calc(754*var(--w))] lg:max-w-none"
        delay={120}
      >
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-[calc(10*var(--w))] lg:gap-y-[calc(8*var(--w))]">
          {reasons.map((reason) => (
            <li
              key={reason.title}
              className="group flex items-center gap-4 rounded-2xl bg-[#FFFBF7] p-4 shadow-soft transition-transform duration-300 hover:-translate-y-1.5 lg:min-h-[calc(52*var(--w))] lg:gap-[calc(12*var(--w))] lg:rounded-[calc(13*var(--w))] lg:px-[calc(20*var(--w))] lg:py-[calc(6*var(--w))]"
            >
              <span
                className={`grid h-12 w-14 flex-shrink-0 place-items-center rounded-xl group-hover:animate-wiggle lg:h-[calc(34*var(--w))] lg:w-[calc(42*var(--w))] lg:rounded-[calc(9*var(--w))] ${reason.tile}`}
              >
                <svg
                  className="h-6 w-6 lg:h-[calc(20*var(--w))] lg:w-[calc(20*var(--w))]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.1}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d={reason.icon} />
                </svg>
              </span>
              <div className="min-w-0">
                <h3 className="font-rounded font-semibold text-poster-navy lg:text-[length:calc(10.6*var(--w))] lg:font-bold lg:leading-[1.2]">
                  {reason.title}
                </h3>
                <p className="mt-1 text-sm text-poster-body lg:mt-[calc(2*var(--w))] lg:text-[length:calc(8*var(--w))] lg:leading-[1.35]">
                  {reason.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
