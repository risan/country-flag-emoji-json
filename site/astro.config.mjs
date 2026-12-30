import { rename, rmdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import vue from '@astrojs/vue';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { sitemap } from './scripts/sitemap.js';

// Astro only writes the root 404 page as 404.html. Cloudflare serves the nearest 404.html up the path, so /id/ needs its own.
const indonesianNotFoundPage = {
  name: 'indonesian-not-found-page',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const indonesianDirectory = fileURLToPath(new URL('id/', dir));

      await rename(`${indonesianDirectory}404/index.html`, `${indonesianDirectory}404.html`);
      await rmdir(`${indonesianDirectory}404`);
    },
  },
};

// Astro does not translate newer JavaScript and CSS for browsers. Without this, every rule for a phone screen has a form
// that iPhones only read since iOS 16.4. The iPhone 7 and older ones stop at iOS 15.
const OLDER_PHONES = ['ios15.4', 'chrome100'];
// The packages in the code of the browser, with their licences, for the notices file (scripts/notices.js).
const bundledLicenses = {
  name: 'bundled-licenses',
  configEnvironment: (name) => (name === 'client' ? { build: { license: { fileName: '.vite/licenses.json' } } } : null),
};
const olderPhones = {
  name: 'older-phones',
  enforce: 'post',
  configEnvironment: (name) => ({
    build: { cssTarget: OLDER_PHONES, ...(name === 'client' ? { target: OLDER_PHONES } : {}) },
  }),
};

export default defineConfig({
  site: 'https://country.datatins.com',
  output: 'static',
  build: { concurrency: 1 },
  integrations: [vue({ appEntrypoint: '/src/lib/vue-app.js' }), indonesianNotFoundPage, sitemap],
  vite: {
    plugins: [
      olderPhones,
      bundledLicenses,
      tailwindcss(),
      paraglideVitePlugin({
        project: './project.inlang',
        outdir: './src/paraglide',
        // The locale is set per page at build time (src/middleware.js).
        strategy: ['globalVariable', 'baseLocale'],
      }),
    ],
  },
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'id'],
    routing: { prefixDefaultLocale: false },
  },
});
