'use client';

import Image from 'next/image';
import Link from '@/components/PageLink';
import { crossTo } from '@/utils/pageCross';
import { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { smoothScrollTo, NavItem } from '@/utils/smoothScroll';
import { useLanguage } from '@/i18n/LanguageContext';
import GetTheApp from '@/components/GetTheApp';

const SIDE =
  'group relative z-[1] flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 font-rounded font-semibold transition-colors duration-300 lg:gap-[calc(4.5*var(--u))] lg:px-[calc(11*var(--u))] lg:py-0 lg:text-[length:calc(9.2*var(--u))]';
const SIDE_ICON = 'h-4 w-4 flex-shrink-0 group-hover:animate-wiggle lg:h-[calc(9.5*var(--u))] lg:w-[calc(9.5*var(--u))]';
const PHONE_ICON = 'M8 3h8a2 2 0 012 2v14a2 2 0 01-2 2H8a2 2 0 01-2-2V5a2 2 0 012-2zM10.5 18h3';
const SCHOOL_ICON = 'M12 4l9.5 4.5L12 13 2.5 8.5 12 4zM6.5 10.7v4.6c1.5 1.4 3.4 2.2 5.5 2.2s4-.8 5.5-2.2v-4.6M21.5 8.5v5';
const HERO: NavItem = { label: '', href: '/#hero', sectionId: 'hero' };
const NAV_LINK =
  'font-rounded font-medium text-poster-navy hover:-translate-y-0.5 hover:text-brand-deepBlue lg:text-[length:calc(9.6*var(--u))]';

export default function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingScroll, setPendingScroll] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();

  const navItems: NavItem[] = [
    { label: t.header.stories, href: '/#stories', sectionId: 'stories' },
    { label: t.header.music, href: '/#music', sectionId: 'music' },
    { label: t.header.island, href: '/#island', sectionId: 'island' },
    { label: t.header.grownUps, href: '/#grown-ups', sectionId: 'grown-ups' },
  ];

  useEffect(() => {
    if (pathname !== '/' || !pendingScroll) return;
    const timer = setTimeout(() => {
      smoothScrollTo(pendingScroll);
      setPendingScroll(null);
    }, 100);

    return () => clearTimeout(timer);
  }, [pathname, pendingScroll]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, item: NavItem) => {
    setMobileMenuOpen(false);
    if (!item.sectionId) return;

    e.preventDefault();
    if (pathname === '/') {
      smoothScrollTo(item.sectionId);
    } else {
      setPendingScroll(item.sectionId);
      if (!crossTo('/', (target) => router.push(target))) router.push('/');
    }
  };

  const view = pathname === '/' ? 'app' : pathname === '/educators' ? 'educators' : '';
  const toEducators = (e: React.MouseEvent<HTMLAnchorElement>) => {
    setMobileMenuOpen(false);
    if (pathname !== '/educators') return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const viewSwitch = (
    <div
      role="group"
      aria-label={t.header.viewSwitch}
      data-view-switch
      data-view={view}
      className="relative grid grid-cols-2 rounded-full bg-poster-navy/[0.08] p-1 lg:h-[calc(24*var(--u))] lg:p-[calc(2*var(--u))]"
    >
      <span
        data-thumb
        aria-hidden="true"
        className="view-thumb absolute bottom-1 left-1 top-1 w-[calc(50%-0.25rem)] rounded-full bg-[#1B1958] shadow-[0_2px_8px_rgba(27,25,88,0.35)] lg:bottom-[calc(2*var(--u))] lg:left-[calc(2*var(--u))] lg:top-[calc(2*var(--u))] lg:w-[calc(50%-2*var(--u))]"
        style={{ transform: view === 'educators' ? 'translateX(100%)' : 'translateX(0%)', opacity: view ? 1 : 0 }}
      />
      <Link
        href="/"
        onClick={(e) => handleNavClick(e, HERO)}
        aria-current={view === 'app' ? 'page' : undefined}
        className={`${SIDE} [view-transition-name:view-side-app] ${view === 'app' ? 'text-white' : 'text-poster-navy hover:text-brand-deepBlue'}`}
      >
        <svg className={SIDE_ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={PHONE_ICON} />
        </svg>
        {t.header.theApp}
      </Link>
      <Link
        href="/educators"
        onClick={toEducators}
        aria-current={view === 'educators' ? 'page' : undefined}
        className={`${SIDE} [view-transition-name:view-side-educators] ${view === 'educators' ? 'text-white' : 'text-poster-navy hover:text-brand-deepBlue'}`}
      >
        <svg className={SIDE_ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={SCHOOL_ICON} />
        </svg>
        {t.header.educators}
      </Link>
    </div>
  );

  return (
    <header className="fixed left-0 right-0 top-3 z-50 [view-transition-name:site-header] px-3 sm:top-4 sm:px-6 lg:top-[calc(8*var(--u))] lg:px-0">
      <nav className={`mx-auto max-w-5xl rounded-[1.75rem] px-4 ${mobileMenuOpen ? 'bg-[#FDF7F0]' : 'bg-[#FDF7F0]/95'} shadow-card backdrop-blur-md sm:px-6 lg:w-[calc(777*var(--u))] lg:max-w-none lg:rounded-[calc(16*var(--u))] lg:pl-[calc(26*var(--u))] lg:pr-[calc(27*var(--u))]`}>
        <div className="flex h-14 items-center lg:h-[calc(32*var(--u))]">
          <Link
            href="/"
            onClick={(e) => handleNavClick(e, HERO)}
            className="flex items-center gap-2 hover:-rotate-2 lg:w-[calc(183*var(--u))] lg:flex-shrink-0 lg:gap-[calc(6*var(--u))]"
          >
            <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-full bg-[#1B1958] lg:h-[calc(21*var(--u))] lg:w-[calc(21*var(--u))]">
              <Image
                src="/art/logo-mark.webp"
                alt="Early Roots"
                width={24}
                height={24}
                priority
                className="h-[66%] w-[66%]"
              />
            </span>
            <span className="font-rounded text-lg font-semibold text-poster-navy lg:text-[length:calc(12*var(--u))]">
              Early Roots
            </span>
          </Link>

          <div className="hidden items-center lg:flex lg:gap-[calc(26*var(--u))]">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href} onClick={(e) => handleNavClick(e, item)} className={NAV_LINK}>
                {item.label}
              </Link>
            ))}
          </div>

          <div className="ml-auto hidden items-center lg:flex">{viewSwitch}</div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="ml-auto rounded-full p-2 hover:bg-cream-deep lg:hidden"
            aria-label={t.header.toggleMenu}
            aria-expanded={mobileMenuOpen}
          >
            <svg className="h-6 w-6 text-poster-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-cream-deep py-4 lg:hidden">
            {viewSwitch}
            <div className="mt-3 flex flex-col gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item)}
                  className="py-2 font-rounded font-medium text-poster-navy"
                >
                  {item.label}
                </Link>
              ))}
              <GetTheApp
                onPick={(e) => handleNavClick(e, HERO)}
                className="mt-2 rounded-full bg-[#1B1958] px-6 py-3 text-center font-rounded font-medium text-white active:scale-95"
              >
                {t.header.getTheApp}
              </GetTheApp>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
