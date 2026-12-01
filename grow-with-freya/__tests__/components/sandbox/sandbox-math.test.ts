import { patchFrame, readerArtFrame, challengeFocus } from '@/components/stories/page-frame';
import { pointToMaster, rectToMaster } from '@/components/sandbox/sandbox-math';

const phone = { width: 852, height: 393 };

describe('pointToMaster inverts the frame the reader draws the art with', () => {
  it.each([
    ['the art centre', { x: 0.5, y: 0.5 }],
    ['near the top left of the picture', { x: 0.1, y: 0.05 }],
    ['near the bottom right of the picture', { x: 0.93, y: 0.97 }],
  ])('round-trips %s', (_name, master) => {
    const frame = readerArtFrame(phone, null, false);
    const onScreen = {
      x: frame.left + master.x * frame.width,
      y: frame.top + master.y * frame.height,
    };

    const underTest = pointToMaster(onScreen, frame)!;

    expect(underTest.x).toBeCloseTo(master.x, 4);
    expect(underTest.y).toBeCloseTo(master.y, 4);
  });

  it('clamps a touch just off the picture to its edge', () => {
    const frame = { left: 100, top: 0, width: 400, height: 300 };

    expect(pointToMaster({ x: 90, y: 150 }, frame)).toEqual({ x: 0, y: 0.5 });
    expect(pointToMaster({ x: 510, y: 310 }, frame)).toEqual({ x: 1, y: 1 });
  });

  it('answers null for a frame with no size', () => {
    expect(pointToMaster({ x: 10, y: 10 }, { left: 0, top: 0, width: 0, height: 0 })).toBeNull();
  });
});

describe('rectToMaster matches the patchFrame maths the engines draw with', () => {
  it('a dragged rectangle comes back as the master patch that would draw there', () => {
    const frame = readerArtFrame(phone, null, false);
    const patch = { position: { x: 0.3826, y: 0.2818 }, size: { width: 0.1554, height: 0.2219 } };
    const drawn = patchFrame(patch, frame);

    const underTest = rectToMaster(
      { x: drawn.left, y: drawn.top },
      { x: drawn.left + drawn.width, y: drawn.top + drawn.height },
      frame
    )!;

    expect(underTest.position.x).toBeCloseTo(patch.position.x, 4);
    expect(underTest.position.y).toBeCloseTo(patch.position.y, 4);
    expect(underTest.size.width).toBeCloseTo(patch.size.width, 4);
    expect(underTest.size.height).toBeCloseTo(patch.size.height, 4);
  });

  it('corners given in any order describe the same rectangle', () => {
    const frame = { left: 0, top: 0, width: 400, height: 300 };

    const underTest = rectToMaster({ x: 300, y: 240 }, { x: 100, y: 60 }, frame);

    expect(underTest).toEqual({ position: { x: 0.25, y: 0.2 }, size: { width: 0.5, height: 0.6 } });
  });

  it('a focused frame still round-trips, so hotspots measured on a phone fit the master', () => {
    const challenge = {
      items: [{ id: 'spot', hotspot: { position: { x: 0.8, y: 0.1 }, size: { width: 0.15, height: 0.2 } } }],
      byAge: { '2-4': { gesture: 'tap', items: ['spot'] } },
    };
    const frame = readerArtFrame(phone, challengeFocus(challenge as never), false);
    const patch = { position: { x: 0.8, y: 0.1 }, size: { width: 0.15, height: 0.2 } };
    const drawn = patchFrame(patch, frame);

    const underTest = rectToMaster(
      { x: drawn.left, y: drawn.top },
      { x: drawn.left + drawn.width, y: drawn.top + drawn.height },
      frame
    )!;

    expect(underTest.position.x).toBeCloseTo(0.8, 4);
    expect(underTest.size.height).toBeCloseTo(0.2, 4);
  });
});
