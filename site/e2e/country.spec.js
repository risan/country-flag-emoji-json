import { formatDate, formatNumber } from '../src/lib/format.js';
import { PHONE, capitalsOf, countries, country, expect, overflow, populationYears, test } from './fixtures.js';

const fact = (page, label) => page.locator(`.kv dt:text-is("${label}") + dd`);

test('a country page has the facts, the maps, the chart and the links', async ({ page }) => {
  await page.goto('/country/id/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toContainText('Indonesia');
  await expect(fact(page, 'Capital')).toContainText(capitalsOf(country('ID'))[0]);
  await expect(fact(page, 'Population')).toContainText('World Bank');
  await expect(fact(page, 'Currency').locator('a')).toHaveAttribute('href', 'https://fx.datatins.com/currency/idr/');
  await expect(page.locator('.locator .own')).toHaveAttribute('d', /^M/);
  await expect(page.locator('#chart canvas')).toBeVisible();

  const json = await (await page.request.get('/api/countries/id.json')).json();

  expect(json.iso3).toBe('IDN');
  expect(json.populationByYear['1960']).toBe(populationYears.ID['1960']);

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

const sameIds = ({ headOfState, headOfGovernment }) =>
  headOfState.length === 1 && headOfGovernment.length === 1 && headOfState[0].id === headOfGovernment[0].id;
const sameDate = ({ headOfState, headOfGovernment }) => headOfState[0].since === headOfGovernment[0].since;
const since = (holder) => `${holder.name.en} since ${formatDate(holder.since, 'en')}`;

test('leaders show with their start date and the date of the data', async ({ page }) => {
  const both = countries.find((item) => item.status === 'member' && sameIds(item) && sameDate(item));

  await page.goto(`/country/${both.code.toLowerCase()}/`);
  await expect(page.locator('dt', { hasText: 'Head of state' })).toHaveText(['Head of state and government']);
  await expect(fact(page, 'Head of state and government')).toHaveText(since(both.headOfState[0]));
  await expect(page.getByText(/^From Wikidata, as of /)).toBeVisible();
});

test('one person with two different start dates shows both offices, each with its date', async ({ page }) => {
  const two = countries.find((item) => sameIds(item) && !sameDate(item));

  test.skip(!two, 'No country has two start dates now.');
  await page.goto(`/country/${two.code.toLowerCase()}/`);
  await expect(fact(page, 'Head of state')).toHaveText(since(two.headOfState[0]));
  await expect(fact(page, 'Head of government')).toHaveText(since(two.headOfGovernment[0]));
});

test('an office without a proven holder says that Wikidata has no clear current entry', async ({ page }) => {
  const half = countries.find(
    ({ status, headOfState, headOfGovernment }) =>
      status === 'member' && headOfState.length > 0 && headOfGovernment.length === 0,
  );

  await page.goto(`/country/${half.code.toLowerCase()}/`);
  await expect(fact(page, 'Head of government')).toHaveText('Wikidata has no clear current entry.');

  await page.goto('/country/aq/');
  await expect(page.getByText('Wikidata has no clear current entry.')).toHaveCount(2);
});

test('every year of the chart is in a table that the keyboard opens', async ({ page }) => {
  // The numbers of Palestine start later than those of the others.
  const years = Object.entries(populationYears.PS);
  const [first, last] = [years[0], years.at(-1)];

  await page.goto('/country/ps/');
  await expect(page.locator('.chart-panel h2')).toHaveText(`Population since ${first[0]}`);

  const rows = page.locator('.all-years tbody tr');

  await expect(rows.first()).toBeHidden();
  await page.getByText('Show all years').press('Enter');
  await expect(rows).toHaveCount(years.length);

  for (const [row, [year, value]] of [
    [rows.first(), last],
    [rows.last(), first],
  ]) {
    await expect(row.locator('th')).toHaveText(year);
    await expect(row.locator('td')).toHaveText(formatNumber(value, 'en'));
  }

  await expect(page.locator('.drag-hint')).toBeVisible();
});

test.describe('with a finger', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test('the chart does not tell to drag', async ({ page }) => {
    await page.goto('/country/id/');
    await expect(page.locator('#chart canvas')).toBeVisible();
    await expect(page.locator('.drag-hint')).toBeHidden();
  });
});

test('the page fits after the window shrinks', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/country/id/');
  await expect(page.locator('#chart canvas')).toBeVisible();

  for (const size of [{ width: 844, height: 390 }, PHONE]) {
    await page.setViewportSize(size);
    await expect.poll(() => overflow(page)).toBe(0);
    await expect.poll(async () => (await page.locator('.chart-panel').boundingBox()).width).toBeLessThan(size.width);
  }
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
