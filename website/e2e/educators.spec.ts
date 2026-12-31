import { expect, test } from '@playwright/test';

const UNBACKED_CLAIMS = [
  /500\+/,
  /50K/i,
  /4\.9/,
  /jessica/i,
  /dashboard/i,
  /lesson plans/i,
  /curriculum/i,
  /COPPA/i,
  /school account/i,
  /business days/i,
  /any story in two/i,
  /set a daily screen/i,
];

test('the educators page claims nothing the app cannot do', async ({ page }) => {
  await page.goto('/educators');

  const everything = (await page.locator('main').evaluate((main) => main.textContent)) ?? '';

  for (const claim of UNBACKED_CLAIMS) expect(everything).not.toMatch(claim);
});

test('the three facts under the cards are the app\'s own', async ({ page }) => {
  await page.goto('/educators');

  for (const fact of [/14\s*Languages/i, /6\s*Instruments/i, /0\s*Adverts/i]) {
    await expect(page.locator('main').getByText(fact).first()).toBeVisible();
  }
});

test('the product cards step forward and back', async ({ page }) => {
  await page.goto('/educators');

  const dots = page.locator('#inside button[aria-current]');
  await expect(dots).toHaveCount(4);
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');

  await dots.nth(2).click();
  await expect(dots.nth(2)).toHaveAttribute('aria-current', 'true');
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'false');
});

test('on a tablet every dot brings its own card into view, and swiping to either end lights that end', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/educators');
  const dots = page.locator('#inside button[aria-current]');
  const strip = page.locator('#inside ul');

  for (const index of [1, 2, 3, 0]) {
    await dots.nth(index).click();
    await page.waitForTimeout(300);
    await expect(dots.nth(index)).toHaveAttribute('aria-current', 'true');
    await expect(strip.locator('li').nth(index)).toBeInViewport({ ratio: 0.95 });
  }
  await strip.evaluate((row) => row.scrollTo({ left: row.scrollWidth, behavior: 'instant' }));
  await expect(dots.nth(3)).toHaveAttribute('aria-current', 'true');
  await strip.evaluate((row) => row.scrollTo({ left: 0, behavior: 'instant' }));
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');
});

test('each product card shows a real screen or painting', async ({ page }) => {
  await page.goto('/educators');

  const pictures = page.locator('#inside li img');
  await expect(pictures).toHaveCount(4);
  await expect(page.locator('#inside img[src*="badges.webp"]')).toHaveAttribute('alt', /badges/i);
  for (const picture of await pictures.all()) {
    await expect(picture).toHaveAttribute('alt', /.{12,}/);
  }
});

test('the school form writes an email to Early Roots and sends nothing itself', async ({ page }) => {
  await page.addInitScript(() => {
    const opened = window as unknown as { openedUrl: string };
    opened.openedUrl = '';
    window.open = (url) => {
      opened.openedUrl = String(url);
      return null;
    };
  });
  const posted: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') posted.push(request.url());
  });
  await page.goto('/educators');

  const form = page.locator('#get-started form');
  await form.locator('[name="name"]').fill('Ada Teacher');
  await form.locator('[name="email"]').fill('ada@example.test');
  await form.locator('[name="school"]').fill('Oak Lane Nursery');
  await form.locator('[name="message"]').fill('Could we try it with our reception class?');
  await form.locator('button[type="submit"]').click();

  const url = await page.evaluate(() => (window as unknown as { openedUrl: string }).openedUrl);
  expect(url.startsWith('mailto:contact@earlyroots.co.uk?subject=')).toBe(true);
  expect(decodeURIComponent(url)).toContain('Oak Lane Nursery');
  expect(decodeURIComponent(url)).toContain('Could we try it with our reception class?');
  expect(posted).toEqual([]);
});

test('without scripts the school form still goes to the email app, never into a web address', async ({ browser }, testInfo) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: testInfo.project.use.baseURL });
  const page = await context.newPage();
  await page.goto('/educators', { waitUntil: 'domcontentloaded' });

  const form = page.locator('#get-started form');
  await expect(form).toHaveAttribute('action', 'mailto:contact@earlyroots.co.uk');
  await expect(form).toHaveAttribute('method', 'post');
  await context.close();
});

test('the hero buttons lead to the form and to the cards', async ({ page }) => {
  await page.goto('/educators');

  await expect(page.locator('a[href="#get-started"]').first()).toBeVisible();
  await expect(page.locator('a[href="#inside"]').first()).toBeVisible();
  await expect(page.locator('#get-started')).toHaveCount(1);
  await expect(page.locator('#inside')).toHaveCount(1);
});

test('the header marks Educators as the page you are on', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the full menu is for wide screens');
  await page.goto('/educators');

  await expect(page.locator('header a[href="/educators"]').first()).toHaveAttribute('aria-current', 'page');
});

const watchCrossings = () => {
  const seen: string[] = [];
  (window as unknown as { crossings: string[] }).crossings = seen;
  new MutationObserver(() => {
    const leaving = document.documentElement.dataset.leaving;
    if (leaving) seen.push(leaving);
  }).observe(document.documentElement, { attributes: true });
};
const crossings = () => (window as unknown as { crossings: string[] }).crossings;

test('going to the educators page crosses over smoothly instead of cutting', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.evaluate(watchCrossings);

  await page.locator('footer a[href="/educators"]').click();

  await expect(page).toHaveURL(/\/educators$/);
  await expect(page.locator('h1')).toBeVisible();
  expect(await page.evaluate(crossings)).toContain('/educators');
  await expect(page.locator('html')).not.toHaveAttribute('data-leaving', /.+/);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('coming home from the educators page crosses over the same way', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/educators');
  await page.evaluate(watchCrossings);

  await page.locator('footer a[href="/"]').click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#hero h1')).toBeVisible();
  expect(await page.evaluate(crossings)).toContain('/');
});

test('with motion turned down the educators page simply opens', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(watchCrossings);

  await page.locator('footer a[href="/educators"]').click();

  await expect(page).toHaveURL(/\/educators$/);
  await expect(page.locator('h1')).toBeVisible();
  expect(await page.evaluate(crossings)).toEqual([]);
});

test('the educators hero stirs gently and the facts band has crisp waves like every other band', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the painted scenes are for wide screens');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/educators');

  expect(await page.locator('main > section').first().locator('[data-life] [data-life-item="glow"]').count()).toBe(2);
  expect(await page.locator('main > section').first().locator('[data-life] [data-life-item="firefly"]').count()).toBeGreaterThan(3);
  const facts = page.locator('main > section').nth(2);
  await expect(facts.locator('[data-divider="top"]')).toBeVisible();
  await expect(facts.locator('[data-divider="bottom"]')).toBeVisible();
});

const watchArrival = (page: import('@playwright/test').Page) =>
  page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __arrivals: string[] }).__arrivals = seen;
    new MutationObserver(() => {
      const hero = document.querySelector('[data-arrival]') as HTMLElement | null;
      const state = hero ? `${location.pathname}:${hero.dataset.ready}` : null;
      if (state && seen.at(-1) !== state) seen.push(state);
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-ready'] });
  });

test('the educators page arrives like the home page: held until its pictures are ready, then shown together', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/_next\/image.*educators%2Fhero(-art)?\.webp/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/educators', { waitUntil: 'commit' });
  const hero = page.locator('[data-arrival]');
  await expect(hero).toHaveAttribute('data-ready', 'false');
  await page.waitForTimeout(800);

  const waiting = await page.evaluate(() => {
    const hidden = (selector: string) =>
      Array.from(document.querySelectorAll(selector)).every((node) => getComputedStyle(node).opacity === '0');
    return { hero: hidden('[data-arrival] > :not([data-divider])'), below: hidden('[data-arrival] ~ * > :not([data-divider])') };
  });
  expect(waiting).toEqual({ hero: true, below: true });

  release();
  await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 8_000 });
  await expect(page.locator('h1')).toBeVisible();
  expect(await page.locator('h1').evaluate((node) => getComputedStyle(node).opacity)).toBe('1');
});

test('on arrival the heading, words and buttons rise in one after another, on both pages', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const path of ['/', '/educators']) {
    await page.goto(path, { waitUntil: 'commit' });
    const hero = page.locator('[data-arrival]');
    await expect(hero).toHaveAttribute('data-ready', 'arriving', { timeout: 8_000 });
    const rising = await hero.evaluate((node) =>
      Array.from(node.querySelectorAll<HTMLElement>('[data-rise]'))
        .filter((part) => part.getClientRects().length > 0)
        .map((part) => {
          const rise = part.getAnimations().find((animation) => (animation as CSSAnimation).animationName === 'arrive-rise');
          return { order: Number(getComputedStyle(part).getPropertyValue('--rise')), delay: Number(rise?.effect?.getTiming().delay ?? -1) };
        })
    );
    expect(rising.length, path).toBeGreaterThanOrEqual(4);
    for (const part of rising) expect(part.delay, path).toBeGreaterThanOrEqual(0);
    const ordered = [...rising].sort((a, b) => a.order - b.order);
    for (let index = 1; index < ordered.length; index += 1) {
      if (ordered[index].order > ordered[index - 1].order) expect(ordered[index].delay).toBeGreaterThan(ordered[index - 1].delay);
    }
    await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 6_000 });
  }
});

test('crossing to the other view for the first time lets its contents arrive instead of snapping in', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await watchArrival(page);
  await page.goto('/');
  await expect(page.locator('[data-arrival]')).toHaveAttribute('data-ready', 'true', { timeout: 8_000 });

  await page.locator('footer a[href="/educators"]').click();
  await expect(page).toHaveURL(/\/educators$/);
  await expect(page.locator('[data-arrival]')).toHaveAttribute('data-ready', 'true', { timeout: 10_000 });
  await page.locator('header a[href="/"]').first().click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#hero')).toHaveAttribute('data-ready', 'true', { timeout: 10_000 });

  const arrivals = await page.evaluate(() => (window as unknown as { __arrivals: string[] }).__arrivals);
  const there = arrivals.filter((state) => state.startsWith('/educators:'));
  const back = arrivals.slice(arrivals.lastIndexOf('/educators:true') + 1);
  expect(there).toEqual(['/educators:false', '/educators:arriving', '/educators:true']);
  expect(back).toEqual(['/:false', '/:arriving', '/:true']);
});

test('with motion turned down both pages simply appear once ready, with nothing rising', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await watchArrival(page);
  for (const path of ['/', '/educators']) {
    await page.goto(path);
    await expect(page.locator('[data-arrival]')).toHaveAttribute('data-ready', 'true');
    await page.waitForTimeout(300);
    const arrivals = await page.evaluate(() => (window as unknown as { __arrivals: string[] }).__arrivals);
    expect(arrivals.some((state) => state.endsWith(':arriving'))).toBe(false);
    expect(
      await page.evaluate(() =>
        Array.from(document.querySelectorAll('[data-rise]')).some((part) => part.getAnimations().some((animation) => animation.playState === 'running'))
      )
    ).toBe(false);
  }
});
