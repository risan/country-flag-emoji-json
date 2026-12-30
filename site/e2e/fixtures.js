import { test as base, expect } from '@playwright/test';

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
