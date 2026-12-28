import { defineConfig } from 'cf/config';

// Static files only, without a Worker script. Workers Builds deploys main with `npm run cf:deploy`.
export default defineConfig({
  worker: {
    name: 'country-flag-emoji',
    compatibilityDate: '2026-09-30',
    domains: ['country-flag-emoji.risanb.com'],
    workersDev: true,
    assets: { notFoundHandling: '404-page' },
  },
});
