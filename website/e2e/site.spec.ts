import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { STORE_LINKS } from '../src/utils/storeLinks';

const LOCALES = ['en', 'es', 'fr', 'de', 'it', 'pt', 'nl', 'pl'] as const;
const PAGES = ['/', '/educators', '/contact', '/privacy', '/terms', '/support/delete-account'];
const NAV = [
  { key: 'stories', id: 'stories' },
  { key: 'music', id: 'music' },
  { key: 'island', id: 'island' },
  { key: 'grownUps', id: 'grown-ups' },
] as const;

type Messages = Record<string, Record<string, string>>;

const messages = Object.fromEntries(
  LOCALES.map((locale) => [locale, JSON.parse(readFileSync(join(__dirname, '..', 'messages', `${locale}.json`), 'utf8'))])
) as Record<(typeof LOCALES)[number], Messages>;

const keyPaths = (value: unknown, prefix = ''): string[] =>
  value && typeof value === 'object'
    ? Object.entries(value as Record<string, unknown>).flatMap(([key, inner]) => keyPaths(inner, prefix ? `${prefix}.${key}` : key))
    : [prefix];

const lookup = (bundle: unknown, path: string) =>
  path.split('.').reduce<unknown>((value, key) => (value as Record<string, unknown>)[key], bundle) as string;

const placeholders = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort().join(',');

const seamless = async (page: Page) => {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 700) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    await page.waitForTimeout(120);
  }
};

test.describe('the words', () => {
  test('all eight languages carry the same words, none of them empty, with the same blanks to fill', async ({}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the files are the same on every screen');
    const english = keyPaths(messages.en).sort();

    for (const locale of LOCALES) {
      expect(keyPaths(messages[locale]).sort(), `${locale} keys`).toEqual(english);
      for (const path of english) {
        const text = lookup(messages[locale], path);
        expect(text.trim().length, `${locale}.${path} is empty`).toBeGreaterThan(0);
        expect(placeholders(text), `${locale}.${path} blanks`).toBe(placeholders(lookup(messages.en, path)));
      }
    }
  });

  for (const locale of LOCALES) {
    test(`choosing ${locale} turns the page into it, tells the browser, and is remembered`, async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: new RegExp(messages.en.header.chooseLanguage) }).click();
      await page.locator(`[data-locale-option="${locale}"]`).click();

      const firstLine = messages[locale].hero.title.split(/(?<=\.)\s+/)[0];
      await expect(page.locator('#hero h1')).toContainText(firstLine);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);

      await page.reload();
      await expect(page.locator('#hero h1')).toContainText(firstLine);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
    });
  }

  test('a language remembered from an earlier visit is announced to the browser too', async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('locale', 'fr'));
    await page.goto('/');

    await expect(page.locator('#hero h1')).toContainText(messages.fr.hero.title.split(/(?<=\.)\s+/)[0]);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  });

  test('the language picker says whether it is open and which language is chosen', async ({ page }) => {
    await page.goto('/');
    const picker = page.getByRole('button', { name: new RegExp(messages.en.header.chooseLanguage) });

    await expect(picker).toHaveAttribute('aria-expanded', 'false');
    await picker.click();
    await expect(picker).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('[data-locale-option]')).toHaveCount(LOCALES.length);
    await expect(page.locator('[data-locale-option="en"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-locale-option="fr"]')).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Escape');
    await expect(picker).toHaveAttribute('aria-expanded', 'false');
  });
});

test.describe('finding your way', () => {
  test('each link in the header brings its section into view', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the phone has its own menu');
    await page.goto('/');

    for (const item of NAV) {
      await page.locator('header nav').getByRole('link', { name: messages.en.header[item.key], exact: true }).click();
      await expect
        .poll(
          () =>
            page.locator(`#${item.id}`).evaluate((node) => {
              const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
              return node.getBoundingClientRect().top < 160 || atBottom;
            }),
          { timeout: 4_000 }
        )
        .toBe(true);
      expect(await page.locator(`#${item.id}`).evaluate((node) => node.getBoundingClientRect().top)).toBeLessThan(
        page.viewportSize()!.height / 2
      );
    }
  });

  test('from the educators page, a header link goes home and to its section', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the phone has its own menu');
    await page.goto('/educators');

    await page.locator('header nav').getByRole('link', { name: messages.en.header.music, exact: true }).click();
    await expect(page).toHaveURL(/\/$|\/#music$/);
    await expect
      .poll(() => page.locator('#music').evaluate((node) => Math.round(node.getBoundingClientRect().top)), { timeout: 6_000 })
      .toBeLessThan(160);
  });

  test('on a phone the menu opens, takes you to a section, and closes behind you', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'the menu button is for phones');
    await page.goto('/');
    const toggle = page.getByRole('button', { name: messages.en.header.toggleMenu });

    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('link', { name: messages.en.header.island, exact: true }).last().click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect
      .poll(() => page.locator('#island').evaluate((node) => Math.round(node.getBoundingClientRect().top)), { timeout: 4_000 })
      .toBeLessThan(200);
  });

  test('the navigation bar and the footer wear the Early Roots mark, not the old roundel', async ({ page }) => {
    for (const path of ['/', '/educators', '/contact']) {
      await page.goto(path);
      await expect(page.locator('header a[href="/"] img').first()).toHaveAttribute('src', /logo-mark/);
      await expect(page.locator('footer a[href="/"] img').first()).toHaveAttribute('src', /logo-mark/);
      await expect(page.locator('img[src*="logo.webp"]')).toHaveCount(0);
    }
    const drawn = await page
      .locator('header a[href="/"] img')
      .first()
      .evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0);
    expect(drawn).toBe(true);
  });

  test('on the home page the logo scrolls back up to the landing screen', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await page.locator('#faq').scrollIntoViewIfNeeded();
    const from = await page.evaluate(() => window.scrollY);
    expect(from).toBeGreaterThan(500);
    await page.evaluate(() => {
      const seen: number[] = [];
      (window as unknown as { __climb: number[] }).__climb = seen;
      window.addEventListener('scroll', () => seen.push(window.scrollY), { passive: true });
    });

    await page.locator('header a[href="/"]').first().click();

    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5_000 }).toBeLessThan(5);
    const climb = await page.evaluate(() => (window as unknown as { __climb: number[] }).__climb);
    expect(climb.filter((at) => at > 20 && at < from - 20).length).toBeGreaterThan(3);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('#hero h1')).toBeInViewport();
  });

  test('one switch in the bar swaps between the app and educators, and its marker sits under where you are', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the bar shows the switch on wide screens');
    const marker = () =>
      page.locator('header [data-view-switch]').evaluate((node) => {
        const thumb = (node.querySelector('[data-thumb]') as HTMLElement).getBoundingClientRect();
        const here = node.querySelector('a[aria-current="page"]') as HTMLElement | null;
        const side = here?.getBoundingClientRect();
        return {
          view: (node as HTMLElement).dataset.view,
          here: here?.getAttribute('href') ?? null,
          under: side ? Math.abs(thumb.left - side.left) < 3 && Math.abs(thumb.right - side.right) < 3 : false,
          shown: getComputedStyle(node.querySelector('[data-thumb]') as HTMLElement).opacity,
        };
      });

    await page.goto('/');
    const sides = page.locator('header [data-view-switch] a');
    await expect(sides).toHaveCount(2);
    await expect(sides.nth(0)).toHaveText(messages.en.header.theApp);
    await expect(sides.nth(1)).toHaveText(messages.en.header.educators);
    await expect(page.locator('header nav').getByText(messages.en.header.getTheApp, { exact: true })).toBeHidden();
    await expect(page.locator('header a[href="/educators"]')).toHaveCount(1);
    expect(await marker()).toEqual({ view: 'app', here: '/', under: true, shown: '1' });

    await sides.nth(1).click();
    await expect(page).toHaveURL(/\/educators$/);
    await expect.poll(marker, { timeout: 5_000 }).toEqual({ view: 'educators', here: '/educators', under: true, shown: '1' });

    await sides.nth(0).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('#hero')).toBeVisible();
    await expect.poll(marker, { timeout: 5_000 }).toEqual({ view: 'app', here: '/', under: true, shown: '1' });
  });

  test('the marker glides across by itself when the view changes', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the bar shows the switch on wide screens');
    await page.goto('/');

    const glide = await page.locator('header [data-thumb]').evaluate((node) => {
      const style = getComputedStyle(node) as CSSStyleDeclaration & { viewTransitionName?: string };
      return { name: style.viewTransitionName, eases: style.transitionProperty.includes('transform') };
    });
    expect(glide).toEqual({ name: 'view-thumb', eases: true });
  });

  test('pressing the side you are already on takes you to the top of that view', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the bar shows the switch on wide screens');
    await page.goto('/');
    await page.locator('#faq').scrollIntoViewIfNeeded();

    await page.locator('header [data-view-switch] a').nth(0).click();
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5_000 }).toBeLessThan(5);

    await page.goto('/educators');
    await page.locator('footer').scrollIntoViewIfNeeded();
    await page.locator('header [data-view-switch] a').nth(1).click();
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5_000 }).toBeLessThan(5);
    await expect(page).toHaveURL(/\/educators$/);
  });

  test('on a page that is neither view, neither side is marked', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the bar shows the switch on wide screens');
    await page.goto('/privacy');

    await expect(page.locator('header [data-view-switch] a[aria-current]')).toHaveCount(0);
    expect(await page.locator('header [data-thumb]').evaluate((node) => getComputedStyle(node).opacity)).toBe('0');
  });

  test('on a phone the same switch heads the menu, and Get the app stays underneath', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'the menu is for small screens');
    await page.goto('/');
    await page.getByRole('button', { name: messages.en.header.toggleMenu }).click();

    const sides = page.locator('header [data-view-switch] a:visible');
    await expect(sides).toHaveCount(2);
    await expect(sides.nth(0)).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('header').getByText(messages.en.header.getTheApp, { exact: true })).toBeVisible();

    await sides.nth(1).click();
    await expect(page).toHaveURL(/\/educators$/);
    await expect(page.getByRole('button', { name: messages.en.header.toggleMenu })).toHaveAttribute('aria-expanded', 'false');
  });

  test('the logo always leads home', async ({ page }) => {
    await page.goto('/educators');
    await page.locator('header a[href="/"]').first().click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('#hero')).toBeVisible();
  });

  test('a question opens to show its answer and closes again, by mouse or by keyboard', async ({ page }) => {
    await page.goto('/');
    const first = page.locator('#faq details').first();
    const summary = first.locator('summary');
    await summary.scrollIntoViewIfNeeded();

    await summary.click();
    await expect(first).toHaveAttribute('open', '');
    await expect(first).toContainText(messages.en.faq.a1);
    await summary.click();
    await expect(first).not.toHaveAttribute('open', '');
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(first).toHaveAttribute('open', '');
  });

  test('a footer link opens the next page at its top, without scrolling up through it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await page.evaluate(() => {
      const seen = window as unknown as { restingPlaces: number[] };
      seen.restingPlaces = [];
      const look = () => {
        if (location.pathname === '/privacy' && document.querySelector('main[lang="en"]')) seen.restingPlaces.push(Math.round(scrollY));
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    });
    await page.locator('footer a[href="/privacy"]').click();
    await expect(page.locator('main[lang="en"] h1')).toBeVisible();
    await page.waitForTimeout(1200);

    const places = await page.evaluate(() => (window as unknown as { restingPlaces: number[] }).restingPlaces);
    expect(places.at(-1)).toBe(0);
    expect(new Set(places).size).toBeLessThanOrEqual(2);
  });

  test('every store link opens in a new tab and tells the store nothing about the page', async ({ page }) => {
    await page.goto('/');
    const links = await page
      .locator('a[href*="apps.apple.com"], a[href*="play.google.com"]')
      .evaluateAll((anchors) => anchors.map((anchor) => ({ target: anchor.getAttribute('target'), rel: anchor.getAttribute('rel') ?? '' })));

    expect(links.length > 0).toBe(Object.values(STORE_LINKS).some(Boolean));
    for (const link of links) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');
      expect(link.rel).toContain('noreferrer');
    }
  });

  test('the school form will not open an email until it has a name and a real address', async ({ page }) => {
    await page.goto('/educators');
    await page.evaluate(() => {
      (window as unknown as { opened: string[] }).opened = [];
      window.open = ((url: string) => {
        (window as unknown as { opened: string[] }).opened.push(url);
        return null;
      }) as typeof window.open;
    });
    const form = page.locator('#get-started form');
    const opened = () => page.evaluate(() => (window as unknown as { opened: string[] }).opened.length);

    await form.getByRole('button', { name: messages.en.educators.formSubmit }).click();
    expect(await opened()).toBe(0);
    await form.locator('input[name="name"]').fill('Jo');
    await form.locator('input[name="email"]').fill('not-an-address');
    await form.getByRole('button', { name: messages.en.educators.formSubmit }).click();
    expect(await opened()).toBe(0);
    await form.locator('input[name="email"]').fill('jo@school.example');
    await form.getByRole('button', { name: messages.en.educators.formSubmit }).click();
    expect(await opened()).toBe(1);
  });
});

test.describe('every page, every screen', () => {
  for (const path of PAGES) {
    test(`${path} loads without a single error or warning in the console`, async ({ page }) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error' || (message.type() === 'warning' && !/Fast Refresh|DevTools/i.test(message.text()))) {
          problems.push(`${message.type()}: ${message.text()}`);
        }
      });
      await page.goto(path);
      await page.waitForLoadState('load');
      await page.keyboard.press('Tab');
      await seamless(page);
      await page.waitForTimeout(500);

      expect(problems).toEqual([]);
    });

    test(`${path} has one main heading, and every heading follows the one before it`, async ({ page }) => {
      await page.goto(path);
      const levels = await page
        .locator('main h1, main h2, main h3, main h4')
        .evaluateAll((nodes) => nodes.filter((node) => (node as HTMLElement).offsetParent !== null || node.closest('details')).map((node) => Number(node.tagName[1])));

      expect(levels.filter((level) => level === 1)).toHaveLength(1);
      expect(levels[0]).toBe(1);
      for (let index = 1; index < levels.length; index += 1) {
        expect(levels[index] - levels[index - 1], `heading ${index} jumps a level`).toBeLessThanOrEqual(1);
      }
    });

    test(`${path} gives every button, link and field a name a screen reader can say`, async ({ page }) => {
      await page.goto(path);
      const nameless = await page.evaluate(() => {
        const words = (node: Element) =>
          (getComputedStyle(node).visibility === 'hidden' ? node.textContent : (node as HTMLElement).innerText)?.trim();
        const named = (node: Element) => {
          const label = node.getAttribute('aria-label') || node.getAttribute('title') || words(node);
          const labelledBy = node.getAttribute('aria-labelledby');
          const field = node as HTMLInputElement;
          const wrapped = field.labels && field.labels.length > 0;
          return Boolean(label || labelledBy || wrapped || node.querySelector('img[alt]:not([alt=""])'));
        };
        return Array.from(document.querySelectorAll('a[href], button, input, select, textarea'))
          .filter((node) => (node as HTMLElement).offsetParent !== null)
          .filter((node) => !named(node))
          .map((node) => node.outerHTML.slice(0, 120));
      });

      expect(nameless).toEqual([]);
    });

    test(`${path} loads nothing from any other site`, async ({ page }) => {
      const elsewhere: string[] = [];
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (!['http:', 'https:'].includes(url.protocol)) return;
        if (url.origin !== new URL(page.url() || 'http://localhost').origin && !/^localhost$|^127\.0\.0\.1$/.test(url.hostname)) {
          elsewhere.push(url.href);
        }
      });
      await page.goto(path);
      await seamless(page);

      expect(elsewhere).toEqual([]);
    });
  }

  for (const width of [320, 768, 1024, 1280, 1920]) {
    for (const path of ['/', '/educators']) {
      test(`${path} never scrolls sideways at ${width}px`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'desktop', 'one browser covers the widths');
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        await seamless(page);

        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(1);
      });
    }
  }
});

test.describe('what search engines and shared links see', () => {
  test('the robots file welcomes crawlers and points at the sitemap', async ({ request }) => {
    const text = await (await request.get('/robots.txt')).text();

    expect(text).toMatch(/User-Agent: \*/i);
    expect(text).toMatch(/Allow: \//);
    expect(text).toContain('Sitemap: https://earlyroots.co.uk/sitemap.xml');
  });

  test('the sitemap lists every page a parent can reach', async ({ request }) => {
    const text = await (await request.get('/sitemap.xml')).text();

    for (const path of PAGES) {
      expect(text).toContain(`<loc>https://earlyroots.co.uk${path}</loc>`);
    }
  });

  test('a shared link shows a picture, a title and a description', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /opengraph-image/);
    await expect(page.locator('meta[property="og:title"], meta[name="twitter:title"]').first()).toHaveAttribute('content', /early roots/i);
    await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute('href', /icon/);
  });

  test('the browser-tab icon, the home-screen icon and the shared picture wear the Early Roots mark', async ({ page }) => {
    await page.goto('/');
    const links = await page.evaluate(() => ({
      tab: (document.querySelector('link[rel="icon"]') as HTMLLinkElement).href,
      home: (document.querySelector('link[rel="apple-touch-icon"]') as HTMLLinkElement).href,
      shared: (document.querySelector('meta[property="og:image"]') as HTMLMetaElement).content,
    }));

    const read = (address: string, box?: [number, number, number, number]) =>
      page.evaluate(
        async ({ source, area }) => {
          const picture = new Image();
          picture.src = new URL(source).pathname + new URL(source).search;
          await picture.decode();
          const canvas = document.createElement('canvas');
          canvas.width = picture.naturalWidth;
          canvas.height = picture.naturalHeight;
          const pen = canvas.getContext('2d') as CanvasRenderingContext2D;
          pen.drawImage(picture, 0, 0);
          const [left, top, width, height] = area ?? [0, 0, canvas.width, canvas.height];
          const pixels = pen.getImageData(left, top, width, height).data;
          let warm = 0;
          let white = 0;
          let night = 0;
          let seen = 0;
          for (let index = 0; index < pixels.length; index += 4) {
            if (pixels[index + 3] < 200) continue;
            seen += 1;
            if (pixels[index] > pixels[index + 2] + 40) warm += 1;
            if (pixels[index] > 235 && pixels[index + 1] > 235 && pixels[index + 2] > 235) white += 1;
            if (pixels[index] < 60 && pixels[index + 1] < 60 && pixels[index + 2] > 60 && pixels[index + 2] < 130) night += 1;
          }
          return { warm: warm / seen, white: white / seen, night: night / seen, wide: picture.naturalWidth };
        },
        { source: address, area: box }
      );

    for (const icon of [await read(links.tab), await read(links.home)]) {
      expect(icon.warm).toBeLessThan(0.01);
      expect(icon.white).toBeGreaterThan(0.05);
      expect(icon.night).toBeGreaterThan(0.4);
    }
    const mark = await read(links.shared, [60, 96, 80, 72]);
    expect(mark.wide).toBe(1200);
    expect(mark.white).toBeGreaterThan(0.05);
  });

  test('the home page and the educators page have titles of their own', async ({ page }) => {
    await page.goto('/');
    const home = await page.title();
    await page.goto('/educators');

    expect(await page.title()).not.toBe(home);
  });
});
