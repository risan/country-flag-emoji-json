// Where the data comes from. `file` is the file in data/sources/ that says when it was fetched. The other two have a
// version: the one of Natural Earth in the world-atlas package, and OPENMOJI_VERSION of scripts/build.js.
export const SOURCES = [
  {
    id: 'cldr',
    name: 'Unicode CLDR',
    url: 'https://cldr.unicode.org/',
    license: 'Unicode License v3',
    licenseUrl: 'https://www.unicode.org/license.txt',
    file: 'names',
  },
  {
    id: 'geonames',
    name: 'GeoNames',
    url: 'https://www.geonames.org/',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    file: 'geonames',
  },
  {
    id: 'worldbank',
    name: 'World Bank',
    url: 'https://data.worldbank.org/indicator/SP.POP.TOTL',
    license: 'CC BY 4.0',
    licenseUrl: 'https://datacatalog.worldbank.org/public-licenses#cc-by',
    file: 'population',
  },
  {
    id: 'wikidata',
    name: 'Wikidata',
    url: 'https://www.wikidata.org/',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    file: 'wikidata',
  },
  {
    id: 'naturalearth',
    name: 'Natural Earth',
    url: 'https://github.com/topojson/world-atlas',
    license: null,
    licenseUrl: 'https://www.naturalearthdata.com/about/terms-of-use/',
    version: '4.1.0',
  },
  {
    id: 'openmoji',
    name: 'OpenMoji',
    url: 'https://openmoji.org/',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    version: '17.0.0',
  },
];
