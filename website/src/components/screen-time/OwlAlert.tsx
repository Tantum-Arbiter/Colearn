'use client';

import { CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import {
  BUBBLE,
  OWL_RHYTHM,
  OWL_RIG,
  OwlPhase,
  OwlRig,
  arrivalTracks,
  blinkTracks,
  delightTracks,
  glanceHold,
  glanceTracks,
  landingSquash,
  leaveTracks,
  nextBlinkDelay,
  nextGlanceDelay,
  nextRuffleDelay,
  perchFrame,
  ruffleTracks,
  talkTracks,
  typewriterMs,
  wingOrigin,
  wingRotation,
} from '@/utils/owl';

const TIP_KEYS = [
  'atHome',
  'outdoors',
  'creative',
  'bathTime',
  'inTheDark',
  'onAPlate',
  'listen',
  'sockShow',
  'singIt',
  'whatIf',
] as const;

type TipKey = (typeof TIP_KEYS)[number];

const TIPS_PER_VISIT = 2;
const LINGER_MS = 7000;
const RETURN_MS = 2600;
const FRAME = perchFrame();
const WING_ORIGIN = wingOrigin();

const LAYER = 'absolute inset-0 h-full w-full select-none';

const box = (part: { left: number; bottom: number; width: number; height: number }): CSSProperties => ({
  left: `${part.left}%`,
  bottom: `${part.bottom}%`,
  width: `${part.width}%`,
  height: `${part.height}%`,
});

function deal(seen: TipKey[]): { dealt: TipKey[]; seen: TipKey[] } {
  let pool = TIP_KEYS.filter((key) => !seen.includes(key));
  let heard = seen;
  if (pool.length < TIPS_PER_VISIT) {
    pool = [...TIP_KEYS];
    heard = [];
  }
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const dealt = shuffled.slice(0, TIPS_PER_VISIT);
  return { dealt, seen: [...heard, ...dealt] };
}

function Arrow({ back }: { back?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 lg:h-[calc(9.5*var(--u))] lg:w-[calc(9.5*var(--u))]" aria-hidden="true">
      <path
        d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function OwlAlert({
  className = '',
  hold,
  onAway,
}: {
  className?: string;
  hold?: boolean;
  onAway?: () => void;
}) {
  const { t } = useLanguage();
  const [phase, setPhase] = useState<OwlPhase>('away');
  const [page, setPage] = useState(0);
  const [turn, setTurn] = useState<'forward' | 'back'>('forward');
  const [tips, setTips] = useState<TipKey[]>(['atHome', 'outdoors']);
  const [still, setStill] = useState(false);
  const [held, setHeld] = useState(false);
  const [shown, setShown] = useState('');
  const [visit, setVisit] = useState(0);

  const stage = useRef<HTMLDivElement>(null);
  const owlBox = useRef<HTMLDivElement>(null);
  const rigBox = useRef<HTMLDivElement>(null);
  const gestureBox = useRef<HTMLDivElement>(null);
  const bodyBox = useRef<HTMLDivElement>(null);
  const wingBox = useRef<HTMLDivElement>(null);
  const lidBox = useRef<HTMLDivElement>(null);
  const beakBox = useRef<HTMLDivElement>(null);
  const rig = useRef<OwlRig | null>(null);
  if (!rig.current) {
    rig.current = new OwlRig();
    rig.current.set('fade', 0);
    rig.current.set('slide', FRAME.slideFrom);
  }
  const stillNow = useRef(false);
  const phaseNow = useRef<OwlPhase>('away');
  phaseNow.current = phase;
  const inSight = useRef(false);
  const wake = useRef<(() => void) | null>(null);
  const heard = useRef<TipKey[]>([]);
  const leaving = useRef(false);
  const holdNow = useRef(hold);
  holdNow.current = hold;
  const awayNow = useRef(onAway);
  awayNow.current = onAway;

  const pageCount = tips.length + 1;
  const isLast = page >= pageCount - 1;
  const landed = phase === 'idle' || phase === 'delight' || phase === 'leave';

  const tip = page > 0 ? tips[Math.min(page - 1, tips.length - 1)] : null;
  const content = tip
    ? {
        eyebrow: page === 1 ? t.owl.tipsTitle : undefined,
        title: t.owl[`${tip}Title`],
        body: t.owl[`${tip}Body`],
        footnote: isLast ? t.owl.closing : undefined,
        emphasis: isLast,
      }
    : {
        eyebrow: undefined,
        title: t.owl.limitReached,
        body: t.owl.limitReachedMessage,
        footnote: t.owl.guidelines,
        emphasis: false,
      };

  const arrive = useCallback(() => {
    const hand = deal(heard.current);
    heard.current = hand.seen;
    setTips(hand.dealt);
    setPage(0);
    setTurn('forward');
    leaving.current = false;
    rig.current!.play(arrivalTracks(), performance.now());
    setPhase('arrive');
    setVisit((count) => count + 1);
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      stillNow.current = true;
      setStill(true);
      setPhase('idle');
    }
    const element = stage.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        inSight.current = entry.isIntersecting;
        if (entry.isIntersecting) wake.current?.();
        if (entry.isIntersecting && !reduce && phaseNow.current === 'away' && !leaving.current && !holdNow.current) arrive();
      },
      { threshold: 0.35 }
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, [arrive]);

  useEffect(() => {
    if (phase === 'arrive') {
      const timer = setTimeout(() => setPhase('idle'), OWL_RHYTHM.arriveMs);
      return () => clearTimeout(timer);
    }
    if (phase === 'delight' || phase === 'leave') {
      const timer = setTimeout(
        () => {
          leaving.current = false;
          setPhase('away');
        },
        phase === 'delight' ? OWL_RHYTHM.delightMs : OWL_RHYTHM.leaveMs
      );
      return () => clearTimeout(timer);
    }
    if (phase === 'away' && visit > 0 && !still && awayNow.current) {
      awayNow.current();
      return;
    }
    if (phase === 'away' && visit > 0 && !still) {
      const timer = setTimeout(() => {
        if (inSight.current) arrive();
      }, RETURN_MS);
      return () => clearTimeout(timer);
    }
  }, [phase, visit, still, arrive]);

  useEffect(() => {
    if (hold !== false || stillNow.current) return;
    if (phaseNow.current === 'away' && inSight.current && !leaving.current) arrive();
  }, [hold, arrive]);

  useEffect(() => {
    if (still || phase !== 'idle') return;
    rig.current!.play(talkTracks(Math.random()), performance.now());
  }, [page, phase, still]);

  useEffect(() => {
    if (still || phase !== 'idle') return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const schedule = (delay: number, act: () => number) => {
      timers.push(
        setTimeout(function tick() {
          const next = act();
          timers.push(setTimeout(tick, next));
        }, delay)
      );
    };
    schedule(OWL_RHYTHM.blinkFirstMs, () => {
      rig.current!.play(blinkTracks(Math.random()), performance.now());
      return nextBlinkDelay(Math.random());
    });
    schedule(OWL_RHYTHM.glanceFirstMs, () => {
      rig.current!.play(glanceTracks(Math.random(), glanceHold(Math.random())), performance.now());
      return nextGlanceDelay(Math.random());
    });
    schedule(OWL_RHYTHM.ruffleFirstMs, () => {
      rig.current!.play(ruffleTracks(), performance.now());
      return nextRuffleDelay(Math.random());
    });

    return () => timers.forEach(clearTimeout);
  }, [phase, still]);

  useEffect(() => {
    if (still) {
      setShown(content.body);
      return;
    }
    if (!landed) return;
    setShown('');
    const started = performance.now();
    const duration = typewriterMs(content.body.length);
    const timer = setInterval(() => {
      const progress = Math.min(1, (performance.now() - started) / duration);
      setShown(content.body.slice(0, Math.ceil(progress * content.body.length)));
      if (progress >= 1) clearInterval(timer);
    }, BUBBLE.typeTickMs);

    return () => clearInterval(timer);
  }, [content.body, landed, still]);

  const goodbye = useCallback(
    (exit: 'delight' | 'leave') => {
      if (leaving.current) return;
      if (still) {
        setPage(0);
        return;
      }
      leaving.current = true;
      rig.current!.play(exit === 'delight' ? delightTracks() : leaveTracks(), performance.now());
      setPhase(exit);
    },
    [still]
  );

  const turnPage = useCallback(
    (direction: 'forward' | 'back') => {
      if (leaving.current) return;
      setPage((current) => {
        const next = direction === 'forward' ? current + 1 : current - 1;
        if (next < 0 || next > pageCount - 1) return current;
        setTurn(direction);
        return next;
      });
    },
    [pageCount]
  );

  useEffect(() => {
    if (still || held || phase !== 'idle') return;
    let timer: ReturnType<typeof setTimeout>;
    const linger = () => {
      timer = setTimeout(() => {
        if (!inSight.current) linger();
        else if (isLast) goodbye('delight');
        else turnPage('forward');
      }, LINGER_MS);
    };
    linger();

    return () => clearTimeout(timer);
  }, [still, held, phase, page, isLast, goodbye, turnPage]);

  useEffect(() => {
    if (still) return;
    let frame = 0;
    const draw = (now: number) => {
      frame = 0;
      if (stillNow.current || !inSight.current) return;
      const r = rig.current!;
      const owl = owlBox.current;
      const width = owl?.offsetWidth || OWL_RIG.basePixelWidth;
      const px = width / OWL_RIG.basePixelWidth;
      const breath = (1 - Math.cos((now / OWL_RHYTHM.breathMs) * Math.PI * 2)) / 2;
      const squash = landingSquash(r.read('land', now));
      if (owl) owl.style.transform = `translateX(${r.read('slide', now)}%)`;
      if (rigBox.current) rigBox.current.style.opacity = String(r.read('fade', now));
      if (gestureBox.current) {
        gestureBox.current.style.transform = `translate(${r.read('peekX', now) * px}px, ${r.read('bob', now) * px}px) rotate(${
          r.read('tilt', now) + r.read('shake', now)
        }deg) scaleX(${r.read('peekScale', now)})`;
      }
      if (bodyBox.current) {
        bodyBox.current.style.transform = `scale(${squash.x * r.read('ruffleX', now) * (1 - OWL_RIG.breathScaleX * breath)}, ${
          squash.y * r.read('ruffleY', now) * (1 + OWL_RIG.breathScaleY * breath)
        })`;
      }
      if (wingBox.current) wingBox.current.style.transform = `rotate(${wingRotation(r.read('wingLift', now), r.read('wave', now))}deg)`;
      if (lidBox.current) lidBox.current.style.opacity = String(r.read('lid', now));
      if (beakBox.current) beakBox.current.style.opacity = String(r.read('beak', now));
      frame = requestAnimationFrame(draw);
    };
    wake.current = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    wake.current();

    return () => {
      wake.current = null;
      cancelAnimationFrame(frame);
    };
  }, [still]);

  const hidden = !still && phase === 'away';
  const bubbleOut = !still && (phase === 'delight' || phase === 'leave');
  const slideFrom = turn === 'back' ? -BUBBLE.slidePixels : BUBBLE.slidePixels;

  return (
    <div
      ref={stage}
      className={`owl-stage relative ${className}`}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div
        data-owl-bubble
        aria-live="polite"
        className={`owl-bubble z-[2] max-w-[22rem] lg:max-w-none ${landed || still ? '' : 'pointer-events-none'}`}
        style={{
          visibility: landed || still ? 'visible' : 'hidden',
          opacity: (landed && !bubbleOut) || still ? 1 : 0,
          transform: `scale(${(landed && !bubbleOut) || still ? 1 : 0.7})`,
          transition: still
            ? `opacity ${OWL_RHYTHM.reducedFadeMs}ms linear`
            : bubbleOut
              ? `opacity ${BUBBLE.leaveMs}ms ease-in, transform ${BUBBLE.leaveMs}ms ease-in`
              : `opacity ${BUBBLE.popMs}ms cubic-bezier(0.34, 1.4, 0.64, 1), transform ${BUBBLE.popMs}ms cubic-bezier(0.34, 1.4, 0.64, 1)`,
        }}
      >
        <div className="relative rounded-[22px] border border-white/[0.14] bg-[rgba(18,24,46,0.96)] px-[18px] pb-3 pt-4 text-left shadow-[0_8px_16px_rgba(0,0,0,0.3)] lg:rounded-[calc(13*var(--u))] lg:px-[calc(11*var(--u))] lg:pb-[calc(7*var(--u))] lg:pt-[calc(9.5*var(--u))]">
          <button
            type="button"
            onClick={() => goodbye('leave')}
            className="absolute right-2 top-2 z-[1] h-[26px] rounded-full bg-white/[0.08] px-2.5 font-rounded text-[13px] font-bold text-white/70 hover:bg-white/[0.16] lg:right-[calc(5*var(--u))] lg:top-[calc(5*var(--u))] lg:h-[calc(15*var(--u))] lg:px-[calc(6*var(--u))] lg:text-[length:calc(7.4*var(--u))]"
          >
            {t.owl.skip}
          </button>

          <div
            key={`${visit}-${page}`}
            style={
              still
                ? undefined
                : ({
                    animation: `owl-page ${BUBBLE.freshMs}ms cubic-bezier(0.33, 1, 0.68, 1) both`,
                    '--from': `${slideFrom}px`,
                  } as CSSProperties)
            }
          >
            {content.eyebrow && (
              <p className="mb-1 font-rounded text-[11px] font-bold uppercase tracking-[0.06em] text-[rgba(255,214,140,0.9)] lg:text-[length:calc(6.4*var(--u))]">
                {content.eyebrow}
              </p>
            )}
            <p className="mb-1 pr-16 font-rounded text-[17px] font-bold leading-tight text-white lg:pr-[calc(44*var(--u))] lg:text-[length:calc(10*var(--u))]">
              {content.title}
            </p>
            <div className="relative">
              <p className="invisible text-[15px] leading-[21px] lg:text-[length:calc(8.2*var(--u))] lg:leading-[1.36]" aria-hidden="true">
                {content.body}
              </p>
              <p className="absolute inset-0 text-[15px] leading-[21px] text-white/[0.86] lg:text-[length:calc(8.2*var(--u))] lg:leading-[1.36]">
                <span className="sr-only">{content.body}</span>
                <span aria-hidden="true">{shown}</span>
              </p>
            </div>
            {content.footnote && (
              <p
                className={`mt-2 text-[12px] leading-[17px] lg:mt-[calc(4.5*var(--u))] lg:text-[length:calc(6.9*var(--u))] lg:leading-[1.35] ${
                  content.emphasis ? 'italic text-white/[0.68]' : 'text-white/[0.55]'
                }`}
              >
                {content.footnote}
              </p>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between lg:mt-[calc(7*var(--u))]">
            {page > 0 ? (
              <button
                type="button"
                onClick={() => turnPage('back')}
                aria-label={t.owl.back}
                className="grid h-10 w-10 place-items-center rounded-full border border-white/[0.22] bg-white/10 text-white hover:bg-white/20 lg:h-[calc(23*var(--u))] lg:w-[calc(23*var(--u))]"
              >
                <Arrow back />
              </button>
            ) : (
              <span className="h-10 w-10 lg:h-[calc(23*var(--u))] lg:w-[calc(23*var(--u))]" aria-hidden="true" />
            )}
            <span className="mx-2 flex flex-1 items-center justify-center gap-[5px] lg:gap-[calc(3*var(--u))]">
              {Array.from({ length: pageCount }, (_, index) => (
                <span
                  key={index}
                  data-dot
                  aria-current={index === page}
                  className={`h-1.5 rounded-full transition-all duration-300 lg:h-[calc(3.5*var(--u))] ${
                    index === page
                      ? 'w-3 bg-white/90 lg:w-[calc(7*var(--u))]'
                      : 'w-1.5 bg-white/[0.28] lg:w-[calc(3.5*var(--u))]'
                  }`}
                />
              ))}
            </span>
            {isLast ? (
              <button
                type="button"
                onClick={() => goodbye('delight')}
                className="min-h-10 rounded-full border border-white/[0.22] bg-white/10 px-[18px] font-rounded text-[15px] font-bold text-white hover:bg-white/20 lg:min-h-[calc(23*var(--u))] lg:px-[calc(11*var(--u))] lg:text-[length:calc(8.6*var(--u))]"
              >
                {t.owl.okay}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => turnPage('forward')}
                aria-label={page === 0 ? t.owl.showIdeas : t.owl.next}
                className="grid h-10 w-10 place-items-center rounded-full border border-white/[0.22] bg-white/10 text-white hover:bg-white/20 lg:h-[calc(23*var(--u))] lg:w-[calc(23*var(--u))]"
              >
                <Arrow />
              </button>
            )}
          </div>
        </div>
        <span
          data-tail="down"
          className="owl-tail-down absolute -bottom-2 h-4 w-4 rotate-45 border-b border-r border-white/[0.14] bg-[rgba(18,24,46,0.96)]"
          style={{ left: `calc(var(--perch) * ${(FRAME.tailFromLeft / 100).toFixed(3)} - var(--tail) - var(--bubble-inset))` }}
          aria-hidden="true"
        />
        <span
          data-tail="left"
          className="owl-tail-left absolute rotate-45 border-b border-l border-white/[0.14] bg-[rgba(18,24,46,0.96)]"
          aria-hidden="true"
        />
      </div>

      <div
        data-owl
        data-phase={phase}
        role="img"
        aria-label={t.owl.label}
        className={`absolute bottom-0 left-0 w-[var(--perch)] ${still ? '' : 'transition-opacity duration-500'}`}
        style={{ aspectRatio: `${FRAME.aspect}`, opacity: hold && hidden ? 0 : 1 }}
      >
        <img src="/art/owl/owl-ledge.webp" srcSet="/art/owl/owl-ledge-small.webp 236w, /art/owl/owl-ledge.webp 472w" sizes="(min-width: 1024px) 7.2vw, 144px" alt="" className="absolute select-none" style={box(FRAME.ledge)} draggable={false} />
        <div
          ref={owlBox}
          className="absolute"
          style={{ ...box(FRAME.owl), transform: hidden ? `translateX(${FRAME.slideFrom}%)` : undefined }}
        >
          <div ref={rigBox} className="absolute inset-0" style={{ opacity: hidden ? 0 : 1 }}>
            <div ref={gestureBox} className="absolute inset-0 origin-bottom">
              <div ref={wingBox} className="absolute inset-0" style={{ transformOrigin: WING_ORIGIN, transform: 'rotate(-75deg)' }}>
                <img src="/art/owl/owl-wing.webp" srcSet="/art/owl/owl-wing-small.webp 176w, /art/owl/owl-wing.webp 348w" sizes="(min-width: 1024px) 5.5vw, 112px" alt="" className={LAYER} draggable={false} />
              </div>
              <div ref={bodyBox} className="absolute inset-0 origin-bottom">
                <img src="/art/owl/owl-body.webp" srcSet="/art/owl/owl-body-small.webp 176w, /art/owl/owl-body.webp 348w" sizes="(min-width: 1024px) 5.5vw, 112px" alt="" className={LAYER} draggable={false} />
                <img src="/art/owl/owl-head.webp" srcSet="/art/owl/owl-head-small.webp 176w, /art/owl/owl-head.webp 348w" sizes="(min-width: 1024px) 5.5vw, 112px" alt="" className={LAYER} draggable={false} />
                <div ref={lidBox} className="absolute inset-0" style={{ opacity: 0 }}>
                  <img src="/art/owl/owl-eyes.webp" srcSet="/art/owl/owl-eyes-small.webp 176w, /art/owl/owl-eyes.webp 348w" sizes="(min-width: 1024px) 5.5vw, 112px" alt="" className={LAYER} draggable={false} />
                </div>
                <div ref={beakBox} className="absolute inset-0" style={{ opacity: 0 }}>
                  <img src="/art/owl/owl-beak.webp" srcSet="/art/owl/owl-beak-small.webp 176w, /art/owl/owl-beak.webp 348w" sizes="(min-width: 1024px) 5.5vw, 112px" alt="" className={LAYER} draggable={false} />
                </div>
              </div>
            </div>
          </div>
        </div>
        <img
          src="/art/owl/owl-cloud.webp" srcSet="/art/owl/owl-cloud-small.webp 133w, /art/owl/owl-cloud.webp 266w" sizes="(min-width: 1024px) 11vw, 220px"
          alt=""
          className="pointer-events-none absolute select-none opacity-[0.85] [-webkit-mask-image:linear-gradient(to_right,transparent_31%,black_58%)] [mask-image:linear-gradient(to_right,transparent_31%,black_58%)]"
          style={box(FRAME.cloud)}
          draggable={false}
        />
      </div>
    </div>
  );
}
