import { expect, test, type Page } from '@playwright/test';
import { STORE_LINKS } from '../src/utils/storeLinks';

const PLAY_STORE_URL = /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.growwithfreya\.app$/;
const APP_STORE_URL = /^https:\/\/apps\.apple\.com\/(?:[a-z]{2}\/)?app\/[a-z0-9-]+\/id\d+$/;

const RETIRED_CLAIMS = [
  /7-day (free )?trial/i,
  /spelling/i,
  /in-app purchases/i,
  /thousands of families/i,
  /5-in-1/i,
  /sentry/i,
  /any story in two/i,
  /set a daily screen/i,
  /never interrupts/i,
  /app stops after/i,
  /quick sum/i,
  /plays by itself/i,
  /full library/i,
  /\d on free/i,
];

test('every link on the home page leads somewhere', async ({ page, request }) => {
  await page.goto('/');

  const paths = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]'))
      .map((anchor) => new URL(anchor.href))
      .filter((url) => url.origin === window.location.origin)
      .map((url) => url.pathname)
  );
  const broken: string[] = [];

  for (const path of new Set(paths)) {
    const response = await request.get(path);
    if (response.status() >= 400) broken.push(`${path} answered ${response.status()}`);
  }

  expect(broken).toEqual([]);
});

test('no link on the home page goes nowhere', async ({ page }) => {
  await page.goto('/');

  const empty = await page.evaluate(() =>
    Array.from(document.querySelectorAll('a'))
      .filter((anchor) => ['', '#'].includes(anchor.getAttribute('href') ?? ''))
      .map((anchor) => anchor.getAttribute('aria-label') ?? anchor.textContent ?? '')
  );

  expect(empty).toEqual([]);
});

for (const store of [
  { name: 'App Store', link: STORE_LINKS.appStore, listing: APP_STORE_URL, anywhere: 'a[href*="apps.apple.com"]' },
  { name: 'Google Play', link: STORE_LINKS.playStore, listing: PLAY_STORE_URL, anywhere: 'a[href*="play.google.com"]' },
]) {
  test(`the ${store.name} badge leads to the real listing, or says the app is coming soon and leads nowhere`, async ({ page }) => {
    await page.goto('/');
    const badge = page.locator('#hero').getByText(store.name, { exact: true });
    const links = await page
      .locator(store.anywhere)
      .evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute('href') ?? ''));

    await expect(badge).toBeVisible();
    if (store.link === null) {
      await expect(page.locator('#hero [data-store-soon]', { hasText: store.name })).toHaveText(/^Coming soon to/);
      expect(links).toEqual([]);
      return;
    }
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) expect(href).toMatch(store.listing);
  });
}

for (const [language, badge] of [['fr', "Bientôt sur l'App Store"], ['it', "Presto sull'App Store"], ['de', 'Bald im App Store']]) {
  test(`the coming-soon badge reads as one phrase in ${language}`, async ({ page }) => {
    test.skip(STORE_LINKS.appStore !== null, 'the App Store listing is open');
    await page.addInitScript((locale) => localStorage.setItem('locale', locale), language);
    await page.goto('/');

    await expect(page.locator('#hero [data-store-soon]').first()).toHaveText(badge);
  });
}

test('the home page asks for nothing that is not there', async ({ page }) => {
  const missing: string[] = [];
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (url.hostname === 'localhost' && response.status() >= 400) {
      missing.push(`${url.pathname} answered ${response.status()}`);
    }
  });

  await page.goto('/');
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
  });
  await page.waitForLoadState('networkidle');

  expect(missing).toEqual([]);
});

test('nothing sits on top of the headline on a small laptop', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');

  const covered = await page.evaluate(() => {
    const headline = document.querySelector('#hero h1');
    if (!headline) return ['there is no headline'];
    const box = headline.getBoundingClientRect();
    const points = [0.05, 0.5, 0.95].flatMap((across) =>
      [0.25, 0.75].map((down) => [box.left + box.width * across, box.top + box.height * down])
    );

    return points
      .map(([x, y]) => ({ x, y, top: document.elementFromPoint(x, y) }))
      .filter(({ top }) => !top || !(headline.contains(top) || top.contains(headline)))
      .filter(({ top }) => !top || getComputedStyle(top).pointerEvents !== 'none')
      .map(({ x, y, top }) => `${Math.round(x)},${Math.round(y)} is under <${top?.tagName.toLowerCase()}>`);
  });

  expect(covered).toEqual([]);
});

test('the night sky rests once it is scrolled out of sight, after any page already turning has landed', async ({ page }) => {
  await page.addInitScript(() => {
    const counter = window as unknown as { skyFrames: number };
    const original = window.requestAnimationFrame.bind(window);
    counter.skyFrames = 0;
    window.requestAnimationFrame = (callback) => {
      counter.skyFrames += 1;
      return original(callback);
    };
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.locator('#hero')).toHaveAttribute('data-ready', 'true', { timeout: 10_000 });
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { skyFrames: number }).skyFrames), { timeout: 10_000 })
    .toBeGreaterThan(5);
  await page.evaluate(() => document.querySelector('#screen-time')?.remove());
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await page.waitForTimeout(3_000);
  const before = await page.evaluate(() => (window as unknown as { skyFrames: number }).skyFrames);
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => (window as unknown as { skyFrames: number }).skyFrames);

  expect(after - before).toBeLessThanOrEqual(3);
});

test('the home page makes no claim the app has retired', async ({ page }) => {
  await page.goto('/');

  const everything = (await page.locator('body').evaluate((body) => body.textContent)) ?? '';

  for (const claim of RETIRED_CLAIMS) expect(everything).not.toMatch(claim);
});

test('the free trial is the five days the app gives', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByText(/5-day free trial/i).first()).toBeVisible();
});

test('every answer is on the page before anyone asks', async ({ page }) => {
  await page.goto('/');

  const questions = page.locator('#faq details');

  expect(await questions.count()).toBeGreaterThan(3);
  for (const question of await questions.all()) {
    expect((await question.locator('summary').textContent())?.trim()).toBeTruthy();
    expect(((await question.textContent()) ?? '').length).toBeGreaterThan(80);
  }
});

test('plans are gone from the home page: no pricing band and no Plans link', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#pricing')).toHaveCount(0);
  await expect(page.locator('a[href*="#pricing"]')).toHaveCount(0);
  await expect(page.locator('header').getByText('Plans', { exact: true })).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('Most popular');
});

test('every picture on the home page is sized for the space it fills', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page
    .waitForFunction(
      () =>
        Array.from(document.images)
          .filter((image) => image.clientWidth > 0)
          .every((image) => image.complete),
      null,
      { timeout: 15_000 }
    )
    .catch(() => undefined);

  const oversized = await page.evaluate(() =>
    Array.from(document.images)
      .filter((image) => image.naturalWidth > 0 && image.clientWidth > 0)
      .filter((image) => image.naturalWidth > image.clientWidth * window.devicePixelRatio * 2.5)
      .map((image) => `${new URL(image.currentSrc).pathname} is ${image.naturalWidth}px wide for a ${image.clientWidth}px space`)
  );

  expect(oversized).toEqual([]);
});

test('with motion turned down, the page is whole and still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight / 2, behavior: 'instant' }));
  await page.waitForTimeout(400);

  const state = await page.evaluate(() => ({
    hidden: document.querySelectorAll('.reveal-waiting').length,
    stopsShown: document.querySelectorAll('#island .trail-stop-on').length,
    stops: document.querySelectorAll('#island .trail-stop').length,
    trail: getComputedStyle(document.querySelector('#island .trail-reveal') as Element).strokeDashoffset,
    breathing: getComputedStyle(document.querySelector('#hero .animate-float') as Element).animationName,
  }));

  expect(state.hidden).toBe(0);
  expect(state.stops).toBe(7);
  expect(state.stopsShown).toBe(7);
  expect(parseFloat(state.trail)).toBe(0);
  expect(state.breathing).toBe('none');
});

test('the island trail is drawn as the painting is scrolled past', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');

  const drawnSoFar = () =>
    page.evaluate(() => {
      const painting = document.querySelector('#island [data-trail]') as HTMLElement;
      return Number(painting.style.getPropertyValue('--trail'));
    });
  const bringPaintingTo = (fromTop: number) =>
    page.evaluate((offset) => {
      const island = document.querySelector('#island [data-trail]') as Element;
      window.scrollTo({
        top: window.scrollY + island.getBoundingClientRect().top - window.innerHeight * offset,
        behavior: 'instant',
      });
    }, fromTop);

  await bringPaintingTo(1.05);
  await page.waitForTimeout(400);
  const early = await drawnSoFar();
  const earlyStops = await page.locator('#island .trail-stop-on').count();

  await bringPaintingTo(0.2);
  await page.waitForTimeout(400);
  const late = await drawnSoFar();

  expect(early).toBeLessThan(0.1);
  expect(earlyStops).toBeLessThan(2);
  expect(late).toBe(1);
  await expect(page.locator('#island .trail-stop-on')).toHaveCount(7);
});

const countVoices = () => {
  const counter = window as unknown as { voices: number };
  const original = AudioContext.prototype.createOscillator;
  counter.voices = 0;
  AudioContext.prototype.createOscillator = function createOscillator(this: AudioContext) {
    counter.voices += 1;
    return original.call(this);
  };
};
const voicesHeard = () => (window as unknown as { voices: number }).voices;

test('tapping the night sky still plays a note', async ({ page }) => {
  await page.addInitScript(countVoices);
  await page.goto('/');
  await page.waitForFunction(() => ((document.querySelector("#hero canvas") as HTMLCanvasElement | null)?.width ?? 0) > 0);

  const sky = await page.locator('#hero').boundingBox();
  await page.mouse.click((sky?.x ?? 0) + (sky?.width ?? 0) / 2, (sky?.y ?? 0) + 96);

  await expect.poll(() => page.evaluate(voicesHeard)).toBeGreaterThan(0);
});

test('tapping an instrument plays it and makes it wiggle', async ({ page }) => {
  await page.addInitScript(countVoices);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');

  const flute = page.locator('#music button').first();
  await flute.scrollIntoViewIfNeeded();
  await flute.click();

  await expect.poll(() => page.evaluate(voicesHeard)).toBeGreaterThan(0);
  await expect(page.locator('#music button.animate-wiggle')).toHaveCount(1);
  await expect(page.locator('#music button.animate-wiggle')).toHaveCount(0);
});

test('turning the sound off quietens the instruments too', async ({ page }) => {
  await page.addInitScript(countVoices);
  await page.goto('/');

  await page.locator('#hero button[aria-pressed]').click();
  const flute = page.locator('#music button').first();
  await flute.scrollIntoViewIfNeeded();
  await flute.click();
  await page.waitForTimeout(300);

  expect(await page.evaluate(voicesHeard)).toBe(0);
});

test('five promises sit under the hero', async ({ page }) => {
  await page.goto('/');

  const promises = page.locator('#hero + div li');

  await expect(promises).toHaveCount(5);
  for (const promise of await promises.all()) await expect(promise).toBeVisible();
});

test('each painted scene from the design is on the page on a wide screen', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the full scenes are for wide screens');
  await page.goto('/');

  for (const scene of ['hero', 'music', 'questions', 'footer']) {
    const painting = page.locator(`img[src*="mock%2F${scene}.webp"]`);
    await painting.scrollIntoViewIfNeeded();
    await expect(painting).toBeVisible();
    await expect
      .poll(() => painting.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0))
      .toBe(true);
  }
});

test('the wide page keeps the proportions of the design at any width', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the design proportions are for wide screens');

  const shape = async (width: number) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    return page.evaluate(() => {
      const box = (selector: string) => (document.querySelector(selector) as Element).getBoundingClientRect();
      const wide = window.innerWidth;
      return {
        hero: box('#hero').height / wide,
        headline: box('#hero h1').left / wide,
        stories: box('#stories').height / wide,
      };
    });
  };
  const narrow = await shape(1122);
  const broad = await shape(1680);

  expect(narrow.hero).toBeCloseTo(310 / 1122, 2);
  expect(narrow.headline).toBeCloseTo(220 / 1122, 2);
  expect(narrow.stories).toBeCloseTo(232 / 1122, 2);
  for (const part of ['hero', 'headline', 'stories'] as const) {
    expect(broad[part]).toBeCloseTo(narrow[part], 2);
  }
});

test('the hero shows the app itself: two real books on a tablet beside a phone', async ({ page }) => {
  await page.goto('/');

  const story = page.locator('#hero [data-page]');
  await expect(story).toBeVisible();
  await expect(story).toHaveAttribute('aria-label', /lantern bridge/i);
  await expect(story).toHaveAttribute('aria-label', /little fox/i);
  for (const name of ['lantern-9', 'lantern-10', 'lantern-11', 'fox-1', 'fox-2', 'fox-3']) {
    await expect(page.locator(`#hero img[src*="book-${name}.webp"]`)).toHaveCount(1);
  }
  await expect(page.locator('#hero img[src*="screens%2Fhome.webp"]')).toBeVisible();
});

const watchStory = (page: Page) =>
  page.addInitScript(() => {
    const seen: { page: string; at: number; moving: string }[] = [];
    (window as unknown as { __story: typeof seen }).__story = seen;
    new MutationObserver(() => {
      const story = document.querySelector('#hero [data-page]') as HTMLElement | null;
      if (!story) return;
      const state = { page: story.dataset.page as string, at: performance.now(), moving: story.dataset.moving as string };
      const last = seen.at(-1);
      if (!last || last.page !== state.page || last.moving !== state.moving) seen.push(state);
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-page', 'data-moving'] });
  });

test('the story tablet shows no page number, at rest or while a page turns', async ({ page }) => {
  await page.goto('/');
  const story = page.locator('#hero [data-page]');
  await expect(story).toBeVisible();
  expect(await story.getAttribute('data-counter')).toBeNull();

  const gaps = await page.evaluate(async (ids) => {
    const load = async (source: string) => {
      const picture = new Image();
      picture.src = source;
      await picture.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 1103;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(picture, 0, 0, 1600, 1103);
      return ctx.getImageData(108, 74, 180, 66).data;
    };
    const result: Record<string, number> = {};
    for (const id of ids) {
      const [shown, turning] = await Promise.all([load(`/screens/book-${id}.webp`), load(`/screens/book-${id}-page.webp`)]);
      let total = 0;
      for (let index = 0; index < shown.length; index += 4) {
        total += Math.abs(shown[index] - turning[index]) + Math.abs(shown[index + 1] - turning[index + 1]) + Math.abs(shown[index + 2] - turning[index + 2]);
      }
      result[id] = Math.round(total / (shown.length / 4) / 3);
    }
    return result;
  }, ['lantern-9', 'lantern-10', 'lantern-11', 'fox-1', 'fox-2', 'fox-3']);
  for (const gap of Object.values(gaps)) expect(gap).toBeLessThan(4);
});

test('the story starts on the page before the choice, turns to the choice, then to the next page, two seconds on each', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await watchStory(page);
  await page.goto('/');
  const story = page.locator('#hero [data-page]');

  await expect(story).toHaveAttribute('data-page', 'lantern-9');
  await expect(story).toHaveAttribute('data-page', 'lantern-10', { timeout: 9_000 });
  await expect(story).toHaveAttribute('data-page', 'lantern-11', { timeout: 9_000 });

  const seen = await page.evaluate(() => (window as unknown as { __story: { page: string; at: number; moving: string }[] }).__story);
  const landed = seen.find((state) => state.page === 'lantern-10' && state.moving === 'none')!;
  const lifted = seen.find((state) => state.page === 'lantern-10' && state.moving === 'turn')!;
  expect(lifted.at - landed.at).toBeGreaterThan(1_700);
  expect(lifted.at - landed.at).toBeLessThan(2_600);
});

test('after the first book the tablet slides to a page about growing together, then into a second book, and loops back', async ({
  page,
}) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await watchStory(page);
  await page.goto('/');
  const story = page.locator('#hero [data-page]');

  await expect(story).toHaveAttribute('data-moving', 'slide', { timeout: 20_000 });
  const sliding = await story.evaluate((node) => {
    const read = (selector: string) => {
      const layer = node.querySelector(selector) as HTMLElement | null;
      const motion = layer?.getAnimations().find((animation) => (animation as CSSAnimation).animationName.startsWith('showcase-'));
      return motion ? { name: (motion as CSSAnimation).animationName, ms: Number(motion.effect?.getTiming().duration) } : null;
    };
    return { coming: read('.showcase-slide-in'), going: read('.showcase-slide-out') };
  });
  expect(sliding).toEqual({ coming: { name: 'showcase-in', ms: 950 }, going: { name: 'showcase-out', ms: 950 } });

  await expect(story).toHaveAttribute('data-page', 'break-a', { timeout: 20_000 });
  const message = story.locator('[data-break]');
  await expect(message).toBeVisible();
  await expect(message).toContainText('Growing together');
  await expect
    .poll(() => message.locator('[data-break-title]').evaluate((node) => Number(getComputedStyle(node).opacity)), { timeout: 3_000 })
    .toBe(1);
  expect(await message.locator('[data-break-point]').first().evaluate((node) => Number(getComputedStyle(node.parentElement as Element).opacity))).toBeGreaterThan(0.5);
  await expect(message.locator('[data-break-point]')).toHaveCount(3);
  await expect(story).toHaveAttribute('data-page', 'fox-1', { timeout: 10_000 });
  await expect(story).toHaveAttribute('data-page', 'fox-3', { timeout: 15_000 });
  await expect(story).toHaveAttribute('data-page', 'break-b', { timeout: 10_000 });
  await expect(story).toHaveAttribute('data-page', 'lantern-9', { timeout: 10_000 });

  const seen = await page.evaluate(() => (window as unknown as { __story: { page: string; moving: string }[] }).__story);
  const pages = seen.filter((state) => state.moving === 'none').map((state) => state.page);
  expect(pages).toEqual(['lantern-9', 'lantern-10', 'lantern-11', 'break-a', 'fox-1', 'fox-2', 'fox-3', 'break-b', 'lantern-9']);
  const ways = seen.filter((state) => state.moving !== 'none').map((state) => `${state.page}:${state.moving}`);
  expect(ways).toEqual([
    'lantern-9:turn',
    'lantern-10:turn',
    'lantern-11:slide',
    'break-a:slide',
    'fox-1:turn',
    'fox-2:turn',
    'fox-3:slide',
    'break-b:slide',
  ]);
});

test('the page about growing together fits its words inside the tablet in every language', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const language of ['en', 'de', 'fr', 'pl']) {
    await page.goto('/');
    if (language !== 'en') {
      await page.locator('[data-language-toggle]').click();
      await page.locator(`[data-locale-option][lang="${language}"]`).click();
    }
    const spill = await page.locator('#hero [data-break]').evaluate((node) => {
      const frame = node.getBoundingClientRect();
      return Array.from(node.querySelectorAll('p, li')).map((part) => {
        const box = part.getBoundingClientRect();
        return Math.max(frame.left - box.left, box.right - frame.right, frame.top - box.top, box.bottom - frame.bottom);
      });
    });
    for (const over of spill) expect(over, language).toBeLessThanOrEqual(0);
  }
});

test('the page turns the way it does in the app: a leaf of thirty-two strips curling over in 2.1 seconds', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const seen = window as unknown as { turn: { at: number; progress: number; strips: string }[] };
    seen.turn = [];
    let landed = false;
    const look = (now: number) => {
      const leaf = document.querySelector<HTMLElement>('#hero [data-turning]');
      if (leaf?.dataset.progress && !landed) {
        seen.turn.push({ at: now, progress: Number(leaf.dataset.progress), strips: leaf.dataset.strips ?? '' });
      }
      if (!leaf && seen.turn.length > 0) landed = true;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto('/');

  const story = page.locator('#hero [data-page]');
  await expect(page.locator('#hero [data-turning]')).toHaveCount(1, { timeout: 6_000 });
  await expect(story).toHaveAttribute('data-page', 'lantern-10', { timeout: 8_000 });

  const turn = await page.evaluate(
    () => (window as unknown as { turn: { at: number; progress: number; strips: string }[] }).turn
  );
  const [first, last] = [turn[0], turn.at(-1)!];
  const wholeTurnMs = (last.at - first.at) / (last.progress - first.progress);
  const steps = turn.slice(1).map((moment, index) => moment.progress - turn[index].progress);

  expect(new Set(turn.map((moment) => moment.strips))).toEqual(new Set(['32']));
  expect(last.progress - first.progress).toBeGreaterThan(0.5);
  expect(wholeTurnMs).toBeGreaterThan(1_900);
  expect(wholeTurnMs).toBeLessThan(2_300);
  expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
});

test('the turning page is painted on one surface, whole from edge to edge, so it cannot tear', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');

  const leaf = page.locator('#hero canvas[data-turning]');
  await expect(leaf).toHaveCount(1, { timeout: 6_000 });
  await expect(page.locator('#hero [data-turning] *')).toHaveCount(0);
  await page.waitForTimeout(1_000);

  const holes = await leaf.evaluate((node) => {
    const canvas = node as HTMLCanvasElement;
    const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    let clear = 0;
    for (let index = 3; index < pixels.length; index += 4) if (pixels[index] < 255) clear += 1;
    return clear;
  });

  expect(holes).toBe(0);
});

test('with motion turned down the pages cross-fade instead, as they do in the app, and nothing slides', async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await watchStory(page);
  await page.goto('/');

  const story = page.locator('#hero [data-page]');
  await expect(story).toHaveAttribute('data-motion', 'fade');
  await expect(story).toHaveAttribute('data-page', 'lantern-10', { timeout: 9_000 });
  await expect(story).toHaveAttribute('data-page', 'break-a', { timeout: 20_000 });
  await expect(page.locator('#hero [data-turning]')).toHaveCount(0);
  const ways = await page.evaluate(() =>
    (window as unknown as { __story: { moving: string }[] }).__story.map((state) => state.moving).filter((way) => way !== 'none')
  );
  expect(new Set(ways)).toEqual(new Set(['fade']));
});

test('the tour shows six real screens and follows the feature you pick', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const tour = page.locator('#inside');
  await tour.scrollIntoViewIfNeeded();
  const features = tour.locator('button[aria-pressed]');
  await expect(features).toHaveCount(6);
  await expect(tour.locator('[data-screen] img')).toHaveCount(6);
  await expect(tour.locator('[data-screen]')).toHaveAttribute('data-screen', 'home');

  await features.nth(3).click();
  await expect(tour.locator('[data-screen]')).toHaveAttribute('data-screen', 'badges');
  await expect(features.nth(3)).toHaveAttribute('aria-pressed', 'true');
  await expect(features.nth(0)).toHaveAttribute('aria-pressed', 'false');
});

test('the sixth stop on the tour is screen time, shown as a real recording from the app', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const tour = page.locator('#inside');
  await tour.scrollIntoViewIfNeeded();
  const sixth = tour.locator('button[aria-pressed]').nth(5);
  const clip = tour.locator('video[data-clip="screen-time-alert"]');

  await expect(sixth).toContainText('6');
  await expect(sixth).toContainText('Screen time');
  await expect(sixth).toContainText('7, 14 or 30 days');
  expect(await clip.evaluate((video: HTMLVideoElement) => video.paused)).toBe(true);
  expect(await clip.evaluate((video) => getComputedStyle(video).opacity)).toBe('0');

  await sixth.hover();
  await sixth.click();
  await expect(tour.locator('[data-screen]')).toHaveAttribute('data-screen', 'screen-time');
  await expect(clip).toHaveAttribute('poster', /screen-time-alert-poster/);
  await expect(clip).toHaveAttribute('aria-label', /ring/i);
  expect(await clip.evaluate((video: HTMLVideoElement) => video.muted && !video.loop && video.playsInline)).toBe(true);
  expect(
    await clip.locator('source').evaluateAll((sources) => sources.map((source) => source.getAttribute('type')))
  ).toEqual(['video/webm', 'video/mp4']);
  await expect.poll(() => clip.evaluate((video) => getComputedStyle(video).opacity), { timeout: 3_000 }).toBe('1');
  await clip.evaluate((video) => video.scrollIntoView({ block: 'center' }));
  await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => video.currentTime), { timeout: 8_000 }).toBeGreaterThan(0.3);

  await tour.locator('button[aria-pressed]').nth(0).evaluate((button: HTMLButtonElement) => button.click());
  await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => video.paused)).toBe(true);
});

test('the screen-time recording plays once to the end, rests there on the home screen, and plays again only when you come back to it', async ({
  page,
}) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const tour = page.locator('#inside');
  await tour.scrollIntoViewIfNeeded();
  const steps = tour.locator('button[aria-pressed]');
  const clip = tour.locator('video[data-clip="screen-time-alert"]');
  await steps.nth(5).evaluate((button: HTMLButtonElement) => button.click());
  await clip.evaluate((video) => video.scrollIntoView({ block: 'center' }));
  await page.mouse.move(2, 2);

  await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => video.ended), { timeout: 20_000 }).toBe(true);
  const rested = await clip.evaluate((video: HTMLVideoElement) => ({ at: video.currentTime, long: video.duration, paused: video.paused }));
  expect(rested.long - rested.at).toBeLessThan(0.3);
  expect(rested.paused).toBe(true);
  await page.waitForTimeout(6_000);
  await expect(tour.locator('[data-screen]')).toHaveAttribute('data-screen', 'screen-time');
  expect(await clip.evaluate((video: HTMLVideoElement) => video.ended)).toBe(true);

  await steps.nth(1).evaluate((button: HTMLButtonElement) => button.click());
  await expect(tour.locator('[data-screen]')).toHaveAttribute('data-screen', 'library');
  await steps.nth(5).evaluate((button: HTMLButtonElement) => button.click());
  await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => !video.paused && !video.ended && video.currentTime < 4), { timeout: 5_000 }).toBe(true);
});

test('the screen-time recording is quick: under nine seconds from the red ring to the menu bar coming back', async ({ page }) => {
  await page.goto('/');
  const tour = page.locator('#inside');
  await tour.scrollIntoViewIfNeeded();
  const clip = tour.locator('video[data-clip="screen-time-alert"]');
  await tour.locator('button[aria-pressed]').nth(5).click();
  await expect(tour.locator('[data-screen]')).toHaveAttribute('data-screen', 'screen-time');

  await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => video.duration), { timeout: 8_000 }).toBeGreaterThan(3);
  expect(await clip.evaluate((video: HTMLVideoElement) => video.duration)).toBeLessThan(9);
});

test('screen time lives in the tour now, so the screen-time band keeps to guidance, the owl and the parent\'s view', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page.locator('#screen-time video')).toHaveCount(0);
  await expect(page.locator('#screen-time [data-age]')).toHaveCount(3);
  await expect(page.locator('#screen-time [data-usage]')).toBeVisible();
});

test('on a wide screen the three ages sit side by side', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the ages stack on a phone');
  await page.goto('/');
  await page.locator('#screen-time [data-ages]').scrollIntoViewIfNeeded();

  const boxes = await page.locator('#screen-time [data-age]').evaluateAll((cards) =>
    cards.map((card) => {
      const box = card.getBoundingClientRect();
      return { top: Math.round(box.top), left: box.left, right: box.right, bottom: Math.round(box.bottom) };
    })
  );
  expect(boxes[1].top).toBe(boxes[0].top);
  expect(boxes[2].top).toBe(boxes[0].top);
  expect(boxes[1].bottom).toBe(boxes[0].bottom);
  expect(boxes[1].left).toBeGreaterThan(boxes[0].right);
  expect(boxes[2].left).toBeGreaterThan(boxes[1].right);
});

test('left alone, the tour moves on to the next screen by itself', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');

  const tour = page.locator('#inside');
  await tour.scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2);
  await expect(tour.locator('[data-screen]')).toHaveAttribute('data-screen', 'library', { timeout: 9_000 });
});

const running = (page: Page, selector: string) =>
  page.evaluate(
    (query) =>
      Array.from(document.querySelectorAll(query)).filter((node) =>
        node.getAnimations().some((animation) => animation.playState === 'running')
      ).length,
    selector
  );

test('the hero painting is alive: the lantern sways and glows while fireflies drift', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the painted hero is for wide screens');
  await page.goto('/');

  await expect(page.locator('#hero [data-lantern]')).toBeVisible();
  const fireflies = await page.locator('#hero [data-firefly]').count();

  expect(fireflies).toBeGreaterThanOrEqual(8);
  expect(await running(page, '#hero [data-lantern]')).toBe(1);
  expect(await running(page, '#hero [data-lantern-glow]')).toBe(1);
  expect(await running(page, '#hero [data-firefly]')).toBe(fireflies);
});

test('the lantern hangs from the branch it is painted on, at any width', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the painted hero is for wide screens');

  for (const width of [1122, 1680]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const hero = await page.locator('#hero').boundingBox();
    const lantern = await page.locator('#hero [data-lantern]').boundingBox();

    expect((lantern!.x + lantern!.width / 2) / hero!.width).toBeCloseTo(117.5 / 1122, 2);
    expect(lantern!.y / hero!.width).toBeCloseTo(60 / 1122, 2);
  }
});

test('the hero leans a little towards the pointer', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'there is no pointer to follow on a phone');
  await page.goto('/');
  const lean = () => page.locator('#hero [data-lean]').first().evaluate((node) => node.getBoundingClientRect().x);

  await page.mouse.move(80, 300);
  await page.waitForTimeout(900);
  const left = await lean();
  await page.mouse.move(1200, 300);
  await page.waitForTimeout(900);
  const right = await lean();

  expect(Math.abs(right - left)).toBeGreaterThan(3);
});

test('with motion turned down the hero painting holds still', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the painted hero is for wide screens');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const lean = () => page.locator('#hero [data-lean]').first().evaluate((node) => node.getBoundingClientRect().x);

  await expect(page.locator('#hero [data-lantern]')).toBeVisible();
  expect(await running(page, '#hero [data-lantern], #hero [data-lantern-glow], #hero [data-firefly]')).toBe(0);

  await page.mouse.move(80, 300);
  await page.waitForTimeout(500);
  const left = await lean();
  await page.mouse.move(1200, 300);
  await page.waitForTimeout(500);

  expect(await lean()).toBe(left);
});

test('the star haze stays under the cream wave, so the cream beneath the hero is one colour', async ({ page }) => {
  await page.goto('/');

  const layers = await page.evaluate(() => {
    const sky = document.querySelector('#hero [data-sky]') as HTMLElement;
    const wave = document.querySelector('#hero > [data-divider="bottom"]') as HTMLElement;
    return {
      sky: Number(getComputedStyle(sky).zIndex) || 0,
      wave: Number(getComputedStyle(wave).zIndex) || 0,
      colour: getComputedStyle(wave).color,
      below: getComputedStyle(document.querySelector('#stories') as Element).backgroundColor,
    };
  });

  expect(layers.wave).toBeGreaterThan(layers.sky);
  expect(layers.colour).toBe(layers.below);
});

test('a story can teach five things, each shown on a real page from the app', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const lessons = page.locator('#learn [data-lesson-pick]');
  const shown = page.locator('#learn [data-lesson]');

  await expect(lessons).toHaveCount(5);
  for (const lesson of ['numbers', 'feelings', 'solving', 'languages', 'music']) {
    await page.locator(`#learn [data-lesson-pick="${lesson}"]`).click();
    await expect(shown).toHaveAttribute('data-lesson', lesson);
    await expect(page.locator(`#learn [data-lesson-pick="${lesson}"]`)).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(page.locator('#learn img[src*="learn-numbers"], #learn img[srcset*="learn-numbers"]')).toHaveCount(1);
  await expect(page.locator('#learn')).toContainText(/no scores/i);
});

test('left alone, the lessons move on by themselves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.locator('#learn').scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2);

  await expect(page.locator('#learn [data-lesson]')).toHaveAttribute('data-lesson', 'feelings', { timeout: 9_000 });
});

test('screen time is told the way the app keeps it: guidance by age, the owl, and the parent\'s view', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('#screen-time');

  await expect(section).toContainText('1 hour');
  await expect(section).toContainText('2 hours');
  await expect(section).toContainText(/WHO/);
  await expect(section).toContainText(/AAP/);
  await expect(section).not.toContainText(/lock/i);
});

test('for under-twos the page suggests shared moments only, not a screen allowance', async ({ page }) => {
  await page.goto('/');
  const youngest = page.locator('#screen-time [data-age="under-2"]');

  await expect(youngest).toContainText(/together/i);
  await expect(youngest).toContainText(/bond/i);
  await expect(youngest).not.toContainText(/^\s*15 minutes\s*$/);
});

test('the parent\'s view shows today against the limit and a trend that changes with the range', async ({ page }) => {
  await page.goto('/');
  const usage = page.locator('#screen-time [data-usage]');
  await usage.scrollIntoViewIfNeeded();

  await expect(usage).toContainText("Today's Screen Time");
  await expect(usage).toContainText('Used');
  await expect(usage).toContainText('Remaining');
  await expect(usage).toContainText('Daily Limit');
  await expect(usage.locator('[data-ring]')).toBeVisible();
  await expect(usage.locator('[data-bar]')).toHaveCount(7);
  expect(await usage.locator('[data-bar][data-over="true"]').count()).toBeGreaterThan(0);

  await usage.getByRole('button', { name: '14-day' }).click();
  await expect(usage.locator('[data-bar]')).toHaveCount(14);
  await usage.getByRole('button', { name: '30-day' }).click();
  await expect(usage.locator('[data-bar]')).toHaveCount(30);
  await expect(usage.getByRole('button', { name: '30-day' })).toHaveAttribute('aria-pressed', 'true');
});

test('the owl from the app lands, speaks the app\'s own alert, then offers ideas away from the screen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const owl = page.locator('#screen-time [data-owl]');
  await owl.scrollIntoViewIfNeeded();

  for (const layer of ['wing', 'body', 'head', 'eyes', 'beak']) {
    await expect(owl.locator(`img[src*="owl-${layer}"]`)).toHaveCount(1);
  }
  await expect(owl).toHaveAttribute('data-phase', 'arrive', { timeout: 9_000 });
  await expect(owl).toHaveAttribute('data-phase', 'idle', { timeout: 4_000 });

  const bubble = page.locator('#screen-time [data-owl-bubble]');
  await expect(bubble).toContainText('Daily Limit Reached');
  await expect(bubble).toContainText("It's time to close the app and try other activities!", { timeout: 3_000 });
  await expect(bubble).toContainText('Following WHO & AAP recommendations');
  await expect(bubble.locator('[data-dot]')).toHaveCount(3);

  await bubble.getByRole('button', { name: 'Show me ideas' }).click();
  await expect(bubble).toContainText('Bring the story to life');
  await bubble.getByRole('button', { name: 'Next' }).click();
  await expect(bubble).toContainText('A story your child retells is a story they keep.');
  await expect(bubble.getByRole('button', { name: 'Okay' })).toBeVisible();
  await bubble.getByRole('button', { name: 'Back' }).click();
  await expect(bubble).toContainText('Bring the story to life');
});

test('with motion turned down the owl is simply there, words and all', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const owl = page.locator('#screen-time [data-owl]');
  await owl.scrollIntoViewIfNeeded();

  await expect(owl).toHaveAttribute('data-phase', 'idle');
  await expect
    .poll(
      () =>
        owl.locator('img[src*="owl-body"]').evaluate((node) => {
          let opacity = 1;
          let transform = '';
          for (let at: Element | null = node; at; at = at.parentElement) {
            const style = getComputedStyle(at);
            opacity *= Number(style.opacity);
            if (at.matches('[data-owl] > div') && style.transform !== 'none') transform = style.transform;
          }
          return { opacity, transform };
        }),
      { timeout: 10_000 }
    )
    .toEqual({ opacity: 1, transform: '' });
  await expect(page.locator('#screen-time [data-owl-bubble]')).toContainText(
    "Daily screen time limit reached. It's time to close the app and try other activities!"
  );
});

test('every divider on the home page separates two different colours', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the painted dividers are for wide screens');
  await page.goto('/');

  const colours = await page.evaluate(() => {
    const background = (selector: string) => getComputedStyle(document.querySelector(selector) as Element).backgroundColor;
    const wave = (selector: string) => getComputedStyle(document.querySelector(selector) as Element).color;
    return {
      stories: background('#stories'),
      learn: background('#learn'),
      island: background('#island'),
      inside: background('#inside'),
      learnWave: wave('#learn [data-divider="top"]'),
      insideWave: wave('#inside [data-divider="top"]'),
      screenTimeWave: wave('#screen-time [data-divider="top"]'),
      musicTop: getComputedStyle(document.querySelector('#music') as Element).getPropertyValue('--above').trim(),
    };
  });

  expect(colours.learn).not.toBe(colours.stories);
  expect(colours.inside).not.toBe(colours.island);
  expect(colours.learnWave).toBe(colours.stories);
  expect(colours.insideWave).toBe(colours.island);
  expect(colours.screenTimeWave).toBe(colours.inside);
  expect(colours.musicTop).not.toBe('');
});

const settled = (node: Element) => {
  for (let at: Element | null = node; at; at = at.parentElement) {
    if (Number(getComputedStyle(at).opacity) !== 1) return false;
    if (at.getAnimations().some((animation) => animation.playState === 'running')) return false;
  }
  return true;
};

const watchJourney = (page: Page) =>
  page.addInitScript(() => {
    const beats: string[] = [];
    const record = { beats, owlBefore: [] as string[], zoomAtRed: 0, redShown: '' };
    (window as unknown as { __journey: typeof record }).__journey = record;
    new MutationObserver(() => {
      const scene = document.querySelector('#screen-time [data-journey]') as HTMLElement | null;
      const beat = scene?.dataset.beat;
      if (!scene || !beat || beats.at(-1) === beat) return;
      beats.push(beat);
      const owl = (scene.querySelector('[data-owl]') as HTMLElement).dataset.phase as string;
      if (beat !== 'owl') record.owlBefore.push(owl);
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-beat'] });
  });

test('the app\'s own moment plays in order: the menu bar, a close look as the ring turns red, then the owl inside the phone', async ({
  page,
}) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await watchJourney(page);
  await page.goto('/');
  const scene = page.locator('#screen-time [data-journey]');
  await scene.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(scene).toBeInViewport({ ratio: 0.9, timeout: 10_000 });

  const close = await scene.evaluate((node) => {
    const measure = () => {
      const camera = node.querySelector('[data-camera]') as HTMLElement;
      const red = node.querySelector('[data-ring="red"]') as HTMLElement;
      const screen = (node.querySelector('[data-screen]') as HTMLElement).getBoundingClientRect();
      const spot = (node.querySelector('[data-ring-spot]') as HTMLElement).getBoundingClientRect();
      return {
        zoom: new DOMMatrix(getComputedStyle(camera).transform).a,
        red: Number(getComputedStyle(red).opacity),
        inside:
          spot.left > screen.left && spot.right < screen.right && spot.top > screen.top && spot.bottom < screen.bottom,
        share: spot.width / screen.width,
        perch: getComputedStyle(node.querySelector('[data-owl]') as HTMLElement).opacity,
      };
    };
    return new Promise<ReturnType<typeof measure>>((resolve, reject) => {
      const giveUp = setTimeout(() => reject(new Error('the ring never turned red')), 20_000);
      let atTheEndOfRed: ReturnType<typeof measure> | null = null;
      const look = () => {
        if ((node as HTMLElement).dataset.beat === 'red') atTheEndOfRed = measure();
        else if (atTheEndOfRed) {
          clearTimeout(giveUp);
          resolve(atTheEndOfRed);
          return;
        }
        requestAnimationFrame(look);
      };
      look();
    });
  });
  expect(close.perch).toBe('0');
  expect(close.zoom).toBeGreaterThan(1.8);
  expect(close.red).toBeGreaterThan(0.9);
  expect(close.inside).toBe(true);
  expect(close.share).toBeGreaterThan(0.2);

  await expect(scene).toHaveAttribute('data-beat', 'owl', { timeout: 20_000 });
  const owl = scene.locator('[data-owl]');
  await expect(owl).toHaveAttribute('data-phase', 'idle', { timeout: 20_000 });
  const record = await page.evaluate(
    () => (window as unknown as { __journey: { beats: string[]; owlBefore: string[] } }).__journey
  );
  expect(record.beats.slice(0, 5)).toEqual(['calm', 'zoom', 'red', 'back', 'owl']);
  expect(new Set(record.owlBefore)).toEqual(new Set(['away']));
  expect(await scene.locator('[data-camera]').evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a)).toBeCloseTo(1, 1);
  await expect(scene.locator('[data-owl-bubble]')).toContainText('Daily Limit Reached');
});

test('when the owl is sent away the moment plays again from the calm menu bar', async ({ page }) => {
  test.setTimeout(150_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await watchJourney(page);
  await page.goto('/');
  const scene = page.locator('#screen-time [data-journey]');
  await scene.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(scene).toBeInViewport({ ratio: 0.9, timeout: 10_000 });
  await expect(scene.locator('[data-owl]')).toHaveAttribute('data-phase', 'idle', { timeout: 45_000 });

  await scene.evaluate((node) => {
    const seen = window as unknown as { ringWhileCalm: number[] };
    seen.ringWhileCalm = [];
    const ring = node.querySelector('[data-ring="red"]') as HTMLElement;
    const look = () => {
      const beat = (node as HTMLElement).dataset.beat;
      if (beat === 'calm') seen.ringWhileCalm.push(Number(getComputedStyle(ring).opacity));
      requestAnimationFrame(look);
    };
    look();
  });
  await scene.getByRole('button', { name: 'Skip' }).click();

  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __journey: { beats: string[] } }).__journey.beats), { timeout: 60_000 })
    .toEqual(['calm', 'zoom', 'red', 'back', 'owl', 'calm', 'zoom', 'red', 'back', 'owl']);
  const faintest = await page.evaluate(() => Math.min(...(window as unknown as { ringWhileCalm: number[] }).ringWhileCalm));
  expect(faintest).toBeLessThan(0.5);
});

test('with motion turned down the moment is one still: ring red, owl and words in place, no zoom', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await watchJourney(page);
  await page.goto('/');
  const scene = page.locator('#screen-time [data-journey]');
  await scene.evaluate((node) => node.scrollIntoView({ block: 'center' }));

  await expect(scene).toHaveAttribute('data-beat', 'owl', { timeout: 1_500 });
  await page.waitForTimeout(2_600);
  const beats = await page.evaluate(() => (window as unknown as { __journey: { beats: string[] } }).__journey.beats);
  expect(beats.filter((beat) => beat !== 'calm')).toEqual(['owl']);
  const still = await scene.evaluate((node) => ({
    zoom: new DOMMatrix(getComputedStyle(node.querySelector('[data-camera]') as Element).transform).a,
    red: getComputedStyle(node.querySelector('[data-ring="red"]') as Element).opacity,
    moving: node.getAnimations({ subtree: true }).filter((animation) => animation.playState === 'running').length,
  }));
  expect(still).toEqual({ zoom: 1, red: '1', moving: 0 });
  await expect(scene.locator('[data-owl-bubble]')).toContainText('Daily Limit Reached');
});

test('the owl, its bubble and the menu bar all sit inside the phone, bubble above the owl, owl above the bar', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const scene = page.locator('#screen-time [data-journey]');
  await scene.evaluate((node) => node.scrollIntoView({ block: 'center' }));

  await expect(scene.locator('[data-owl]')).toHaveAttribute('data-phase', 'idle', { timeout: 10_000 });
  await expect.poll(() => scene.locator('[data-owl-bubble]').evaluate(settled), { timeout: 10_000 }).toBe(true);

  const screen = (await scene.locator('[data-screen]').boundingBox())!;
  const perch = (await scene.locator('[data-owl]').boundingBox())!;
  const owl = (await scene.locator('[data-owl] img[src*="owl-head"]').boundingBox())!;
  const bubble = (await scene.locator('[data-owl-bubble] > div').first().boundingBox())!;
  const ring = (await scene.locator('[data-ring-spot]').boundingBox())!;

  for (const part of [owl, bubble, ring]) {
    expect(part.x).toBeGreaterThanOrEqual(screen.x);
    expect(part.x + part.width).toBeLessThanOrEqual(screen.x + screen.width + 1);
    expect(part.y).toBeGreaterThanOrEqual(screen.y);
    expect(part.y + part.height).toBeLessThanOrEqual(screen.y + screen.height + 1);
  }
  await expect(scene.locator('[data-tail="down"]')).toBeVisible();
  await expect(scene.locator('[data-tail="left"]')).toBeHidden();
  const ledge = (await scene.locator('[data-owl] img[src*="owl-ledge"]').boundingBox())!;
  expect(Math.abs(ledge.x - screen.x)).toBeLessThanOrEqual(1.5);
  expect(Math.abs(bubble.x - screen.x - (screen.x + screen.width - bubble.x - bubble.width))).toBeLessThanOrEqual(2);
  expect(bubble.x - screen.x).toBeGreaterThan(4);
  const tail = (await scene.locator('[data-tail="down"]').boundingBox())!;
  const beak = owl.x + owl.width * 0.52;
  expect(Math.abs(tail.x + tail.width / 2 - beak)).toBeLessThanOrEqual(owl.width * 0.2);
  expect(bubble.y + bubble.height).toBeLessThanOrEqual(perch.y + perch.height * 0.3);
  expect(perch.y + perch.height).toBeLessThanOrEqual(ring.y + 2);
});

test('on a wide screen the phone stands beside the parent\'s view, and the three-year-old\'s example week stays as it was', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'side by side is for wide screens');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#screen-time').scrollIntoViewIfNeeded();

  const card = (await page.locator('#screen-time [data-usage]').boundingBox())!;
  const phone = (await page.locator('#screen-time [data-journey]').boundingBox())!;
  const ages = (await page.locator('#screen-time [data-ages]').boundingBox())!;

  expect(phone.x).toBeGreaterThanOrEqual(card.x + card.width);
  expect(phone.y + phone.height).toBeLessThan(ages.y);
  expect(phone.x + phone.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(page.locator('#screen-time [data-usage]')).toContainText('42m');
  await expect(page.locator('#screen-time')).toContainText('An example week for a three-year-old, with a one-hour limit.');
});

test('a busy device that hears of a scroll late still shows every section, plays the scene and rests the sky', async ({
  page,
}) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const Native = window.IntersectionObserver;
    window.IntersectionObserver = class extends Native {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        const wasSeen = new WeakSet<Element>();
        super((entries, observer) => {
          const late = entries.flatMap((entry) => {
            const changed = entry.isIntersecting || wasSeen.has(entry.target);
            if (entry.isIntersecting) wasSeen.add(entry.target);
            else wasSeen.delete(entry.target);
            if (!changed) return [entry];
            const older = {
              target: entry.target,
              time: entry.time - 16,
              isIntersecting: !entry.isIntersecting,
              intersectionRatio: entry.isIntersecting ? 0 : 1,
              boundingClientRect: entry.boundingClientRect,
              intersectionRect: entry.intersectionRect,
              rootBounds: entry.rootBounds,
            } as IntersectionObserverEntry;
            return [older, entry];
          });
          callback(late, observer);
        }, options);
      }
    };
  });
  await page.goto('/');
  await expect(page.locator('#hero')).toHaveAttribute('data-ready', 'true', { timeout: 10_000 });
  await expect(page.locator('.reveal-waiting').first()).toBeAttached();
  const bands = page.locator('main section');
  for (let index = 0; index < (await bands.count()); index += 1) {
    const band = bands.nth(index);
    const height = await band.evaluate((node) => node.getBoundingClientRect().height);
    for (let down = 0; down < height; down += 400) {
      await band.evaluate((node, y) => window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY + y, behavior: 'instant' }), down);
      await page.waitForTimeout(120);
    }
  }
  await expect(page.locator('.reveal-waiting')).toHaveCount(0);

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  const sky = page.locator('#screen-time canvas').first();
  await expect(sky).toHaveAttribute('data-running', 'false');
  const scene = page.locator('#screen-time [data-journey]');
  await scene.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(scene.locator('[data-owl]')).toHaveAttribute('data-phase', 'idle', { timeout: 20_000 });
  await expect(sky).toHaveAttribute('data-running', 'true');
});

test('the owl keeps its buttons out of reach until it has arrived', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const bubble = page.locator('#screen-time [data-owl-bubble]');

  await expect(bubble).toHaveCSS('visibility', 'hidden');
  await page.locator('#screen-time [data-owl]').evaluate((owl) => owl.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(bubble).toHaveCSS('visibility', 'visible', { timeout: 20_000 });
});

test('the recording never plays by itself with motion turned down, and offers controls instead', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const clip = page.locator('#stories video[data-clip="reader-menu"]');
  await clip.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1_200);

  expect(await clip.evaluate((video: HTMLVideoElement) => ({ paused: video.paused, controls: video.controls }))).toEqual({
    paused: true,
    controls: true,
  });
});

test('the story reader is shown whole, with every button, and its menu opens to show what else it can do', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const clip = page.locator('#stories video[data-clip="reader-menu"]');
  await clip.scrollIntoViewIfNeeded();

  await expect(clip).toHaveAttribute('poster', /reader-menu-poster/);
  await expect(clip).toHaveAttribute('aria-label', /menu/i);
  await expect(clip).toHaveAttribute('aria-label', /Compare Languages/);
  expect(await clip.evaluate((video: HTMLVideoElement) => video.muted && video.loop && video.playsInline)).toBe(true);
  await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => video.currentTime), { timeout: 8_000 }).toBeGreaterThan(0.3);

  const shape = await clip.evaluate((video: HTMLVideoElement) => ({
    shown: video.clientWidth / video.clientHeight,
    filmed: video.videoWidth / video.videoHeight,
  }));
  expect(Math.abs(shape.shown - shape.filmed)).toBeLessThan(0.02);
});

test('the stories band says there are many more ways to encourage learning', async ({ page }) => {
  await page.goto('/');
  const more = page.locator('#stories [data-more-ways]');
  await more.scrollIntoViewIfNeeded();

  await expect(more).toContainText('And many more ways to encourage learning.');
  await expect(more).toContainText('compare languages');
  await expect(more).toContainText('tips for reading together');
});

test('nothing in the stories band spills into the band below', async ({ page }) => {
  await page.goto('/');
  await page.locator('#stories').scrollIntoViewIfNeeded();

  const spill = await page.evaluate(() => {
    const band = (document.querySelector('#stories') as Element).getBoundingClientRect();
    return ['[data-clip]', '[data-more-ways]', 'li'].map((selector) =>
      Math.max(
        ...Array.from(document.querySelectorAll(`#stories ${selector}`)).map(
          (node) => node.getBoundingClientRect().bottom - band.bottom
        )
      )
    );
  });
  for (const over of spill) expect(over).toBeLessThanOrEqual(0);
});

test('the painted scenes stir gently: stars twinkle, the moon and windows glow, fireflies drift', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the painted scenes are for wide screens');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');

  for (const [scene, kinds] of [
    ['#music', ['twinkle']],
    ['#faq', ['twinkle']],
    ['footer', ['flicker', 'twinkle', 'firefly']],
  ] as const) {
    for (const kind of kinds) {
      const items = page.locator(`${scene} [data-life] [data-life-item="${kind}"]`);
      expect(await items.count(), `${scene} ${kind}`).toBeGreaterThan(0);
      expect(await running(page, `${scene} [data-life] [data-life-item="${kind}"]`)).toBe(await items.count());
    }
  }
});

test('with motion turned down the painted scenes hold still', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the painted scenes are for wide screens');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  expect(await running(page, '[data-life] [data-life-item]')).toBe(0);
});

test('each section sits over the one after it, so shadows fall softly onto the next band instead of being cut', async ({
  page,
}) => {
  await page.goto('/');

  const order = await page.evaluate(() =>
    Array.from(document.querySelectorAll('main > *')).map((node) => ({
      id: node.id || node.tagName,
      z: Number(getComputedStyle(node).zIndex) || 0,
    }))
  );
  const sections = order.slice(2);
  for (let index = 1; index < sections.length; index += 1) {
    expect(sections[index - 1].z, `${sections[index - 1].id} over ${sections[index].id}`).toBeGreaterThan(sections[index].z);
  }
  expect(order[1].z).toBeGreaterThan(order[0].z);
  expect(sections.at(-1)!.z).toBeGreaterThan(0);
});

test('the first screen arrives in one go: nothing shows until every picture on it is ready', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/_next\/image.*screens%2Fhome\.webp/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  const hero = page.locator('#hero');
  await expect(hero).toHaveAttribute('data-ready', 'false');
  await page.waitForTimeout(900);

  const waiting = await page.evaluate(() => {
    const hidden = (selector: string) =>
      Array.from(document.querySelectorAll(selector)).every((node) => getComputedStyle(node).opacity === '0');
    return {
      state: (document.querySelector('#hero') as HTMLElement).dataset.ready,
      hero: hidden('#hero > :not([data-divider])'),
      below: hidden('#hero ~ * > :not([data-divider])'),
    };
  });
  expect(waiting).toEqual({ state: 'false', hero: true, below: true });

  release();
  await expect(hero).toHaveAttribute('data-ready', 'true');
  const arrived = await page.evaluate(() => {
    const pictures = Array.from(document.querySelectorAll<HTMLImageElement>('main img')).filter(
      (image) => image.getClientRects().length > 0 && image.getBoundingClientRect().top < window.innerHeight
    );
    return {
      pictures: pictures.length,
      ready: pictures.every((image) => image.complete && image.naturalWidth > 0),
      shown: Array.from(document.querySelectorAll('#hero > *, #hero ~ * > *'))
        .filter((node) => node.getBoundingClientRect().top < window.innerHeight && !node.matches('[class*="reveal-waiting"]'))
        .every((node) => getComputedStyle(node).opacity !== '0'),
    };
  });
  expect(arrived.pictures).toBeGreaterThan(3);
  expect(arrived.ready).toBe(true);
  expect(arrived.shown).toBe(true);
});

test('a picture that never arrives does not hold the first screen back for long', async ({ page }) => {
  await page.route(/_next\/image.*screens%2Fhome\.webp/, () => {});
  await page.goto('/', { waitUntil: 'commit' });

  await expect(page.locator('#hero')).toHaveAttribute('data-ready', 'true', { timeout: 10_000 });
  await expect(page.locator('#hero h1')).toBeVisible();
});

test('without scripts the first screen still shows itself', async ({ browser }, testInfo) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: testInfo.project.use.baseURL });
  const page = await context.newPage();
  await page.goto('/');

  await expect
    .poll(() => page.locator('#hero h1').evaluate((node) => getComputedStyle(node.closest('#hero > *') as Element).opacity), {
      timeout: 8000,
    })
    .toBe('1');
  await context.close();
});

test('with motion turned down the first screen still arrives together, without a fade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __arrival: string[] }).__arrival = seen;
    new MutationObserver(() => {
      const state = (document.querySelector('#hero') as HTMLElement | null)?.dataset.ready;
      if (state && seen.at(-1) !== state) seen.push(state);
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-ready'] });
  });
  await page.goto('/');

  await expect(page.locator('#hero')).toHaveAttribute('data-ready', 'true');
  await page.waitForTimeout(700);
  const states = await page.evaluate(() => (window as unknown as { __arrival: string[] }).__arrival);
  expect(states).toEqual(['false', 'true']);
});

test('with motion allowed the first screen fades in as one', async ({ page }) => {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __arrival: string[] }).__arrival = seen;
    new MutationObserver(() => {
      const state = (document.querySelector('#hero') as HTMLElement | null)?.dataset.ready;
      if (state && seen.at(-1) !== state) seen.push(state);
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-ready'] });
  });
  await page.goto('/');

  await expect(page.locator('#hero')).toHaveAttribute('data-ready', 'true');
  const states = await page.evaluate(() => (window as unknown as { __arrival: string[] }).__arrival);
  expect(states).toEqual(['false', 'arriving', 'true']);
});

const JOINS = [
  { above: '#hero', below: '#stories', owner: '#hero', edge: 'bottom' },
  { above: '#stories', below: '#learn', owner: '#learn', edge: 'top' },
  { above: '#learn', below: '#music', owner: '#music', edge: 'top' },
  { above: '#music', below: '#island', owner: '#music', edge: 'bottom' },
  { above: '#island', below: '#inside', owner: '#inside', edge: 'top' },
  { above: '#inside', below: '#screen-time', owner: '#screen-time', edge: 'top' },
  { above: '#screen-time', below: '#grown-ups', owner: '#screen-time', edge: 'bottom' },
] as const;

for (const join of JOINS) {
  test(`${join.above} meets ${join.below} along one drawn wave, edge to edge`, async ({ page }) => {
    await page.goto('/');
    const wave = page.locator(`${join.owner} > [data-divider="${join.edge}"]`);
    await expect(wave).toBeVisible();

    const drawn = await wave.evaluate((node, edge) => {
      const owner = (node.parentElement as HTMLElement).getBoundingClientRect();
      const box = node.getBoundingClientRect();
      const path = node.querySelector('path') as SVGPathElement;
      const length = path.getTotalLength();
      const heights: number[] = [];
      for (let step = 0; step <= 200; step += 1) heights.push(path.getPointAtLength((length * step) / 200).y);
      const span = (node as SVGSVGElement).viewBox.baseVal;
      const inside = heights.filter((y) => y > 0.5 && y < span.height - 0.5);
      return {
        wide: Math.abs(box.left - owner.left) < 1 && Math.abs(box.right - owner.right) < 1,
        flush: edge === 'top' ? Math.abs(box.top - owner.top) <= 1.5 : Math.abs(box.bottom - owner.bottom) <= 1.5,
        swing: ((Math.max(...inside) - Math.min(...inside)) / span.height) * box.height,
        corners: (path.getAttribute('d') as string).split(/[A-Za-z]/).length,
        curves: ((path.getAttribute('d') as string).match(/C/g) ?? []).length,
        lines: ((path.getAttribute('d') as string).match(/L/g) ?? []).length,
        width: box.width,
      };
    }, join.edge);

    expect(drawn.wide).toBe(true);
    expect(drawn.flush).toBe(true);
    expect(drawn.curves).toBeGreaterThanOrEqual(12);
    expect(drawn.lines).toBe(0);
    expect(drawn.swing).toBeGreaterThan(drawn.width >= 1024 ? drawn.width * 0.008 : 24);
  });
}

test('the painted bands are whole to their borders, so only the drawn wave makes a join', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the painted bands are for wide screens');
  await page.goto('/');
  await page.locator('footer').scrollIntoViewIfNeeded();

  const opaque = await page.evaluate(async () => {
    const result: Record<string, number> = {};
    for (const name of ['hero', 'music', 'footer']) {
      const picture = new Image();
      picture.src = `/art/mock/${name}.webp`;
      await picture.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 384;
      canvas.height = 96;
      const pen = canvas.getContext('2d') as CanvasRenderingContext2D;
      pen.drawImage(picture, 0, 0, 384, 96);
      const pixels = pen.getImageData(0, 0, 384, 96).data;
      let least = 255;
      for (let index = 3; index < pixels.length; index += 4) least = Math.min(least, pixels[index]);
      result[name] = least;
    }
    return result;
  });

  expect(opaque).toEqual({ hero: 255, music: 255, footer: 255 });
});

test('the night at the foot of the page rises in one wave, in front of the fox\'s hill', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the painted footer is for wide screens');
  await page.goto('/');
  const painting = page.locator('[data-footer-painting]');
  await painting.scrollIntoViewIfNeeded();

  const found = await painting.evaluate((node) => {
    const style = getComputedStyle(node);
    const hill = document.querySelector('#faq img[src*="questions"]') as HTMLElement;
    const lift = (element: Element | null): number => {
      for (let at = element; at; at = at.parentElement) {
        const z = Number(getComputedStyle(at).zIndex);
        if (!Number.isNaN(z)) return z;
      }
      return 0;
    };
    return {
      mask: style.maskImage || style.webkitMaskImage,
      wave: node.getAttribute('data-wave'),
      over: lift(node) > lift(hill),
      overlap: hill.getBoundingClientRect().bottom - node.getBoundingClientRect().top,
    };
  });

  expect(found.mask).toContain('data:image/svg+xml');
  expect(found.wave).toMatch(/^M0 /);
  expect(found.over).toBe(true);
  expect(found.overlap).toBeGreaterThan(0);
});

test('the screen-time band wears the regenerated night painting, whole and unscaled, with its painted cream wave trimmed off', async ({
  page,
}) => {
  await page.goto('/');
  const scene = page.locator('#screen-time [data-moonlit]');
  await scene.evaluate((node) => node.scrollIntoView({ block: 'end' }));

  const picture = scene.locator('img[data-layer="painting"]');
  await expect(picture).toHaveCount(1);
  await expect(picture).toHaveAttribute('src', /mock%2Fmoonlit\.webp/);
  await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);

  const painted = await page.evaluate(async () => {
    const whole = new Image();
    whole.src = '/art/mock/moonlit.webp';
    await whole.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 122;
    const pen = canvas.getContext('2d') as CanvasRenderingContext2D;
    pen.drawImage(whole, 0, 0, 400, 122);
    const at = (x: number, y: number) => Array.from(pen.getImageData(x, y, 1, 1).data);
    const moon = at(355, 80);
    const foot = pen.getImageData(0, 119, 400, 2).data;
    let cream = 0;
    for (let index = 0; index < foot.length; index += 4) {
      if (foot[index] > 232 && foot[index + 1] > 222 && foot[index + 2] > 200) cream += 1;
    }
    return {
      wide: whole.naturalWidth,
      shape: whole.naturalWidth / whole.naturalHeight,
      moonIsWarm: moon[0] > 220 && moon[1] > 190 && moon[2] < 225,
      meltsIntoSky: at(100, 0)[3] < 20 && at(100, 12)[3] === 255,
      creamAtFoot: cream / (foot.length / 4),
    };
  });
  expect(painted.wide).toBeGreaterThanOrEqual(2172);
  expect(painted.shape).toBeCloseTo(2172 / 663, 1);
  expect(painted.moonIsWarm).toBe(true);
  expect(painted.meltsIntoSky).toBe(true);
  expect(painted.creamAtFoot).toBeLessThan(0.05);

  const placed = await scene.evaluate((node) => {
    const band = (document.querySelector('#screen-time') as HTMLElement).getBoundingClientRect();
    const strip = node.getBoundingClientRect();
    const moon = (node.querySelector('[data-moon]') as HTMLElement).getBoundingClientRect();
    const picture = (node.querySelector('[data-layer="painting"]') as HTMLElement).getBoundingClientRect();
    return {
      reachesFoot: Math.abs(strip.bottom - band.bottom) <= 2,
      fills: Math.abs(picture.width - strip.width) < 2 && Math.abs(picture.height - strip.height) < 2,
      unstretched: Math.abs(picture.width / picture.height - 2172 / 663) < 0.02,
      moonAcross: (moon.left + moon.width / 2 - strip.left) / strip.width,
      moonSeen: moon.left > 0 && moon.right < window.innerWidth && moon.bottom < band.bottom + 2,
      round: Math.abs(moon.width - moon.height) < 2,
    };
  });
  expect(placed.reachesFoot).toBe(true);
  expect(placed.fills).toBe(true);
  expect(placed.unstretched).toBe(true);
  expect(placed.moonAcross).toBeCloseTo(0.888, 2);
  expect(placed.moonSeen).toBe(true);
  expect(placed.round).toBe(true);
});

test('the moon breathes and shines while the painting itself holds still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const scene = page.locator('#screen-time [data-moonlit]');
  await scene.evaluate((node) => node.scrollIntoView({ block: 'end' }));

  const moving = await scene.evaluate((node) => {
    const busy = (selector: string) =>
      Array.from(node.querySelectorAll(selector)).filter((part) =>
        [part, ...Array.from(part.querySelectorAll('*'))].some((piece) =>
          piece.getAnimations().some((animation) => animation.playState === 'running')
        )
      ).length;
    return {
      glow: busy('[data-moon-glow]'),
      shine: busy('[data-moon]'),
      painting: busy('[data-layer="painting"]'),
    };
  });
  expect(moving).toEqual({ glow: 1, shine: 1, painting: 0 });
});

test('nothing hides or blurs the painting: cards, phone and words keep clear of its moon, its land and the cloud beside them', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const scene = page.locator('#screen-time [data-moonlit]');
  await scene.evaluate((node) => node.scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(400);

  const seen = await page.evaluate(() => {
    const band = (document.querySelector('#screen-time') as HTMLElement).getBoundingClientRect();
    const strip = (document.querySelector('#screen-time [data-moonlit]') as HTMLElement).getBoundingClientRect();
    const moon = (document.querySelector('#screen-time [data-moon]') as HTMLElement).getBoundingClientRect();
    const wave = (document.querySelector('#screen-time > [data-divider="bottom"]') as HTMLElement).getBoundingClientRect();
    const part = (left: number, top: number, right: number, bottom: number) => ({
      left: strip.left + strip.width * left,
      top: strip.top + strip.height * top,
      right: strip.left + strip.width * right,
      bottom: strip.top + strip.height * bottom,
    });
    const painted = { land: part(0, 0.52, 1, 1), cloudLeft: part(0, 0.295, 0.09, 0.45) };
    const content = Array.from(
      document.querySelectorAll('#screen-time [data-age], #screen-time [data-usage], #screen-time [data-journey], #screen-time [data-ages-note], #screen-time h2, #screen-time li')
    )
      .map((node) => node.getBoundingClientRect())
      .filter((box) => box.width > 0);
    const hidden = Object.entries(painted)
      .filter(([, area]) =>
        content.some((box) => box.left < Math.min(area.right, window.innerWidth) && box.right > Math.max(area.left, 0) && box.top < area.bottom && box.bottom > area.top)
      )
      .map(([name]) => name);
    return {
      hidden,
      moonAboveWave: moon.bottom <= wave.top + 1,
      atFoot: Math.abs(strip.bottom - band.bottom) <= 2,
      extras: document.querySelectorAll('#screen-time [data-cloud], #screen-time [data-mist]').length,
      blurred: Array.from(document.querySelectorAll('#screen-time [data-moonlit-strip] *')).filter((node) => {
        const style = getComputedStyle(node);
        return style.filter.includes('blur') || style.backdropFilter.includes('blur');
      }).length,
    };
  });
  expect(seen).toEqual({ hidden: [], moonAboveWave: true, atFoot: true, extras: 0, blurred: 0 });
});

const particles = (page: Page, kind: string) =>
  page.locator(`#screen-time canvas[data-particles="${kind}"]`).evaluate((canvas: HTMLCanvasElement) => {
    const pen = canvas.getContext('2d') as CanvasRenderingContext2D;
    const pixels = pen.getImageData(0, 0, canvas.width, canvas.height).data;
    let lit = 0;
    for (let index = 3; index < pixels.length; index += 4) if (pixels[index] > 24) lit += 1;
    return {
      lit,
      running: canvas.dataset.running,
      count: Number(canvas.dataset.count),
      frames: Number(canvas.dataset.frames),
      sharp: canvas.width >= canvas.clientWidth,
    };
  });

test('stars twinkle in the sky and fireflies wander over the meadow, but only while the band is on screen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.waitForTimeout(600);
  const away = await particles(page, 'sky');
  expect(away.running).toBe('false');

  await page.locator('#screen-time [data-moonlit]').evaluate((node) => node.scrollIntoView({ block: 'end' }));
  await expect(page.locator('#screen-time canvas[data-particles="sky"]')).toHaveAttribute('data-running', 'true');
  await page.waitForTimeout(900);
  const sky = await particles(page, 'sky');
  const meadow = await particles(page, 'meadow');
  expect(sky.count).toBeGreaterThan(40);
  expect(sky.lit).toBeGreaterThan(150);
  expect(sky.sharp).toBe(true);
  expect(meadow.count).toBeGreaterThan(8);
  expect(meadow.lit).toBeGreaterThan(60);
  await page.waitForTimeout(700);
  expect((await particles(page, 'sky')).frames).toBeGreaterThan(sky.frames);
  expect((await particles(page, 'meadow')).frames).toBeGreaterThan(meadow.frames);

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('#screen-time canvas[data-particles="sky"]')).toHaveAttribute('data-running', 'false');
  const rested = (await particles(page, 'sky')).frames;
  await page.waitForTimeout(600);
  expect((await particles(page, 'sky')).frames).toBe(rested);
});

test('with motion turned down the night is a still picture: stars and fireflies drawn once, nothing drifting', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const scene = page.locator('#screen-time [data-moonlit]');
  await scene.evaluate((node) => node.scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(700);

  const sky = await particles(page, 'sky');
  const meadow = await particles(page, 'meadow');
  expect(sky.running).toBe('false');
  expect(sky.lit).toBeGreaterThan(150);
  expect(meadow.lit).toBeGreaterThan(60);
  await page.waitForTimeout(500);
  expect((await particles(page, 'sky')).frames).toBe(sky.frames);
  expect(await scene.evaluate((node) => node.getAnimations({ subtree: true }).filter((animation) => animation.playState === 'running').length)).toBe(0);
});

test('nothing to read sits on the moon', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'on a phone the moon sits below the cards');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const scene = page.locator('#screen-time [data-moonlit]');
  await scene.evaluate((node) => node.scrollIntoView({ block: 'end' }));

  const clear = await page.evaluate(() => {
    const moon = (document.querySelector('#screen-time [data-moon]') as HTMLElement).getBoundingClientRect();
    const overlaps = (box: DOMRect) => box.left < moon.right && box.right > moon.left && box.top < moon.bottom && box.bottom > moon.top;
    return Array.from(document.querySelectorAll('#screen-time [data-age], #screen-time [data-usage], #screen-time [data-journey], #screen-time h2, #screen-time p'))
      .filter((node) => overlaps(node.getBoundingClientRect()))
      .map((node) => node.tagName + ':' + (node.textContent ?? '').slice(0, 30));
  });
  expect(clear).toEqual([]);
});

test('the Numbers lesson wears an abacus, not the digits 1 and 2', async ({ page }) => {
  await page.goto('/');
  const icon = page.locator('#learn [data-lesson-icon="numbers"]');

  await expect(icon).toHaveAttribute('data-icon', 'abacus');
  expect(await icon.locator('circle').count()).toBeGreaterThanOrEqual(5);
  expect(await icon.locator('path').evaluateAll((paths) => paths.map((path) => path.getAttribute('d')))).not.toContain(
    'M8 5v14M5 8l3-3M15 6h3a2 2 0 012 2c0 3-5 4-5 8h5'
  );
});
