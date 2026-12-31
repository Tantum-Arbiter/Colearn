export const OWL_CANVAS = { width: 174, height: 162 } as const;

export const OWL_RIG = {
  wingPivot: { x: 146, y: 100 },
  wingTuckedDegrees: -75,
  wingLiftedDegrees: -55,
  wingWaveDegrees: 10,
  breathScaleY: 0.022,
  breathScaleX: 0.008,
  tiltDegrees: 6,
  peekPixels: 3,
  peekDegrees: 2,
  peekScaleX: 0.97,
  bobPixels: 3,
  talkBobPixels: 1.5,
  ruffleScaleX: 1.06,
  ruffleScaleY: 0.95,
  ruffleShakeDegrees: 2,
  delightHopPixels: 14,
  basePixelWidth: 116,
} as const;

export const OWL_RHYTHM = {
  breathMs: 3400,
  arriveMs: 620,
  landSettleMs: 420,
  waveAfterLandingMs: 140,
  waveRaiseMs: 380,
  waveBeatMs: 200,
  waveBeats: 3,
  waveLowerMs: 440,
  waveLeanDegrees: -4,
  blinkFirstMs: 1400,
  blinkMinMs: 2400,
  blinkMaxMs: 5200,
  blinkDownMs: 60,
  blinkHoldMs: 40,
  blinkUpMs: 130,
  slowBlinkDownMs: 170,
  slowBlinkHoldMs: 240,
  slowBlinkUpMs: 280,
  doubleBlinkGapMs: 90,
  doubleBlinkChance: 0.2,
  slowBlinkChance: 0.15,
  glanceFirstMs: 2600,
  glanceMinMs: 3200,
  glanceMaxMs: 7000,
  glanceHoldMinMs: 800,
  glanceHoldMaxMs: 1700,
  glanceReturnMs: 520,
  ruffleFirstMs: 9000,
  ruffleMinMs: 12000,
  ruffleMaxMs: 22000,
  talkOpenMs: 70,
  talkCloseMs: 80,
  talkPauseMs: 160,
  delightMs: 560,
  delightFadeMs: 180,
  leaveMs: 320,
  reducedFadeMs: 200,
} as const;

export const OWL_PERCH = {
  baseOwlWidth: 116,
  ledgeWidth: 150,
  ledgeHeight: 104,
  platformTop: 24,
  footOverlap: 7,
  owlLeft: 16,
  cloudLeft: -70,
  cloudBottom: -42,
  cloudWidth: 230,
  cloudAspect: 616 / 531,
  slideOvershoot: 24,
} as const;

export const BUBBLE = {
  popMs: 380,
  freshMs: 220,
  leaveMs: 160,
  slidePixels: 18,
  typeMsPerChar: 32,
  typeMinMs: 260,
  typeMaxMs: 900,
  typeTickMs: 16,
} as const;

export type OwlPhase = 'away' | 'arrive' | 'idle' | 'delight' | 'leave';

export type Channel =
  | 'fade'
  | 'slide'
  | 'land'
  | 'ruffleX'
  | 'ruffleY'
  | 'tilt'
  | 'bob'
  | 'peekX'
  | 'peekScale'
  | 'shake'
  | 'lid'
  | 'beak'
  | 'wingLift'
  | 'wave';

export type Ease = (t: number) => number;

export interface Beat {
  at: number;
  to: number;
  over: number;
  ease?: Ease;
}

export interface Track {
  on: Channel;
  from?: number;
  beats: Beat[];
}

export const RESTING: Record<Channel, number> = {
  fade: 1,
  slide: 0,
  land: 0,
  ruffleX: 1,
  ruffleY: 1,
  tilt: 0,
  bob: 0,
  peekX: 0,
  peekScale: 1,
  shake: 0,
  lid: 0,
  beak: 0,
  wingLift: 0,
  wave: 0,
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export const linear: Ease = (t) => t;
export const settle: Ease = (t) => 1 - Math.pow(1 - t, 3);
export const glide: Ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const sway: Ease = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
export const drop: Ease = (t) => t * t;
export const shut: Ease = (t) => t * t;

export function backOut(overshoot: number): Ease {
  return (t) => {
    const u = t - 1;
    return u * u * ((overshoot + 1) * u + overshoot) + 1;
  };
}

export const perk = backOut(1.6);
export const spring = backOut(2);

export function perchFrame() {
  const ledgeHeight = OWL_PERCH.ledgeHeight;
  const owlWidth = OWL_PERCH.baseOwlWidth;
  const owlHeight = owlWidth * (OWL_CANVAS.height / OWL_CANVAS.width);
  const owlBottom = OWL_PERCH.ledgeHeight - OWL_PERCH.platformTop - OWL_PERCH.footOverlap;
  const width = OWL_PERCH.ledgeWidth;
  const height = owlBottom + owlHeight;
  const cloudHeight = OWL_PERCH.cloudWidth * OWL_PERCH.cloudAspect;
  const share = (value: number, of: number) => (value / of) * 100;

  return {
    aspect: width / height,
    owl: {
      left: share(OWL_PERCH.owlLeft, width),
      bottom: share(owlBottom, height),
      width: share(owlWidth, width),
      height: share(owlHeight, height),
    },
    ledge: { left: 0, bottom: 0, width: 100, height: share(ledgeHeight, height) },
    cloud: {
      left: share(OWL_PERCH.cloudLeft, width),
      bottom: share(OWL_PERCH.cloudBottom, height),
      width: share(OWL_PERCH.cloudWidth, width),
      height: share(cloudHeight, height),
    },
    slideFrom: -share(width + OWL_PERCH.slideOvershoot, owlWidth),
    tailFromLeft: share(OWL_PERCH.owlLeft + owlWidth * 0.42, width),
    bubbleLift: share(4, height),
  };
}

export function wingOrigin(): string {
  const x = Math.round((OWL_RIG.wingPivot.x / OWL_CANVAS.width) * 100);
  const y = Math.round((OWL_RIG.wingPivot.y / OWL_CANVAS.height) * 100);
  return `${x}% ${y}%`;
}

export function wingRotation(lift: number, wave: number): number {
  const l = clamp01(lift);
  const swing = OWL_RIG.wingTuckedDegrees * (1 - l) + OWL_RIG.wingLiftedDegrees * l;
  return swing + wave * OWL_RIG.wingWaveDegrees * l;
}

export function landingSquash(progress: number): { x: number; y: number } {
  const u = clamp01(progress);
  const onset = Math.min(1, u / 0.2);
  const eased = onset * onset * (3 - 2 * onset);
  const depth = 0.8 * Math.exp(-2.5 * u) * Math.sin(6.5 * u) * (1 - u * u * u) * eased;
  return { x: 1 + depth * 0.09, y: 1 - depth * 0.12 };
}

export function typewriterMs(length: number): number {
  return Math.min(BUBBLE.typeMaxMs, Math.max(BUBBLE.typeMinMs, length * BUBBLE.typeMsPerChar));
}

const between = (roll: number, min: number, max: number) => Math.round(min + clamp01(roll) * (max - min));

export const nextBlinkDelay = (roll: number) => between(roll, OWL_RHYTHM.blinkMinMs, OWL_RHYTHM.blinkMaxMs);
export const nextGlanceDelay = (roll: number) => between(roll, OWL_RHYTHM.glanceMinMs, OWL_RHYTHM.glanceMaxMs);
export const nextRuffleDelay = (roll: number) => between(roll, OWL_RHYTHM.ruffleMinMs, OWL_RHYTHM.ruffleMaxMs);
export const glanceHold = (roll: number) => between(roll, OWL_RHYTHM.glanceHoldMinMs, OWL_RHYTHM.glanceHoldMaxMs);

const TALK_PHRASES: readonly (readonly number[])[] = [
  [3, 4, 2],
  [4, 2, 3],
  [2, 3, 3],
];

export function arrivalTracks(): Track[] {
  const { arriveMs, landSettleMs, waveAfterLandingMs, waveRaiseMs, waveBeatMs, waveBeats, waveLowerMs } = OWL_RHYTHM;
  const waveAt = arriveMs + waveAfterLandingMs;
  const beatsAt = waveAt + waveRaiseMs;
  const lowerAt = beatsAt + waveBeatMs * waveBeats;
  const waving: Beat[] = Array.from({ length: waveBeats }, (_, i) => ({
    at: beatsAt + i * waveBeatMs,
    to: i % 2 === 0 ? 1 : -1,
    over: waveBeatMs,
    ease: sway,
  }));
  waving.push({ at: lowerAt, to: 0, over: waveLowerMs, ease: glide });

  return [
    { on: 'fade', from: 0, beats: [{ at: 0, to: 1, over: 160 }] },
    { on: 'slide', from: perchFrame().slideFrom, beats: [{ at: 0, to: 0, over: arriveMs, ease: settle }] },
    { on: 'land', from: 0, beats: [{ at: arriveMs - 140, to: 1, over: landSettleMs, ease: linear }] },
    {
      on: 'tilt',
      from: 0,
      beats: [
        { at: arriveMs - 200, to: -3, over: 140, ease: settle },
        { at: arriveMs - 60, to: 0, over: 200, ease: glide },
        { at: waveAt, to: OWL_RHYTHM.waveLeanDegrees, over: waveRaiseMs, ease: perk },
        { at: lowerAt, to: 0, over: waveLowerMs, ease: glide },
      ],
    },
    {
      on: 'wingLift',
      from: 0,
      beats: [
        { at: waveAt, to: 1, over: waveRaiseMs, ease: perk },
        { at: lowerAt, to: 0, over: waveLowerMs, ease: glide },
      ],
    },
    { on: 'wave', from: 0, beats: waving },
    { on: 'lid', from: 0, beats: [] },
  ];
}

export function delightTracks(): Track[] {
  const fadeAt = OWL_RHYTHM.delightMs - OWL_RHYTHM.delightFadeMs;
  return [
    { on: 'lid', beats: [{ at: 0, to: 1, over: 110, ease: settle }] },
    {
      on: 'tilt',
      beats: [
        { at: 0, to: 5, over: 220, ease: perk },
        { at: 340, to: 0, over: 220, ease: glide },
      ],
    },
    { on: 'land', from: 0, beats: [{ at: 440, to: 1, over: 200, ease: linear }] },
    {
      on: 'wingLift',
      beats: [
        { at: 0, to: 1, over: 200, ease: perk },
        { at: 300, to: 0, over: 260, ease: glide },
      ],
    },
    {
      on: 'bob',
      beats: [
        { at: 40, to: -OWL_RIG.delightHopPixels, over: 220, ease: settle },
        { at: 260, to: 0, over: 240, ease: drop },
      ],
    },
    { on: 'fade', beats: [{ at: fadeAt, to: 0, over: OWL_RHYTHM.delightFadeMs, ease: drop }] },
    { on: 'slide', beats: [{ at: fadeAt, to: perchFrame().slideFrom, over: OWL_RHYTHM.delightFadeMs, ease: drop }] },
  ];
}

export function leaveTracks(): Track[] {
  return [
    { on: 'fade', beats: [{ at: 0, to: 0, over: OWL_RHYTHM.leaveMs, ease: drop }] },
    { on: 'slide', beats: [{ at: 0, to: perchFrame().slideFrom, over: OWL_RHYTHM.leaveMs, ease: drop }] },
    { on: 'tilt', beats: [{ at: 0, to: 0, over: OWL_RHYTHM.leaveMs, ease: glide }] },
  ];
}

export function blinkTracks(roll: number): Track[] {
  const r = clamp01(roll);
  const {
    blinkDownMs,
    blinkHoldMs,
    blinkUpMs,
    slowBlinkDownMs,
    slowBlinkHoldMs,
    slowBlinkUpMs,
    doubleBlinkGapMs,
    doubleBlinkChance,
    slowBlinkChance,
  } = OWL_RHYTHM;
  const quick = (start: number): Beat[] => [
    { at: start, to: 1, over: blinkDownMs, ease: shut },
    { at: start + blinkDownMs + blinkHoldMs, to: 0, over: blinkUpMs, ease: settle },
  ];
  if (r < doubleBlinkChance) {
    return [{ on: 'lid', beats: [...quick(0), ...quick(blinkDownMs + blinkHoldMs + blinkUpMs + doubleBlinkGapMs)] }];
  }
  if (r < doubleBlinkChance + slowBlinkChance) {
    return [
      {
        on: 'lid',
        beats: [
          { at: 0, to: 1, over: slowBlinkDownMs, ease: shut },
          { at: slowBlinkDownMs + slowBlinkHoldMs, to: 0, over: slowBlinkUpMs, ease: settle },
        ],
      },
    ];
  }
  return [{ on: 'lid', beats: quick(0) }];
}

export function glanceTracks(roll: number, holdMs: number): Track[] {
  const gestures = ['tilt-left', 'tilt-right', 'peek-left', 'peek-right', 'bob'] as const;
  const gesture = gestures[Math.min(Math.floor(clamp01(roll) * gestures.length), gestures.length - 1)];
  const back = (at: number, to: number): Beat => ({ at, to, over: OWL_RHYTHM.glanceReturnMs, ease: glide });

  if (gesture === 'bob') {
    return [
      {
        on: 'bob',
        beats: [
          { at: 0, to: -OWL_RIG.bobPixels, over: 160, ease: settle },
          { at: 160, to: 1, over: 140, ease: glide },
          { at: 300, to: 0, over: 120, ease: glide },
        ],
      },
    ];
  }
  if (gesture === 'tilt-left' || gesture === 'tilt-right') {
    const degrees = gesture === 'tilt-left' ? -OWL_RIG.tiltDegrees : OWL_RIG.tiltDegrees;
    return [
      { on: 'tilt', beats: [{ at: 0, to: degrees, over: 260, ease: perk }, back(260 + holdMs, 0)] },
      { on: 'bob', beats: [{ at: 0, to: 1.5, over: 260, ease: settle }, back(260 + holdMs, 0)] },
    ];
  }
  const direction = gesture === 'peek-left' ? -1 : 1;
  return [
    { on: 'peekX', beats: [{ at: 0, to: direction * OWL_RIG.peekPixels, over: 240, ease: settle }, back(240 + holdMs, 0)] },
    { on: 'peekScale', beats: [{ at: 0, to: OWL_RIG.peekScaleX, over: 240, ease: settle }, back(240 + holdMs, 1)] },
    { on: 'tilt', beats: [{ at: 0, to: direction * OWL_RIG.peekDegrees, over: 240, ease: settle }, back(240 + holdMs, 0)] },
  ];
}

export function ruffleTracks(): Track[] {
  const shake = OWL_RIG.ruffleShakeDegrees;
  return [
    {
      on: 'ruffleX',
      beats: [
        { at: 0, to: OWL_RIG.ruffleScaleX, over: 120, ease: settle },
        { at: 120, to: 1, over: 400, ease: spring },
      ],
    },
    {
      on: 'ruffleY',
      beats: [
        { at: 0, to: OWL_RIG.ruffleScaleY, over: 120, ease: settle },
        { at: 120, to: 1, over: 400, ease: spring },
      ],
    },
    {
      on: 'shake',
      beats: [
        { at: 0, to: -shake, over: 90, ease: sway },
        { at: 90, to: shake, over: 110, ease: sway },
        { at: 200, to: -shake / 2, over: 100, ease: sway },
        { at: 300, to: 0, over: 120, ease: sway },
      ],
    },
  ];
}

export function talkTracks(roll: number): Track[] {
  const phrase = TALK_PHRASES[Math.min(Math.floor(clamp01(roll) * TALK_PHRASES.length), TALK_PHRASES.length - 1)];
  const beak: Beat[] = [];
  const bob: Beat[] = [];
  let cursor = 0;
  phrase.forEach((syllables, group) => {
    if (group > 0) cursor += OWL_RHYTHM.talkPauseMs;
    for (let i = 0; i < syllables; i++) {
      beak.push({ at: cursor, to: 1, over: OWL_RHYTHM.talkOpenMs });
      bob.push({ at: cursor, to: -OWL_RIG.talkBobPixels, over: OWL_RHYTHM.talkOpenMs, ease: settle });
      cursor += OWL_RHYTHM.talkOpenMs;
      beak.push({ at: cursor, to: 0, over: OWL_RHYTHM.talkCloseMs });
      bob.push({ at: cursor, to: 0, over: OWL_RHYTHM.talkCloseMs, ease: settle });
      cursor += OWL_RHYTHM.talkCloseMs;
    }
  });
  return [
    { on: 'beak', from: 0, beats: beak },
    { on: 'bob', from: 0, beats: bob },
  ];
}

interface Run {
  start: number;
  from: number;
  steps: { at: number; over: number; from: number; to: number; ease: Ease }[];
}

export class OwlRig {
  private values: Record<Channel, number> = { ...RESTING };
  private runs = new Map<Channel, Run>();

  read(channel: Channel, now: number): number {
    const run = this.runs.get(channel);
    if (!run) return this.values[channel];
    const t = now - run.start;
    let value = run.from;
    let finished = true;
    for (const step of run.steps) {
      if (t < step.at) {
        finished = false;
        break;
      }
      const p = step.over > 0 ? clamp01((t - step.at) / step.over) : 1;
      value = step.from + (step.to - step.from) * step.ease(p);
      if (p < 1) finished = false;
    }
    this.values[channel] = value;
    if (finished) this.runs.delete(channel);
    return value;
  }

  play(tracks: Track[], now: number) {
    for (const track of tracks) {
      const from = track.from ?? this.read(track.on, now);
      let previous = from;
      const steps = [...track.beats]
        .sort((a, b) => a.at - b.at)
        .map((beat) => {
          const step = { at: beat.at, over: beat.over, from: previous, to: beat.to, ease: beat.ease ?? linear };
          previous = beat.to;
          return step;
        });
      this.values[track.on] = from;
      if (steps.length === 0) {
        this.runs.delete(track.on);
      } else {
        this.runs.set(track.on, { start: now, from, steps });
      }
    }
  }

  set(channel: Channel, value: number) {
    this.runs.delete(channel);
    this.values[channel] = value;
  }

  busy(): boolean {
    return this.runs.size > 0;
  }
}
