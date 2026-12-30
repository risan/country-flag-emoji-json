import { readFile } from 'node:fs/promises';
import { PHONE, expect, overflow, test } from './fixtures.js';

const fact = (page, label) => page.locator(`.kv dt:text-is("${label}") + dd`);

test('a country page has the facts, the maps, the chart and the links', async ({ page }) => {
  await page.goto('/country/id/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toContainText('Indonesia');
  await expect(fact(page, 'Capital')).toHaveText('Jakarta');
  await expect(fact(page, 'Population')).toContainText('World Bank');
  await expect(fact(page, 'Currency').locator('a')).toHaveAttribute('href', 'https://fx.datatins.com/currency/idr/');
  await expect(page.locator('.locator .own')).toHaveAttribute('d', /^M/);
  await expect(page.locator('#chart canvas')).toBeVisible();

  const json = await (await page.request.get('/api/countries/id.json')).json();

  expect(json.iso3).toBe('IDN');
  expect(json.populationByYear['1960']).toBeGreaterThan(8e7);

  await fact(page, 'Neighbours').getByRole('link', { name: 'Malaysia' }).click();
  await expect(page).toHaveURL('/country/my/');
});

test('the Indonesian page of Indonesia is in Indonesian', async ({ page }) => {
  await page.goto('/id/country/id/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await expect(fact(page, 'Mata uang').locator('a')).toHaveAttribute(
    'href',
    'https://fx.datatins.com/id/currency/idr/',
  );
  await expect(fact(page, 'Tetangga')).toContainText('Papua Nugini');
});

test('the emoji and the SVG address can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/country/id/');

  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());

  await page.getByRole('button', { name: 'Copy emoji' }).click();
  await expect.poll(clipboard).toBe('🇮🇩');
  await page.getByRole('button', { name: 'Copy SVG address' }).click();
  await expect.poll(clipboard).toBe('https://country.datatins.com/flags/ID.svg');
});

// The leaders change with the data, so the test takes a country that has them now.
test('leaders show with their start date and the date of the data', async ({ page }) => {
  const countries = JSON.parse(await readFile(new URL('../../data/countries.json', import.meta.url), 'utf8'));
  const both = countries.find(
    ({ status, headOfState, headOfGovernment }) =>
      status === 'member' && headOfState.length === 1 && headOfState[0].id === headOfGovernment[0]?.id,
  );

  await page.goto(`/country/${both.code.toLowerCase()}/`);
  await expect(page.locator('dt', { hasText: 'Head of state' })).toHaveText(['Head of state and government']);
  await expect(fact(page, 'Head of state and government')).toContainText(`${both.headOfState[0].name.en} since `);
  await expect(page.getByText(/^From Wikidata, as of /)).toBeVisible();
});

test('an office without a proven holder says that Wikidata has no clear current entry', async ({ page }) => {
  const countries = JSON.parse(await readFile(new URL('../../data/countries.json', import.meta.url), 'utf8'));
  const half = countries.find(
    ({ status, headOfState, headOfGovernment }) =>
      status === 'member' && headOfState.length > 0 && headOfGovernment.length === 0,
  );

  await page.goto(`/country/${half.code.toLowerCase()}/`);
  await expect(fact(page, 'Head of government')).toHaveText('Wikidata has no clear current entry.');

  await page.goto('/country/aq/');
  await expect(page.getByText('Wikidata has no clear current entry.')).toHaveCount(2);
});

test('a phone has one column, and a country without a shape a ring', async ({ page }) => {
  await page.setViewportSize(PHONE);

  for (const path of ['/country/tv/', '/id/country/ru/']) {
    await page.goto(path);
    expect(await overflow(page)).toBe(0);
  }

  await page.goto('/country/tv/');
  await expect(page.locator('.locator .ring')).toBeVisible();
});

test('an unknown address shows the page for it', async ({ page }) => {
  const response = await page.goto('/country/xx/');

  expect(response.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Page not found');
});
