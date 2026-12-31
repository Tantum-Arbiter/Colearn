export type ParticleKind = 'sky' | 'meadow';

export type Star = { x: number; y: number; size: number; glow: number; pace: number; phase: number; warm: number; glint: boolean };
export type Mote = { x: number; y: number; size: number; pace: number; sway: number; phase: number };
export type Firefly = { x: number; y: number; roam: number; pace: number; phase: number; size: number };
export type Streak = { born: number; x: number; y: number; reach: number; lasts: number };

export const NIGHT = {
  starsPerArea: 1 / 7200,
  starLimits: [46, 170],
  skyFloor: 0.8,
  motes: 22,
  moteHome: { x: 0.888, y: 0.8, spread: 0.14 },
  streakEveryMs: [7000, 13000],
  streakLastsMs: 950,
  fireflyZones: [
    { from: 0.55, to: 0.97, top: 0.8, bottom: 0.93, share: 0.6 },
    { from: 0.03, to: 0.42, top: 0.86, bottom: 0.93, share: 0.4 },
  ],
  firefliesPerWidth: 1 / 78,
  fireflyLimits: [9, 22],
  curiosity: { within: 170, pull: 26 },
} as const;

export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function starCount(width: number, height: number): number {
  return Math.round(clamp(width * height * NIGHT.skyFloor * NIGHT.starsPerArea, NIGHT.starLimits[0], NIGHT.starLimits[1]));
}

export function fireflyCount(width: number): number {
  return Math.round(clamp(width * NIGHT.firefliesPerWidth, NIGHT.fireflyLimits[0], NIGHT.fireflyLimits[1]));
}

export function makeStars(width: number, height: number, seed = 11): Star[] {
  const roll = seeded(seed);
  return Array.from({ length: starCount(width, height) }, () => {
    const high = roll();
    return {
      x: roll(),
      y: Math.pow(high, 1.35) * NIGHT.skyFloor,
      size: 0.55 + roll() * roll() * 1.5,
      glow: 0.35 + roll() * 0.6,
      pace: 0.5 + roll() * 1.5,
      phase: roll() * Math.PI * 2,
      warm: roll(),
      glint: roll() < 0.09,
    };
  });
}

export function makeMotes(seed = 23): Mote[] {
  const roll = seeded(seed);
  return Array.from({ length: NIGHT.motes }, () => ({
    x: NIGHT.moteHome.x + (roll() - 0.5) * NIGHT.moteHome.spread * 2,
    y: roll(),
    size: 0.7 + roll() * 1.3,
    pace: 0.012 + roll() * 0.02,
    sway: 0.006 + roll() * 0.012,
    phase: roll() * Math.PI * 2,
  }));
}

export function makeFireflies(width: number, seed = 37): Firefly[] {
  const roll = seeded(seed);
  const total = fireflyCount(width);
  const flies: Firefly[] = [];
  NIGHT.fireflyZones.forEach((zone, index) => {
    const here = index === NIGHT.fireflyZones.length - 1 ? total - flies.length : Math.round(total * zone.share);
    for (let made = 0; made < here; made += 1) {
      flies.push({
        x: zone.from + roll() * (zone.to - zone.from),
        y: zone.top + roll() * (zone.bottom - zone.top),
        roam: 0.012 + roll() * 0.02,
        pace: 0.25 + roll() * 0.4,
        phase: roll() * Math.PI * 2,
        size: 1.6 + roll() * 1.4,
      });
    }
  });
  return flies;
}

export function twinkle(star: Star, seconds: number): number {
  const wave = 0.5 + 0.5 * Math.sin(seconds * star.pace + star.phase);
  return star.glow * (0.45 + 0.55 * wave);
}

export function moteAt(mote: Mote, seconds: number): { x: number; y: number; alpha: number } {
  const climb = (((mote.y - seconds * mote.pace) % 1) + 1) % 1;
  const fade = Math.sin(climb * Math.PI);
  return {
    x: mote.x + Math.sin(seconds * 0.4 + mote.phase) * mote.sway - (1 - climb) * 0.03,
    y: 0.56 + climb * 0.34,
    alpha: fade * 0.5,
  };
}

export function fireflyAt(fly: Firefly, seconds: number): { x: number; y: number; alpha: number } {
  const t = seconds * fly.pace + fly.phase;
  return {
    x: fly.x + Math.sin(t) * fly.roam + Math.sin(t * 0.37 + 1.3) * fly.roam * 0.8,
    y: fly.y + Math.cos(t * 0.8) * fly.roam * 0.55 + Math.sin(t * 0.29) * fly.roam * 0.4,
    alpha: clamp(0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.7 + fly.phase), 1.6), 0, 1),
  };
}

export function curious(
  at: { x: number; y: number },
  pointer: { x: number; y: number } | null
): { x: number; y: number } {
  if (!pointer) return at;
  const dx = pointer.x - at.x;
  const dy = pointer.y - at.y;
  const far = Math.hypot(dx, dy);
  if (far > NIGHT.curiosity.within || far < 1) return at;
  const pull = (1 - far / NIGHT.curiosity.within) * NIGHT.curiosity.pull;
  return { x: at.x + (dx / far) * pull, y: at.y + (dy / far) * pull };
}

export function streakAt(streak: Streak, now: number): { head: [number, number]; tail: [number, number]; alpha: number } | null {
  const life = (now - streak.born) / streak.lasts;
  if (life < 0 || life > 1) return null;
  const eased = 1 - Math.pow(1 - life, 2.2);
  const head: [number, number] = [streak.x - streak.reach * eased, streak.y + streak.reach * 0.42 * eased];
  const trail = Math.min(eased, 0.32) * streak.reach;
  return {
    head,
    tail: [head[0] + trail, head[1] - trail * 0.42],
    alpha: Math.sin(Math.min(1, life * 1.15) * Math.PI) * 0.9,
  };
}
