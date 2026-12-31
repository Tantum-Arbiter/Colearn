'use client';

import Image from 'next/image';
import Link from '@/components/PageLink';
import { usePathname } from 'next/navigation';
import { MouseEvent } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { smoothScrollTo } from '@/utils/smoothScroll';
import Wave from '@/components/Wave';
import { waveMask, wavePath } from '@/utils/wave';
import SceneLife from '@/components/scene/SceneLife';

const LINK = 'text-white/85 hover:text-white';
const RISE_BOX = { height: 1000, from: 134, to: 216 };
const RISE = waveMask('crest', RISE_BOX);

export default function Footer() {
  const { t } = useLanguage();
  const pathname = usePathname();

  const toTop = (event: MouseEvent<HTMLAnchorElement>) => {
    if (pathname !== '/') return;
    event.preventDefault();
    smoothScrollTo('hero');
  };

  const links = [
    { label: t.header.educators, href: '/educators' },
    { label: t.footer.contact, href: '/contact' },
    { label: t.footer.privacyPolicy, href: '/privacy' },
    { label: t.footer.terms, href: '/terms' },
    { label: t.footer.deleteAccount, href: '/support/delete-account' },
  ];

  return (
    <footer className="relative overflow-hidden bg-[#141A4F] text-white lg:z-[45] lg:h-[calc(140*var(--u))] lg:overflow-visible lg:bg-transparent">
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-[calc(160*var(--u))] [mask-size:100%_100%] [-webkit-mask-size:100%_100%] lg:block"
        style={{ maskImage: RISE, WebkitMaskImage: RISE }}
        data-footer-painting
        data-wave={wavePath('bottom', 'crest', RISE_BOX)}
      >
        <Image src="/art/mock/footer.webp" alt="" fill sizes="(min-width: 1024px) 100vw, 1px" className="object-fill" />
        <SceneLife
          band={{ w: 1122, h: 160 }}
          unit="--u"
          items={[
            { kind: 'glow', x: 130, y: 120, size: 34, tone: 'window' },
            { kind: 'twinkle', x: 359.5, y: 65.5, size: 8 },
            { kind: 'twinkle', x: 836.5, y: 68, size: 8 },
            { kind: 'twinkle', x: 278, y: 72, size: 9 },
            { kind: 'twinkle', x: 915.5, y: 73.5, size: 9 },
            { kind: 'twinkle', x: 1003, y: 41, size: 5, tone: 'white' },
            { kind: 'firefly', x: 182, y: 138, dx: 14, dy: -16 },
            { kind: 'firefly', x: 205, y: 128, dx: -10, dy: -18 },
            { kind: 'firefly', x: 962, y: 136, dx: 12, dy: -14 },
            { kind: 'firefly', x: 1002, y: 126, dx: -14, dy: -12 },
            { kind: 'firefly', x: 1080, y: 120, dx: 8, dy: -18 },
          ]}
        />
      </div>
      <Wave edge="top" shape="roll" className="text-poster-cream lg:hidden" />
      <div
        className="absolute inset-x-0 top-[72px] z-[4] px-6 text-center sm:top-[112px] lg:top-[calc(34*var(--u))] lg:px-0"
        data-goodnight
      >
        <p className="font-rounded text-2xl font-semibold text-white drop-shadow-[0_2px_10px_rgba(10,16,56,0.55)] lg:text-[length:calc(17*var(--u))] lg:font-bold lg:leading-none">
          {t.footer.goodnight}
        </p>
        <Link
          href="/#hero"
          onClick={toTop}
          className="mt-4 inline-grid place-items-center rounded-full bg-[#FFD878] px-7 py-3 font-rounded font-semibold text-poster-navy shadow-soft hover:-translate-y-0.5 hover:bg-[#FFE39A] active:scale-95 lg:mt-[calc(9*var(--u))] lg:h-[calc(23*var(--u))] lg:px-[calc(20*var(--u))] lg:py-0 lg:text-[length:calc(9.6*var(--u))]"
        >
          {t.header.getTheApp}
        </Link>
      </div>
      <div className="bg-gradient-to-b from-[#1F2D7C] to-[#27327F] pt-48 sm:pt-64 lg:hidden">
        <Image
          src="/art/mock/footer-phone.webp"
          alt=""
          width={1260}
          height={372}
          sizes="100vw"
          className="block h-auto w-full [mask-image:linear-gradient(to_bottom,transparent,black_30%)]"
        />
      </div>

      <div className="relative z-[4] -mt-10 flex flex-col items-center justify-between gap-4 bg-gradient-to-t from-[#141A4F] via-[#141A4F] to-transparent px-6 pb-7 pt-14 text-sm lg:absolute lg:inset-x-0 lg:bottom-0 lg:mt-0 lg:flex-row lg:items-center lg:gap-0 lg:from-[#0C1038]/90 lg:via-[#0C1038]/55 lg:px-[calc(110*var(--u))] lg:pb-[calc(8*var(--u))] lg:pt-[calc(30*var(--u))] lg:text-[length:calc(8.2*var(--u))] lg:leading-none">
        <Link href="/" className="flex items-center gap-2 lg:gap-[calc(5*var(--u))]">
          <Image
            src="/art/logo-mark.webp"
            alt=""
            width={32}
            height={32}
            className="h-8 w-8 lg:h-[calc(14*var(--u))] lg:w-[calc(14*var(--u))]"
          />
          <span className="font-rounded text-base font-semibold lg:text-[length:calc(9*var(--u))]">Early Roots</span>
        </Link>
        <nav aria-label={t.footer.legal}>
          <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2 lg:gap-x-[calc(20*var(--u))]">
            {links.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={LINK}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="text-white/60">
          © {new Date().getFullYear()} Early Roots. {t.footer.rights}
        </p>
      </div>
    </footer>
  );
}
