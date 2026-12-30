import { readFileSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';

const read = (file) => JSON.parse(readFileSync(new URL(`../../data/${file}`, import.meta.url), 'utf8'));
const collator = new Intl.Collator('en');

// The data changes every week, so the tests take the values that they expect from the files that the site is built from.
export const countries = read('countries.json');
export const populationYears = read('sources/population.json').records;
export const places = countries.filter((country) => country.status !== 'other');
export const country = (code) => countries.find((candidate) => candidate.code === code);
export const byName = (list) => list.toSorted((a, b) => collator.compare(a.name.en, b.name.en));
export const largest = (list, value) => list.toSorted((a, b) => (value(b) ?? -1) - (value(a) ?? -1))[0];
export const capitalsOf = ({ capital, capitals }) =>
  capitals.length ? capitals.map(({ name }) => name.en) : [capital].filter(Boolean);

export const test = base.extend({
  // Tests never reach another host, such as the statistics or the error tracker, and fail on an error in the page.
  page: async ({ page, baseURL }, use) => {
    const errors = [];

    page.on('pageerror', (error) => errors.push(error.message));
    await page.route(
      (url) => url.origin !== baseURL,
      (route) => route.abort(),
    );
    await use(page);
    expect(errors).toEqual([]);
  },
  // Opens the table and waits until its scripts run.
  open: async ({ page }, use) => {
    await use(async (path = '/', size = { width: 1440, height: 900 }) => {
      await page.setViewportSize(size);
      await page.goto(path);
      await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
      await expect(page.locator('tbody .item-line a').first()).toBeVisible();
    });
  },
});

export const PHONE = { width: 390, height: 844 };

export const overflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

export { expect };
