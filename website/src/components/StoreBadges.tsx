'use client';

import { useLanguage } from '@/i18n/LanguageContext';
import { STORE_LINKS } from '@/utils/storeLinks';

type Tone = 'light' | 'dark';
const TONES: Record<Tone, string> = {
  light: 'bg-white text-poster-navy',
  dark: 'bg-night text-white',
};

const HOVER: Record<Tone, string> = {
  light: 'hover:bg-star-soft',
  dark: 'hover:bg-night-deep',
};

const BADGE =
  'lg:h-[calc(34*var(--u))] lg:w-[calc(126*var(--u))] lg:gap-[calc(8*var(--u))] lg:rounded-[calc(11*var(--u))] lg:px-[calc(14*var(--u))] lg:py-0';

const ICON =
  'lg:h-[calc(18*var(--u))] lg:w-[calc(18*var(--u))]';

const SMALL =
  'lg:text-[length:calc(6*var(--u))] lg:leading-[1.15]';

const NAME =
  'lg:text-[length:calc(11.5*var(--u))] lg:leading-[1.15]';

const GAP =
  'lg:gap-[calc(10*var(--u))]';

const APPLE =
  'M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z';
const PLAY =
  'M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 0 1-.61-.92V2.734a1 1 0 0 1 .609-.92zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.198l2.807 1.626a1 1 0 0 1 0 1.73l-2.808 1.626L15.206 12l2.492-2.491zM5.864 2.658L16.8 8.99l-2.302 2.302-8.634-8.634z';

export default function StoreBadges({
  tone = 'dark',
  className = '',
}: {
  tone?: Tone;
  className?: string;
}) {
  const { t } = useLanguage();

  const badges = [
    { href: STORE_LINKS.appStore, label: t.store.appStoreLabel, small: t.store.downloadOn, soon: t.store.soonAppStore, name: 'App Store', icon: APPLE },
    { href: STORE_LINKS.playStore, label: t.store.playLabel, small: t.store.getItOn, soon: t.store.soonPlay, name: 'Google Play', icon: PLAY },
  ];

  return (
    <div className={`flex flex-wrap gap-3 ${GAP} ${className}`}>
      {badges.map((badge) => {
        const shape = `inline-flex items-center gap-3 rounded-2xl px-5 py-3 shadow-soft ${TONES[tone]} ${BADGE}`;
        const face = (
          <>
            <svg className={`h-7 w-7 flex-shrink-0 ${ICON}`} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d={badge.icon} />
            </svg>
            <span className="text-left leading-tight">
              <span className={`block text-[10px] font-semibold tracking-wide opacity-80 ${SMALL}`}>
                {badge.href ? badge.small : badge.soon}
              </span>
              {!badge.href && badge.soon.endsWith("'") ? '' : ' '}
              <span className={`block font-rounded text-lg font-semibold ${NAME}`}>{badge.name}</span>
            </span>
          </>
        );

        if (!badge.href) {
          return (
            <span key={badge.name} data-store-soon className={shape}>
              {face}
            </span>
          );
        }

        return (
          <a
            key={badge.name}
            href={badge.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={badge.label}
            className={`${shape} ${HOVER[tone]} hover:-translate-y-0.5 active:scale-95`}
          >
            {face}
          </a>
        );
      })}
    </div>
  );
}
