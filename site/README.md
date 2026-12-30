# Country

The site at [country.datatins.com](https://country.datatins.com): a table of every country and territory, a world map,
a page for each country, the flags and the data files. English at `/`, Indonesian at `/id/`.

It is a static Astro site. It reads `../data/` and `../dist/` at build time and has no database.

```sh
npm install        # install dependencies
npm run dev        # dev server
npm run build      # static output in dist/ with licenses.txt, then a check of the pages
npm run preview    # serve the build
npm test           # tests of the site's code and of the data scripts
npm run test:e2e   # browser tests of the built site
npm run lint
npm run format:check
```

Node.js 24 is pinned in `.node-version`. The data comes from the scripts in [`../scripts/data`](../scripts/data), see
the [main README](../README.md#country-data).

`src/styles/global.css` is the same file as in the sister sites (fx, wilayah-id, saham-id). Change it in all of them.

`/licenses.txt` has the notices of what the site gives to a visitor. Vite lists the packages of the browser code, and
[`scripts/notices.js`](scripts/notices.js) adds the data, the fonts, the icons and the rest. Add a new one of those
there.

## Deploy with Cloudflare Workers Builds

Connect the GitHub repository to a Worker with these settings:

| Setting | Value |
| --- | --- |
| Worker name | `country-flag-emoji` (must match `name` in `cloudflare.config.ts`) |
| Production branch | `main` |
| Root directory | `site` |
| Build command | `npm run build` |
| Deploy command | `npm run cf:deploy` |
| Custom domain | `country.datatins.com` |

Keep the build watch paths on everything: the data that the site shows is outside `site/`.
