// Country facts from GeoNames (CC BY 4.0).
import { check, fetchText, isMain, readFlags, saveSource } from './common.mjs';

const URL_GEONAMES = 'https://download.geonames.org/export/dump/countryInfo.txt';

const COLUMNS = [
  'iso2',
  'iso3',
  'numeric',
  'fips',
  'name',
  'capital',
  'area',
  'population',
  'continent',
  'tld',
  'currencyCode',
  'currencyName',
  'phone',
  'postalFormat',
  'postalRegex',
  'languages',
  'geonameId',
  'neighbours',
];
// The last one, the FIPS code of an older row, is not used.
const CELLS = COLUMNS.length + 1;
const CONTINENTS = ['AF', 'AN', 'AS', 'EU', 'NA', 'OC', 'SA'];

const list = (text) =>
  text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
// 0 stands for "unknown": no country has an area or a population of 0 that is worth showing.
const positive = (text) => Number(text) || null;

// "358-18", "+1-268", "+1-809 and 1-829": every code of the cell, with its plus.
export const callingCodes = (text) =>
  text
    .split(' and ')
    .map((code) => code.trim().replace(/^\+/, ''))
    .filter(Boolean)
    .map((code) => `+${code}`);

// Every cell is text: "NA" is Namibia as a country and North America as a continent, never "not available".
export function parseCountryInfo(text) {
  const records = {};

  for (const line of text.split('\n')) {
    if (line === '' || line.startsWith('#')) {
      continue;
    }

    const cells = line.replace(/\r$/, '').split('\t');

    // A row that was cut off would lose its last fields without a sign.
    check(cells.length === CELLS, `GeoNames: the row of ${cells[0]} has ${cells.length} cells`);

    const row = Object.fromEntries(COLUMNS.map((column, index) => [column, (cells[index] ?? '').trim()]));

    records[row.iso2] = {
      iso3: row.iso3 || null,
      // Kosovo has no ISO number, and GeoNames writes 0.
      numeric: Number(row.numeric) ? row.numeric : null,
      capital: row.capital || null,
      area: positive(row.area),
      population: positive(row.population),
      continent: row.continent,
      tld: row.tld || null,
      callingCodes: callingCodes(row.phone),
      currency: row.currencyCode ? { code: row.currencyCode, name: row.currencyName } : null,
      languages: list(row.languages),
      neighbours: list(row.neighbours),
    };
  }

  return records;
}

// GeoNames still lists countries that no longer exist, which have no flag.
export function onlyFlags(records, flagCodes) {
  const known = new Set(flagCodes.filter((code) => records[code]));

  return Object.fromEntries(
    [...known].map((code) => [
      code,
      { ...records[code], neighbours: records[code].neighbours.filter((other) => known.has(other)) },
    ]),
  );
}

export function validate(records) {
  const entries = Object.entries(records);
  const total = entries.reduce((sum, [, country]) => sum + (country.population ?? 0), 0);

  check(entries.length >= 245 && entries.length <= 265, `GeoNames: ${entries.length} countries`);
  check(records.NA?.iso3 === 'NAM', 'GeoNames: Namibia is missing');
  check(records.ID?.capital === 'Jakarta' || records.ID?.capital === 'Nusantara', 'GeoNames: Indonesia has no capital');
  check(total > 6e9 && total < 11e9, `GeoNames: the world has ${total} people`);

  for (const [code, country] of entries) {
    check(/^[A-Z]{3}$/.test(country.iso3 ?? ''), `GeoNames: ${code} has no iso3`);
    check(CONTINENTS.includes(country.continent), `GeoNames: ${code} has the continent "${country.continent}"`);
    check(country.area === null || (country.area > 0 && country.area < 2e7), `GeoNames: ${code} has a strange area`);
    check(
      country.callingCodes.every((phone) => /^\+\d+(-\d+)?$/.test(phone)),
      `GeoNames: ${code} has a strange calling code`,
    );
  }
}

async function main() {
  const flags = await readFlags();
  const records = onlyFlags(
    parseCountryInfo(await fetchText(URL_GEONAMES)),
    flags.map((flag) => flag.code),
  );

  validate(records);
  await saveSource('geonames', records);
}

if (isMain(import.meta.url)) {
  await main();
}
