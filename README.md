# Country Flag Emoji JSON

[![Latest Version](https://badgen.net/npm/v/country-flag-emoji-json)](https://www.npmjs.com/package/country-flag-emoji-json)
[![jsDelivr](https://badgen.net/jsdelivr/hits/npm/country-flag-emoji-json)](https://www.jsdelivr.com/package/npm/country-flag-emoji-json)

Country flag emojis in JSON format and SVG images. 262 flags from [Unicode 18.0](https://www.unicode.org/emoji/charts/emoji-list.html#country-flag), with SVG images from [OpenMoji](https://openmoji.org/).

Browse the flags and facts about every country at [country.datatins.com](https://country.datatins.com).

## Files

All files live in the [`dist`](https://github.com/risan/country-flag-emoji-json/tree/main/dist) directory. They are served by the [jsDelivr](https://www.jsdelivr.com/package/npm/country-flag-emoji-json?path=dist) CDN:

| File | URL |
| --- | --- |
| List of flags | [`cdn.jsdelivr.net/npm/country-flag-emoji-json@3.0.0/dist/index.json`](https://cdn.jsdelivr.net/npm/country-flag-emoji-json@3.0.0/dist/index.json) |
| Flags keyed by code | [`cdn.jsdelivr.net/npm/country-flag-emoji-json@3.0.0/dist/by-code.json`](https://cdn.jsdelivr.net/npm/country-flag-emoji-json@3.0.0/dist/by-code.json) |
| SVG image | [`cdn.jsdelivr.net/npm/country-flag-emoji-json@3.0.0/dist/images/ID.svg`](https://cdn.jsdelivr.net/npm/country-flag-emoji-json@3.0.0/dist/images/ID.svg) |

Always pin the version in the URL. An unpinned URL follows the latest release, which can contain breaking changes.

Or install it from npm:

```bash
npm install country-flag-emoji-json
```

```js
// CommonJS
const flags = require('country-flag-emoji-json');
const flagsByCode = require('country-flag-emoji-json/dist/by-code.json');

// ES modules (Node.js 18.20+ or a bundler)
import flags from 'country-flag-emoji-json' with { type: 'json' };
import flagsByCode from 'country-flag-emoji-json/dist/by-code.json' with { type: 'json' };
```

### `index.json`

```js
[
  {
    "name": "Indonesia",
    "code": "ID",
    "emoji": "🇮🇩",
    "unicode": "U+1F1EE U+1F1E9",
    "image": "https://cdn.jsdelivr.net/npm/country-flag-emoji-json@3.0.0/dist/images/ID.svg"
  },
  // More items...
]
```

| Field | Description |
| --- | --- |
| `name` | The country or region name, from the Unicode [CLDR](https://cldr.unicode.org/) short names |
| `code` | The country code, mostly [ISO 3166-1 alpha-2](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). See [Special codes](#special-codes) |
| `emoji` | The flag emoji |
| `unicode` | The Unicode code points of the emoji |
| `image` | The URL of the flag SVG image |

### `by-code.json`

The same data, keyed by `code`:

```js
{
  "ID": {
    "name": "Indonesia",
    "emoji": "🇮🇩",
    "unicode": "U+1F1EE U+1F1E9",
    "image": "https://cdn.jsdelivr.net/npm/country-flag-emoji-json@3.0.0/dist/images/ID.svg"
  },
  // More items...
}
```

## Special codes

Unicode has flags for a few regions that are not regular ISO 3166-1 countries:

| Code | Region | Why |
| --- | --- | --- |
| `AC`, `CP`, `CQ`, `DG`, `EA`, `IC`, `TA` | Ascension Island, Clipperton Island, Sark, Diego Garcia, Ceuta & Melilla, Canary Islands, Tristan da Cunha | Exceptionally reserved ISO codes |
| `EU`, `UN` | European Union, United Nations | Exceptionally reserved ISO codes |
| `XK` | Kosovo | User-assigned code, widely used for Kosovo |
| `GB-ENG`, `GB-SCT`, `GB-WLS` | England, Scotland, Wales | [ISO 3166-2](https://en.wikipedia.org/wiki/ISO_3166-2:GB) subdivision codes |

## Flags on Windows

Windows does not include flag emoji glyphs. So `🇮🇩` shows as the letters "ID". There are two fixes:

1. Show the SVG `image` instead of the emoji.
2. Load the [country-flag-emoji-polyfill](https://github.com/talkjs/country-flag-emoji-polyfill). It adds a flag-only web font, and only when the browser needs it:

```js
import { polyfillCountryFlagEmojis } from 'country-flag-emoji-polyfill';

polyfillCountryFlagEmojis();
```

```css
body {
  font-family: "Twemoji Country Flags", system-ui, sans-serif;
}
```

## Upgrading from v2

- England, Scotland, and Wales now use ISO 3166-2 codes: `GB-ENG`, `GB-SCT`, and `GB-WLS`. They were `ENGLAND`, `SCOTLAND`, and `WALES`. The old image files (`ENGLAND.svg` and others) still exist.
- New flag: Sark (`CQ`).
- Names follow Unicode 18.0. For example, `Turkey` is now `Türkiye`.
- SVG images are updated to OpenMoji 17.0.0.

## Country data

The [`data`](data) directory has facts about each flag's country or territory. The site uses it. It is not part of the
npm package.

| Source | Used for | License |
| --- | --- | --- |
| [Unicode CLDR](https://cldr.unicode.org/) | Names in English and Indonesian | [Unicode License v3](https://www.unicode.org/license.txt) |
| [GeoNames](https://www.geonames.org/) | ISO codes, capital, area, continent, domain, calling code, currency, languages, neighbours | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [World Bank](https://data.worldbank.org/indicator/SP.POP.TOTL) | Population of each year since 1960 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Wikidata](https://www.wikidata.org/) | Leaders, capitals, UN membership | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

`data/countries.json` has one record for each flag. A value that no source has is `null` or an empty list.
[`data/UNICODE-LICENSE.txt`](data/UNICODE-LICENSE.txt) is the notice that goes with the names.

GitHub Actions updates the data every Monday ([`update.yml`](.github/workflows/update.yml)). To do it by hand:

```bash
node scripts/data/names.mjs
node scripts/data/geonames.mjs
node scripts/data/population.mjs
node scripts/data/wikidata.mjs
node scripts/data/merge.mjs
node --test scripts/data/*.test.mjs
```

A script replaces its file in `data/sources/` only when the new result passes its checks. A source fails when a country
of the old file is gone, when more than 3 countries lose a field that they had, or when a country loses a year of
population. The merge fails without all 250 countries and territories. When such a loss is real, delete the file of that
source and run its script again.

`npm test` in `site/` fails when `data/countries.json` is not the merge of the other files. Run the merge after a change
of `data/leader-exclusions.json`.

A leader shows only when all of this is true:

- The entry of the country (P35 or P6, best rank) names the person, with a start date that has passed and no end date.
  When one person is head of state and head of government, the start date of one entry counts for both.
- The person is alive and has that office (P1906 or P1313 of the country) as a position held (P39), already started and
  without an end date.
- Nobody else took that office later, unless the country also names them now for the same role. Many ended terms have no
  end date.
- The person is not in [`data/leader-exclusions.json`](data/leader-exclusions.json), a hand-kept list for old entries
  that pass every other check. It hides only that person in that role.
- The person has an article on the English Wikipedia. Its title, without the part in brackets, is the name in both
  languages: anyone can change a label, a title is harder to change.

A new leader waits in `data/sources/wikidata.json` (`pending`) and is published when a run at least six days later finds
the same. This is also so for a country that the old file does not have. A leader who is no longer found goes at once. The Wikidata script stops, and keeps the old file, when more
than 10 offices lose a leader at once, more than 15 offices change, or fewer than 140 countries have a head of state or
110 a head of government. When such a change is real, delete `data/sources/wikidata.json` and run it again. That run
publishes everything at once.

## Generate the files

The build needs Node.js 18 or newer and has no dependencies.

```bash
git clone git@github.com:risan/country-flag-emoji-json.git
cd country-flag-emoji-json

# Download the Unicode emoji data into data/
npm run download

# Generate dist/; flag images are cached in data/openmoji-<version>/
npm run build
```

## Related

- [country-flag-emoji](https://github.com/risan/country-flag-emoji): List of country codes and its flag emojis.

## Data Source

- Emoji data is provided by the [Unicode Consortium](https://www.unicode.org/).
- All flag SVG images are designed by [OpenMoji](https://openmoji.org/), the open-source emoji and icon project. License: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## License

[CC BY-SA 4.0](https://github.com/risan/country-flag-emoji-json/blob/main/LICENSE.txt) · [Risan Bagja Pradana](https://risanb.com)
