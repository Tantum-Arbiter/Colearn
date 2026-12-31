import { expect, test } from '@playwright/test';

const PAGES = [
  '/',
  '/educators',
  '/contact',
  '/privacy',
  '/terms',
  '/support/delete-account',
];

test.describe('every page a parent can reach', () => {
  for (const path of PAGES) {
    test(`${path} answers, names itself and says what it is`, async ({ page }) => {
      const response = await page.goto(path);

      expect(response?.status()).toBe(200);
      await expect(page.locator('h1').first()).toBeVisible();
      await expect(page).toHaveTitle(/early roots/i);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{40,}/);
    });

    test(`${path} fits the width of a phone`, async ({ page }) => {
      await page.goto(path);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );

      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
});

test('the footer leads to every page the stores require', async ({ page }) => {
  await page.goto('/');

  for (const path of ['/privacy', '/terms', '/contact', '/support/delete-account']) {
    await expect(page.locator(`footer a[href="${path}"]`).first()).toBeVisible();
  }
});

test('the account deletion address printed in the app leads to the page', async ({ page }) => {
  const response = await page.goto('/delete-account');

  expect(response?.status()).toBe(200);
  expect(new URL(page.url()).pathname).toBe('/support/delete-account');
  await expect(page.locator('h1').first()).toBeVisible();
});

test('a page that does not exist says so rather than failing', async ({ page }) => {
  const response = await page.goto('/no-such-page');

  expect(response?.status()).toBe(404);
});

test('the privacy page says voice recordings stay on the device', async ({ page }) => {
  await page.goto('/privacy');

  await expect(page.getByText(/recordings are made by grown-ups and stay on the device/i)).toBeVisible();
  await expect(page.getByText(/voice features are deferred/i)).toHaveCount(0);
});

test('the privacy page lists what the app keeps for a child, and says no times are kept', async ({ page }) => {
  await page.goto('/privacy');

  await expect(page.getByText(/which books have been read and finished, badges earned/i)).toBeVisible();
  await expect(page.getByText(/we do not keep a record of when your child used the app/i)).toBeVisible();
});

test('the privacy page names every company that receives a family\'s data', async ({ page }) => {
  await page.goto('/privacy');

  for (const processor of [/RevenueCat/, /Sentry/, /Google Cloud/]) {
    await expect(page.getByText(processor).first()).toBeVisible();
  }
});

test('the privacy page says account data is held in the EU', async ({ page }) => {
  await page.goto('/privacy');

  await expect(page.getByText(/stored in the European Union/i)).toBeVisible();
});

test('the privacy page keeps proof of consent for three years after deletion, and no longer promises seven', async ({ page }) => {
  await page.goto('/privacy');

  await expect(page.getByText(/for 3 years after you delete your account/i)).toBeVisible();
  await expect(page.getByText(/7 years/)).toHaveCount(0);
});

for (const path of ['/privacy', '/terms', '/contact', '/support/delete-account']) {
  test(`${path} gives contact@earlyroots.co.uk as the one address to write to`, async ({ page }) => {
    await page.goto(path);

    await expect(page.getByText('contact@earlyroots.co.uk').first()).toBeVisible();
    const addresses = (await page.locator('body').innerText()).match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? [];
    expect(addresses.filter((address) => address !== 'contact@earlyroots.co.uk')).toEqual([]);
  });
}

test('the contact page offers a way to reach a person', async ({ page }) => {
  await page.goto('/contact');

  await expect(page.getByText(/@earlyroots\.(co\.uk|com)/).first()).toBeVisible();
});

test('every image is either described or marked as decoration', async ({ page }) => {
  await page.goto('/');

  const undescribed = await page.evaluate(() =>
    Array.from(document.images)
      .filter((image) => !image.hasAttribute('alt') && image.getAttribute('role') !== 'presentation')
      .map((image) => image.currentSrc || image.src)
  );

  expect(undescribed).toEqual([]);
});

test('the footer is the closing painting: it says goodnight, offers the app, and lays its links over the night', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  const footer = page.locator('footer');
  await footer.scrollIntoViewIfNeeded();

  await expect(footer.locator('[data-goodnight] p')).toHaveText('Goodnight. See you tomorrow.');
  await expect(footer.locator('[data-goodnight] a')).toHaveText('Get the app');
  await expect(footer.locator('a[href*="apps.apple.com"], a[href*="play.google.com"]')).toHaveCount(0);

  if (testInfo.project.name !== 'desktop') return;
  const painting = await footer.locator('img[src*="mock%2Ffooter.webp"]').boundingBox();
  const link = await footer.locator('a[href="/privacy"]').boundingBox();
  const whole = await footer.boundingBox();

  expect(link!.y).toBeGreaterThan(painting!.y);
  expect(link!.y + link!.height).toBeLessThanOrEqual(painting!.y + painting!.height);
  expect(Math.abs(whole!.y + whole!.height - (painting!.y + painting!.height))).toBeLessThanOrEqual(1);
  expect(painting!.height).toBeGreaterThanOrEqual(whole!.height);
});

test('Get the app at the foot of the home page carries you back to the top, where the stores are', async ({ page }) => {
  await page.goto('/');
  const button = page.locator('footer [data-goodnight] a');
  await button.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(500);

  await button.click();

  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 }).toBeLessThan(5);
  await expect(page.locator('#hero').getByText('Google Play', { exact: true })).toBeInViewport();
});

test('Get the app at the foot of any other page leads to the top of the home page', async ({ page }) => {
  await page.goto('/educators');
  const button = page.locator('footer [data-goodnight] a');
  await button.scrollIntoViewIfNeeded();
  await button.click();

  await expect(page).toHaveURL(/\/(#hero)?$/);
  await expect(page.locator('#hero h1')).toBeInViewport();
});

test('goodnight sits in the night sky, clear of the wave above and the links below', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('footer');
  await footer.scrollIntoViewIfNeeded();

  const words = (await footer.locator('[data-goodnight] p').boundingBox())!;
  const button = (await footer.locator('[data-goodnight] a').boundingBox())!;
  const links = (await footer.locator('a[href="/privacy"]').boundingBox())!;
  const whole = (await footer.boundingBox())!;

  expect(words.y).toBeGreaterThan(whole.y + 20);
  expect(button.y).toBeGreaterThanOrEqual(words.y + words.height);
  expect(button.y + button.height).toBeLessThan(links.y);
  expect(button.height).toBeGreaterThanOrEqual(24);
});

for (const path of ['/privacy', '/terms', '/contact', '/support/delete-account']) {
  test(`${path} is marked as English, whatever language the visitor chose`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('locale', 'fr'));
    await page.goto(path);

    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.locator('main[lang="en"] h1')).toBeVisible();
  });
}
