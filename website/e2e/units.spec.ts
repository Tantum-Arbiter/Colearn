import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import {
  OWL_CANVAS,
  OWL_PERCH,
  OwlRig,
  arrivalTracks,
  landingSquash,
  linear,
  perchFrame,
  talkTracks,
  typewriterMs,
  wingRotation,
} from '../src/utils/owl';
import { PAGE_TURN, cornerPose, easeInOutCubic, foldState } from '../src/utils/pageTurn';
import { SHOWCASE, SHOWCASE_FRAMES, crossing, restFor } from '../src/utils/storyShowcase';
import { watchSight } from '../src/utils/watchSight';
import { WAVE_BOX, WAVE_SHAPES, waveLevel, wavePath, type WaveShape } from '../src/utils/wave';

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'pure arithmetic runs once');
});

test.describe('the owl rig', () => {
  const cases = [
    { at: 0, value: 0 },
    { at: 50, value: 0.5 },
    { at: 100, value: 1 },
    { at: 150, value: 1 },
  ];
  for (const { at, value } of cases) {
    test(`a beat from 0 to 1 over 100 ms reads ${value} at ${at} ms`, () => {
      const rig = new OwlRig();
      rig.play([{ on: 'lid', from: 0, beats: [{ at: 0, to: 1, over: 100, ease: linear }] }], 1000);

      expect(rig.read('lid', 1000 + at)).toBeCloseTo(value, 5);
    });
  }

  test('beats run one after another, each starting where the last one ended', () => {
    const rig = new OwlRig();
    rig.play(
      [
        {
          on: 'tilt',
          from: 0,
          beats: [
            { at: 0, to: 10, over: 100, ease: linear },
            { at: 200, to: -10, over: 100, ease: linear },
          ],
        },
      ],
      0
    );

    expect(rig.read('tilt', 150)).toBe(10);
    expect(rig.read('tilt', 250)).toBeCloseTo(0, 5);
    expect(rig.read('tilt', 400)).toBe(-10);
    expect(rig.busy()).toBe(false);
  });

  test('a new move starts from wherever the owl is, not from rest', () => {
    const rig = new OwlRig();
    rig.play([{ on: 'bob', from: 0, beats: [{ at: 0, to: 4, over: 100, ease: linear }] }], 0);
    rig.read('bob', 50);
    rig.play([{ on: 'bob', beats: [{ at: 0, to: 0, over: 100, ease: linear }] }], 50);

    expect(rig.read('bob', 50)).toBeCloseTo(2, 5);
    expect(rig.read('bob', 100)).toBeCloseTo(1, 5);
  });

  test('the arrival glides in from beside the ledge and settles at rest', () => {
    const rig = new OwlRig();
    rig.play(arrivalTracks(), 0);

    expect(rig.read('slide', 0)).toBeCloseTo(perchFrame().slideFrom, 5);
    expect(rig.read('fade', 0)).toBe(0);
    expect(rig.read('slide', 5000)).toBe(0);
    expect(rig.read('fade', 5000)).toBe(1);
    expect(rig.read('wingLift', 5000)).toBe(0);
  });

  test('talking opens and closes the beak and ends with it shut', () => {
    const [beak] = talkTracks(0.5);

    expect(beak.beats.length % 2).toBe(0);
    beak.beats.forEach((beat, index) => expect(beat.to).toBe(index % 2 === 0 ? 1 : 0));
    expect(beak.beats.at(-1)!.to).toBe(0);
  });

  test('the perch keeps the app\'s proportions', () => {
    const frame = perchFrame();
    const owlBottom = OWL_PERCH.ledgeHeight - OWL_PERCH.platformTop - OWL_PERCH.footOverlap;
    const owlHeight = OWL_PERCH.baseOwlWidth * (OWL_CANVAS.height / OWL_CANVAS.width);

    expect(frame.aspect).toBeCloseTo(OWL_PERCH.ledgeWidth / (owlBottom + owlHeight), 6);
    expect(frame.owl.left).toBeCloseTo((OWL_PERCH.owlLeft / OWL_PERCH.ledgeWidth) * 100, 6);
    expect(frame.slideFrom).toBeCloseTo(-((OWL_PERCH.ledgeWidth + OWL_PERCH.slideOvershoot) / OWL_PERCH.baseOwlWidth) * 100, 6);
  });

  const wings = [
    { lift: 0, wave: 0, degrees: -75 },
    { lift: 1, wave: 0, degrees: -55 },
    { lift: 1, wave: 1, degrees: -45 },
    { lift: 0, wave: 1, degrees: -75 },
    { lift: 2, wave: 0, degrees: -55 },
  ];
  for (const { lift, wave, degrees } of wings) {
    test(`the wing sits at ${degrees}° when lifted ${lift} and waving ${wave}`, () => {
      expect(wingRotation(lift, wave)).toBeCloseTo(degrees, 6);
    });
  }

  test('landing squashes in between and is still at both ends', () => {
    expect(landingSquash(0)).toEqual({ x: 1, y: 1 });
    const end = landingSquash(1);
    expect(end.x).toBeCloseTo(1, 6);
    expect(end.y).toBeCloseTo(1, 6);
    expect(landingSquash(0.25).y).toBeLessThan(1);
  });

  const typing = [
    { length: 0, ms: 260 },
    { length: 10, ms: 320 },
    { length: 1000, ms: 900 },
  ];
  for (const { length, ms } of typing) {
    test(`a ${length}-letter line takes ${ms} ms to write out`, () => {
      expect(typewriterMs(length)).toBe(ms);
    });
  }
});

test.describe('the page turn', () => {
  test('the easing starts still, passes the middle at half, and lands still', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 6);
    expect(easeInOutCubic(1)).toBe(1);
  });

  test('the leaf lies flat before and after the turn and is fully over at the end', () => {
    expect(foldState(0, 800)).toEqual({ phi: 0, bend: 0 });
    const done = foldState(1, 800);
    expect(done.phi).toBeCloseTo(Math.PI, 6);
    expect(done.bend).toBe(0);
    expect(foldState(0.5, 800).bend).toBeCloseTo(800 * PAGE_TURN.curl.bend, 6);
  });

  test('a strip has not moved before the turn begins', () => {
    expect(cornerPose(0, 25, 0, 800, 1103)).toEqual({ translateX: 0, scaleX: 1, skewDegrees: 0 });
  });

  test('the app\'s timings are kept', () => {
    expect(PAGE_TURN.turnMs).toBe(2100);
    expect(PAGE_TURN.dwellMs).toBe(3000);
    expect(PAGE_TURN.curl.strips).toBe(32);
  });
});

test.describe('the wave between two bands', () => {
  const shapes = Object.keys(WAVE_SHAPES) as WaveShape[];

  for (const shape of shapes) {
    test(`the ${shape} wave stays inside its box and really rises and falls`, () => {
      const levels = Array.from({ length: 401 }, (_, step) => waveLevel(shape, step / 400));
      expect(Math.min(...levels)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...levels)).toBeLessThanOrEqual(1);
      expect(Math.max(...levels) - Math.min(...levels)).toBeGreaterThan(0.85);
    });

    test(`the ${shape} wave is smooth: no step between neighbours is a jump`, () => {
      const levels = Array.from({ length: 1441 }, (_, step) => waveLevel(shape, step / 1440));
      const steps = levels.slice(1).map((level, index) => Math.abs(level - levels[index]));
      expect(Math.max(...steps)).toBeLessThan(0.012);
    });
  }

  test('a wave on a top edge fills down from the top; on a bottom edge it fills up from the bottom', () => {
    const top = wavePath('top', 'swell');
    const bottom = wavePath('bottom', 'swell');
    expect(top.startsWith('M0 0H1440V')).toBe(true);
    expect(bottom.startsWith(`M0 ${WAVE_BOX.height}V`)).toBe(true);
    expect(top.endsWith('Z')).toBe(true);
    expect(bottom.endsWith(`V${WAVE_BOX.height}Z`)).toBe(true);
  });

  test('the same shape draws the same line whichever side it fills', () => {
    const pieces = (path: string) =>
      path
        .split('C')
        .slice(1)
        .map((piece) => piece.replace(/V\d+Z$|Z$/, '').trim().split(' ').map(Number))
        .map(([ax, ay, bx, by, x, y]) => ({ first: [ax, ay], second: [bx, by], end: [x, y] }));
    const down = pieces(wavePath('bottom', 'roll'));
    const up = pieces(wavePath('top', 'roll'));
    expect(down).toHaveLength(24);
    expect(up).toHaveLength(24);
    for (let index = 0; index < 24; index += 1) {
      const twin = down[23 - index];
      expect(up[index].first).toEqual(twin.second);
      expect(up[index].second).toEqual(twin.first);
    }
    expect(up.slice(0, -1).map((piece) => piece.end)).toEqual(
      down
        .slice(0, -1)
        .map((piece) => piece.end)
        .reverse()
    );
  });

  test('a taller box keeps the wave inside the part it is given', () => {
    const path = wavePath('bottom', 'crest', { height: 1000, from: 134, to: 216 });
    const ends = path
      .split('C')
      .slice(1)
      .map((piece) => Number(piece.replace(/V1000Z$/, '').trim().split(' ')[5]));
    expect(path.endsWith('V1000Z')).toBe(true);
    expect(ends).toHaveLength(24);
    expect(Math.min(...ends)).toBeGreaterThanOrEqual(134);
    expect(Math.max(...ends)).toBeLessThanOrEqual(216);
  });

  test('the footer wave starts on a crest, so the night covers the foot of the hill', () => {
    expect(waveLevel('crest', 0)).toBeLessThan(0.02);
    expect(waveLevel('crest', 0.1)).toBeLessThan(0.3);
  });
});

test.describe('the story showcase', () => {
  test('it reads two books with a break between, and loops', () => {
    expect(SHOWCASE_FRAMES.map((frame) => frame.id)).toEqual([
      'lantern-9',
      'lantern-10',
      'lantern-11',
      'break-a',
      'fox-1',
      'fox-2',
      'fox-3',
      'break-b',
    ]);
  });

  test('pages of one book turn; everything else slides; with motion turned down everything fades', () => {
    const frames = SHOWCASE_FRAMES;
    const ways = frames.map((frame, index) => crossing(frame, frames[(index + 1) % frames.length], false));
    expect(ways).toEqual(['turn', 'turn', 'slide', 'slide', 'turn', 'turn', 'slide', 'slide']);
    expect(new Set(frames.map((frame, index) => crossing(frame, frames[(index + 1) % frames.length], true)))).toEqual(new Set(['fade']));
  });

  test('a page rests two seconds and the break rests longer, long enough to read', () => {
    expect(SHOWCASE.pageMs).toBe(2000);
    expect(restFor(SHOWCASE_FRAMES[0])).toBe(2000);
    expect(restFor(SHOWCASE_FRAMES[3])).toBeGreaterThanOrEqual(3500);
  });

  test('no page carries a page number', () => {
    expect(SHOWCASE_FRAMES.every((frame) => !('counter' in frame))).toBe(true);
  });
});

test.describe('knowing what is on screen', () => {
  const cases = [
    { updates: [true], told: true },
    { updates: [false], told: false },
    { updates: [false, true], told: true },
    { updates: [true, false], told: false },
    { updates: [false, true, false, true], told: true },
  ];
  for (const { updates, told } of cases) {
    test(`updates arriving together as ${updates.join(', ')} are told once, as ${told}`, () => {
      const original = globalThis.IntersectionObserver;
      let deliver: (entries: { isIntersecting: boolean }[]) => void = () => {};
      let stopped = 0;
      globalThis.IntersectionObserver = class {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          deliver = callback;
        }
        observe() {}
        disconnect() {
          stopped += 1;
        }
      } as unknown as typeof IntersectionObserver;
      try {
        const heard: boolean[] = [];
        const stop = watchSight({} as Element, (inSight) => heard.push(inSight));
        deliver(updates.map((isIntersecting) => ({ isIntersecting })));
        expect(heard).toEqual([told]);
        stop();
        expect(stopped).toBe(1);
      } finally {
        globalThis.IntersectionObserver = original;
      }
    });
  }

  test('every part of the site watches the screen through watchSight', () => {
    const root = join(__dirname, '..', 'src');
    const direct = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.tsx?$/.test(file))
      .filter((file) => readFileSync(join(root, file), 'utf8').includes('new IntersectionObserver'));

    expect(direct).toEqual([join('utils', 'watchSight.ts')]);
  });
});
