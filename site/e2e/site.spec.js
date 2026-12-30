import { PHONE, countries, country, expect, overflow, test } from './fixtures.js';

test('the language switch keeps the page and its query', async ({ page, open }) => {
  await open('/?q=jerman');
  await page.locator('.lang-switch a', { hasText: 'ID' }).click();
  await expect(page).toHaveURL('/id/?q=jerman');
  await expect(page.locator('h1')).toHaveText('Negara-negara di dunia');
  await expect(page.locator('tbody .item-line a').first()).toHaveText('Jerman');
  await page.locator('.lang-switch a', { hasText: 'EN' }).click();
  await expect(page).toHaveURL('/?q=jerman');
});

test('the theme button goes from system to light to dark and is remembered', async ({ page }) => {
  await page.goto('/sources/');

  const toggle = page.locator('.theme-toggle');

  await toggle.click();
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await toggle.click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
});

test('the flags page lists every flag, searches them and copies an emoji and an SVG address', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/flags/');
  await expect(page.locator('#flags > li')).toHaveCount(countries.length);
  await page.locator('#q').fill('scot');
  await expect(page.locator('#flags > li:visible')).toHaveCount(1);
  await expect(page.locator('#count')).toHaveText('1 flag');
  await page.getByRole('button', { name: 'Copy the emoji of Scotland' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(country('GB-SCT').emoji);
  await expect(page.locator('#copy-status')).toHaveText('Copied');
  await page.getByRole('button', { name: 'Copy the SVG address of Scotland' }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe('https://country.datatins.com/flags/GB-SCT.svg');

  const svg = await page.request.get('/flags/GB-SCT.svg');

  expect(await svg.text()).toContain('<svg');
});

test('only the map page loads map code, and no page loads the shape file', async ({ page }) => {
  const requested = [];

  page.on('request', (request) => requested.push(request.url()));

  for (const path of ['/', '/country/id/', '/flags/']) {
    await page.goto(path, { waitUntil: 'networkidle' });
  }

  expect(requested.filter((url) => /countries-50m|world|map\.astro/.test(url))).toEqual([]);
});

test('the files of the API and the downloads are there', async ({ page }) => {
  const records = await (await page.request.get('/api/countries.json')).json();

  expect(records).toHaveLength(countries.length);
  expect(await (await page.request.get('/csv/countries.csv')).text()).toContain('\nID,Indonesia,Indonesia,member,');
  expect(await (await page.request.get('/csv/population.csv')).text()).toContain('\nID,1960,');

  for (const name of ['countries', 'flags']) {
    const zip = await (await page.request.get(`/download/${name}.zip`)).body();

    expect(zip.subarray(0, 2).toString()).toBe('PK');
  }
});

test('the pages with text fit a phone', async ({ page }) => {
  await page.setViewportSize(PHONE);

  for (const path of ['/flags/', '/download/', '/api/', '/sources/', '/id/map/', '/id/sources/']) {
    await page.goto(path);
    expect(await overflow(page), path).toBe(0);
  }
});

test('a browser that refuses to copy shows the text to copy by hand', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
  });

  for (const [path, button, text] of [
    ['/country/id/', 'Copy emoji', country('ID').emoji],
    ['/flags/', 'Copy the emoji of Indonesia', country('ID').emoji],
  ]) {
    await page.goto(path);

    const box = page.waitForEvent('dialog');
    const click = page.getByRole('button', { name: button }).click();
    const dialog = await box;

    expect(dialog.defaultValue()).toBe(text);
    await dialog.dismiss();
    await click;
    await expect(page.locator('#copy-status')).toContainText('Could not copy');
  }
});

test('an old link to a flag still leads to that flag', async ({ page }) => {
  await page.goto('/#GB-SCT');
  await expect(page).toHaveURL('/flags/#GB-SCT');
  await expect(page.locator('[id="GB-SCT"]')).toBeInViewport();

  await page.goto('/#ID');
  await expect(page).toHaveURL('/country/id/');
  await page.goto('/id/#de');
  await expect(page).toHaveURL('/id/country/de/');
});

test('the sources page links to the notices of what the site gives out', async ({ page }) => {
  await page.goto('/sources/');
  await expect(page.locator('a[href="/licenses.txt"]')).toBeVisible();

  const text = await (await page.request.get('/licenses.txt')).text();

  for (const notice of [
    'Unicode, Inc.',
    'Lucide Icons',
    'Michael Bostock',
    'Mike Bostock',
    'vue',
    'uplot',
    'SIL Open Font License',
    'Schibsted Grotesk',
    'Fragment-Mono',
  ]) {
    expect(text.toLowerCase(), notice).toContain(notice.toLowerCase());
  }
});
