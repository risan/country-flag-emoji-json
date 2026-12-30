import { readFile } from 'node:fs/promises';
import { PHONE, expect, overflow, test } from './fixtures.js';

const rows = (page) => page.locator('.tbl tbody tr');
const names = (page) => page.locator('tbody .item-line a');

async function choose(page, select, option) {
  await page.locator(select).click();
  await page.getByRole('option', { name: option }).click();
}

test('the table lists every country and territory, with its facts', async ({ page, open }) => {
  await open();
  await expect(page.locator('#count')).toHaveText('250 rows');
  await expect(page.locator('.intro-stats')).toContainText('250 countries and territories');
  await expect(names(page).first()).toHaveText('Afghanistan');
  await expect(rows(page).first()).toContainText('Kabul');
  await expect(rows(page).first().locator('td:not(.c-main) .sparkline-chart')).toBeVisible();
});

test('the filter shows its choice before the scripts run', async ({ request }) => {
  const html = await (await request.get('/')).text();

  expect(html).toMatch(/id="continent"[\s\S]{0,600}>All continents</);
});

test('the search finds both languages, codes, capitals and currencies', async ({ page, open }) => {
  await open();

  const search = page.locator('#q');

  for (const [query, expected] of [
    ['jerman', 'Germany'],
    ['idn', 'Indonesia'],
    ['wellington', 'New Zealand'],
    ['yen', 'Japan'],
  ]) {
    await search.fill(query);
    await expect(names(page).first()).toHaveText(expected);
  }

  await expect(page).toHaveURL('/?q=yen');
});

test('the filters and the sorting work, and a shared link restores them', async ({ page, open }) => {
  await open();
  await page.locator('.toolbar .seg button', { hasText: 'Territories' }).click();
  await choose(page, '#continent', 'North America');
  await expect(names(page).first()).toHaveText('Anguilla');
  await page.locator('.tbl th .sort', { hasText: 'Population' }).click();
  await expect(names(page).first()).toHaveText('Puerto Rico');
  await expect(page).toHaveURL('/?status=territory&continent=NA&sort=population&direction=desc');

  await expect(page.locator('#continent')).toHaveText('North America');

  await open('/?status=member&sort=population&direction=desc&size=10');
  await expect(rows(page)).toHaveCount(10);
  await expect(names(page).first()).toHaveText('India');
  await expect(page.locator('th[aria-sort="descending"]')).toContainText('Population', { ignoreCase: true });
});

test('a hidden column stays hidden, and the CSV has the shown rows and columns', async ({ page, open }) => {
  await open('/?q=indonesia');
  await page.locator('#columns-btn').click();
  await page.locator('.columns-pop').getByLabel('Capital').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.tbl thead')).not.toContainText('Capital', { ignoreCase: true });

  const waiting = page.waitForEvent('download');

  await page.locator('#export').click();

  const lines = (await readFile(await (await waiting).path(), 'utf8')).trim().split('\n');

  expect(lines[0]).toBe('code,name,status,population,population_year,area_km2,density_per_km2,currency,continent');
  expect(lines[1]).toMatch(/^ID,Indonesia,member,\d+,20\d\d,1919440,[\d.]+,IDR,AS$/);
  expect(lines).toHaveLength(2);

  await open('/?q=indonesia');
  await expect(page.locator('.tbl thead')).not.toContainText('Capital', { ignoreCase: true });
});

test('the slash key goes to the search, a row opens its country, the pager turns', async ({ page, open }) => {
  await open();
  await page.keyboard.press('/');
  await expect(page.locator('#q')).toBeFocused();

  // The last two buttons are the next and the last page.
  await page.locator('.pager .btn').nth(-2).click();
  await expect(page).toHaveURL('/?page=2');
  await expect(names(page).first()).not.toHaveText('Afghanistan');
  await rows(page).first().locator('td').last().click();
  await expect(page).toHaveURL(/\/country\/[a-z]{2}\/$/);
});

for (const width of [768, 1024, 1440]) {
  test(`the table fits at ${width} px and its head stays under the toolbar`, async ({ page, open }) => {
    await open('/', { width, height: 800 });
    await expect(page.locator('.table-scroll')).toHaveAttribute('data-wide', 'false');
    expect(await overflow(page)).toBe(0);
    await page.mouse.move(400, 600);
    await page.mouse.wheel(0, 1200);
    await expect(page.locator('.toolbar')).toHaveAttribute('data-stuck', 'true');
    await expect(async () => {
      const toolbar = await page.locator('.toolbar').boundingBox();
      const head = await page.locator('.tbl thead th').first().boundingBox();

      expect(Math.abs(head.y - (toolbar.y + toolbar.height))).toBeLessThanOrEqual(2);
    }).toPass();
  });
}

test('a phone shows cards and a tab bar, sorts by a select, and nothing is wider than the screen', async ({
  page,
  open,
}) => {
  for (const width of [320, PHONE.width]) {
    await open('/', { ...PHONE, width });
    await expect(page.locator('.card-main').first()).toBeVisible();
    await expect(page.locator('.tab-bar')).toBeVisible();
    await expect(page.locator('.site-nav')).toBeHidden();
    expect(await overflow(page)).toBe(0);
  }

  await choose(page, '#sort-select', 'Area km²');
  await expect(names(page).first()).toHaveText('Russia');
  await page.locator('.sort-picker .icon-btn').click();
  await expect(names(page).first()).not.toHaveText('Russia');
});
