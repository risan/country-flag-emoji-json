import { PHONE, country, expect, largest, overflow, places, test } from './fixtures.js';

const list = (page) => page.locator('#list li');
// Indonesia is made of islands, so the middle of its box is sea. This is a point on Borneo.
const BORNEO = { code: 'ID', from: (box) => ({ x: box.x + box.width * 0.45, y: box.y + box.height * 0.3 }) };

async function openMap(page, path = '/map/') {
  await page.goto(path);
  await expect(page.locator('#map-root')).toHaveAttribute('data-ready', '');
}

// A point of the screen on the shape of a country.
async function pointOn(page, code) {
  return page
    .locator(`#world path[data-code="${code}"]`)
    .first()
    .evaluate((path) => {
      const box = path.getBoundingClientRect();

      for (let y = box.top + 1; y < box.bottom; y += 3) {
        for (let x = box.left + 1; x < box.right; x += 3) {
          if (document.elementFromPoint(x, y) === path) {
            return { x, y };
          }
        }
      }

      return null;
    });
}

test('pointing at a country shows its numbers, and a click opens it', async ({ page }) => {
  await openMap(page);

  const point = await pointOn(page, BORNEO.code);

  await page.mouse.move(point.x, point.y);
  await expect(page.locator('#tip')).toBeVisible();
  await expect(page.locator('#tip .tip-name')).toHaveText('Indonesia');
  await expect(page.locator('#tip [data-tip="area"] dd')).toHaveText(
    new Intl.NumberFormat('en').format(country('ID').area),
  );
  await page.mouse.click(point.x, point.y);
  await expect(page).toHaveURL('/country/id/');
});

test('a far part of a country has its own name and page', async ({ page }) => {
  await openMap(page);

  const point = await pointOn(page, 'SJ');

  await page.mouse.move(point.x, point.y);
  await expect(page.locator('#tip .tip-name')).toHaveText(country('SJ').name.en);
  await page.mouse.click(point.x, point.y);
  await expect(page).toHaveURL('/country/sj/');
});

test('the buttons change what the colours and the list mean', async ({ page }) => {
  await openMap(page);
  await expect(list(page)).toHaveCount(places.length);
  await page.getByRole('button', { name: 'Population' }).click();
  await expect(page).toHaveURL('/map/?by=population');
  await expect(list(page).first()).toContainText(largest(places, (item) => item.population?.value).name.en);
  await expect(page.locator('[data-legend="population"]')).toBeVisible();
  await expect(page.locator('[data-legend="density"]')).toBeHidden();
  await expect(page.locator('#world path[data-code="IN"]')).toHaveClass('land c5');

  const widest = largest(places, (item) => item.area);

  await openMap(page, '/map/?by=area');
  await expect(list(page).first()).toContainText(widest.name.en);
  await list(page).first().locator('a').click();
  await expect(page).toHaveURL(`/country/${widest.code.toLowerCase()}/`);
});

test('the map zooms and resets, and a small island has a dot of the same size', async ({ page }) => {
  await openMap(page);

  const dot = page.locator('#world circle[data-code="SG"]');
  const size = async () => (await dot.boundingBox()).width;
  const before = await size();

  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(page.locator('#world > g')).toHaveAttribute('transform', /scale\(2\)/);
  expect(Math.abs((await size()) - before)).toBeLessThan(1);
  await page.getByRole('button', { name: 'Reset zoom' }).click();
  await expect(page.locator('#world > g')).toHaveAttribute('transform', /scale\(1\)/);
});

test.describe('with a finger', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test('a tap shows the numbers, a second tap opens the country, and the list is below the map', async ({ page }) => {
    await openMap(page);
    expect(await overflow(page)).toBe(0);
    expect((await page.locator('.list').boundingBox()).y).toBeGreaterThan(
      (await page.locator('.map-frame').boundingBox()).y + 100,
    );

    const point = await pointOn(page, 'AU');

    await page.touchscreen.tap(point.x, point.y);
    await expect(page.locator('#tip .tip-name')).toHaveText('Australia');
    await expect(page.locator('#tip .tip-open')).toBeVisible();
    await expect(page).toHaveURL('/map/');

    // The box covers neither the legend nor the list, and can be closed.
    const tip = await page.locator('#tip').boundingBox();

    for (const below of [page.locator('[data-legend="density"]'), list(page).first()]) {
      expect((await below.boundingBox()).y).toBeGreaterThanOrEqual(tip.y + tip.height);
    }

    await page.locator('#tip .tip-close').tap();
    await expect(page.locator('#tip')).toBeHidden();
    await page.touchscreen.tap(point.x, point.y);
    await page.touchscreen.tap(point.x, point.y);
    await expect(page).toHaveURL('/country/au/');
  });
});
