/**
 * Pages a child can slide onto from a settled page are mounted ahead of time,
 * so the slide never waits on their first render.
 */

import { INSTANT_PAGES, PIECEMEAL_PAGES, PREWARMED_PAGES, prewarmedDuring } from '@/constants/page-transition';
import type { VoyagePhase } from '@/constants/island-voyage';

describe('PREWARMED_PAGES', () => {
  // built from cold, Grown-ups dropped a frame mid-slide however the slide was
  // started; built ahead of time it slides in on every frame
  it.each(['stories', 'account'])('keeps %s mounted off screen, ready to slide in', (page) => {
    expect(PREWARMED_PAGES).toContain(page);
  });

  it('never lists the always-mounted main menu', () => {
    expect(PREWARMED_PAGES).not.toContain('main');
  });
});

describe('PIECEMEAL_PAGES', () => {
  it('builds every warmed page in pieces, so warming one never holds the home page still', () => {
    expect([...PIECEMEAL_PAGES].sort()).toEqual([...PREWARMED_PAGES].sort());
  });

  it('never lists a page that arrives with no slide, which would be seen going up', () => {
    INSTANT_PAGES.forEach((page) => expect(PIECEMEAL_PAGES).not.toContain(page));
  });

  it('warms the library first, being the page a child is likeliest to open', () => {
    expect(PREWARMED_PAGES[0]).toBe('stories');
  });
});

describe('prewarmedDuring', () => {
  it('builds pages ahead of time while the child is at rest at home', () => {
    expect(prewarmedDuring('home')).toEqual(PREWARMED_PAGES);
  });

  it.each(['leaving', 'crossing', 'arriving', 'island', 'returning', 'recrossing', 'landing'] as VoyagePhase[])(
    'builds none while %s, so no page is ever built on a moving voyage or a living island',
    (phase) => {
      expect(prewarmedDuring(phase)).toEqual([]);
    }
  );

  it('hands over the same list each time, so asking again starts no timer again', () => {
    expect(prewarmedDuring('leaving')).toBe(prewarmedDuring('landing'));
    expect(prewarmedDuring('home')).toBe(prewarmedDuring('home'));
  });
});
