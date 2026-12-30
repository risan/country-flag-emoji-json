// Lists the pages for search engines. This file is the same in saham-id, reksadana-id and fx: change all three together.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CANONICAL = /<link rel="canonical" href="([^"]+)"/;

// Every page with a canonical address belongs in it, so a 404 page does not.
export const sitemap = {
  name: 'sitemap',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const root = fileURLToPath(dir);
      const urls = [];

      for (const file of await readdir(root, { recursive: true })) {
        if (file.endsWith('.html')) {
          const url = (await readFile(path.join(root, file), 'utf8')).match(CANONICAL)?.[1];

          if (url) {
            urls.push(url);
          }
        }
      }

      const lines = urls.sort().map((url) => `<url><loc>${url}</loc></url>`);

      await writeFile(
        path.join(root, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lines.join('\n')}\n</urlset>\n`,
      );
    },
  },
};
