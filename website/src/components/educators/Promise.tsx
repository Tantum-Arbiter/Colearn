'use client';

import Image from 'next/image';
import { useLanguage } from '@/i18n/LanguageContext';
import Wave from '@/components/Wave';

export default function Promise() {
  const { t } = useLanguage();

  return (
    <section className="relative overflow-hidden bg-[#EBE9FD] px-6 py-12 lg:h-[calc(74*var(--w))] lg:p-0">
      <Image src="/art/educators/promise.webp" alt="" fill sizes="(min-width: 1024px) 100vw, 1px" className="hidden object-fill lg:block" />
      <Wave edge="top" shape="roll" className="hidden text-poster-cream lg:block" tall="lg:h-[calc(13*var(--w))]" />
      <Wave edge="bottom" shape="drift" className="hidden text-poster-cream lg:block" tall="lg:h-[calc(13*var(--w))]" />

      <figure className="relative mx-auto flex max-w-2xl gap-4 lg:static lg:mx-0 lg:block lg:max-w-none">
        <svg
          viewBox="0 0 44 46"
          className="h-12 w-12 flex-shrink-0 lg:absolute lg:left-[calc(418*var(--w))] lg:top-[calc(13*var(--w))] lg:h-[calc(46*var(--w))] lg:w-[calc(44*var(--w))]"
          aria-hidden="true"
        >
          <path d="M6 6h32a4 4 0 014 4v20a4 4 0 01-4 4H18l-9 8v-8H6a4 4 0 01-4-4V10a4 4 0 014-4z" fill="#FFFFFF" />
          <path
            d="M13 25v-5c0-3 1.6-5 4.5-5.5v2.5c-1.3.4-2 1.3-2 2.5h2V25h-4.5zm9.5 0v-5c0-3 1.6-5 4.5-5.5v2.5c-1.3.4-2 1.3-2 2.5h2V25h-4.5z"
            fill="#6A5ACD"
          />
        </svg>
        <div className="lg:absolute lg:left-[calc(473*var(--w))] lg:top-[calc(17*var(--w))] lg:w-[calc(462*var(--w))]">
          <blockquote className="font-rounded text-xl italic text-poster-navy lg:text-[length:calc(10.8*var(--w))] lg:font-medium lg:leading-[1.32]">
            “{t.educators.promiseQuote}”
          </blockquote>
          <figcaption className="mt-3 font-rounded font-semibold text-poster-navy lg:mt-[calc(6*var(--w))] lg:text-center lg:text-[length:calc(8.6*var(--w))] lg:leading-none">
            {t.educators.promiseBy}
          </figcaption>
        </div>
      </figure>
    </section>
  );
}
