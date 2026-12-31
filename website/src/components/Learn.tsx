'use client';

import Image from 'next/image';
import { useLanguage } from '@/i18n/LanguageContext';
import Reveal from '@/components/Reveal';
import SectionHeading from '@/components/SectionHeading';
import Wave from '@/components/Wave';
import { useTurns } from '@/utils/useTurns';

const LINGER = 5000;

const ICONS = {
  numbers: 'M5 4v16M19 4v16M5 9h14M5 15h14',
  feelings: 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z',
  solving: 'M9 18h6m-5 3h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z',
  languages: 'M4 6h9M8.5 4v2c0 4-2 7-5 8.5M6 10c1.2 2 3 3.4 5.5 4M13 20l4-9 4 9m-6.5-3h5',
  music: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zm10-2a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z',
} as const;

const BEADS = [
  [8.6, 9],
  [12.5, 9],
  [9.6, 15],
  [13.5, 15],
  [16.4, 15],
] as const;

const TONES = {
  numbers: 'bg-[#FBDF9B] text-[#B8770F]',
  feelings: 'bg-[#FAD4D8] text-[#C8475A]',
  solving: 'bg-[#D8ECDD] text-[#2F7566]',
  languages: 'bg-[#D9E4FB] text-[#2E5FBF]',
  music: 'bg-[#E6DAF7] text-[#6A4BC4]',
} as const;

export default function Learn() {
  const { t } = useLanguage();

  const lessons = [
    { id: 'numbers', title: t.learn.numbersTitle, body: t.learn.numbersBody, alt: t.learn.numbersAlt, image: '/screens/learn-numbers.webp' },
    { id: 'feelings', title: t.learn.feelingsTitle, body: t.learn.feelingsBody, alt: t.learn.feelingsAlt, image: '/screens/learn-feelings.webp' },
    { id: 'solving', title: t.learn.solvingTitle, body: t.learn.solvingBody, alt: t.learn.solvingAlt, image: '/screens/story-choice.webp' },
    { id: 'languages', title: t.learn.languagesTitle, body: t.learn.languagesBody, alt: t.learn.languagesAlt, image: '/screens/learn-languages.webp' },
    { id: 'music', title: t.learn.musicTitle, body: t.learn.musicBody, alt: t.learn.musicAlt, image: '/screens/learn-music.webp' },
  ] as const;
  const { showing, setShowing, setHeld, stage } = useTurns<HTMLElement>(lessons.length, LINGER);

  return (
    <section
      ref={stage}
      id="learn"
      className="relative overflow-hidden bg-poster-mint lg:overflow-visible pb-20 pt-24 sm:pt-32 lg:h-[calc(322*var(--u))] lg:p-0"
    >
      <Wave edge="top" shape="roll" className="text-poster-cream" />

      <div className="relative mx-auto grid max-w-2xl gap-10 px-4 sm:px-6 lg:static lg:mx-0 lg:block lg:max-w-none lg:p-0">
        <Reveal className="min-w-0 lg:absolute lg:left-[calc(108*var(--u))] lg:top-[calc(30*var(--u))] lg:w-[calc(384*var(--u))]">
          <div className="animate-float rounded-[1.4rem] bg-[#0B1030] p-2 shadow-lift ring-1 ring-white/20 [--float-rotate:0deg] [animation-duration:8s] lg:rounded-[calc(17*var(--u))] lg:p-[calc(7*var(--u))]">
            <div
              className="relative aspect-[1600/1103] overflow-hidden rounded-[0.9rem] bg-poster-frame lg:rounded-[calc(10*var(--u))]"
              data-lesson={lessons[showing].id}
            >
              {lessons.map((lesson, index) => (
                <Image
                  key={lesson.id}
                  src={lesson.image}
                  alt={lesson.alt}
                  fill
                  sizes="(min-width: 1024px) 34vw, 92vw"
                  className={`object-cover transition-all duration-700 ${
                    showing === index ? 'scale-100 opacity-100' : 'scale-[1.03] opacity-0'
                  }`}
                />
              ))}
            </div>
          </div>
        </Reveal>

        <Reveal
          className="min-w-0 lg:absolute lg:left-[calc(548*var(--u))] lg:top-[calc(24*var(--u))] lg:w-[calc(440*var(--u))]"
          delay={120}
        >
          <SectionHeading
            eyebrow={t.learn.eyebrow}
            title={t.learn.title}
            intro={t.learn.intro}
            introClassName="lg:w-[calc(400*var(--u))]"
          />
          <ul
            className="mt-8 space-y-2 lg:mt-[calc(11*var(--u))] lg:space-y-[calc(2*var(--u))]"
            onMouseEnter={() => setHeld(true)}
            onMouseLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
          >
            {lessons.map((lesson, index) => (
              <li key={lesson.id}>
                <button
                  type="button"
                  onClick={() => setShowing(index)}
                  aria-pressed={showing === index}
                  data-lesson-pick={lesson.id}
                  className={`flex w-full items-center gap-4 rounded-2xl px-4 py-3 text-left transition-colors duration-300 lg:h-[calc(34*var(--u))] lg:gap-[calc(12*var(--u))] lg:rounded-[calc(12*var(--u))] lg:px-[calc(10*var(--u))] lg:py-0 ${
                    showing === index ? 'bg-white shadow-soft' : 'hover:bg-white/60'
                  }`}
                >
                  <span
                    className={`grid h-10 w-10 flex-shrink-0 place-items-center rounded-full lg:h-[calc(23*var(--u))] lg:w-[calc(23*var(--u))] ${TONES[lesson.id]}`}
                    aria-hidden="true"
                  >
                    <svg
                      data-lesson-icon={lesson.id}
                      data-icon={lesson.id === 'numbers' ? 'abacus' : lesson.id}
                      className="h-5 w-5 lg:h-[calc(13*var(--u))] lg:w-[calc(13*var(--u))]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={lesson.id === 'numbers' ? 1.9 : 2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      viewBox="0 0 24 24"
                    >
                      <path d={ICONS[lesson.id]} />
                      {lesson.id === 'numbers' &&
                        BEADS.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.9} fill="currentColor" stroke="none" />)}
                    </svg>
                  </span>
                  <span className="min-w-0">
                    <span className="block font-rounded text-lg font-semibold text-poster-navy lg:text-[length:calc(11.6*var(--u))] lg:font-bold lg:leading-[1.2]">
                      {lesson.title}
                    </span>
                    <span className="block text-sm text-poster-body lg:text-[length:calc(9.2*var(--u))] lg:leading-[1.3]">
                      {lesson.body}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#E3F1E7] px-4 py-2 font-rounded text-sm font-semibold text-poster-teal lg:mt-[calc(10*var(--u))] lg:gap-[calc(6*var(--u))] lg:px-[calc(11*var(--u))] lg:py-[calc(5*var(--u))] lg:text-[length:calc(9*var(--u))] lg:leading-none">
            <svg
              className="h-4 w-4 flex-shrink-0 lg:h-[calc(10*var(--u))] lg:w-[calc(10*var(--u))]"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M5 13l4 4L19 7" />
            </svg>
            {t.learn.promise}
          </p>
        </Reveal>
      </div>
    </section>
  );
}
