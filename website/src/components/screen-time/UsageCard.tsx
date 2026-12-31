'use client';

import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';

const LIMIT = 60;
const TODAY = 42;
const MINUTES = [
  48, 35, 62, 40, 55, 30, 44, 52, 39, 66, 41, 28, 57, 45, 38, 60, 47, 33, 71, 42, 50, 36, 58, 44, 64, 39, 49, 53, 31, TODAY,
];
const RANGES = [7, 14, 30] as const;
const DAYS = ['fri', 'sat', 'sun', 'mon', 'tue', 'wed', 'thu'] as const;
const TEAL = '#4ECDC4';
const PURPLE = '#6D5DF5';
const RING = 2 * Math.PI * 41;

type Range = (typeof RANGES)[number];

function compact(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

function barColour(minutes: number, today: boolean): string {
  const over = minutes > LIMIT;
  if (today) return over ? '#F59E0B' : TEAL;
  return over ? 'rgba(245, 158, 11, 0.32)' : 'rgba(78, 205, 196, 0.32)';
}

export default function UsageCard({ className = '' }: { className?: string }) {
  const { t } = useLanguage();
  const [range, setRange] = useState<Range>(7);
  const [grown, setGrown] = useState(false);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = card.current;
    if (!element) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setGrown(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setGrown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const days = MINUTES.slice(-range);
  const peak = Math.max(...days, LIMIT) * 1.12;
  const labels: Record<Range, string> = { 7: t.usage.sevenDay, 14: t.usage.fourteenDay, 30: t.usage.thirtyDay };
  const dayName = (fromEnd: number) => t.usage[DAYS[(DAYS.length - 1 - (fromEnd % 7) + 7) % 7]];
  const legend = [
    { label: t.usage.used, value: compact(TODAY), dot: TEAL },
    { label: t.usage.remaining, value: compact(LIMIT - TODAY), dot: PURPLE },
    { label: t.usage.dailyLimit, value: compact(LIMIT), dot: null },
  ];

  return (
    <div className={className}>
      <div
        ref={card}
        data-usage
        className="rounded-[22px] border border-white/10 bg-[#10153A] p-4 text-white shadow-lift lg:rounded-[calc(15*var(--u))] lg:p-[calc(10*var(--u))]"
      >
        <div className="flex items-center justify-between gap-3 lg:gap-[calc(8*var(--u))]">
          <p className="text-sm text-white/70 lg:text-[length:calc(7.6*var(--u))] lg:leading-tight">{t.usage.helping}</p>
          <span className="flex flex-shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-rounded text-xs font-semibold text-white/80 lg:gap-[calc(3*var(--u))] lg:px-[calc(7*var(--u))] lg:py-[calc(2.5*var(--u))] lg:text-[length:calc(6.6*var(--u))]">
            <span className="h-2 w-2 rounded-full bg-[#2EE6A8] lg:h-[calc(4*var(--u))] lg:w-[calc(4*var(--u))]" aria-hidden="true" />
            {t.usage.child} · {t.usage.activeNow}
          </span>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-[0.9fr_1.1fr] lg:mt-[calc(8*var(--u))] lg:gap-[calc(7*var(--u))]">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3 lg:rounded-[calc(10*var(--u))] lg:p-[calc(8*var(--u))]">
            <p className="font-rounded text-sm font-semibold lg:text-[length:calc(7.8*var(--u))]">{t.usage.today}</p>
            <div className="mt-3 flex items-center gap-3 lg:mt-[calc(7*var(--u))] lg:gap-[calc(8*var(--u))]">
              <div className="relative h-20 w-20 flex-shrink-0 lg:h-[calc(52*var(--u))] lg:w-[calc(52*var(--u))]" data-ring>
                <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle cx="50" cy="50" r="41" fill="none" stroke={PURPLE} strokeOpacity={0.35} strokeWidth={11} />
                  <circle
                    cx="50"
                    cy="50"
                    r="41"
                    fill="none"
                    stroke={TEAL}
                    strokeWidth={11}
                    strokeLinecap="round"
                    strokeDasharray={RING}
                    strokeDashoffset={grown ? RING * (1 - TODAY / LIMIT) : RING}
                    style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.33, 1, 0.68, 1)' }}
                  />
                </svg>
                <span className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
                  <span className="font-rounded text-lg font-bold lg:text-[length:calc(11*var(--u))]">{compact(TODAY)}</span>
                  <span className="mt-0.5 text-[9px] text-white/60 lg:mt-[calc(1.5*var(--u))] lg:text-[length:calc(5*var(--u))]">
                    {t.usage.ofLimit.replace('{{limit}}', compact(LIMIT))}
                  </span>
                </span>
              </div>
              <ul className="min-w-0 flex-1 space-y-1.5 text-xs lg:space-y-[calc(3.5*var(--u))] lg:text-[length:calc(6.8*var(--u))]">
                {legend.map((row) => (
                  <li key={row.label} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-white/70 lg:gap-[calc(3*var(--u))]">
                      {row.dot && (
                        <span
                          className="h-2 w-2 rounded-full lg:h-[calc(4*var(--u))] lg:w-[calc(4*var(--u))]"
                          style={{ background: row.dot }}
                          aria-hidden="true"
                        />
                      )}
                      {row.label}
                    </span>
                    <span className="font-rounded font-semibold">{row.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3 lg:rounded-[calc(10*var(--u))] lg:p-[calc(8*var(--u))]">
            <p className="font-rounded text-sm font-semibold lg:text-[length:calc(7.8*var(--u))]">{t.usage.trend}</p>
            <div className="mt-2 flex items-center justify-between gap-2 lg:mt-[calc(5*var(--u))]">
              <p className="whitespace-nowrap font-rounded text-xs font-semibold text-[#4ECDC4] lg:text-[length:calc(6.8*var(--u))]">
                {t.usage.todayShort} · {compact(TODAY)}
              </p>
              <div className="flex gap-1 rounded-full bg-white/5 p-0.5 lg:gap-[calc(1.5*var(--u))] lg:p-[calc(1.5*var(--u))]">
                {RANGES.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setRange(days)}
                    aria-pressed={range === days}
                    className={`whitespace-nowrap rounded-full px-2 py-0.5 font-rounded text-[11px] font-semibold transition-colors lg:px-[calc(4.5*var(--u))] lg:py-[calc(1.5*var(--u))] lg:text-[length:calc(5.8*var(--u))] ${
                      range === days ? 'bg-white/90 text-poster-navy' : 'text-white/65 hover:text-white'
                    }`}
                  >
                    {labels[days]}
                  </button>
                ))}
              </div>
            </div>
            <div className="relative mt-3 h-24 lg:mt-[calc(8*var(--u))] lg:h-[calc(50*var(--u))]">
              <span
                className="absolute inset-x-0 border-t border-dashed border-white/30"
                style={{ bottom: `${(LIMIT / peak) * 100}%` }}
                aria-hidden="true"
              />
              <span
                className="absolute left-0 -translate-y-full pb-0.5 text-[9px] text-white/50 lg:text-[length:calc(5*var(--u))]"
                style={{ bottom: `${(LIMIT / peak) * 100}%` }}
                aria-hidden="true"
              >
                {compact(LIMIT)}
              </span>
              <div
                className="absolute inset-0 flex items-end"
                style={{ gap: range === 30 ? '2px' : range === 14 ? '4px' : '8px' }}
              >
                {days.map((minutes, index) => {
                  const today = index === days.length - 1;
                  return (
                    <span
                      key={`${range}-${index}`}
                      data-bar
                      data-over={minutes > LIMIT}
                      className="flex-1 rounded-t-[3px] lg:rounded-t-[calc(2*var(--u))]"
                      style={{
                        height: grown ? `${(minutes / peak) * 100}%` : '4%',
                        background: barColour(minutes, today),
                        transition: `height 0.7s cubic-bezier(0.33, 1, 0.68, 1) ${index * (range === 30 ? 12 : 40)}ms`,
                      }}
                      title={compact(minutes)}
                    />
                  );
                })}
              </div>
            </div>
            <div className="mt-1 flex justify-between text-[9px] text-white/50 lg:mt-[calc(3*var(--u))] lg:text-[length:calc(5.2*var(--u))]">
              {range === 7
                ? days.map((_, index) => (
                    <span key={index} className="flex-1 text-center">
                      {index === days.length - 1 ? t.usage.todayShort : dayName(days.length - 1 - index)}
                    </span>
                  ))
                : [dayName(range - 1), dayName(Math.floor((range - 1) / 2)), t.usage.todayShort].map((label, index) => (
                    <span key={index}>{label}</span>
                  ))}
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[#2EE6A8]/25 bg-[#2EE6A8]/[0.08] p-3 lg:mt-[calc(7*var(--u))] lg:gap-[calc(7*var(--u))] lg:rounded-[calc(10*var(--u))] lg:p-[calc(7*var(--u))]">
          <svg viewBox="0 0 24 24" className="h-7 w-7 flex-shrink-0 text-[#2EE6A8] lg:h-[calc(15*var(--u))] lg:w-[calc(15*var(--u))]" aria-hidden="true">
            <path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6l7-3z" fill="currentColor" fillOpacity={0.2} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
            <path d="M8.5 12.2l2.4 2.4 4.6-4.8" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div className="min-w-0">
            <p className="font-rounded text-sm font-semibold lg:text-[length:calc(7.6*var(--u))] lg:leading-tight">{t.usage.withinTitle}</p>
            <p className="text-xs text-white/65 lg:text-[length:calc(6.6*var(--u))] lg:leading-tight">{t.usage.withinBody}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
